// Reference aircraft model: V165 stepAir ported line for line onto the movement port (same behaviour, same
// numbers). It flies with speed along the nose plus a stall sink, as V165 does; the new flight model
// (flight-model/, separate task) replaces it by registering another MovementModel for 'air'.
import { approach, clamp, forwardOf, qfromEulerYXZ, qnorm, qrotLocal, qtoEulerYXZ, vset, type Euler, type Vec3 } from '../core/math.ts';
import type { VehicleDef } from '../content/schema.ts';
import { OPEN_GROUND, PAVED, type TerrainPort } from '../world/terrain.ts';
import { AIR_BRAKE, atmosphere, dragMul, inducedAcc, propulsion, thrustAcc } from './airperf.ts';
import type { Body, Controls, Drive, Envelope, MoveCtx, MovementModel, Telemetry } from './port.ts';

export const GEAR_H = 1.9;
export const gearHeight = (def: VehicleDef) => def.gearH ?? GEAR_H;
export const AIR_CEILING = 6000;
const SWEEP_STEP = 3;

export interface AirState { thr: number; sink: number; mach: number; n: number }

const _f: Vec3 = { x: 0, y: 0, z: 0 }, _e: Euler = { x: 0, y: 0, z: 0 };

/** height above the water at which the airframe's lowest point touches it (V165 seaFootprint) */
export function seaFootprint(def: VehicleDef, q: { x: number; y: number; z: number; w: number }) {
  const upNose = Math.abs(2 * (q.y * q.z - q.w * q.x)), upSide = Math.abs(2 * (q.x * q.y + q.w * q.z));
  return 2.85 + Math.max(gearHeight(def), def.size * (0.54 * upNose + 0.35 * upSide));
}
const touchesSea = (t: TerrainPort, x: number, y: number, z: number, clear: number) => y <= clear && t.groundAt(x, z, y) <= 0;
/** a jet that reaches the water is lost (V165 stopAtSea) */
export function stopAtSea(t: TerrainPort, b: Body, def: VehicleDef, st?: AirState): boolean {
  const clear = seaFootprint(def, b.q);
  if (!touchesSea(t, b.p.x, b.p.y, b.p.z, clear)) return false;
  b.p.y = clear; b.speed = 0; vset(b.v, 0, 0, 0); if (st) st.sink = 0; b.onGround = false; b.crashed = true;
  return true;
}

export const legacyAir: MovementModel<AirState> = {
  id: 'air.legacy',
  create: () => ({ thr: 0, sink: 0, mach: 0, n: 1 }),
  clone: (s) => ({ ...s }),
  envelope(def): Envelope {
    const top = Math.max(def.abSpeed ?? def.maxSpeed, def.maxSpeed);
    return { maxSpeed: top * 1.15 + 20, maxAccel: 9.81 * (propulsion(def).wet * 2 + 3), maxTurnRate: Math.max(def.pitchRate ?? 0.5, def.rollRate ?? 3) * 1.5, maxClimb: top };
  },
  telemetry(b, s): Telemetry { return { mach: s.mach, g: s.n, tas: b.speed, vs: b.v.y }; },
  settle(b, _s, def, t) { if (b.onGround) b.p.y = t.groundAt(b.p.x, b.p.z, b.p.y + 2) + gearHeight(def); },
  step(b: Body, s: AirState, inp: Controls, d: Drive, def: VehicleDef, ctx: MoveCtx) {
    const world = ctx.terrain, dt = ctx.dt, mods = ctx.mods;
    if (b.crashed || stopAtSea(world, b, def, s)) return;
    const GH = gearHeight(def), stall = def.stall ?? 50, spd = b.speed;
    if (!b.onGround) d.gear = inp.gear;
    const { a: sound, sigma } = atmosphere(b.p.y);
    const M = spd / sound;
    let eff = clamp((spd - stall * 0.45) / (stall * 1.0), 0.12, 1);
    eff *= 1 - 0.28 * clamp((M - 0.9) / 0.5, 0, 1);
    if (def.tvc) eff = Math.max(eff, 0.55 * s.thr);
    eff *= mods.control;
    d.ab = inp.ab && mods.engine > 0.3;
    d.brk = inp.brake;
    s.thr = approach(s.thr, clamp(inp.throttle, 0, 1), dt * 0.8);
    d.thr = s.thr;
    let pr = inp.pitch * (def.pitchRate ?? 0.5) * eff;
    let rr = inp.roll * (def.rollRate ?? 3) * eff * (0.6 + 0.4 * mods.control);
    let yr = inp.yaw * (def.yawRate ?? 0.3) * eff;
    const gmax = def.gmax ?? 9;
    if (!b.onGround && spd > 1) {
      const nAvail = Math.min(gmax, Math.max(0.15, (spd / stall) ** 2 - 1));
      const prMax = (nAvail * 9.81) / spd; pr = clamp(pr, -prMax * 0.6, prMax);
    }
    d.cp = approach(d.cp, inp.pitch, dt * 6); d.cr = approach(d.cr, inp.roll, dt * 6); d.cy = approach(d.cy, inp.yaw, dt * 6);
    if (b.onGround) {
      rr = 0;
      yr = clamp(inp.yaw + inp.roll * 0.6 + inp.steer, -1, 1) * 0.45 * clamp(spd / 8, 0, 1);
      if (spd < stall * 0.95) pr = Math.min(pr, 0) * 0;
    }
    qrotLocal(b.q, 1, 0, 0, -pr * dt);
    qrotLocal(b.q, 0, 1, 0, -yr * dt);
    qrotLocal(b.q, 0, 0, 1, rr * dt);
    qnorm(b.q);
    vset(b.w, pr, yr, rr);
    const f = forwardOf(b.q, _f);
    const prop = propulsion(def);
    const thrust = thrustAcc(def, s.thr, d.ab, sigma, M) * mods.engine;
    let acc = thrust - prop.K * sigma * dragMul(def, M) * spd * spd * (d.gear ? 1.6 : 1) * (inp.brake ? AIR_BRAKE : 1) - 9.81 * f.y;
    s.n = 1;
    if (!b.onGround) {
      const n = 1 + (Math.abs(pr) * spd) / 9.81;
      s.n = n;
      acc -= inducedAcc(def, n, spd, sigma, M) + 0.02 * Math.abs(yr) * spd;
    }
    if (b.onGround) acc -= (inp.brake || s.thr < 0.05 ? 7 : 0.4) * Math.sign(spd);
    b.speed = Math.max(0, spd + acc * dt);
    s.mach = b.speed / sound;
    const lift = clamp((b.speed - stall * 0.7) / (stall * 0.55), 0, 1);
    s.sink = approach(s.sink, 9.81 * (1 - lift) * 2.5, 9.81 * dt);
    if (lift < 0.7 && !b.onGround) {
      const nd = Math.atan2(-s.sink, b.speed + 1);
      const pitchNow = Math.asin(clamp(f.y, -1, 1));
      qrotLocal(b.q, 1, 0, 0, -clamp(nd - pitchNow, -0.6, 0.6) * (1 - lift) * dt * 1.4);
    }
    vset(b.v, f.x * b.speed, f.y * b.speed - s.sink, f.z * b.speed);
    const x0 = b.p.x, y0 = b.p.y, z0 = b.p.z;
    b.p.x += b.v.x * dt; b.p.y += b.v.y * dt; b.p.z += b.v.z * dt;
    if (b.p.y > AIR_CEILING) { b.p.y = AIR_CEILING; b.v.y = Math.min(0, b.v.y); }
    const sea = seaFootprint(def, b.q);
    if (!b.onGround || Math.min(y0, b.p.y) <= sea) {
      const dist = Math.hypot(b.p.x - x0, b.p.y - y0, b.p.z - z0), n = Math.ceil(dist / SWEEP_STEP);
      for (let i = 1; i < n; i++) {
        const t = i / n, px = x0 + (b.p.x - x0) * t, py = y0 + (b.p.y - y0) * t, pz = z0 + (b.p.z - z0) * t;
        if (touchesSea(world, px, py, pz, sea)) { vset(b.p, px, py, pz); stopAtSea(world, b, def, s); return; }
        if (b.onGround) continue;
        if (py < world.groundAt(px, pz, py) + GH) { vset(b.p, px, py, pz); break; }
        if (py < world.groundAt(px, pz, py) + 60 && world.structureAt(px, py, pz) >= 0) { vset(b.p, px, py, pz); b.crashed = true; break; }
      }
    }
    if (stopAtSea(world, b, def, s)) return;
    const gh = world.groundAt(b.p.x, b.p.z, b.p.y);
    qtoEulerYXZ(b.q, _e);
    b.yaw = _e.y; b.pitch = -_e.x; b.roll = _e.z;
    const gap = b.p.y - (gh + GH);
    if (gap < 0 || (b.v.y <= 0 && gap <= (b.onGround ? 0.45 : 1e-5))) {
      const surf = world.surfAt(b.p.x, b.p.z);
      const paved = PAVED.has(surf), open = OPEN_GROUND.has(surf);
      let goodSurface = gh > 0.5 && (paved || open);
      if (goodSurface && !paved) {
        const r = 4;
        for (let i = 0; i < 4; i++) {
          const x = b.p.x + (i < 2 ? (i ? r : -r) : 0), z = b.p.z + (i < 2 ? 0 : i === 2 ? r : -r);
          const y = world.groundAt(x, z, b.p.y);
          if (y <= 0.5 || Math.abs(gh - y) > 0.55) { goodSurface = false; break; }
        }
      }
      const gentle = b.v.y > -7.5 && Math.abs(b.roll) < 0.35 && b.pitch > -0.12 && b.pitch < 0.4;
      if (d.gear && goodSurface && (gentle || b.onGround)) {
        b.onGround = true;
        b.p.y = gh + GH; s.sink = 0;
        b.pitch = Math.max(0, b.pitch) * (b.speed > stall * 0.9 ? 1 : 0.3);
        b.roll = 0;
        qfromEulerYXZ(b.q, -b.pitch, b.yaw, 0);
        b.v.y = Math.max(0, b.v.y);
        if (b.speed > 95) b.speed -= 20 * dt;
        if (!paved) b.speed = Math.max(0, b.speed - 2.5 * dt);
      } else b.crashed = true;
    } else if (b.p.y > gh + GH + 0.6) b.onGround = false;
    if (!b.crashed && !b.onGround && b.p.y < gh + 12 && world.structureAt(b.p.x, b.p.y, b.p.z) >= 0) b.crashed = true;
    if (!b.crashed && world.structureAt(b.p.x, b.p.y + 1, b.p.z) >= 0 && b.speed > 30) b.crashed = true;
  },
};
