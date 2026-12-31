// The contract between the bridge and the new core, plus an adapter that fulfils it with what engine-core has today.
//
// engine-core has its systems (movement, combat, repair, objectives, scoring, detection) but not yet the match facade
// (PLAN.md 5.4 `Match`), the per-tick scheduler (4.2) or the net layer (phase 7). So:
//   - CoreMatchPort is what the bridge (and V165's server and offline transport through it) relies on.
//   - SimCoreAdapter implements it on SimState with the existing engine-core functions. Per-tick work is delegated to
//     a SystemsRunner. When engine-core's own Match/scheduler lands, it implements CoreMatchPort (or wraps itself in
//     it) and this adapter is deleted; nothing in legacy/ changes.
import type { Content } from '../../engine-core/src/content/registry.ts';
import type { TerrainPort } from '../../engine-core/src/world/terrain.ts';
import type { MovementRegistry } from '../../engine-core/src/movement/port.ts';
import type { GameEvent, Phase } from '../../engine-core/src/sim/events.ts';
import type { RulesPreset } from '../../engine-core/src/rules/presets.ts';
import { SimState, type PlayerRT } from '../../engine-core/src/sim/state.ts';
import { DT } from '../../engine-core/src/core/time.ts';
import { MODE_CLASSES, sanitizeDeck, spawnSlot, type Mode } from '../../engine-core/src/rules/spawn.ts';
import { initObjectives, stepZones } from '../../engine-core/src/rules/objectives.ts';
import { installScoring } from '../../engine-core/src/rules/scoring.ts';
import { requestRepair, updateRepair } from '../../engine-core/src/service/repair.ts';
import { entAction } from '../../engine-core/src/combat/weapons.ts';
import { kill } from '../../engine-core/src/sim/lifecycle.ts';
import type { Command, CommandResult } from './commands.ts';
import { acceptsStateReports, resolveRules, type BridgeSettings } from './settings.ts';
import { applyStateReport } from './authority.ts';
import { spawnAvailability } from './unlocks.ts';
import type { ArcadeRules } from './arcade.ts';

export interface MatchOpts { mode: Mode; objective: 'tdm' | 'capture'; teamSize: number; timeLimit: number }

/** What the bridge needs from the new core. */
export interface CoreMatchPort {
  /** read access for the snapshot encoders (the core's own Snapshot type can replace this later) */
  readonly state: SimState;
  readonly rules: RulesPreset;
  readonly opts: MatchOpts;
  readonly settings: BridgeSettings;
  join(pid: number, name: string, bot?: boolean): PlayerRT;
  leave(pid: number): void;
  setConnected(pid: number, on: boolean): void;
  command(pid: number, cmd: Command): CommandResult;
  /** advance one fixed tick (1/40 s) */
  step(): void;
  /** events of the ticks since the last call */
  drainEvents(): GameEvent[];
  /** new round in the same room (V165 'restart') */
  reset(): void;
}

/** One tick of simulation work after the clock moved. */
export type SystemsRunner = (s: SimState, m: SimCoreAdapter) => void;

export interface CoreDeps { content: Content; terrain: TerrainPort; movement: MovementRegistry; seed: number; runner?: SystemsRunner; arcade?: ArcadeRules }

export class SimCoreAdapter implements CoreMatchPort {
  state!: SimState;
  readonly rules: RulesPreset;
  private pending: GameEvent[] = [];
  private names = new Map<number, string>();
  readonly opts: MatchOpts;
  readonly settings: BridgeSettings;
  private readonly deps: CoreDeps;
  private readonly runner: SystemsRunner;
  constructor(opts: MatchOpts, settings: BridgeSettings, deps: CoreDeps) {
    this.opts = opts; this.settings = settings; this.deps = deps;
    this.rules = resolveRules(settings);
    this.runner = deps.runner ?? standInRunner;
    this.reset();
  }

  reset() {
    const d = this.deps, old = this.state;
    const s = new SimState(d.content, d.terrain, d.movement, this.rules, (d.seed + (old ? old.tick : 0)) >>> 0);
    s.mode = this.opts.mode; s.objective = this.opts.objective;
    installScoring(s);
    initObjectives(s, this.opts.mode, this.opts.objective, this.opts.teamSize);
    this.setPhase(s, this.rules.warmup > 0 ? 'warmup' : 'battle', this.rules.warmup);
    this.state = s;
    if (old) for (const p of old.players.values()) { const np = this.join(p.id, p.name, p.bot); np.team = p.team; np.connected = p.connected; }
  }

  setPhase(s: SimState, phase: Phase, seconds: number) {
    s.phase = phase; s.phaseUntil = seconds > 0 ? s.t + seconds : 0;
    s.emit({ k: 'phase', phase, until: s.phaseUntil });
  }

  get allowed() { return MODE_CLASSES[this.opts.mode]; }

  join(pid: number, name: string, bot = false): PlayerRT {
    const s = this.state, have = s.players.get(pid);
    if (have) return have;
    // V165 Match.addPlayer team choice: even out humans first, then totals
    const humans = [0, 0], total = [0, 0];
    for (const p of s.players.values()) { total[p.team]++; if (!p.bot) humans[p.team]++; }
    const team = humans[0] !== humans[1] ? (humans[0] < humans[1] ? 0 : 1) : total[0] <= total[1] ? 0 : 1;
    const p: PlayerRT = { id: pid, name, team, bot, connected: true, ent: null, kills: 0, deaths: 0, assists: 0, caps: 0, score: 0, rp: this.rules.economy ? this.rules.startRp : 0, deck: [], respawnAt: 0, disconnectedAt: 0, skill: 0.5, ping: 0, ack: 0, freeGroundUsed: false };
    s.players.set(pid, p); this.names.set(pid, name);
    if (!bot) s.emit({ k: 'msg', code: 'join', name, team });
    return p;
  }

  leave(pid: number) {
    const s = this.state, p = s.players.get(pid);
    if (!p) return;
    if (p.ent) s.removeEntity(p.ent);
    s.players.delete(pid);
    if (!p.bot) s.emit({ k: 'msg', code: 'leave', name: p.name, team: p.team });
  }

  setConnected(pid: number, on: boolean) {
    const s = this.state, p = s.players.get(pid);
    if (!p) return;
    p.connected = on; p.disconnectedAt = on ? 0 : s.t;
    s.emit({ k: 'msg', code: on ? 'reconnect' : 'disconnect', name: p.name, team: p.team });
  }

  command(pid: number, cmd: Command): CommandResult {
    const s = this.state, p = s.players.get(pid);
    if (!p) return { ok: false, why: 'noPlayer' };
    switch (cmd.t) {
      case 'deck': {
        const old = p.deck;
        p.deck = sanitizeDeck(s, this.allowed, cmd.slots, !!this.settings.offline);
        // use counts are server state: keep them for slots that survive a deck rewrite
        for (const d of p.deck) { const o = old.find((x) => x.vid === d.vid && x.loadout === d.loadout); if (o) d.uses = o.uses; }
        return { ok: true };
      }
      case 'spawn': {
        const a = spawnAvailability(s, p, cmd.slot, this.allowed);
        if (!a.ok) return { ok: false, why: a.why };
        const slot = p.deck[cmd.slot];
        const e = spawnSlot(s, p, cmd.slot, cmd.at);
        if (!e) return { ok: false, why: 'slot' };
        if (a.cost > 0) { p.rp -= a.cost; s.emit({ k: 'rp', pid: p.id, delta: -a.cost, total: p.rp, why: 'spawn' }); }
        if (a.free === 'first') p.freeGroundUsed = true;
        slot.uses++;
        if (!p.bot) this.deps.arcade?.onDeploy?.(s, p.id, e);
        return { ok: true, spawned: e.id };
      }
      case 'input': {
        const e = p.ent;
        p.ack = Math.max(p.ack, cmd.seq | 0);
        if (!e || !e.alive) return { ok: false, why: 'noEntity' };
        Object.assign(e.ctl, cmd.c);
        e.trig = cmd.trig | 0; e.ws = cmd.ws | 0; e.lock.target = cmd.lock | 0;
        if (cmd.shell !== undefined) entAction(s, e, 'shell', cmd.shell);
        return { ok: true };
      }
      case 'state': {
        const e = p.ent;
        p.ack = Math.max(p.ack, cmd.seq | 0);
        if (!e || !e.alive) return { ok: false, why: 'noEntity' };
        e.trig = cmd.trig | 0; e.ws = cmd.ws | 0; e.lock.target = cmd.lock | 0;
        if (cmd.shell !== undefined) for (const w of e.wpn) if (w.slot.kind === 'cannon') w.shell = Math.max(0, Math.min(2, cmd.shell | 0));
        if (!acceptsStateReports(this.rules, this.settings)) return { ok: false, why: 'authority' };
        return applyStateReport(s, e, cmd.body);
      }
      case 'act': {
        const e = p.ent;
        if (!e || !e.alive) return { ok: false, why: 'noEntity' };
        if (this.deps.arcade?.press?.(s, e, cmd.a)) return { ok: true };
        if (cmd.a === 'repair') requestRepair(s, e);
        else if (cmd.a === 'gear') { if (e.isAir) e.ctl.gear = !e.ctl.gear; }
        else entAction(s, e, cmd.a === 'chaff' ? 'flare' : cmd.a === 'adAuto' ? 'adauto' : cmd.a === 'adPri' ? 'adpri' : cmd.a, cmd.v);
        return { ok: true };
      }
      case 'suicide':
        if (p.ent?.alive) kill(s, p.ent, -1, 'self');
        return { ok: true };
      case 'chat':
        return { ok: true }; // chat is relayed by the room, the simulation does not see it
    }
  }

  step() {
    const s = this.state;
    s.tick++; s.t += DT;
    this.runner(s, this);
    const ar = this.deps.arcade;
    if (ar?.onEvent) for (const ev of s.events) ar.onEvent(s, ev);
    this.pending.push(...s.events);
    s.events = [];
  }

  drainEvents(): GameEvent[] { const e = this.pending; this.pending = []; return e; }
}

/**
 * Stand-in for engine-core's scheduler (PLAN.md 4.2) until it exists: phases, repair/service, capture zones and the
 * V165 end check. It moves nothing (no movement, weapons or AI): enough for the bridge's tests and for classic-rule
 * bookkeeping, not for play. Replace with engine-core's scheduler when phase 4 flow is written.
 */
export const standInRunner: SystemsRunner = (s, m) => {
  if (s.phase === 'ended') { if (s.t >= s.phaseUntil) m.reset(); return; }
  if (s.phase === 'warmup' && s.phaseUntil && s.t >= s.phaseUntil) m.setPhase(s, 'battle', 0);
  for (const e of s.list) if (e.alive) updateRepair(s, e, DT);
  stepZones(s, m.opts.mode, DT);
  const timeUp = s.t >= m.opts.timeLimit + s.rules.warmup;
  if (s.phase !== 'warmup' && (s.teams[0].tickets <= 0 || s.teams[1].tickets <= 0 || timeUp)) {
    const tk = s.teams.map((t) => t.tickets);
    s.result = { winner: tk[0] === tk[1] ? -1 : tk[0] > tk[1] ? 0 : 1, reason: timeUp ? 'time' : 'tickets', tickets: tk };
    m.setPhase(s, 'ended', s.rules.debrief);
  }
};
