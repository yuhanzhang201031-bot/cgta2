// Server-side entity record (also used by the offline in-browser server).
import type { Engines } from './engineOut';
import { Quaternion, Vector3 } from 'three';
import { Input, Mods, PhysState, newInput, newState } from './physics';
import { AD_SYSTEMS } from './naval';
import { MissileSpec, ShellSpec, Slot, VehicleDef, isAir, isNaval, weaponsFor } from './vehicles';
import { Item, customWeapons, itemsCode } from './armory';
import { LandRepair } from './landRepair';

export type EntKind = 'veh' | 'drone' | 'site';

export interface WeaponRT {
  slot: Slot;
  ammo: number;         // total remaining
  ready: number;        // ready rounds (missile launchers with magazines)
  nextFire: number;     // time when next shot allowed
  reloadUntil: number;  // magazine reload completion time
  acc: number;          // auto-fire accumulator
  shell: number;        // selected shell index
  mountNext: number[];  // per-turret next fire (batteries)
  held: boolean; wasHeld: boolean;
  mt: MountRT[];        // air-defence mounts
  blkT: number;         // last "cannot fire" notice
  rip?: { n: number; at: number; tgt: number }; // missile salvo still rippling out
}

/** Runtime state of one air-defence mount (gun, launcher or laser turret). */
export interface MountRT { yaw: number; heat: number; over: boolean; mag: number; reloadUntil: number; power: number; tgt: number; nextShot: number; dwell: number; firing: boolean; tx: number; ty: number; tz: number; manual: boolean }

export interface LaserRT { heat: number; power: number; overheated: boolean; firing: boolean; target: number; tx: number; ty: number; tz: number; onTarget: number }

export class Ent {
  id: number;
  def: VehicleDef;
  kind: EntKind;
  team: number;
  owner: number; // player id; -1 for AI-owned non-player entities
  s: PhysState;
  inp: Input = newInput();
  hp: number; maxHp: number;
  alive = true;
  mods: Record<string, number> = {};
  /** cosmetic paint scheme id (validated against the vehicle's skin list); never read by the simulation */
  skin = 'factory';
  /** offline appearance id (an airframe flown on the shared F-16C slot), or '' */
  look = '';
  crew = 0; maxCrew = 0;
  comp: number[] = [];   // ship compartments hp
  flood: number[] = [];  // ship flooding 0..1
  breach: number[] = []; // flooding rate per compartment
  fire = 0;              // seconds of burning remaining
  wpn: WeaponRT[] = [];
  loadout = 0;
  /** aircraft: custom armory loadout (store id, count) replacing the factory preset, or null */
  custom: Item[] | null = null;
  /** carrying a nuclear weapon not yet released (losing the aircraft then costs the team dearly) */
  nukeAboard = false;
  /** AI airfield-strike aircraft (local air matches) */
  striker = false;
  private customSlots: Slot[] | null = null;
  ad: string[] = [];     // ship air-defence loadout (system id per slot)
  adAuto = true;         // automatic defensive fire
  adPri = 0;             // 0 automatic, 1 missiles first, 2 aircraft first
  adSat = 1;             // fire-control saturation: 1 with one inbound strike missile, lower with many at once
  spawnTime = 0;
  protectUntil = 0;
  lockTarget = -1; lockProgress = 0;
  rwr = 0; mws = 0; laserWarn = 0; tws = 0;  // warning timers (radar lock, missile, laser, torpedo)
  adFire: number[] = [];  // air-defence mounts firing this tick: [slot, mount, x, y, z]...
  laser: LaserRT | null = null;
  lastDamager = -1; lastDamageTime = 0;
  damagers = new Map<number, number>();
  repairUntil = 0; repairCooldown = 0; repairing = false;
  serviceProgress = 0;
  /** aircraft: ground-crew repair after landing (landRepair.ts) */
  landRepair = new LandRepair();
  flares = 0; smoke = 0;
  smokeUntil = 0;
  gunFiring = 0;   // bitmask of auto/gun slots firing this tick
  autoTarget: [number, number, number] | null = null;
  lastState = 0;   // server time of last client state
  stuck = 0;
  /** aircraft: how often the engines were hit, and their state where engines can stop (engineOut.ts; null elsewhere) */
  engineHits = 0; eng: Engines | null = null;
  brain: any = null;
  /** Post-stall flight model for a bot-flown aircraft (src/shared/flight/v165.ts), made on its first air step. */
  flight: any = null;
  netFlags = 0;
  destroyedAt = 0;
  constructor(id: number, def: VehicleDef, kind: EntKind, team: number, owner: number, x: number, y: number, z: number, heading: number, loadout = 0, ad: string[] = []) {
    this.id = id; this.def = def; this.kind = kind; this.team = team; this.owner = owner; this.loadout = loadout; this.ad = ad;
    this.s = newState(def, x, y, z, heading);
    this.hp = this.maxHp = def.hp;
    this.rearm(true);
    this.resetModules();
  }
  get weapons(): Slot[] {
    if (this.custom) return (this.customSlots ??= customWeapons(this.def, this.custom));
    return weaponsFor(this.def, this.loadout, this.ad);
  }
  /** Use a custom (already validated) aircraft loadout and load it. */
  setCustom(items: Item[] | null) { this.custom = items; this.customSlots = null; this.rearm(true); }
  /**
   * Aircraft stores still on the pylons, for the 3D model of every client: 'id:hung:visible,...'.
   * A store leaves its pylon once the rounds it stands for have been launched; rearming fills the pylons again.
   */
  storeCode(): string | 0 {
    if (!isAir(this.def.cls) || this.kind !== 'veh') return 0;
    let out = '';
    for (const w of this.wpn) {
      const sl = w.slot;
      if ((sl.kind !== 'missile' && sl.kind !== 'bomb') || !sl.stores) continue;
      const v = Math.max(0, Math.min(sl.stores, Math.ceil((w.ammo / Math.max(1, sl.count)) * sl.stores - 1e-6)));
      out += (out ? ',' : '') + `${sl.missile.id}:${sl.stores}:${v}`;
    }
    return out || 0;
  }
  /** Custom loadout as a network code ('' for a factory preset, '-' for an empty custom loadout). */
  get customCode() { return this.custom ? itemsCode(this.custom) || '-' : ''; }
  resetModules() {
    const c = this.def.cls;
    this.mods = c === 'jet' ? { engine: 1, control: 1, wing: 1 } : isNaval(c) ? { engine: 1, turret: 1, radar: 1 } : { engine: 1, tracks: 1, turret: 1, gun: 1, ammo: 1, launcher: 1 };
    this.crew = this.maxCrew = this.def.crew ?? 1;
    if (isNaval(c)) {
      this.comp = [this.maxHp * 0.3, this.maxHp * 0.4, this.maxHp * 0.3];
      this.flood = [0, 0, 0]; this.breach = [0, 0, 0];
    }
    this.fire = 0;
  }
  rearm(full: boolean) {
    const old = this.wpn;
    this.wpn = this.weapons.map((slot, i) => {
      const o = old[i];
      let ammo = 0, ready = 0;
      if (slot.kind === 'gun' || slot.kind === 'cannon') ammo = slot.ammo;
      else if (slot.kind === 'missile') { ammo = slot.count; ready = slot.ready ?? slot.count; }
      else if (slot.kind === 'bomb') ammo = slot.count;
      else if (slot.kind === 'battery') ammo = 1e9;
      else if (slot.kind === 'laser') ammo = 1e9;
      else if (slot.kind === 'torpedo') { ammo = slot.count; ready = Math.min(slot.ready, slot.count); }
      let mt: MountRT[] = [];
      if (slot.kind === 'ad') {
        const sys = AD_SYSTEMS[slot.sys];
        const per = sys.type === 'gun' ? (sys.mag ?? 0) : sys.type === 'missile' ? (sys.cells ?? 0) : 0;
        ammo = sys.type === 'gun' ? per * (1 + (sys.reserve ?? 0)) * slot.mounts.length : sys.type === 'missile' ? per * slot.mounts.length : 1e9;
        mt = slot.mounts.map((m, k) => ({ yaw: o?.mt?.[k]?.yaw ?? m.facing, heat: 0, over: false, mag: per, reloadUntil: 0, power: 1, tgt: -1, nextShot: 0, dwell: 0, firing: false, tx: 0, ty: 0, tz: 0, manual: false }));
      }
      if (!full && o) { ammo = Math.max(o.ammo, ammo); }
      return { slot, ammo, ready: ready || ammo, nextFire: 0, reloadUntil: 0, acc: 0, shell: o?.shell ?? 0, mountNext: slot.kind === 'battery' ? slot.turrets.map(() => 0) : [], held: false, wasHeld: false, mt, blkT: 0 };
    });
    this.flares = this.def.flares ?? 0;
    this.smoke = this.def.smoke ?? 0;
    const ls = this.weapons.find((w) => w.kind === 'laser');
    this.laser = ls ? { heat: 0, power: 1, overheated: false, firing: false, target: -1, tx: 0, ty: 0, tz: 0, onTarget: 0 } : null;
  }
  physMods(): Mods {
    const m = this.mods;
    const avgFlood = this.flood.length ? (this.flood[0] + this.flood[1] + this.flood[2]) / 3 : 0;
    return {
      engine: this.eng ? this.eng.thrust : m.engine === undefined ? 1 : m.engine <= 0 ? (this.def.cls === 'jet' ? 0.15 : 0) : 0.5 + 0.5 * m.engine,
      tracks: m.tracks ?? 1,
      turret: m.turret === undefined ? 1 : m.turret <= 0 ? 0.25 : 1,
      control: m.control === undefined ? 1 : (m.control <= 0 ? 0.45 : 0.75 + 0.25 * m.control) * (m.wing !== undefined && m.wing <= 0 ? 0.6 : 1),
      flood: avgFlood,
    };
  }
  pos(out = new Vector3()) { return out.set(this.s.x, this.s.y, this.s.z); }
  vel(out = new Vector3()) { return out.set(this.s.vx, this.s.vy, this.s.vz); }
  get radius() { return this.def.cls === 'jet' ? this.def.size * 0.6 : this.def.size * 0.6; }
  get q(): Quaternion { return this.s.q; }
}

export interface Projectile {
  id: number; shooter: number; team: number;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  shell: ShellSpec; life: number; mul: number; fromShip: boolean;
}

export interface Missile {
  separation?: {x:number;y:number;z:number};
  id: number; spec: MissileSpec; shooter: number; team: number;
  x: number; y: number; z: number; dx: number; dy: number; dz: number; speed: number;
  target: number; age: number; hp: number;
  px: number; py: number; pz: number; // designated point (gbu / saclos fallback)
  lost: boolean; decoyed: boolean; phase: number;
  tm: number;      // interceptor: id of the missile it is chasing (-1 for none)
  /** tick of its last update and its position before that update (used by interceptor fuses) */
  upd?: number; ox?: number; oy?: number; oz?: number;
  run: number;     // torpedo: distance travelled
  ev?: number;     // strike missile: current evasive-manoeuvre strength 0..1 (terminal weave)
  sprint?: boolean; // strike missile: terminal sprint started
  /** soft kill (softKill.ts): the smoke cloud already rolled against it, a bot defender's reaction distance, and the false target it flies to */
  smk?: number; smkAt?: number; bait?: [number, number, number];
}
