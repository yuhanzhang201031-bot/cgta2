// Movement port: the one interface every movement model implements (the new flight model plugs in here).
// The server steps bots and players with it; the client predicts its own vehicle with the very same model.
// Models must be deterministic: no clocks, no Math.random, only what is passed in.
import { v3, quat, type Quat, type Vec3 } from '../core/math.ts';
import type { VehicleDef } from '../content/schema.ts';
import type { TerrainPort } from '../world/terrain.ts';

/** Physical state shared by every vehicle. */
export interface Body {
  p: Vec3;            // position (m)
  v: Vec3;            // velocity (m/s, world)
  q: Quat;            // orientation (+Z nose, +Y up)
  w: Vec3;            // angular velocity (rad/s, body axes: x pitch, y yaw, z roll); models that do not track it leave 0
  /** signed speed along the heading (m/s): air = airspeed, ground/naval negative when reversing */
  speed: number;
  yaw: number; pitch: number; roll: number;
  onGround: boolean;
  crashed: boolean;
}

/** What the pilot or driver asks for (all axes -1..1 unless noted). */
export interface Controls {
  throttle: number;   // air 0..1, ground -1..1, naval -0.4..1
  steer: number; pitch: number; roll: number; yaw: number;
  ab: boolean; brake: boolean;
  /** desired landing-gear state (aircraft) */
  gear: boolean;
  /** flaps 0..1 (reserved for models that use them) */
  flaps: number;
  /** aim point in world space (turrets, guns, seekers) */
  ax: number; ay: number; az: number;
}
export const newControls = (): Controls => ({ throttle: 0, steer: 0, pitch: 0, roll: 0, yaw: 0, ab: false, brake: false, gear: true, flaps: 0, ax: 0, ay: 0, az: 0 });

/** Visible results of the controls, for snapshots, animation, sound and the cockpit. Written by the model. */
export interface Drive {
  thr: number; ab: boolean; gear: boolean; brk: boolean;
  /** control-surface positions (-1..1) */
  cp: number; cr: number; cy: number;
  /** thrust-vector nozzle deflection (rad), when the model has one */
  nozP?: number; nozY?: number;
}
export const newDrive = (): Drive => ({ thr: 0, ab: false, gear: true, brk: false, cp: 0, cr: 0, cy: 0 });

/** Damage effects on mobility, from modules (1 healthy). */
export interface MobilityMods { engine: number; tracks: number; turret: number; control: number; flood: number }
export const FULL_MODS: MobilityMods = { engine: 1, tracks: 1, turret: 1, control: 1, flood: 0 };

export interface MoveCtx { terrain: TerrainPort; dt: number; t: number; mods: MobilityMods }

/** Instrument data a model can provide (HUD and cockpit panels read it). */
export interface Telemetry { mach?: number; g?: number; aoa?: number; beta?: number; tas?: number; ias?: number; vs?: number; agl?: number; fuel?: number; rpm?: number[] }

/** Performance limits used by the server to check reported states and by AI to plan. */
export interface Envelope { maxSpeed: number; maxAccel: number; maxTurnRate: number; maxClimb: number }

export interface MovementModel<S = any> {
  readonly id: string;
  /** private model state for a new vehicle placed at `body` */
  create(def: VehicleDef, body: Body): S;
  step(body: Body, st: S, c: Controls, drive: Drive, def: VehicleDef, ctx: MoveCtx): void;
  /** put the vehicle at rest at its position (spawn, correction) */
  settle?(body: Body, st: S, def: VehicleDef, terrain: TerrainPort): void;
  telemetry?(body: Body, st: S, def: VehicleDef): Telemetry;
  envelope(def: VehicleDef): Envelope;
  /** copy model state (client prediction rewinds) */
  clone(st: S): S;
}

export function newBody(x: number, y: number, z: number, heading: number): Body {
  const q = quat();
  const h = heading / 2;
  q.y = Math.sin(h); q.w = Math.cos(h);
  return { p: v3(x, y, z), v: v3(), q, w: v3(), speed: 0, yaw: heading, pitch: 0, roll: 0, onGround: false, crashed: false };
}
export function cloneBody(b: Body): Body {
  return { p: { ...b.p }, v: { ...b.v }, q: { ...b.q }, w: { ...b.w }, speed: b.speed, yaw: b.yaw, pitch: b.pitch, roll: b.roll, onGround: b.onGround, crashed: b.crashed };
}

/** Model per vehicle: def.movement wins, then the domain default ('air', 'ground', 'naval'). */
export class MovementRegistry {
  private models = new Map<string, MovementModel>();
  register(key: string, m: MovementModel) { this.models.set(key, m); return this; }
  get(key: string) { return this.models.get(key); }
  forDef(def: VehicleDef, domain: string): MovementModel {
    const m = (def.movement && this.models.get(def.movement)) || this.models.get(domain);
    if (!m) throw new Error('no movement model for ' + def.id + ' (' + domain + ')');
    return m;
  }
}
