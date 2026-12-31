// Aircraft performance numbers (ported from V165 physics.ts without changes to the formulas): atmosphere,
// thrust lapse, parasite/wave/induced drag, and the derived level top speeds used by the HUD and the hangar.
import { clamp } from '../core/math.ts';
import type { VehicleDef } from '../content/schema.ts';

export const G0 = 9.81;
/** International Standard Atmosphere (troposphere): speed of sound (m/s) and density ratio at altitude h. */
export function atmosphere(h: number) {
  const T = 288.15 - 0.0065 * clamp(h, 0, 11000);
  return { a: 20.05 * Math.sqrt(T), sigma: (T / 288.15) ** 4.256 };
}
export const machAt = (v: number, h: number) => v / atmosphere(h).a;
/** Transonic wave-drag rise: nothing below Mach 0.85, a peak just above Mach 1, easing off when supersonic. */
export function waveDrag(M: number) {
  const up = clamp((M - 0.85) / 0.2, 0, 1), down = clamp((M - 1.05) / 0.6, 0, 1);
  return 1.1 * up * up * (3 - 2 * up) * (1 - 0.45 * down * down * (3 - 2 * down));
}
export const TOP_MACH_ALT = 4000;
export const GAME_THRUST = 1.5;
export const DRY_RATIO = 0.52;
export const lapseDry = (sigma: number, M: number) => sigma ** 0.75 * (1 + 0.2 * Math.min(M, 2));
export const lapseWet = (sigma: number, M: number) => sigma ** 0.7 * (1 + 0.55 * Math.min(M, 2.2));
export const dragMul = (def: VehicleDef, M: number) => 1 + waveDrag(M) * (def.wave ?? 1);
export const INDUCED = 14000;
export const LEVEL_INDUCED = 0.3;
export const inducedAcc = (def: VehicleDef, n: number, v: number, sigma: number, M: number) =>
  (INDUCED * (def.induced ?? 1) * (1 + 1.6 * Math.max(0, M - 0.85)) * (n * n - 1 + LEVEL_INDUCED)) / (sigma * Math.max(v, def.stall ?? 50) ** 2);
export const IDLE_DRAG = 0.4;
export const AIR_BRAKE = 4;

export interface Propulsion { K: number; wet: number; dry: number }
const propCache = new WeakMap<VehicleDef, Propulsion>();
export function propulsion(def: VehicleDef): Propulsion {
  let p = propCache.get(def);
  if (!p) {
    if (def.mach === undefined) {
      const dry = Math.max(1, def.accel) / G0, v = Math.max(20, def.maxSpeed), M = v / atmosphere(0).a;
      p = { K: (G0 * dry * lapseDry(1, M) - inducedAcc(def, 1, v, 1, M)) / (v * v * dragMul(def, M)), wet: dry, dry };
    } else {
      const { a, sigma } = atmosphere(TOP_MACH_ALT);
      const wet = (def.tw ?? 1) * GAME_THRUST, dry = wet * (def.dry ?? DRY_RATIO);
      const Mt = def.mach * 1.06, vt = Mt * a;
      const K = (G0 * wet * lapseWet(sigma, Mt) - inducedAcc(def, 1, vt, sigma, Mt)) / (sigma * vt * vt * dragMul(def, Mt));
      p = { K, wet, dry };
    }
    propCache.set(def, p);
  }
  return p;
}
export function thrustAcc(def: VehicleDef, thr: number, ab: boolean, sigma: number, M: number) {
  const p = propulsion(def);
  return G0 * (ab ? p.wet * lapseWet(sigma, M) : p.dry * (thr * lapseDry(sigma, M) - IDLE_DRAG * (1 - thr) * sigma * M));
}
export function levelTopSpeed(def: VehicleDef, h: number, ab: boolean) {
  const { a, sigma } = atmosphere(h), p = propulsion(def);
  let lo = 30, hi = 1200;
  for (let i = 0; i < 50; i++) { const v = (lo + hi) / 2, M = v / a; if (thrustAcc(def, 1, ab, sigma, M) > p.K * sigma * v * v * dragMul(def, M) + inducedAcc(def, 1, v, sigma, M)) lo = v; else hi = v; }
  return lo;
}
/** As V165 syncAirSpeeds: maxSpeed = military-power level top speed at sea level, abSpeed = afterburner at 4 km. */
export function syncAirSpeeds(defs: VehicleDef[]) {
  for (const d of defs) {
    if (d.cls !== 'jet' || d.mach === undefined) continue;
    d.maxSpeed = Math.round(levelTopSpeed(d, 0, false));
    d.abSpeed = Math.round(levelTopSpeed(d, TOP_MACH_ALT, true));
  }
}
