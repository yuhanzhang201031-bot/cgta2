// 钢铁前线 · 发动机推力与载重性能模型
// Steel Horizon — per-aircraft engine & load performance model.
//
// Pure functions, no three.js. Everything is driven by engineData.js.
// The thrust law follows the shape of the V143 game's own law
//   wet: σ^0.7·(1+0.55·min(M,2.2))     dry: σ^0.75·(1+0.2·min(M,2))
// but each engine class gets its own exponents, a Mach ceiling, a throttle
// curve (mid-throttle thrust differs by engine type), spool lag and a minimum
// afterburner step. Mass is new: the game had none, so load states change
// thrust-to-weight, stall speed, induced drag, allowed g and pitch rate.

import { AIRCRAFT, BY_ID, ENGINE_CLASSES } from './engineData.js';

export const G0 = 9.81;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** ISA up to 11 km (same as the game's _c()). */
export function atmosphere(alt) {
  const T = 288.15 - .0065 * clamp(alt, 0, 11000);
  return { a: 20.05 * Math.sqrt(T), sigma: (T / 288.15) ** 4.256, p: (T / 288.15) ** 5.256 };
}

// ------------------------------------------------------------- load states
/** Named presets the user asked for: 满油满弹 / 半油 / 少油. */
export const LOAD_PRESETS = {
  full:  { label: '满油满弹', fuel: 1,   stores: 1 },
  half:  { label: '半油半弹', fuel: .5,  stores: .5 },
  halfClean: { label: '半油空挂', fuel: .5, stores: 0 },
  low:   { label: '少油空挂', fuel: .15, stores: 0 },
};

/** Mass breakdown for an aircraft at a fuel fraction (0–1) and store fraction (0–1). */
export function massOf(ac, { fuel = .5, stores = .5 } = {}) {
  const a = typeof ac === 'string' ? BY_ID[ac] : ac;
  const crew = 100 * (a.crew || 1);
  const fuelKg = a.fuel * clamp(fuel, 0, 1);
  const room = Math.max(0, a.mtow - a.empty - crew - fuelKg);
  const storesKg = Math.min(a.payload * clamp(stores, 0, 1), room);
  return { empty: a.empty, crew, fuel: fuelKg, stores: storesKg, total: a.empty + crew + fuelKg + storesKg };
}

/** Reference mass the game's existing tuning corresponds to (half fuel, half load). */
export const refMass = ac => massOf(ac, LOAD_PRESETS.half).total;

// ------------------------------------------------------------------ thrust
/**
 * Installed thrust of ALL engines, newtons.
 * @param ac aircraft record
 * @param s {throttle 0..1, ab 0..1 (afterburner modulation, 0 = off), alt m, mach}
 * `ab > 0` only matters when the engine has an afterburner; then thrust runs
 * from abMin·MIL (minimum reheat step) to full reheat.
 */
export function thrustN(ac, { throttle = 1, ab = 0, alt = 0, mach = 0, spool = null } = {}) {
  const a = typeof ac === 'string' ? BY_ID[ac] : ac;
  const c = ENGINE_CLASSES[a.cls];
  const { sigma } = atmosphere(alt);
  const M = Math.max(0, mach);
  // Throttle → fraction of MIL. Turbojets are weak low in the range, FADEC fans near linear.
  const t = clamp(spool ?? throttle, 0, 1);
  const fr = c.idle + (1 - c.idle) * t ** c.curve;
  // Dry lapse; above the class's Mach ceiling the intake/temperature limit bites.
  const over = Math.max(0, M - c.mmax);
  const dryLapse = Math.max(0, sigma ** c.dryA * (1 + c.dryB * Math.min(M, 2.2)) * (1 - 1.4 * over));
  let T = a.dry * 1000 * fr * dryLapse;
  if (a.ab && ab > 0 && t > .97) {
    const wetLapse = Math.max(0, sigma ** c.wetA * (1 + c.wetB * Math.min(M, 2.4)) * (1 - 1.1 * over));
    const wetMax = a.ab * 1000 * wetLapse;
    const wetMin = Math.min(wetMax, a.dry * 1000 * c.abMin * dryLapse);
    T = Math.max(T, wetMin + (wetMax - wetMin) * clamp(ab, 0, 1));
  }
  return T * (a.n || 1) * .95; // ~5 % installation loss on published bench figures
}

/** Simple first-order spool: returns new spool value toward throttle. */
export function spoolStep(ac, spool, throttle, dt) {
  const a = typeof ac === 'string' ? BY_ID[ac] : ac;
  const c = ENGINE_CLASSES[a.cls];
  // Acceleration is slower from low rpm (turbines accelerate slowly near idle).
  const up = throttle > spool;
  const tau = c.spool / (up ? 2.6 * (.45 + spool) : 3.2);
  return spool + (throttle - spool) * (1 - Math.exp(-dt / Math.max(.05, tau)));
}

/** Afterburner light-up delay and visual stage (0..1) step. */
export function abStep(ac, abT, want, dt) {
  const a = typeof ac === 'string' ? BY_ID[ac] : ac;
  if (!a.ab) return 0;
  const c = ENGINE_CLASSES[a.cls];
  if (want > abT) return Math.min(want, abT + dt / Math.max(.2, c.abLight));
  return Math.max(want, abT - dt * 2.5);
}

// --------------------------------------------------------- derived numbers
/** Static sea-level thrust-to-weight (AB if fitted, else MIL). */
export function twStatic(ac, load = LOAD_PRESETS.half, ab = true) {
  const a = typeof ac === 'string' ? BY_ID[ac] : ac;
  const m = massOf(a, load).total;
  return thrustN(a, { throttle: 1, ab: ab && a.ab ? 1 : 0 }) / (m * G0) / .95;
}

/**
 * Multipliers relative to the reference (half/half) state, for plugging into
 * the game's existing per-unit-mass flight model.
 */
export function loadFactors(ac, load) {
  const a = typeof ac === 'string' ? BY_ID[ac] : ac;
  const r = massOf(a, load).total / refMass(a);
  const storesFrac = a.payload ? massOf(a, load).stores / a.payload : 0;
  return {
    massRatio: r,
    thrust: 1 / r,                 // same thrust, more mass → less acceleration
    induced: r,                    // induced drag per unit mass ∝ m
    stall: Math.sqrt(r),           // stall speed ∝ √m
    gmax: clamp(Math.min(1, (1 / r) ** .5) * (1 - .2 * Math.max(0, storesFrac - .4)), .55, 1), // heavy → structure/limiter caps g
    pitch: clamp(1 / r ** .6, .6, 1.2), // more inertia → slower pitch response
    roll: clamp(1 / r ** .5 * (1 - .15 * storesFrac), .55, 1.2),
    parasite: 1 + (a.payload > 6000 ? .05 : .25) * storesFrac, // external stores add drag (bombers carry internally)
  };
}

// ---------------------------------------------- reproduction of game drag law
// Same constants as the V143 bundle (gV, vV, Pw, fV); used to predict speeds
// and turn rates per load so the table matches what the game would do.
const GV = 14000, VV = .3, PW = 4000, FV = 1.5;
const pV = M => { const e = clamp((M - .85) / .2, 0, 1), t = clamp((M - 1.05) / .6, 0, 1); return 1.1 * e * e * (3 - 2 * e) * (1 - .45 * t * t * (3 - 2 * t)); };
const wave = (g, M) => 1 + pV(M) * (g.wave ?? 1);
const d0 = (g, n, V, sigma, M) => GV * (g.induced ?? 1) * (1 + 1.6 * Math.max(0, M - .85)) * (n * n - 1 + VV) / (sigma * Math.max(V, g.stall ?? 50) ** 2);

/** Game parameters derived from the public data. */
export function gameParams(ac) {
  const a = typeof ac === 'string' ? BY_ID[ac] : ac;
  const tw = twStatic(a, LOAD_PRESETS.half, true);
  // The game's top speeds are deliberately below real top speed (low altitude cap 6 km);
  // existing tuned aircraft keep their own `mach`, others use ~0.8 × public Mach.
  const gameMach = EXISTING_GAME_MACH[a.id] ?? +(Math.max(.5, a.mach * (a.mach > 1 ? .8 : .92))).toFixed(2);
  return {
    tw: +tw.toFixed(3),
    dry: a.ab ? +(a.dry / a.ab).toFixed(3) : 1,
    hasAB: !!a.ab,
    gmax: a.g,
    mach: gameMach,
    tvc: a.tvc.type !== 'none',
  };
}
// From sH in the V143 bundle (kept so the 18 tuned aircraft do not change top speed).
export const EXISTING_GAME_MACH = { f22: 1.8, f35a: 1.45, f15ex: 1.9, f16c: 1.6, fa18e: 1.4, f14d: 1.75, typhoon: 1.7, rafale: 1.6, gripen: 1.5, m2000: 1.7, su57: 1.8, su35: 1.8, mig31: 2.2, j20: 1.8, j16: 1.6, j10c: 1.65, su34: 1.3, f4e: 1.7 };
export const EXISTING_GAME_TW = { f22: 1.25, f35a: 1.07, f15ex: 1.12, f16c: 1.1, fa18e: .95, f14d: .95, typhoon: 1.18, rafale: 1.1, gripen: 1, m2000: 1, su57: 1.2, su35: 1.12, mig31: .88, j20: 1.1, j16: 1, j10c: 1.05, su34: .78, f4e: .86 };

/** Drag constant K solved exactly like the game (thrust = drag at 4 km, mach·1.06, AB). */
function dragK(a, g) {
  const { a: sp, sigma } = atmosphere(PW);
  const M = g.mach * 1.06, V = M * sp;
  const wet = g.tw * FV;
  const Tacc = G0 * wet * (thrustN(a, { throttle: 1, ab: 1, alt: PW, mach: M }) / thrustN(a, { throttle: 1, ab: 1 }));
  return (Tacc - d0(g, 1, V, sigma, M)) / (sigma * V * V * wave(g, M));
}

/**
 * Point performance at a load state, using the game's drag law plus mass.
 * Returns top speed (AB and MIL) at 0 m and 4 km, sustained turn rate at 4 km / 0.8 M,
 * static T/W, stall speed.
 */
export function performance(ac, load) {
  const a = typeof ac === 'string' ? BY_ID[ac] : ac;
  const g = { ...gameParams(a), stall: STALL[a.id] ?? 55, wave: 1, induced: 1 };
  const K = dragK(a, g);
  const lf = loadFactors(a, load);
  const accel = (alt, V, ab, n = 1) => {
    const { a: sp, sigma } = atmosphere(alt); const M = V / sp;
    const T = thrustN(a, { throttle: 1, ab: ab ? 1 : 0, alt, mach: M }) / thrustN(a, { throttle: 1, ab: 1 });
    return G0 * g.tw * FV * T * lf.thrust - K * lf.parasite * lf.thrust * sigma * V * V * wave(g, M) - d0({ ...g, stall: g.stall * lf.stall }, n, V, sigma, M) * lf.induced;
  };
  const vmax = (alt, ab) => { let lo = 20, hi = 1400; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; accel(alt, m, ab) > 0 ? lo = m : hi = m; } return lo; };
  // sustained turn at 4 km, 0.8 M, AB: largest n with accel ≥ 0
  const { a: sp4 } = atmosphere(PW); const V = Math.min(.8 * sp4, .85 * vmax(PW, true));
  let lo = 1, hi = g.gmax * lf.gmax;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; accel(PW, V, true, m) >= 0 ? lo = m : hi = m; }
  const nSus = lo, turn = G0 * Math.sqrt(Math.max(0, nSus * nSus - 1)) / V * 180 / Math.PI;
  return {
    mass: Math.round(massOf(a, load).total),
    twAB: +twStatic(a, load, true).toFixed(2),
    twMIL: +twStatic(a, load, false).toFixed(2),
    vmax0: Math.round(vmax(0, true) * 3.6), vmax4: Math.round(vmax(PW, true) * 3.6), vmax4mil: Math.round(vmax(PW, false) * 3.6),
    nSus: +nSus.toFixed(2), turnSus: +turn.toFixed(1),
    gLimit: +(g.gmax * lf.gmax).toFixed(1),
    stall: Math.round(g.stall * lf.stall * 3.6),
    accel0: +(accel(PW, 150, true) / G0).toFixed(2),
  };
}

// Game stall speeds (m/s) — existing tuned values, plus estimates for the rest.
export const STALL = { f22: 52, f35a: 50, f15ex: 56, f16c: 54, fa18e: 44, f14d: 46, typhoon: 55, rafale: 47, gripen: 48, m2000: 50, su57: 48, su35: 48, mig31: 62, j20: 54, j16: 52, j10c: 50, su34: 56, f4e: 60,
  j35: 50, f16a: 53, f16b: 54, f16d: 55, f15a: 54, f15c: 55, f15e: 58, su27: 50, su27ub: 52, su30sm: 50, su33: 48, j11b: 51, j15: 50, meteorf8: 46, mirage3c: 62, t4: 80, h6k: 70, tu22m: 78, b1b: 75, b2: 68, b21: 66, h6n: 70,
  mig29: 52, mig21: 64, su25: 55, a10: 45, av8b: 42, tornado: 60, f117: 70, f5e: 62, viggen: 58, kf21: 52,
  mig15: 50, mig17: 52, mig19: 60, mig23: 66, mig25: 80, mig27: 68, su7: 76, su9: 78, su15: 76, su17: 68, su24: 70, yak38: 70, tu128: 82, mig144: 50, su47: 46,
  f86: 52, f100: 70, f101: 72, f102: 70, f104: 86, f105: 82, f106: 70, f111: 62, f8: 64, a4: 56, a6: 56, a7: 60, yf12: 85, yf23: 54, f20: 56 };

export { AIRCRAFT, BY_ID };
