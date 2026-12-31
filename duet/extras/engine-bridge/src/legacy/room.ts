// Drop-in for V165's Room (src/shared/room.ts): same public methods, so V165's server (src/server/index.ts) and the
// browser's LocalTransport (src/client/net.ts) can run the new core by swapping `new Room(code, opts)` for
// `new LegacyRoom(code, opts, core)`. Everything V165 clients send goes through inbound.ts, everything they receive
// is built by snapshot.ts and events.ts.
import { DT, SNAP_EVERY } from '../../../engine-core/src/core/time.ts';
import type { GameEvent } from '../../../engine-core/src/sim/events.ts';
import { MODE_CLASSES } from '../../../engine-core/src/rules/spawn.ts';
import type { CoreMatchPort } from '../core-port.ts';
import { translate } from './inbound.ts';
import type { LegacyIn, LegacyOut } from './protocol.ts';
import { endMessage, playerInfo, snapFor } from './snapshot.ts';

export type Send = (msg: LegacyOut) => void;
export interface Member { pid: number; name: string; send: Send | null; token: string; lastPong: number }
/** V165 RoomOpts fields the bridge reads (the full object is echoed back to clients unchanged). */
export interface LegacyRoomOpts { name: string; map: string; mode: 'air' | 'ground' | 'naval' | 'combined'; objective: 'tdm' | 'capture'; isPublic: boolean; maxPlayers: number; teamSize: number; bots: boolean; difficulty: string; timeLimit: number; tod?: string }

const PLAYERS_EVERY = 2;

export class LegacyRoom {
  members = new Map<number, Member>();
  acc = 0;
  emptySince = 0;
  createdAt = Date.now();
  private evBuf: GameEvent[] = [];
  private playersT = 0;
  private playersDirty = true;
  readonly code: string;
  readonly opts: LegacyRoomOpts;
  readonly core: CoreMatchPort;
  /** wall clock for lastPong (injectable for tests) */
  now: () => number = Date.now;

  constructor(code: string, opts: LegacyRoomOpts, core: CoreMatchPort) { this.code = code; this.opts = opts; this.core = core; }

  /** V165 code that reads room.match.state */
  get state(): 'playing' | 'ended' { return this.core.state.phase === 'ended' ? 'ended' : 'playing'; }

  info() {
    const o = this.opts;
    return { code: this.code, name: o.name, map: o.map, mode: o.mode, objective: o.objective, players: this.humanCount(), maxPlayers: o.maxPlayers, isPublic: o.isPublic, state: this.state, teamSize: o.teamSize, difficulty: o.difficulty, tod: o.tod };
  }
  humanCount() { return this.members.size; }
  connectedCount() { let n = 0; for (const m of this.members.values()) if (m.send) n++; return n; }
  full() { return this.members.size >= this.opts.maxPlayers; }

  join(pid: number, name: string, token: string, send: Send): Member {
    const m: Member = { pid, name, send, token, lastPong: this.now() };
    this.members.set(pid, m);
    this.core.join(pid, name);
    this.playersDirty = true;
    send(this.welcome(pid, false));
    return m;
  }

  resume(pid: number, send: Send) {
    const m = this.members.get(pid);
    if (!m) return false;
    m.send = send; m.lastPong = this.now();
    this.core.setConnected(pid, true);
    send(this.welcome(pid, true));
    return true;
  }

  welcome(pid: number, resumed: boolean): LegacyOut {
    const s = this.core.state, p = s.players.get(pid);
    return { t: 'joined', code: this.code, opts: this.opts, pid, team: p?.team ?? 0, resumed, classes: MODE_CLASSES[this.opts.mode], st: s.t, players: playerInfo(s), mt: s.teams[0].maxTickets, ent: p?.ent?.alive ? p.ent.id : -1 };
  }

  drop(pid: number) { const m = this.members.get(pid); if (!m) return; m.send = null; this.core.setConnected(pid, false); }
  leave(pid: number) { if (!this.members.delete(pid)) return; this.core.leave(pid); this.playersDirty = true; }

  message(pid: number, msg: LegacyIn) {
    const m = this.members.get(pid);
    if (!m) return;
    const s = this.core.state, p = s.players.get(pid);
    for (const cmd of translate(msg, p)) {
      if (cmd.t === 'chat') { if (p) this.broadcast({ t: 'chat', from: p.name, team: p.team, m: cmd.m }); continue; }
      const r = this.core.command(pid, cmd);
      if (cmd.t === 'spawn') {
        const e = r.ok && r.spawned ? s.get(r.spawned) : undefined, b = e?.body;
        const slot = p?.deck[cmd.slot];
        m.send?.({ t: 'spawned', ok: !!e, e: e?.id ?? -1, vid: slot?.vid ?? (msg as { vid?: unknown }).vid, lo: e?.loadout ?? 0, cl: e?.custom ? e.custom.map(([i, n]) => i + ':' + n).join(',') : undefined, ad: e?.ad, skin: e?.skin,
          x: b?.p.x, y: b?.p.y, z: b?.p.z, h: b?.yaw, onGround: b?.onGround, speed: b?.speed, gear: e?.drive.gear, wait: Math.max(0, (p?.respawnAt ?? 0) - s.t), why: r.ok ? undefined : r.why });
        if (e) this.playersDirty = true;
      } else if (!r.ok && r.why === 'teleport' && p?.ent) {
        const b = p.ent.body;
        m.send?.({ t: 'corr', x: b.p.x, y: b.p.y, z: b.p.z });
      }
    }
  }

  setPing(pid: number, ms: number) { const p = this.core.state.players.get(pid); if (p) p.ping = Math.max(0, Math.min(9999, Math.round(ms))); }

  /** Advance by real elapsed seconds using the fixed tick (V165 Room.advance). */
  advance(elapsed: number) {
    this.acc = Math.min(this.acc + elapsed, DT * 8);
    while (this.acc >= DT) { this.acc -= DT; this.tick(); }
  }

  private tick() {
    const before = this.core.state;
    this.core.step();
    const s = this.core.state;
    if (s !== before) { this.evBuf = []; this.broadcast({ t: 'restart' }); this.playersDirty = true; }
    const evs = this.core.drainEvents();
    for (const e of evs) {
      if (e.k === 'phase' && e.phase === 'ended') this.broadcast(endMessage(s));
      if (e.k === 'kill' || e.k === 'cap' || e.k === 'score') this.playersDirty = true;
    }
    this.evBuf.push(...evs);
    this.playersT -= DT;
    if (this.playersDirty || this.playersT <= 0) {
      this.broadcast({ t: 'players', list: playerInfo(s), tk: s.teams.map((t) => t.tickets), mt: s.teams[0].maxTickets });
      this.playersDirty = false; this.playersT = PLAYERS_EVERY;
    }
    if (s.tick % SNAP_EVERY === 0) {
      const events = this.evBuf; this.evBuf = [];
      for (const m of this.members.values()) {
        const p = s.players.get(m.pid);
        if (p && m.send) m.send(snapFor(s, p, { timeLimit: this.opts.timeLimit, events }));
      }
    }
  }

  private broadcast(msg: LegacyOut) { for (const m of this.members.values()) m.send?.(msg); }
}
