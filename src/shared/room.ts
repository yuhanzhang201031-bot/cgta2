// A game room: wraps a Match and the people connected to it. Transport agnostic so the
// same code runs inside the Node server and inside the browser for offline practice.
import { Match, TICK_HZ } from './match';
import { MAP_BY_ID } from './maps';
import { airFrontMap, isAirFront, isFrontMap } from './airfront';
import { Difficulty, MODE_CLASSES, Mode, Objective, RoomInfo, RoomOpts } from './protocol';
import { TIMES_OF_DAY } from './daytime';
import { storeOf } from './big/bigworld';
import { MatchRadar } from './radar/matchRadar';
import { RADAR_ROOMS } from './radar/switch';
import { ENGINE_ROOMS } from './engineOut';
import { MAPFIT_ROOMS, fitGroundNav, forgetOnNewTiles, warmGunnery } from './mapFit';
import { shapedWorlds } from './buildingShape';
import { releaseGround } from './big/keepNear';

export type Send = (msg: any) => void;

export interface Member { pid: number; name: string; send: Send | null; token: string; lastPong: number }

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function makeCode(rnd: () => number = Math.random) {
  let s = '';
  for (let i = 0; i < 5; i++) s += CODE_CHARS[Math.floor(rnd() * CODE_CHARS.length)];
  return s;
}

/** Clamp untrusted room options into a safe, valid set. */
export function sanitizeOpts(o: any): RoomOpts {
  const modes: Mode[] = ['air', 'ground', 'naval', 'combined'];
  const objs: Objective[] = ['tdm', 'capture'];
  const diffs: Difficulty[] = ['easy', 'normal', 'hard', 'ace'];
  const wanted = typeof o?.map === 'string' && Object.prototype.hasOwnProperty.call(MAP_BY_ID, o.map) ? MAP_BY_ID[o.map] : undefined;
  // a streamed map only where its tiles are installed
  // a period air battle brings its own map and is always an air match; nothing else may use those maps
  const front = isAirFront(o?.front) ? o.front : undefined, side = (o?.frontSide === 1 ? 1 : 0) as 0 | 1;
  const map = front ? airFrontMap(front, side) : wanted && !isFrontMap(wanted.id) && (!wanted.tiles || storeOf(wanted.tiles)) ? wanted.id : 'pacific';
  const num = (v: any, a: number, b: number, d: number) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, Math.round(n))) : d; };
  return {
    name: String(o?.name ?? 'Battle').replace(/[^\p{L}\p{N} _'.!-]/gu, '').slice(0, 32) || 'Battle',
    map,
    mode: front ? 'air' : modes.includes(o?.mode) ? o.mode : 'combined',
    objective: objs.includes(o?.objective) ? o.objective : 'capture',
    isPublic: o?.isPublic !== false,
    maxPlayers: num(o?.maxPlayers, 2, 16, 8),
    teamSize: num(o?.teamSize, 1, 12, 8),
    bots: o?.bots !== false,
    difficulty: diffs.includes(o?.difficulty) ? o.difficulty : 'normal',
    timeLimit: num(o?.timeLimit, 120, 3600, 900),
    tod: TIMES_OF_DAY.includes(o?.tod) ? o.tod : 'map',
    ...(o?.radar === 'real' || o?.radar === 'simple' || o?.radar === 'off' ? { radar: o.radar as 'real' | 'simple' | 'off' } : {}),
    ...(o?.front === 'kursk' && o?.mode === 'ground' ? { front: 'kursk' as const, frontSide: side } : front ? { front, frontSide: side } : {}),
  };
}

export class Room {
  match: Match;
  members = new Map<number, Member>();
  acc = 0;
  emptySince = 0;
  createdAt = Date.now();
  constructor(public code: string, public opts: RoomOpts) {
    if (code !== 'LOCAL') { if (isFrontMap(opts.map)) opts.map = 'pacific'; delete opts.front; delete opts.frontSide; }
    this.match = new Match(opts, (pid, msg) => this.deliver(pid, msg));
    // the host may switch the radar rules on for an online room; without that choice each kind of room keeps its default
    const radar = opts.radar ?? ((code === 'LOCAL' ? RADAR_ROOMS.local : RADAR_ROOMS.online) ? 'real' : 'off');
    if (radar !== 'off') this.match.radar = new MatchRadar(this.match, { simple: radar === 'simple' });
    this.match.engines = code === 'LOCAL' ? ENGINE_ROOMS.local : ENGINE_ROOMS.online;
    this.match.mapFit = code === 'LOCAL' ? MAPFIT_ROOMS.local : MAPFIT_ROOMS.online;
    // 离线房间：飞机按画面里楼的形状撞楼（buildingShape.ts）；客户端自己的世界在 game.ts 里登记
    if (this.match.mapFit) shapedWorlds.add(this.match.w);
    // 离线房间的大地图：细地块读进来后，找路重新算这块地（坦克不再直穿村里的房子）
    if (this.match.mapFit) { forgetOnNewTiles(this.match.w); fitGroundNav(this.match.w); }
    // 有军舰的离线对局：开局先把弹道表算好（只影响什么时候算，不影响结果；服务器在启动时算，见 server/index.ts）
    if (code === 'LOCAL' && (opts.mode === 'naval' || opts.mode === 'combined')) warmGunnery();
  }

  private deliver(pid: number, msg: any) {
    if (pid === -1) { for (const m of this.members.values()) m.send?.(msg); return; }
    this.members.get(pid)?.send?.(msg);
  }

  info(): RoomInfo {
    const o = this.opts;
    return { code: this.code, name: o.name, map: o.map, mode: o.mode, objective: o.objective, players: this.humanCount(), maxPlayers: o.maxPlayers, isPublic: o.isPublic, state: this.match.state, teamSize: o.teamSize, difficulty: o.difficulty, tod: o.tod };
  }

  humanCount() { return this.members.size; }
  connectedCount() { let n = 0; for (const m of this.members.values()) if (m.send) n++; return n; }
  full() { return this.members.size >= this.opts.maxPlayers; }

  join(pid: number, name: string, token: string, send: Send): Member {
    const m: Member = { pid, name, send, token, lastPong: Date.now() };
    this.members.set(pid, m);
    this.match.addPlayer(pid, name);
    send(this.welcome(pid, false));
    return m;
  }

  /** Re-attach a member whose connection dropped. */
  resume(pid: number, send: Send) {
    const m = this.members.get(pid);
    if (!m) return false;
    m.send = send; m.lastPong = Date.now();
    this.match.setConnected(pid, true);
    send(this.welcome(pid, true));
    return true;
  }

  welcome(pid: number, resumed: boolean) {
    const p = this.match.players.get(pid);
    return { t: 'joined', code: this.code, opts: this.opts, pid, team: p?.team ?? 0, resumed, classes: MODE_CLASSES[this.opts.mode], st: this.match.t, players: this.match.playerInfo(), mt: this.match.maxTickets, ent: p?.ent?.alive ? p.ent.id : -1 };
  }

  drop(pid: number) {
    const m = this.members.get(pid);
    if (!m) return;
    m.send = null;
    this.match.setConnected(pid, false);
  }

  leave(pid: number) {
    if (!this.members.has(pid)) return;
    this.members.delete(pid);
    this.match.removePlayer(pid);
  }

  message(pid: number, msg: any) {
    if (!this.members.has(pid)) return;
    this.match.onMessage(pid, msg);
  }

  setPing(pid: number, ms: number) {
    const p = this.match.players.get(pid);
    if (p) { p.ping = Math.max(0, Math.min(9999, Math.round(ms))); }
  }

  private closed = false;
  /** The room is gone for good: it stops stepping and gives back the map tiles it was keeping loaded (big/store.ts). */
  close() { this.closed = true; releaseGround(this.match); }

  /** Advance by real elapsed seconds using a fixed tick. */
  advance(elapsed: number) {
    if (this.closed) return;
    const dt = 1 / TICK_HZ;
    this.acc = Math.min(this.acc + elapsed, dt * 8);
    while (this.acc >= dt) { this.acc -= dt; this.match.step(dt); }
  }
}
