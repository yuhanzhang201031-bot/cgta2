// V165 glue for the post-stall flight model: builds a flight profile from a VehicleDef (so straight-line speeds match
// the existing model), steps a PhysState with it, and hands ground roll, landing and crash rules back to the shared
// code in physics.ts (airContact / stepAir). Flies the player's aircraft in flight practice and in battles (client
// side), and the bots' aircraft on the server (match.ts stepBot).
import { FULL_MODS, INDUCED, airContact, dragMul, propulsion, thrustAcc, type Input, type Mods, type PhysState } from '../physics';
import type { VehicleDef } from '../vehicles';
import type { World } from '../world';
import { FlightBody, type FlightInput } from './body';
import { LOADS, type GameAero, type LoadName } from './profile';
import { ManeuverWatch } from './maneuvers';
import { approach, clamp, eulerYXZ, len, qfromAxisAngle, qmul, rotate } from './vec';

/** The game numbers a profile is built from, read through the same functions stepAir uses. */
export function gameAeroFor(def: VehicleDef): GameAero {
  return {
    id: def.flightData ?? def.id, stall: def.stall ?? 50, pitchRate: def.pitchRate ?? 0.5, rollRate: def.rollRate ?? 3, yawRate: def.yawRate ?? 0.3,
    gmax: def.gmax ?? 9, length: def.size, inducedK: INDUCED * (def.induced ?? 1), tvc: def.tvc, mach: def.mach,
    thrust: (thr, ab, sigma, M) => thrustAcc(def, thr, ab, sigma, M),
    parasite: (sigma, v, M) => propulsion(def).K * sigma * v * v * dragMul(def, M),
  };
}

export const LOAD_ORDER: LoadName[] = ['clean', 'light', 'half', 'full'];
const WORLD_Y = { x: 0, y: 1, z: 0 };

/** One aircraft flown by the post-stall model. */
const CALM = 1, CALM_TIME = 0.8;
export class PhysicsFlight {
  readonly body: FlightBody;
  readonly watch = new ManeuverWatch();
  pst = false;
  private owner: PhysState | null = null;
  private active = false;
  private lastSpeed = 0;
  private hold = 0;
  constructor(readonly def: VehicleDef, public load: LoadName = 'clean') {
    this.body = new FlightBody(gameAeroFor(def), LOADS[load]);
  }
  setLoad(load: LoadName) { this.load = load; this.body.setLoad(LOADS[load]); }
  get out() { return this.body.out; }
  get profile() { return this.body.p; }

  /** Whether this model should fly the next step (otherwise stepAir: taxi, slow ground roll). */
  owns(s: PhysState, inp: Pick<Input, 'pitch'>): boolean {
    if (s.crashed) return false;
    if (!s.onGround) return true;
    const st = this.def.stall ?? 50;
    // rotation for take-off and the nose-high roll after touchdown belong to this model; the classic model takes
    // over once the nose wheel is down and the aircraft is slow
    return s.speed > st * 0.9 && (inp.pitch > 0.05 || s.pitch > 0.015);
  }

  /** Pitch rate averaged over the last second or so: a steady pull, as opposed to the nose hunting around the aim point. */
  private steady = 0;
  /**
   * The mouse-aim instructor (airAutopilot) steers on the angle alone, and this model answers with a lag, so the nose
   * kept nodding a degree or two around the aim point, most visibly right after take-off. Oppose the nodding; a
   * steady turn or loop keeps its full rate.
   */
  calm(inp: Pick<Input, 'pitch'>, dt: number, gain = CALM, tau = CALM_TIME) {
    if (!this.active) { this.steady = 0; return; }
    const q = this.body.w.y;
    this.steady += (q - this.steady) * (1 - Math.exp(-dt / tau));
    inp.pitch = clamp(inp.pitch - gain * (q - this.steady), -1, 1);
  }

  /** Forget the state (checkpoint reset, aircraft change). */
  release() { this.active = false; this.owner = null; this.watch.reset(); }

  step(s: PhysState, inp: Input, dt: number, world: World, mods: Mods = FULL_MODS) {
    if (s.crashed || !(dt > 0)) return;
    const b = this.body, def = this.def;
    if (this.owner !== s || !this.active) {
      // hand-over from stepAir (or a fresh checkpoint): its velocity is along the nose plus a sink term
      const f = rotate(s.q, { x: 0, y: 0, z: 1 });
      const vs = Math.hypot(s.vx, s.vy, s.vz);
      const vel = Math.abs(vs - s.speed) < 0.5 && vs > 0.1 ? { x: s.vx, y: s.vy, z: s.vz } : { x: f.x * s.speed, y: f.y * s.speed - s.sink, z: f.z * s.speed };
      b.reset({ x: s.x, y: s.y, z: s.z }, s.q, vel, s.thr);
      this.owner = s; this.active = true; this.hold = s.onGround ? 0 : 1;
      this.watch.reset();
    } else {
      // the host may have moved the aircraft between steps (deck arrest, runway drag): follow it
      b.pos.x = s.x; b.pos.y = s.y; b.pos.z = s.z;
      b.q.x = s.q.x; b.q.y = s.q.y; b.q.z = s.q.z; b.q.w = s.q.w;
      const V = len(b.vel);
      if (Math.abs(s.speed - this.lastSpeed) > 1e-6 && V > 1e-3) { const k = Math.max(0, s.speed) / V; b.vel.x *= k; b.vel.y *= k; b.vel.z *= k; }
    }
    const fi: FlightInput = { pitch: inp.pitch, roll: inp.roll, yaw: inp.yaw, throttle: inp.throttle, ab: inp.ab, brake: inp.brake, pst: this.pst };
    const x0 = s.x, y0 = s.y, z0 = s.z;
    this.hold = Math.max(0, this.hold - dt / 0.9);
    const o = b.step(fi, dt, { onGround: s.onGround, gear: s.gear, engine: mods.engine, control: mods.control, holdPath: this.hold * this.hold });
    if (s.onGround) {
      // nose-wheel steering, as in stepAir
      const yr = clamp(inp.yaw + inp.roll * 0.6 + inp.steer, -1, 1) * 0.45 * clamp(len(b.vel) / 8, 0, 1);
      const r = qfromAxisAngle(WORLD_Y, -yr * dt);
      qmul(r, b.q, b.q);
      const v = rotate(r, b.vel); b.vel.x = v.x; b.vel.y = v.y; b.vel.z = v.z;
    }
    // write back
    s.x = b.pos.x; s.y = b.pos.y; s.z = b.pos.z;
    s.q.set(b.q.x, b.q.y, b.q.z, b.q.w);
    s.vx = b.vel.x; s.vy = b.vel.y; s.vz = b.vel.z;
    s.speed = len(b.vel); s.mach = o.mach; s.thr = b.thr; s.ab = b.ab; s.brk = inp.brake;
    const f = rotate(b.q, { x: 0, y: 0, z: 1 });
    s.sink = f.y * s.speed - s.vy;
    // control-surface pose for the art follows the FCS, not the raw stick
    s.cp = approach(s.cp, clamp(o.elev, -1, 1), dt * 6); s.cr = approach(s.cr, clamp(o.ail, -1, 1), dt * 6); s.cy = approach(s.cy, clamp(o.rud, -1, 1), dt * 6);
    // real nozzle angles for the art (vectoring jets only; zero on the rest)
    s.nzp = o.nozP; s.nzy = o.nozY;
    const e = eulerYXZ(b.q); s.yaw = e.yaw; s.pitch = e.pitch; s.roll = e.roll;
    airContact(s, def, world, dt, x0, y0, z0);
    if (s.onGround) {
      // wheels carry the weight: no sink through the ground, roll levelled by airContact
      b.vel.y = Math.max(0, Math.min(b.vel.y, s.vy));
      s.vy = b.vel.y;
      b.q.x = s.q.x; b.q.y = s.q.y; b.q.z = s.q.z; b.q.w = s.q.w;
      const k = len(b.vel) > 1e-3 ? s.speed / Math.max(1e-3, len(b.vel)) : 0;
      if (k < 1) { b.vel.x *= k; b.vel.z *= k; }
    }
    this.lastSpeed = s.speed;
    if (!s.onGround) this.watch.update(o, { pitch: b.w.y, yaw: b.w.z }, s.y, dt, b.p.aStall);
    if (s.crashed) this.active = false;
  }

  /** Hand the state back to stepAir (e.g. classic model chosen mid-flight): velocity along the nose. */
  toClassic(s: PhysState) {
    this.active = false;
    s.nzp = undefined; s.nzy = undefined;
    const f = rotate(s.q, { x: 0, y: 0, z: 1 });
    s.speed = Math.max(0, s.vx * f.x + s.vy * f.y + s.vz * f.z);
    s.sink = Math.max(0, f.y * s.speed - s.vy);
  }
}

