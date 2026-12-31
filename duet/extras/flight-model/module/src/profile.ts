// Per-aircraft flight profile: the game's own performance numbers (stall speed, rates, thrust, drag, g limit)
// combined with the airframe data (mass, size, thrust vectoring) and a handling class. Everything the sim needs at
// one load state. All accelerations are per unit mass, matching the V165 flight model, so a profile built from a
// game vehicle flies at the same speeds as the old model in straight flight.

import { AIRFRAMES, type AirframeData, type SmClass, type TvcType } from './airframes.ts';
import { DEG, clamp } from './vec.ts';

export const G0 = 9.81;

/** The game-side numbers a profile is built from (the V165 adapter fills this from a VehicleDef). */
export interface GameAero {
  id: string;
  /** stall speed at sea level, m/s (the game's def.stall) */
  stall: number;
  /** the game's stick rate caps, rad/s */
  pitchRate: number; rollRate: number; yawRate: number;
  /** structural g limit */
  gmax: number;
  /** length, m (def.size) */
  length: number;
  /** induced-drag constant for this aircraft, m³/s⁴ (V165: INDUCED × def.induced) */
  inducedK: number;
  /** net engine thrust per unit mass at the game's tuning mass, m/s² (V165: thrustAcc) */
  thrust(thr: number, ab: boolean, sigma: number, M: number): number;
  /** parasite drag per unit mass at the game's tuning mass, m/s² (V165: K σ v² dragMul) */
  parasite(sigma: number, v: number, M: number): number;
  /** the game marks this aircraft as thrust-vectoring (used only when no airframe data exists) */
  tvc?: boolean;
  /** listed top Mach (undefined for subsonic trainers) */
  mach?: number;
}

export interface LoadState { fuel: number; stores: number }
export const LOADS: Record<'full' | 'half' | 'clean' | 'light', LoadState> = {
  full: { fuel: 1, stores: 1 },     // 满油满弹
  half: { fuel: 0.5, stores: 0.5 }, // 半油半弹 (the game's tuning point)
  clean: { fuel: 0.5, stores: 0 },  // 半油空挂 (practice default: practice jets carry nothing)
  light: { fuel: 0.2, stores: 0 },  // 少油空挂
};
export type LoadName = keyof typeof LOADS;

/** Handling class constants. Angles in degrees. Game tuning, see 设计说明.md. */
export interface ClassTune {
  aStall: number; clMax: number; cn: number;
  aNorm: number; aPST: number; kulbit: boolean; ratePST: number;
  rel: number; cmHi: number; aPD: number; cnFade: number; depart: number; rollHi: number; yawPST: number;
  /** 0..1, optional: yaw authority kept at high AoA in normal flight (rudders in the LEX vortex flow, an FCS that
   * lets the pilot pedal-turn): rudder power, the pedal rate up to yawPST, and less turn coordination */
  yawHi?: number;
}
export const CLASS: Record<SmClass, ClassTune> = {
  // aStall: lift peak · clMax · cn: flat-plate normal force · aNorm / aPST: limiter normal / post-stall · ratePST: pitch
// rate cap post-stall (deg/s) · rel: relaxed-stability pitch-up (sin 2α) · cmHi / aPD: nose-down strength and the AoA
// where it sets in · cnFade: AoA where directional stability is gone · depart: autorotation · rollHi: roll left at high AoA
// · yawHi (overrides only): yaw left at high AoA without post-stall mode
  tvc:     { aStall: 30, clMax: 1.6, cn: 1.95, aNorm: 30, aPST: 120, kulbit: true, ratePST: 80, rel: 0.4, cmHi: 0.7, aPD: 85, cnFade: 42, depart: 0, rollHi: 0.55, yawPST: 40 },
  aero:    { aStall: 30, clMax: 1.6, cn: 1.9, aNorm: 26, aPST: 110, kulbit: false, ratePST: 65, rel: 0.6, cmHi: 1.0, aPD: 72, cnFade: 38, depart: 0.5, rollHi: 0.35, yawPST: 25 },
  hialpha: { aStall: 36, clMax: 1.75, cn: 1.9, aNorm: 50, aPST: 60, kulbit: false, ratePST: 45, rel: 0.25, cmHi: 1.2, aPD: 50, cnFade: 34, depart: 0.25, rollHi: 0.45, yawPST: 30 },
  fcs:     { aStall: 26, clMax: 1.45, cn: 1.85, aNorm: 26, aPST: 32, kulbit: false, ratePST: 38, rel: 0.3, cmHi: 1.3, aPD: 36, cnFade: 30, depart: 0.35, rollHi: 0.35, yawPST: 22 },
  heavy:   { aStall: 17, clMax: 1.35, cn: 1.8, aNorm: 15, aPST: 17, kulbit: false, ratePST: 10, rel: -0.6, cmHi: 1.6, aPD: 20, cnFade: 25, depart: 0.2, rollHi: 0.3, yawPST: 8 },
  viff:    { aStall: 24, clMax: 1.5, cn: 1.85, aNorm: 22, aPST: 26, kulbit: false, ratePST: 40, rel: 0.2, cmHi: 1.1, aPD: 32, cnFade: 30, depart: 0.2, rollHi: 0.4, yawPST: 25 },
};
/** Aircraft-specific changes to their class (deg), from their public FCS / high-AoA reputation. */
export const OVERRIDE: Record<string, Partial<ClassTune>> = {
  f22: { aNorm: 60, aPST: 90, ratePST: 70, yawPST: 35, kulbit: false }, // 2-D TVC: pitch only, FCS allows 60° in normal flight; no public kulbit
  su30sm: { aPST: 115, ratePST: 70 },
  f35a: { aNorm: 50, aPST: 55 }, fa18e: { aNorm: 50, aPST: 62, yawHi: 0.85, yawPST: 42, cnFade: 30, rollHi: 0.6 }, // pedal turns at 50°+ AoA are its display routine j20: { aNorm: 40, aPST: 60 },
  f14d: { aNorm: 30, aPST: 45, depart: 0.5 }, mig29: { aPST: 95 }, typhoon: { aNorm: 30 }, rafale: { aNorm: 29 },
  f4e: { aNorm: 22, aPST: 28, depart: 0.7, aPD: 30 }, mig21: { aNorm: 28 }, f15a: { aNorm: 30, aPST: 35 }, f15c: { aNorm: 30, aPST: 35 },
  f15e: { aNorm: 28, aPST: 30 }, f15ex: { aNorm: 30, aPST: 35 },
};

/**
 * How far post-stall flight is opened:
 *  - 'thrust' (default, the rule set for the engines work): besides the class limit, spare thrust-to-weight at the
 *    present load opens the limiter further on any non-heavy jet, and the physics decides whether it can actually
 *    get there and back;
 *  - 'real': only the class limit (closer to the real flight-control systems; e.g. an F-16 never passes ~32°).
 */
export type EnvelopeRule = 'thrust' | 'real';

export interface TvcSpec { type: TvcType; pitch: number; yaw: number; roll: number; rate: number }

export interface Profile {
  id: string; game: GameAero; air?: AirframeData; sm: SmClass; tune: ClassTune;
  load: LoadState; mass: number; massRef: number; massK: number; storesFrac: number; twReal: number;
  Vs: number; Vs2: number; clMax: number; kInd: number;
  aStall: number; aNorm: number; aPST: number; ratePST: number; yawPST: number; kulbit: boolean;
  gmax: number; L: number; b: number;
  /** inertia ratios vs the tuning load (pitch, roll, yaw) */
  Ip: number; Ir: number; Iy: number;
  tvc: TvcSpec;
  /** TVC moment arms divided by squared radius of gyration (1/m) */
  armP: number; armY: number; armR: number;
  /** highest speed (m/s, sea level) at which the post-stall envelope can be entered without passing the g limit */
  vPST: number;
}

function massOf(a: AirframeData, l: LoadState) {
  const crew = 100 * a.crew, fuel = a.fuel * clamp(l.fuel, 0, 1);
  const stores = Math.min(a.payload * clamp(l.stores, 0, 1), Math.max(0, a.mtow - a.empty - crew - fuel));
  return { total: a.empty + crew + fuel + stores, stores };
}

/** Class for a vehicle with no airframe data (trainers, museum pieces): from its game numbers. */
function guessClass(g: GameAero): SmClass {
  if (g.mach === undefined || g.stall >= 60 || g.rollRate < 2.6) return 'heavy';
  if (g.tvc) return 'tvc';
  return 'fcs';
}

export function buildProfile(game: GameAero, load: LoadState = LOADS.half, rule: EnvelopeRule = 'thrust'): Profile {
  const air = AIRFRAMES[game.id];
  const sm: SmClass = air ? air.sm : guessClass(game);
  const tune: ClassTune = { ...CLASS[sm], ...(OVERRIDE[game.id] ?? {}) };
  let mass = 1, massRef = 1, storesFrac = 0.5 * (sm === 'heavy' ? 0 : 1), twReal = 0.9;
  if (air) {
    const m = massOf(air, load), r = massOf(air, LOADS.half);
    mass = m.total; massRef = r.total; storesFrac = air.payload ? m.stores / air.payload : 0;
    twReal = (air.n * (air.abKN || air.dryKN) * 1000) / (mass * G0);
  } else storesFrac = clamp(load.stores, 0, 1);
  const massK = massRef / mass;
  // Load affects structural limit (stores) — as in the engines data
  const gmax = (air ? Math.min(air.g, game.gmax || air.g) : game.gmax) * (1 - 0.22 * storesFrac);
  let aPST = tune.aPST;
  if (rule === 'thrust' && sm !== 'heavy') {
    const gate = clamp((twReal - 0.85) / 0.4, 0, 1) * (1 - 0.5 * storesFrac);
    aPST = Math.max(aPST, tune.aNorm + (100 - tune.aNorm) * gate);
  }
  // weight and stores close the envelope on TVC / aero jets: more inertia, less spare thrust, stores far from the CG
  if (sm === 'tvc' || sm === 'aero') {
    aPST *= clamp(1.45 - 0.45 / massK, 0.6, 1.05);
    if (sm === 'aero' && storesFrac > 0.35) aPST = Math.min(aPST, tune.aNorm + 6);
  }
  aPST = Math.max(aPST, tune.aNorm);
  const L = air?.L ?? game.length, b = air?.b ?? game.length * 0.7;
  const t = air?.tvc ?? { type: game.tvc ? '2d' : 'none', pitch: game.tvc ? 15 : 0, yaw: 0, rate: 45, cant: 0 };
  let tvc: TvcSpec;
  if (t.type === 'canted') tvc = { type: 'canted', pitch: t.pitch * Math.cos(t.cant * DEG) * DEG, yaw: t.yaw * Math.sin(t.cant * DEG) * DEG, roll: t.pitch * DEG, rate: t.rate * DEG };
  else if (t.type === '2d') tvc = { type: '2d', pitch: t.pitch * DEG, yaw: 0, roll: t.pitch * DEG, rate: (t.rate || 45) * DEG };
  else if (t.type === 'swivel') tvc = { type: 'swivel', pitch: t.pitch * DEG, yaw: 0, roll: 0, rate: (t.rate || 90) * DEG };
  else tvc = { type: 'none', pitch: 0, yaw: 0, roll: 0, rate: 0 };
  const sf = storesFrac;
  const Ip = (1 / massK) * (1 + 0.3 * sf) / 1.15, Ir = (1 / massK) * (1 + 1.2 * sf) / 1.6, Iy = (1 / massK) * (1 + 0.4 * sf) / 1.2;
  // radii of gyration from published fighter inertias (F-16: Iyy 75 700, Izz 85 600, Ixx 12 900 kg·m² at ~9.3 t)
  const rgP = 0.19 * L, rgY = 0.21 * L, rgR = 0.12 * b;
  const Vs = game.stall, clMax = tune.clMax;
  // the post-stall lift peak (flat plate CN·sinα·cosα at 45°) must stay inside the g limit: V_pst² σ/Vs² · g · CNpk/CLmax ≤ gmax·g
  const vPST = Vs * Math.sqrt((gmax * clMax) / Math.max(clMax, tune.cn * 0.5));
  return {
    id: game.id, game, air, sm, tune, load, mass, massRef, massK, storesFrac, twReal,
    Vs, Vs2: Vs * Vs, clMax, kInd: game.inducedK / (G0 * Vs * Vs * clMax),
    aStall: tune.aStall * DEG, aNorm: tune.aNorm * DEG, aPST: aPST * DEG, ratePST: tune.ratePST * DEG, yawPST: tune.yawPST * DEG,
    kulbit: tune.kulbit && aPST >= 95, gmax, L, b, Ip, Ir, Iy, tvc,
    armP: (0.42 * L) / (rgP * rgP) / (1 + 0.3 * sf), armY: (0.42 * L) / (rgY * rgY) / (1 + 0.4 * sf), armR: (0.05 * L) / (rgR * rgR) / (1 + 1.2 * sf),
    vPST,
  };
}

/** One-line capability summary for menus / reports. */
export function capability(p: Profile) {
  return {
    id: p.id, cls: p.sm, tvc: p.tvc.type, aNormDeg: Math.round(p.aNorm / DEG), aPSTDeg: Math.round(p.aPST / DEG),
    kulbit: p.kulbit, vPSTkmh: Math.round(p.vPST * 3.6), tw: +p.twReal.toFixed(2), mass: Math.round(p.mass),
  };
}
