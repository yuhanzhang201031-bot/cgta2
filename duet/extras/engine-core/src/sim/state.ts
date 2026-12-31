// The match state container: everything that changes during a match, in one place, so systems share data
// rather than calling each other, and the whole state can be hashed for determinism checks.
import type { MissileSpec, ShellSpec, VehicleDef } from '../content/schema.ts';
import type { Content } from '../content/registry.ts';
import { RngStreams } from '../core/rng.ts';
import { Hasher } from '../core/hash.ts';
import type { TerrainPort } from '../world/terrain.ts';
import type { MovementRegistry } from '../movement/port.ts';
import { Entity, type EntKind } from './entity.ts';
import type { GameEvent, Phase } from './events.ts';
import type { RulesPreset } from '../rules/presets.ts';
import { SpatialGrid } from './grid.ts';

export interface Projectile {
  id: number; shooter: number; team: number;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  shell: ShellSpec; life: number; mul: number; fromShip: boolean;
}

export interface Missile {
  id: number; spec: MissileSpec; shooter: number; team: number;
  x: number; y: number; z: number; dx: number; dy: number; dz: number; speed: number;
  target: number; age: number; hp: number;
  px: number; py: number; pz: number;
  lost: boolean; decoyed: boolean; phase: number;
  tm: number;
  upd?: number; ox?: number; oy?: number; oz?: number;
  run: number; ev?: number; sprint?: boolean;
}

export interface Smoke { x: number; y: number; z: number; r: number; until: number }

export interface StructureRT {
  id: number;
  integrity: number; max: number;
  collapsed: boolean;
  /** owning team for strategic targets (-1 neutral) */
  team: number;
  /** strategic kind and ticket value, when it is an objective */
  strategic?: { kind: string; tickets: number };
  damagers: Map<number, number>;
}

export interface ZoneRT { id: string; name: string; x: number; z: number; r: number; kind: 'land' | 'sea'; owner: number; prog: number; contested: boolean }

export interface DeckSlot { vid: string; loadout: number; custom?: [string, number][] | null; ad?: string[]; skin?: string; look?: string; uses: number }

export interface PlayerRT {
  id: number; name: string; team: number; bot: boolean; connected: boolean;
  ent: Entity | null;
  kills: number; deaths: number; assists: number; caps: number; score: number;
  rp: number;
  deck: DeckSlot[];
  respawnAt: number; disconnectedAt: number;
  skill: number; ping: number;
  /** last input sequence number applied (prediction ack) */
  ack: number;
  /** player has spawned a ground vehicle for free this match */
  freeGroundUsed: boolean;
}

export interface TeamRT { tickets: number; maxTickets: number }

export class SimState {
  readonly content: Content;
  readonly terrain: TerrainPort;
  readonly movement: MovementRegistry;
  readonly rules: RulesPreset;
  readonly rng: RngStreams;
  t = 0;
  tick = 0;
  mode: 'air' | 'ground' | 'naval' | 'combined' = 'combined';
  objective: 'tdm' | 'capture' = 'capture';
  phase: Phase = 'warmup';
  phaseUntil = 0;
  result: { winner: number; reason: string; tickets: number[] } | null = null;
  nextId = 1;
  readonly ents = new Map<number, Entity>();
  /** entities in id order (deterministic iteration) */
  list: Entity[] = [];
  proj: Projectile[] = [];
  miss: Missile[] = [];
  smokes: Smoke[] = [];
  structures: StructureRT[] = [];
  zones: ZoneRT[] = [];
  teams: TeamRT[] = [{ tickets: 0, maxTickets: 0 }, { tickets: 0, maxTickets: 0 }];
  readonly players = new Map<number, PlayerRT>();
  readonly grid = new SpatialGrid();
  /** events of the current tick (drained by the match after every tick) */
  events: GameEvent[] = [];
  /** listeners called synchronously for every event (rule modules) */
  readonly listeners: ((e: GameEvent, s: SimState) => void)[] = [];

  constructor(content: Content, terrain: TerrainPort, movement: MovementRegistry, rules: RulesPreset, seed: number) {
    this.content = content; this.terrain = terrain; this.movement = movement; this.rules = rules;
    this.rng = new RngStreams(seed >>> 0);
  }

  emit(e: GameEvent) { this.events.push(e); for (const l of this.listeners) l(e, this); }

  /** Create an entity (no rules applied: spawning goes through rules/spawn.ts). */
  addEntity(def: VehicleDef, kind: EntKind, team: number, owner: number, x: number, y: number, z: number, heading: number): Entity {
    const model = this.movement.forDef(def, def.cls === 'jet' ? 'air' : def.cls === 'tank' || def.cls === 'atgm' || def.cls === 'laser' ? 'ground' : 'naval');
    const e = new Entity(this.nextId++, def, kind, team, owner, model, x, y, z, heading);
    e.spawnT = this.t;
    this.ents.set(e.id, e);
    this.list.push(e);
    return e;
  }

  removeEntity(e: Entity) {
    if (!this.ents.delete(e.id)) return;
    this.list = this.list.filter((x) => x !== e);
    this.emit({ k: 'despawn', e: e.id });
    const p = this.players.get(e.owner);
    if (p && p.ent === e) p.ent = null;
  }

  get(id: number) { return this.ents.get(id); }
  rnd(stream: string) { return this.rng.get(stream); }

  /** Hash of the whole simulation state (entities, munitions, rules state, random streams). */
  hash(): number {
    const h = new Hasher();
    h.num(this.t).int(this.tick).str(this.phase).int(this.nextId);
    for (const e of this.list) {
      const b = e.body;
      h.int(e.id).bool(e.alive).num(b.p.x).num(b.p.y).num(b.p.z).num(b.q.x).num(b.q.y).num(b.q.z).num(b.q.w).num(b.speed).num(e.hp).num(e.aim.ty).num(e.aim.tp);
      for (const w of e.wpn) h.num(w.ammo).num(w.nextFire);
      for (const k of Object.keys(e.mods).sort()) h.num(e.mods[k]);
    }
    for (const p of this.proj) h.int(p.id).num(p.x).num(p.y).num(p.z);
    for (const m of this.miss) h.int(m.id).num(m.x).num(m.y).num(m.z).num(m.hp);
    for (const t of this.teams) h.num(t.tickets);
    for (const z of this.zones) h.num(z.prog).int(z.owner);
    for (const s of this.structures) h.num(s.integrity);
    for (const p of [...this.players.values()].sort((a, b) => a.id - b.id)) h.int(p.id).num(p.score).num(p.rp).int(p.kills);
    for (const r of this.rng.states()) h.int(r);
    return h.value;
  }
}
