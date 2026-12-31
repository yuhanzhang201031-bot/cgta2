// Flight helpers used by AI pilots and assisted controls (ported from V165 physics.ts): mouse-aim style autopilot,
// sustained load factor and the pitch input for a load factor (inverse of the reference model's pitch law).
import { clamp, forwardOf, rightOf, smoothstep, upOf, vnorm, vrotInv, type Vec3 } from '../core/math.ts';
import type { VehicleDef } from '../content/schema.ts';
import { atmosphere, dragMul, G0, inducedAcc, propulsion, thrustAcc } from './airperf.ts';
import type { Body } from './port.ts';

const _l: Vec3 = { x: 0, y: 0, z: 0 }, _u: Vec3 = { x: 0, y: 0, z: 0 }, _r: Vec3 = { x: 0, y: 0, z: 0 }, _f: Vec3 = { x: 0, y: 0, z: 0 };

/** Steer an aircraft toward a world direction: returns stick inputs. */
export function airAutopilot(b: Body, dir: Vec3, out = { pitch: 0, roll: 0, yaw: 0 }) {
  const l = vrotInv(_l, vnorm(_l, dir), b.q);
  const right = -l.x, up = l.y, fwd = l.z;
  const off = Math.acos(clamp(fwd, -1, 1));
  let rollErr = Math.atan2(right, Math.max(up, 0.02));
  if (fwd < 0) rollErr = Math.atan2(right, up);
  const worldUp = upOf(b.q, _u);
  const bank = Math.atan2(-rightOf(b.q, _r).y, worldUp.y);
  const level = -bank;
  const w = smoothstep(0.02, 0.18, off);
  out.roll = clamp((rollErr * w + level * (1 - w) * 0.8) * 2.2, -1, 1);
  const pitchErr = Math.atan2(up, Math.max(Math.abs(fwd), 0.05));
  out.pitch = clamp(pitchErr * 5.5, -1, 1) * (Math.abs(rollErr) < 1.2 || off < 0.25 ? 1 : 0.35);
  out.yaw = clamp(Math.atan2(right, Math.abs(fwd)) * 3, -1, 1) * (off < 0.3 ? 1 : 0.2);
  if (fwd < 0) out.pitch = up >= 0 ? 1 : out.pitch;
  return out;
}
/** Bank angle (+ right wing down). */
export function bankOf(b: Body) { return Math.atan2(-rightOf(b.q, _r).y, upOf(b.q, _u).y); }

/** Load factor holdable in afterburner without losing speed. */
export function sustainedLoad(def: VehicleDef, b: Body, engine = 1) {
  const { a, sigma } = atmosphere(b.p.y), v = Math.max(b.speed, 1), M = v / a;
  const excess = thrustAcc(def, 1, true, sigma, M) * engine - propulsion(def).K * sigma * v * v * dragMul(def, M) - G0 * forwardOf(b.q, _f).y;
  const lvl = inducedAcc(def, 1, v, sigma, M), per = (inducedAcc(def, 2, v, sigma, M) - lvl) / 3;
  return Math.sqrt(Math.max(1, 1 + (excess - lvl) / per));
}
/** Pitch input that flies load factor n at the present speed. */
export function pitchForLoad(def: VehicleDef, b: Body, thr: number, n: number, control = 1) {
  const st = def.stall ?? 50, v = Math.max(b.speed, 1), M = v / atmosphere(b.p.y).a;
  let eff = clamp((v - st * 0.45) / st, 0.12, 1) * (1 - 0.28 * clamp((M - 0.9) / 0.5, 0, 1));
  if (def.tvc) eff = Math.max(eff, 0.55 * thr);
  return ((n - 1) * G0) / v / ((def.pitchRate ?? 0.5) * eff * control);
}
