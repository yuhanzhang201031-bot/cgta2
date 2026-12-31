// Simulation entities. One record per vehicle, drone or fixed site, grouped into small parts so every system
// reads and writes only its own part: body/model (movement), aim (turrets), health (damage), weapons, sensors,
// service (repair), brain (AI). Field meanings and defaults follow V165 entity.ts where they existed.
import type { Item, Slot, VehicleDef } from '../content/schema.ts';
import { domainOf, type Domain } from '../content/schema.ts';
import { newBody, newControls, newDrive, type Body, type Controls, type Drive, type MobilityMods, type MovementModel } from '../movement/port.ts';

export type EntKind = 'veh' | 'drone' | 'site';

export interface MountRT { yaw: number; heat: number; over: boolean; mag: number; reloadUntil: number; power: number; tgt: number; nextShot: number; dwell: number; firing: boolean; tx: number; ty: number; tz: number }

export interface WeaponRT {
  slot: Slot;
  ammo: number; ready: number;
  nextFire: number; reloadUntil: number;
  acc: number; shell: number;
  mountNext: number[];
  held: boolean; wasHeld: boolean;
  mt: MountRT[];
  blkT: number;
  rip?: { n: number; at: number; tgt: number };
}

export interface LaserRT { heat: number; power: number; overheated: boolean; firing: boolean; target: number; tx: number; ty: number; tz: number; onTarget: number }

/** Turret, gun and ship-mount laying (combat/aiming.ts). */
export interface AimState {
  /** tank turret yaw relative to the hull and gun elevation relative to the hull */
  ty: number; tp: number;
  /** ship batteries: per slot, per mount yaw relative to the hull and elevation */
  mounts: number[][]; mountsP: number[][];
  /** shell selected per slot (ship batteries lay for its ballistics) */
  shellSel: number[];
  /** gun direction in the world before this tick's hull motion (stabiliser) */
  gw: { x: number; y: number; z: number };
}

export interface RepairState {
  /** active repair job, or null */
  job: { kind: 'land' | 'field' | 'damageControl'; grade: 'minor' | 'medium' | 'major'; start: number; total: number } | null;
  /** a stop away from an own airfield was already reported (landing repair hint) */
  hinted: boolean;
  cooldown: number;
  /** service circle progress 0..1 */
  service: number;
  /** minor landing repair: crew still around until (looks only) */
  crewUntil: number;
}

export class Entity {
  readonly id: number;
  readonly def: VehicleDef;
  readonly kind: EntKind;
  readonly domain: Domain;
  team: number;
  /** player id, or -1 for drones and sites */
  owner: number;
  alive = true;
  spawnT = 0; destroyedT = 0;
  /** deck slot of the owner that spawned it (-1 for AI-only entities) */
  deckSlot = -1;

  // movement
  body: Body;
  model: MovementModel;
  mv: unknown;
  ctl: Controls = newControls();
  drive: Drive = newDrive();
  aim: AimState;

  // health
  hp: number; maxHp: number;
  mods: Record<string, number> = {};
  crew = 1; maxCrew = 1;
  comp: number[] = []; flood: number[] = []; breach: number[] = [];
  fire = 0;
  protectUntil = 0;
  lastDamager = -1; lastDamageT = -99;
  damagers = new Map<number, number>();

  // weapons
  loadout = 0;
  custom: Item[] | null = null;
  ad: string[] = [];
  skin = 'factory';
  slots: Slot[] = [];
  wpn: WeaponRT[] = [];
  flares = 0; smoke = 0; smokeUntil = 0;
  laser: LaserRT | null = null;
  adAuto = true; adPri = 0; adSat = 1;
  adFire: number[] = [];
  gunFiring = 0;
  autoTarget: [number, number, number] | null = null;
  /** trigger bits per weapon slot and selected slot, for this tick */
  trig = 0; ws = 1;
  lock = { target: -1, progress: 0 };
  /** warning timers: radar lock, missile, laser, torpedo */
  warn = { rwr: 0, mws: 0, laser: 0, torp: 0 };
  /** fired recently (seconds left): raises visibility */
  muzzleT = 0;

  // service
  rep: RepairState = { job: null, cooldown: 0, service: 0, crewUntil: 0, hinted: false };
  oob = 0;

  // sensing: per team, last time it was seen and by whom
  seenT = [-99, -99];
  seenBy = [-1, -1];

  /** AI brain (ai/), opaque to everything else */
  brain: any = null;

  constructor(id: number, def: VehicleDef, kind: EntKind, team: number, owner: number, model: MovementModel, x: number, y: number, z: number, heading: number) {
    this.id = id; this.def = def; this.kind = kind; this.team = team; this.owner = owner;
    this.domain = domainOf(def.cls);
    this.model = model;
    this.body = newBody(x, y, z, heading);
    this.mv = model.create(def, this.body);
    this.hp = this.maxHp = def.hp;
    this.aim = { ty: 0, tp: 0, mounts: [], mountsP: [], shellSel: [], gw: { x: 0, y: 0, z: 1 } };
    this.ctl.ax = x + Math.sin(heading) * 1000; this.ctl.ay = y; this.ctl.az = z + Math.cos(heading) * 1000;
    this.resetModules();
  }

  get isAir() { return this.domain === 'air'; }
  get isGround() { return this.domain === 'ground'; }
  get isNaval() { return this.domain === 'naval'; }

  resetModules() {
    const c = this.def.cls;
    this.mods = c === 'jet' ? { engine: 1, control: 1, wing: 1 } : this.domain === 'naval' ? { engine: 1, turret: 1, radar: 1 } : { engine: 1, tracks: 1, turret: 1, gun: 1, ammo: 1, launcher: 1 };
    this.crew = this.maxCrew = this.def.crew ?? 1;
    if (this.domain === 'naval') { this.comp = [this.maxHp * 0.3, this.maxHp * 0.4, this.maxHp * 0.3]; this.flood = [0, 0, 0]; this.breach = [0, 0, 0]; }
    this.fire = 0;
  }

  /** Mobility effects of module damage (V165 Ent.physMods). */
  mobility(out: MobilityMods): MobilityMods {
    const m = this.mods;
    const avgFlood = this.flood.length ? (this.flood[0] + this.flood[1] + this.flood[2]) / 3 : 0;
    out.engine = m.engine === undefined ? 1 : m.engine <= 0 ? (this.def.cls === 'jet' ? 0.15 : 0) : 0.5 + 0.5 * m.engine;
    out.tracks = m.tracks ?? 1;
    out.turret = m.turret === undefined ? 1 : m.turret <= 0 ? 0.25 : 1;
    out.control = m.control === undefined ? 1 : (m.control <= 0 ? 0.45 : 0.75 + 0.25 * m.control) * (m.wing !== undefined && m.wing <= 0 ? 0.6 : 1);
    out.flood = avgFlood;
    return out;
  }

  /** Aircraft stores still on the pylons: 'id:hung:visible,...' (V165 storeCode). */
  storeCode(): string {
    if (this.domain !== 'air' || this.kind !== 'veh') return '';
    let out = '';
    for (const w of this.wpn) {
      const sl = w.slot;
      if ((sl.kind !== 'missile' && sl.kind !== 'bomb') || !sl.stores) continue;
      const v = Math.max(0, Math.min(sl.stores, Math.ceil((w.ammo / Math.max(1, sl.count)) * sl.stores - 1e-6)));
      out += (out ? ',' : '') + `${sl.missile.id}:${sl.stores}:${v}`;
    }
    return out;
  }

  get radius() { return this.def.size * 0.6; }
}
