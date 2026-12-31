// 钢铁前线 · 可做超机动的飞行模型（刚体 + 飞控）
// Steel Horizon — rigid-body flight model with angle of attack, post-stall aerodynamics, thrust vectoring and a
// fly-by-wire control layer. The velocity vector is separate from the nose, so the nose can point 90°+ away from the
// flight path (cobra), the aircraft can slide tail first (bell), roll around its velocity vector at high AoA
// (Herbst / J-turn) or pitch through a full circle on thrust vectoring (kulbit). None of these are animations: the
// player flies stick / rudder / throttle and the physics decides what the airframe can do.
//
// Body axes (game): +Z nose, +Y up, +X left wing. Rates kept as P = roll right, Qp = pitch up, R = yaw right.

import { buildProfile, G0, LOADS, type EnvelopeRule, type GameAero, type LoadState, type Profile } from './profile.ts';
import {
  DEG, approach, clamp, cross, dot, len, q4, qcopy, qintegrate, rotate, rotateInv, smoothstep, v3, type Q4, type V3,
} from './vec.ts';

export interface FlightInput {
  pitch: number; roll: number; yaw: number; // stick / rudder, -1..1 (pitch +1 = full aft)
  throttle: number; ab: boolean;
  /** post-stall mode: AoA limiter opened to the aircraft's envelope (超机动开关) */
  pst: boolean;
  brake?: boolean;
}
export const neutralInput = (): FlightInput => ({ pitch: 0, roll: 0, yaw: 0, throttle: 0.8, ab: false, pst: false });

export interface Env {
  /** wheels on the ground: rotation / derotation law, no roll, friction */
  onGround?: boolean;
  gear?: boolean;
  /** engine and control health 0..1 (game damage modules) */
  engine?: number; control?: number;
  /** 0..1: at a hand-over from another flight model, blend in the lift still missing to hold the flight path while
   * the FCS raises the nose to its trim AoA (the old model had no AoA, so the nose starts on the path) */
  holdPath?: number;
}

export interface Telemetry {
  alpha: number; beta: number; V: number; mach: number; nz: number; gamma: number; track: number;
  qbar: number; ctrlEff: number;
  /** nozzle deflection (rad): pitch (+ nose-up), yaw (+ nose-right), differential (+ roll right); VIFF angle */
  nozP: number; nozY: number; nozR: number; viff: number;
  /** surface commands -1..1 for animation (elevator, aileron, rudder) */
  elev: number; ail: number; rud: number;
  pstActive: boolean; alphaLimit: number; departed: boolean;
}

const X = v3(1, 0, 0);

export function atmosphere(h: number) {
  const T = 288.15 - 0.0065 * clamp(h, 0, 11000);
  return { a: 20.05 * Math.sqrt(T), sigma: (T / 288.15) ** 4.256 };
}

/** Lift / drag coefficients and control-surface effectiveness at angle of attack a (rad, any sign / ±π). */
export function coeffs(p: Profile, a: number) {
  const as = p.aStall, aa = Math.abs(a), s = a < 0 ? -1 : 1;
  // attached branch: sine-shaped rise to CLmax at the stall AoA (lower on the negative side)
  const cmax = p.clMax * (s > 0 ? 1 : 0.7);
  const att = aa <= as ? cmax * Math.sin((aa / as) * Math.PI / 2) : cmax;
  // separated (flat-plate) branch: normal force CN·sinα, valid for any AoA including tail-first flight
  const cnf = p.tune.cn * Math.sin(a);
  const clF = cnf * Math.cos(a), cdF = cnf * Math.sin(a);
  const w = smoothstep(as, as + 14 * DEG, aa);
  const cl = s * att * (1 - w) + clF * w;
  const cdi = p.kInd * (att * (1 - w)) ** 2;
  const cd = cdi + cdF * (0.25 + 0.75 * w) + 0.05 * Math.sin(aa) ** 2;
  // horizontal tail / canards lose effectiveness in separated flow, recover a little tail-first
  const eff = 0.22 + 0.78 * (1 - smoothstep(as * 0.85, as + 32 * DEG, aa)) + 0.1 * smoothstep(120 * DEG, 170 * DEG, aa);
  return { cl, cd, eff, w };
}

/** Inverse of the attached lift branch: AoA for a lift coefficient (clamped to the stall AoA). */
export function alphaForCL(p: Profile, cl: number) {
  const pos = cl >= 0, cmax = p.clMax * (pos ? 1 : 0.7), r = clamp(Math.abs(cl) / cmax, 0, 1);
  return (pos ? 1 : -1) * (Math.asin(r) * 2 / Math.PI) * p.aStall;
}

// game-tuned moment constants (angular acceleration at qn = 1, i.e. at stall speed at sea level, tuning mass)
const C = {
  ctrlP: 3.2, staticP: 2.0, dampP: 1.6,
  dampR: 3.0, dihedral: 0.8,
  ctrlY: 1.4, cnb: 3.0, dampY: 2.0, sideCY: 0.6,
  // FCS
  kq: 9, kalpha: 3.8, kp: 10, kr: 7, kbeta: 2.5, lag: 0.05,
  groundTorque: 1.4,
};

export class FlightBody {
  p!: Profile;
  readonly pos: V3 = v3();
  readonly vel: V3 = v3();
  readonly q: Q4 = q4();
  /** body rates rad/s: x = P (roll right), y = Qp (pitch up), z = R (yaw right) */
  readonly w: V3 = v3();
  thr = 0; ab = false;
  /** applied control state (after actuator lag): aero surfaces -1..1, nozzle angles rad */
  private ue = 0; private ua = 0; private ur = 0;
  private np = 0; private ny = 0; private nr = 0; private nv = 0;
  private departT = 0;
  private pathI = 0;
  out: Telemetry = {
    alpha: 0, beta: 0, V: 0, mach: 0, nz: 1, gamma: 0, track: 0, qbar: 0, ctrlEff: 1, nozP: 0, nozY: 0, nozR: 0, viff: 0,
    elev: 0, ail: 0, rud: 0, pstActive: false, alphaLimit: 0, departed: false,
  };
  private game: GameAero; private rule: EnvelopeRule;
  /** last world acceleration (m/s², without gravity) for telemetry / trajectory */
  readonly acc: V3 = v3();

  constructor(game: GameAero, load: LoadState = LOADS.half, rule: EnvelopeRule = 'thrust') {
    this.game = game; this.rule = rule; this.setLoad(load);
  }
  setLoad(load: LoadState) { this.p = buildProfile(this.game, load, this.rule); }

  /** Place the aircraft: attitude q, world velocity v. Rates and control memory reset. */
  reset(pos: V3, q: Q4, vel: V3, thr = 0.8) {
    this.pos.x = pos.x; this.pos.y = pos.y; this.pos.z = pos.z;
    qcopy(q, this.q); this.vel.x = vel.x; this.vel.y = vel.y; this.vel.z = vel.z;
    this.w.x = this.w.y = this.w.z = 0; this.thr = thr; this.ue = this.ua = this.ur = 0;
    this.np = this.ny = this.nr = this.nv = 0; this.departT = 0; this.pathI = 0;
  }

  /** Advance by dt (internally ≤ 1/120 s sub-steps). */
  step(inp: FlightInput, dt: number, env: Env = {}) {
    if (!(dt > 0)) return this.out;
    const n = Math.max(1, Math.ceil(dt / (1 / 120) - 1e-9)), h = dt / n;
    for (let i = 0; i < n; i++) this.sub(inp, h, env);
    return this.out;
  }

  // scratch
  private _u = v3(); private _vb = v3(); private _L = v3(); private _f = v3(); private _t = v3(); private _a = v3();

  private sub(inp: FlightInput, dt: number, env: Env) {
    const p = this.p, g = this.game, o = this.out;
    const engine = env.engine ?? 1, control = env.control ?? 1;
    const { a: sound, sigma } = atmosphere(this.pos.y);
    // engine: same throttle follow and afterburner rule as the V165 model
    this.thr = approach(this.thr, clamp(inp.throttle, 0, 1), dt * 0.8);
    this.ab = inp.ab && engine > 0.3;
    // --- air data -------------------------------------------------------------
    const vb = rotateInv(this.q, this.vel, this._vb);
    const V = len(vb);
    const u = this._u;
    if (V > 0.05) { u.x = vb.x / V; u.y = vb.y / V; u.z = vb.z / V; } else { u.x = 0; u.y = 0; u.z = 1; }
    const aeroOn = smoothstep(0.2, 4, V);
    const alpha = Math.atan2(-u.y, u.z);
    const beta = Math.asin(clamp(u.x, -1, 1));
    const M = V / sound;
    const qn = (sigma * V * V) / p.Vs2;                        // dynamic pressure relative to stall speed at SL
    const vn = (Math.sqrt(sigma) * V) / p.Vs;                  // for damping (∝ ρV)
    const Q = (G0 * qn / p.clMax) * p.massK * aeroOn;          // lift acceleration per unit CL
    const co = coeffs(p, alpha);
    const T = g.thrust(this.thr, this.ab, sigma, M) * p.massK * engine;
    const Tpos = Math.max(0, T);
    // lift direction ⟂ velocity, ⟂ span (body X): (0, u.z, -u.y) normalised
    const Ll = Math.hypot(u.z, u.y);
    const L = this._L; if (Ll > 1e-6) { L.x = 0; L.y = u.z / Ll; L.z = -u.y / Ll; } else { L.x = 0; L.y = 1; L.z = 0; }
    // thrust direction from nozzle deflection (pitch +: tail pushed down; yaw +: tail pushed left) or VIFF (down)
    const t = this._t;
    if (p.tvc.type === 'swivel') { t.x = 0; t.y = Math.sin(this.nv); t.z = Math.cos(this.nv); }
    else { t.x = Math.sin(this.ny); t.y = -Math.sin(this.np); t.z = Math.cos(this.np) * Math.cos(this.ny); }
    // --- flight control system --------------------------------------------------
    const worldL = rotate(this.q, L, this._f);
    const gL = G0 * worldL.y;                                   // lift-direction accel needed to hold the path
    const aLiftNow = Q * co.cl + T * dot(t, L);
    const pathRate = V > 3 ? (aLiftNow - gL) / V : 0;
    const pst = !!inp.pst && !env.onGround && p.aPST > p.aNorm + 2 * DEG;
    const stick = clamp(inp.pitch, -1, 1), ail = clamp(inp.roll, -1, 1), rud = clamp(inp.yaw, -1, 1);
    const tvOnP = p.tvc.type === '2d' || p.tvc.type === 'canted';
    let qCmd: number, aLim = pst ? p.aPST : p.aNorm, kulbitOn = false;
    if (env.onGround) {
      qCmd = stick * g.pitchRate * 0.55;
    } else {
      // stick sets the flight-path turn rate in the lift plane (same feel as the old pitch-rate law) ...
      const qMax = g.pitchRate * 1.1;
      let wCmd = stick >= 0 ? stick * qMax : stick * qMax * 0.6;
      // path hold: the integral of path-rate error is an angle error in the lift plane; feeding it back keeps a
      // neutral stick on the same flight path while speed changes (no slow climb or sink as the AoA trims)
      if (Math.abs(alpha) < p.aStall && V > p.Vs * 0.8) {
        this.pathI = clamp(this.pathI + (pathRate - wCmd) * dt, -0.25, 0.25);
        wCmd -= 3 * this.pathI;
      } else this.pathI *= Math.exp(-dt * 4);
      const nMax = p.gmax, nMin = -3;
      let aReq = V * wCmd + gL;
      aReq = clamp(aReq, nMin * G0, nMax * G0);
      const clReq = Q > 0.3 ? (aReq - T * L.z) / Q /* undeflected thrust only: nozzle motion must not feed the AoA command */ : (stick > 0 ? 9 : stick < 0 ? -9 : 0);
      let aCmd = alphaForCL(p, clReq);
      // ... and in post-stall mode the second half of stick travel opens AoA beyond the stall up to the envelope
      if (pst && stick > 0.5) aCmd = Math.max(aCmd, p.aNorm + (p.aPST - p.aNorm) * smoothstep(0.5, 1, stick));
      // g limit: the lift peak must not exceed nMax at this speed (closes post-stall entry when too fast)
      const tN = Tpos * Math.sin(p.aStall); // thrust share along the lift direction near the stall AoA
      const nAtPeak = (Q * p.clMax + tN) / G0;
      if (nAtPeak > nMax) aLim = Math.min(aLim, alphaForCL(p, Math.max(0, nMax * G0 - tN * 0.5) / Math.max(Q, 1e-6)));
      aCmd = clamp(aCmd, -p.aNorm * 0.45, aLim);
      qCmd = pathRate * Math.max(0, Math.cos(alpha)) + C.kalpha * (aCmd - alpha);
      // kulbit: thrust-vectoring jets at full aft stick + afterburner below the post-stall speed keep rotating
      kulbitOn = pst && p.kulbit && stick > 0.95 && this.ab && V < p.vPST;
      const rMax = pst ? p.ratePST : Math.max(qMax * 1.5, 25 * DEG);
      if (kulbitOn) qCmd = rMax;
      // predictive limiter: never command a pitch rate the airframe could not stop before the AoA limit
      if (!kulbitOn && qCmd > 0 && alpha > 0) {
        const brake = Math.max(0.4, (C.ctrlP * (g.pitchRate / 0.6) * qn * co.eff) / p.Ip + (tvOnP ? Tpos * p.armP * Math.sin(p.tvc.pitch) : 0) + (qn * C.staticP * p.tune.cmHi * 0.5) / p.Ip);
        // (the limit is on the AoA rate: the body must still turn with the flight path, or the g limit is never reached)
        qCmd = Math.min(qCmd, Math.max(0, pathRate) * Math.max(0, Math.cos(alpha)) + Math.sqrt(2 * brake * Math.max(0, aLim - alpha)));
      }
      qCmd = clamp(qCmd, -rMax, rMax);
      // past the limit (released key, overshoot): drive back hard
      if (!kulbitOn && alpha > aLim + 3 * DEG) qCmd = Math.min(qCmd, -(alpha - aLim) * 2.5);
    }
    // roll: rotate about the velocity vector (stability-axis roll); authority fades post-stall unless TVC helps
    const hiA = smoothstep(p.aStall, p.aStall + 35 * DEG, Math.abs(alpha));
    const rollMax = g.rollRate * (1 - (1 - p.tune.rollHi) * hiA) * (env.onGround ? 0 : 1);
    const ca = Math.cos(alpha), sa = Math.sin(alpha);
    // the velocity-vector roll needs yaw rate μ̇·sinα: cap μ̇ by what the yaw axis can deliver, so the FCS rolls
    // around the flight path instead of corkscrewing round the body axis and building sideslip
    const yawCap = pst ? p.yawPST * 1.1 : g.yawRate * 1.6;
    const muMax = Math.abs(sa) > 0.15 ? Math.min(rollMax, yawCap / Math.abs(sa)) : rollMax;
    const mu = ail * muMax;
    const yawHi = (p.tune.yawHi ?? 0) * hiA;
    const yawMax = pst ? Math.max(p.yawPST, g.yawRate) : g.yawRate + Math.max(0, p.yawPST - g.yawRate) * yawHi;
    let pCmd = mu * ca, rCmd = mu * sa + rud * yawMax;
    // turn coordination: null sideslip (weaker in post-stall mode so the falling leaf stays the pilot's)
    if (!env.onGround) rCmd += -beta * C.kbeta * (pst ? 0.35 : 1 - 0.65 * yawHi) * aeroOn;
    // --- control power ---------------------------------------------------------
    const eff = co.eff * control * aeroOn;
    const aP = (C.ctrlP * (g.pitchRate / 0.6) * qn * eff) / p.Ip;
    const aR = (C.dampR * (g.rollRate / 1.6) * qn * eff) / p.Ir;
    const effY = (1 - 0.75 * (1 - 0.7 * (p.tune.yawHi ?? 0)) * smoothstep(25 * DEG, 60 * DEG, Math.abs(alpha))) * control * aeroOn;
    const aY = (C.ctrlY * (g.yawRate / 0.3) * qn * effY) / p.Iy;
    const tv = p.tvc, tvOn = tv.type === '2d' || tv.type === 'canted';
    const tP = tvOn ? Tpos * p.armP : 0; // TVC pitch accel per unit sin(δ)
    const tY = tv.type === 'canted' ? Tpos * p.armY : 0;
    const tR = tvOn ? Tpos * p.armR : 0;
    // --- natural moments -------------------------------------------------------
    // relaxed stability: pitch-up that grows to 45° (the FCS holds it back below the limiter); past the pitch-down
    // break aPD the tail / body give a strong nose-down moment, which is what ends a cobra
    const aPD = p.tune.aPD * DEG, w2 = smoothstep(aPD - 18 * DEG, aPD + 18 * DEG, Math.abs(alpha));
    let natP = ((qn * C.staticP * aeroOn) / p.Ip) * (p.tune.rel * Math.sin(2 * alpha) * (1 - smoothstep(40 * DEG, 70 * DEG, Math.abs(alpha))) - p.tune.cmHi * Math.sin(alpha) * w2)
      - (C.dampP * vn * this.w.y) / p.Ip;
    if (env.onGround) {
      const liftFrac = clamp(aLiftNow / G0, 0, 1);
      natP -= C.groundTorque * (1 - liftFrac);
    }
    // directional stability fades with AoA (fin in the wake) and reverses past cnFade -> wing rock / falling leaf
    const fade = p.tune.cnFade * DEG;
    const cnb = C.cnb * (1 - 1.6 * smoothstep(fade * 0.7, fade * 1.25, Math.abs(alpha)));
    let natY = (-cnb * qn * Math.sin(beta) * aeroOn) / p.Iy - (C.dampY * vn * this.w.z * (1 - 0.7 * hiA)) / p.Iy;
    let natR = (C.dihedral * qn * Math.sin(beta) * aeroOn * Math.cos(alpha)) / p.Ir - (C.dampR * vn * this.w.x) / p.Ir;
    // departure: autorotation once yaw builds post-stall on aircraft without vectoring
    const dep = p.tune.depart * smoothstep(p.aStall + 5 * DEG, p.aStall + 30 * DEG, alpha) * qn * aeroOn;
    if (dep > 0) { const sr = Math.sign(this.w.z) * Math.min(1, Math.abs(this.w.z) / 0.6); natY += 0.9 * dep * sr / p.Iy; natR += 0.6 * dep * sr / p.Ir; }
    // --- allocation: aero surfaces first, vectoring for the rest --------------------
    // feed-forward cancels the known natural moments in attached flow only; post-stall the rate loop works alone,
    // so the airframe's own tendencies (nose-down break, wing rock) still show
    // (full cancellation well inside the stall, so very stable heavy jets still reach their g limit)
    const ff = (1 - hiA) * (1 - 0.2 * smoothstep(p.aStall * 0.5, p.aStall, Math.abs(alpha)));
    const needP = C.kq * (qCmd - this.w.y) - natP * ff;
    const needR = C.kp * (pCmd - this.w.x) - natR * ff;
    const needY = C.kr * (rCmd - this.w.z) - natY * ff;
    const ueT = aP > 1e-6 ? clamp(needP / aP, -1, 1) : 0;
    const uaT = aR > 1e-6 ? clamp(needR / aR, -1, 1) : 0;
    const urT = aY > 1e-6 ? clamp(needY / aY, -1, 1) : 0;
    const k = 1 - Math.exp(-dt / C.lag);
    this.ue += (ueT - this.ue) * k; this.ua += (uaT - this.ua) * k; this.ur += (urT - this.ur) * k;
    const rate = tv.rate * dt;
    if (tvOn) {
      const remP = needP - this.ue * aP, remR = needR - this.ua * aR, remY = needY - this.ur * aY;
      const npT = tP > 1e-6 ? Math.asin(clamp(remP / tP, -Math.sin(tv.pitch), Math.sin(tv.pitch))) : 0;
      const nyT = tY > 1e-6 ? Math.asin(clamp(remY / tY, -Math.sin(tv.yaw), Math.sin(tv.yaw))) : 0;
      const nrT = tR > 1e-6 ? Math.asin(clamp(remR / tR, -Math.sin(tv.roll), Math.sin(tv.roll))) : 0;
      this.np = approach(this.np, npT, rate); this.ny = approach(this.ny, nyT, rate); this.nr = approach(this.nr, nrT, rate);
    } else if (tv.type === 'swivel') {
      // AV-8B VIFF: in post-stall mode aft stick swivels the nozzles down (thrust becomes lift, speed bleeds)
      const want = pst && !env.onGround ? clamp((stick - 0.2) / 0.8, 0, 1) * 60 * DEG : 0;
      this.nv = approach(this.nv, want, rate);
    }
    // --- angular acceleration ----------------------------------------------------
    let dP = natR + this.ua * aR + Math.sin(this.nr) * tR;
    let dQ = natP + this.ue * aP + Math.sin(this.np) * tP + (tv.type === 'swivel' ? Math.sin(this.nv) * Tpos * 0.02 : 0);
    let dR = natY + this.ur * aY + Math.sin(this.ny) * tY;
    if (env.onGround) { dP = -this.w.x * 20; this.w.x *= Math.exp(-dt * 20); }
    this.w.x += dP * dt; this.w.y += dQ * dt; this.w.z += dR * dt;
    if (env.onGround) this.w.z *= Math.exp(-dt * 6);
    // --- linear acceleration (body frame), then world ----------------------------
    const a = this._a;
    const lift = Q * co.cl + (env.holdPath ? env.holdPath * Math.max(0, gL - aLiftNow) : 0);
    const par = g.parasite(sigma, V, M) * p.massK * (1 + 1.2 * Math.sin(alpha) ** 2) * (env.gear ? 1.6 : 1) * (inp.brake && !env.onGround ? 4 : 1);
    const drag = Q * co.cd + par;
    const side = -Q * C.sideCY * p.clMax * Math.sin(beta);
    a.x = L.x * lift - u.x * drag + side + t.x * T;
    a.y = L.y * lift - u.y * drag + t.y * T;
    a.z = L.z * lift - u.z * drag + t.z * T;
    if (env.onGround && V > 0.1) { const fr = inp.brake || this.thr < 0.05 ? 7 : 0.4; a.x -= u.x * fr; a.y -= u.y * fr; a.z -= u.z * fr; }
    const aw = rotate(this.q, a, this._f);
    this.acc.x = aw.x; this.acc.y = aw.y; this.acc.z = aw.z;
    this.vel.x += aw.x * dt; this.vel.y += (aw.y - G0) * dt; this.vel.z += aw.z * dt;
    // --- attitude, position --------------------------------------------------------
    // body angular velocity in body axes: roll right = +Z, pitch up = -X, yaw right = -Y
    qintegrate(this.q, { x: -this.w.y, y: -this.w.z, z: this.w.x }, dt);
    this.pos.x += this.vel.x * dt; this.pos.y += this.vel.y * dt; this.pos.z += this.vel.z * dt;
    // --- telemetry -------------------------------------------------------------------
    const Vw = len(this.vel);
    o.alpha = alpha; o.beta = beta; o.V = Vw; o.mach = Vw / sound; o.qbar = qn; o.ctrlEff = eff;
    o.nz = (a.y) / G0; // load factor along body up (what the pilot feels)
    o.gamma = Vw > 0.1 ? Math.asin(clamp(this.vel.y / Vw, -1, 1)) : 0;
    o.track = Math.atan2(this.vel.x, this.vel.z);
    o.nozP = this.np; o.nozY = this.ny; o.nozR = this.nr; o.viff = this.nv;
    o.elev = this.ue; o.ail = this.ua; o.rud = this.ur;
    o.pstActive = pst && Math.abs(alpha) > p.aNorm + 3 * DEG || kulbitOn;
    o.alphaLimit = aLim;
    this.departT = (!tvOn && Math.abs(this.w.z) > 50 * DEG && Math.abs(alpha) > p.aStall) ? this.departT + dt : Math.max(0, this.departT - dt * 2);
    o.departed = this.departT > 1.0;
  }

  /** Cross product helper exposed for adapters (lift direction in world). */
  static liftDir(q: Q4, vel: V3, out: V3 = v3()): V3 {
    const vb = rotateInv(q, vel), V = len(vb) || 1;
    const u = { x: vb.x / V, y: vb.y / V, z: vb.z / V };
    const L = cross(u, X);
    const l = len(L) || 1;
    return rotate(q, { x: L.x / l, y: L.y / l, z: L.z / l }, out);
  }
}
