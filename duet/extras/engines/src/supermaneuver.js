// 钢铁前线 · 可操纵的过失速超机动模型
// Steel Horizon — player-controlled post-stall / supermaneuver flight model.
//
// Not an animation: a small rigid-body simulation (velocity vector separate
// from the nose, pitch/roll/yaw rates, inertia from mass) that the game runs
// INSTEAD of its own nose-follows-velocity model while the player is in a
// high-AoA state. The player flies it with the normal stick/rudder/throttle.
// What is possible comes out of the physics:
//   · aero control power ∝ dynamic pressure and fades past stall,
//   · thrust-vectoring power ∝ thrust · sin(deflection) · arm (needs throttle),
//   · inertia ∝ mass, so full fuel and stores make every move slower,
//   · energy: speed bleeds hard at high AoA; too slow and authority is gone.
// A light assist ("适度可控") keeps it playable: an AoA limiter whose ceiling
// depends on aircraft class and load, rate damping, and auto-recovery when the
// stick is released. Departures (spins) are possible on aircraft without
// thrust vectoring if the player keeps pulling past what the airframe can do.
//
// Axes (same as the game): body +Z = nose, +Y = up, +X = LEFT wing.
// Pitch-up is a negative rotation about +X, yaw-right negative about +Y,
// roll-right positive about +Z.

import { BY_ID } from './engineData.js';
import { thrustN, massOf, atmosphere, spoolStep, abStep, G0, STALL } from './enginePerf.js';

const D = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sgn = x => (x < 0 ? -1 : 1);

// Public length / span, m (span spread for swing wings).
export const DIMS = { f22: [18.9, 13.6], f35a: [15.7, 10.7], f15ex: [19.4, 13.05], f16c: [15, 9.96], fa18e: [18.3, 13.6], f14d: [19.1, 19.5], typhoon: [15.96, 10.95], rafale: [15.27, 10.8], gripen: [14.1, 8.4], m2000: [14.36, 9.13],
  su57: [20.1, 14.1], su35: [21.9, 15.3], mig31: [22.7, 13.5], j20: [21.2, 13], j16: [21.9, 14.7], j10c: [16.9, 9.75], su34: [23.3, 14.7], f4e: [19.2, 11.7], j35: [17.3, 11.5], f16a: [15, 9.96], f16b: [15, 9.96], f16d: [15, 9.96],
  f15a: [19.43, 13.05], f15c: [19.43, 13.05], f15e: [19.43, 13.05], su27: [21.9, 14.7], su27ub: [21.9, 14.7], su30sm: [21.9, 14.7], su33: [21.2, 14.7], j11b: [21.9, 14.7], j15: [21.9, 14.7], meteorf8: [13.6, 11.3], mirage3c: [15, 8.22],
  t4: [44.5, 22], h6k: [34.8, 33], tu22m: [42.5, 34.3], b1b: [44.5, 41.8], b2: [21, 52.4], b21: [20, 45], h6n: [34.8, 33], mig29: [17.3, 11.4], mig21: [14.7, 7.15], su25: [15.5, 14.4], a10: [16.3, 17.5], av8b: [14.1, 9.25],
  tornado: [16.7, 13.9], f117: [20.1, 13.2], f5e: [14.4, 8.1], viggen: [16.4, 10.6], kf21: [16.9, 11.2] };

// Per-class handling. Angles in degrees. (Game tuning, documented as estimates.)
// aStall: CL peak · aNorm: limiter in normal mode · aSM: limiter with the SM key ·
// cmNose: natural nose-down moment at high AoA (helps cobra recovery) ·
// cnFade: AoA where directional stability goes away (falling-leaf onset) ·
// depart: tendency to depart when pulled past aSM.
export const SM_CLASS = {
  tvc:     { aStall: 32, aNorm: 30, aSM: 120, cmNose: .1, cnFade: 40, depart: 0,   rateSM: 110 },
  aero:    { aStall: 32, aNorm: 26, aSM: 110, cmNose: .32, cnFade: 38, depart: .5,  rateSM: 75 },
  hialpha: { aStall: 38, aNorm: 50, aSM: 62,  cmNose: .14, cnFade: 32, depart: .25, rateSM: 45 },
  fcs:     { aStall: 26, aNorm: 26, aSM: 30,  cmNose: .12, cnFade: 30, depart: .35, rateSM: 30 },
  heavy:   { aStall: 18, aNorm: 16, aSM: 18,  cmNose: .05, cnFade: 25, depart: .2,  rateSM: 12 },
  viff:    { aStall: 24, aNorm: 22, aSM: 26,  cmNose: .05, cnFade: 30, depart: .2,  rateSM: 40 },
};
// Aircraft-specific overrides (deg).
const OVR = { f22: { aNorm: 60, aSM: 75, rateSM: 80 }, su30sm: { aSM: 110, rateSM: 85 }, fa18e: { aNorm: 50, aSM: 62 }, f35a: { aNorm: 50, aSM: 55 }, j20: { aNorm: 40, aSM: 60 },
  f14d: { aNorm: 30, aSM: 45, depart: .5 }, mig29: { aSM: 90 }, typhoon: { aNorm: 30, aSM: 32 }, rafale: { aNorm: 29, aSM: 32 }, f16a: { aNorm: 25 }, f16b: { aNorm: 25 }, f16c: { aNorm: 25 }, f16d: { aNorm: 25 },
  f4e: { aNorm: 22, aSM: 28, depart: .7 }, mig21: { aNorm: 28 }, f15a: { aNorm: 30, aSM: 35 }, f15c: { aNorm: 30, aSM: 35 }, f15e: { aNorm: 28, aSM: 30 }, f15ex: { aNorm: 30, aSM: 35 } };

/** Everything the sim needs for one aircraft at one load state. */
export function smProfile(id, load = { fuel: .5, stores: .5 }) {
  const a = BY_ID[id];
  const cls = { ...SM_CLASS[a.sm], ...(OVR[id] || {}) };
  const m = massOf(a, load), mass = m.total, refM = massOf(a, { fuel: .5, stores: .5 }).total;
  const [L, b] = DIMS[id];
  const Vs = (STALL[id] ?? 55);
  const clMax = 1.45 + (a.sm === 'tvc' || a.sm === 'aero' ? .15 : 0);
  const S = 2 * refM * G0 / (1.225 * Vs * Vs * clMax); // wing area consistent with game stall speed
  const c = S / b;
  const storesFrac = a.payload ? m.stores / a.payload : 0;
  // Load gates the supermaneuver envelope: stores hang drag and mass far from CG.
  const heavy = mass / refM;
  let aSM = cls.aSM;
  if (a.sm === 'aero') aSM = heavy > 1.08 || storesFrac > .35 ? cls.aNorm + 6 : cls.aSM * clamp(1.5 - heavy * .5, .75, 1);
  if (a.sm === 'tvc') aSM = cls.aSM * clamp(1.45 - heavy * .45, .6, 1.05);
  if (a.sm === 'hialpha') aSM = cls.aSM - 10 * storesFrac;
  // Thrust gate (user rule: any jet whose thrust is enough can pull its nose up, even from a stall):
  // static reheat T/W at THIS load opens the post-stall envelope beyond the class limit.
  const twNow = thrustN(a, { throttle: 1, ab: a.ab ? 1 : 0 }) / .95 / (mass * G0);
  const gate = a.sm === 'heavy' ? 0 : clamp((twNow - .78) / .42, 0, 1) * (1 - .5 * storesFrac);
  const aThrust = cls.aNorm + (100 - cls.aNorm) * gate;
  aSM = Math.max(aSM, aThrust);
  const rateSM = Math.max(cls.rateSM, 30 + 60 * gate);
  const cmNose = Math.max(cls.cmNose, .22 * gate);
  return {
    id, a, cls, mass, refM, L, b, S, c, clMax, storesFrac,
    aStall: cls.aStall * D, aNorm: cls.aNorm * D, aSM: aSM * D, rateSM: rateSM * D, twNow, gate, cmNose,
    Iroll: mass * (.22 * b) ** 2 * (1 + 1.2 * storesFrac),
    Ipitch: mass * (.27 * L) ** 2 * (1 + .3 * storesFrac),
    Iyaw: mass * (.3 * L) ** 2 * (1 + .4 * storesFrac),
    armTVC: .45 * L,
    cd0: .022 + .02 * storesFrac,
    tvc: a.tvc,
  };
}

// ----------------------------------------------------------- aerodynamics
function coeffs(P, alpha) {
  const as = P.aStall, ab = Math.abs(alpha), s = sgn(alpha);
  // linear → stall break → flat-plate post-stall, blended smoothly
  const k = P.clMax / as;
  const lin = k * ab;
  const post = 1.15 * Math.sin(2 * ab);               // CN·sinα·cosα form, peaks at 45°
  const w = clamp((ab - as) / (12 * D), 0, 1), w2 = w * w * (3 - 2 * w);
  const cl = s * ((ab <= as ? lin : P.clMax * (1 - .25 * w2)) * (1 - w2) + post * w2 * Math.max(P.clMax / 1.15, .9));
  const cd = P.cd0 + .09 * cl * cl * (1 - w2) + 2.0 * Math.sin(ab) ** 2 * (.15 + .85 * w2);
  return { cl, cd, eff: 1 - .82 * w2 };                // eff: control-surface effectiveness factor
}

/** Body-frame vector helpers (no three.js dependency). */
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qrot = (q, v) => { const [x, y, z, w] = q, [a, b, c] = v; const ix = w * a + y * c - z * b, iy = w * b + z * a - x * c, iz = w * c + x * b - y * a, iw = -x * a - y * b - z * c;
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x]; };
const qinv = q => [-q[0], -q[1], -q[2], q[3]];
const qnorm = q => { const l = Math.hypot(...q); return q.map(v => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = v => Math.hypot(v[0], v[1], v[2]);
const nrm = v => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

// -------------------------------------------------------------------- sim
export class PostStall {
  /**
   * @param id aircraft id
   * @param load {fuel, stores}
   * @param init {pos:[x,y,z], q:[x,y,z,w], vel:[x,y,z], throttle, ab}
   */
  constructor(id, load, init) {
    this.P = smProfile(id, load);
    this.pos = [...init.pos]; this.q = [...init.q]; this.vel = [...init.vel];
    this.w = [0, 0, 0];               // body rates: [pitch-up, yaw-right, roll-right] rad/s
    this.spool = init.throttle ?? 1; this.abT = init.ab ?? 0;
    this.nozzle = { pitch: 0, yaw: 0, left: 0, right: 0 }; // deg, for visuals
    this.t = 0; this.departed = 0; this.releaseT = 0; this.calmT = 0;
    this.out = {};
  }

  /** input: {pitch, roll, yaw ∈ [-1,1], throttle 0..1, ab bool, sm bool} */
  step(input, dt) {
    const h = Math.min(dt, 1 / 120), n = Math.max(1, Math.round(dt / h));
    for (let i = 0; i < n; i++) this._sub(input, dt / n);
    return this.out;
  }

  _sub(inp, dt) {
    const P = this.P, a = P.a, cls = P.cls;
    this.t += dt;
    this.spool = spoolStep(a, this.spool, clamp(inp.throttle ?? 1, 0, 1), dt);
    this.abT = abStep(a, this.abT, inp.ab && this.spool > .95 ? 1 : 0, dt);
    const { sigma, a: sound } = atmosphere(this.pos[1]);
    const rho = 1.225 * sigma;
    const qi = qinv(this.q), vb = qrot(qi, this.vel), V = Math.max(1, len(vb));
    const alpha = Math.atan2(-vb[1], vb[2]);                    // nose above flight path → +
    const beta = Math.asin(clamp(-vb[0] / V, -1, 1));            // wind from the right → +
    const M = V / sound, qd = .5 * rho * V * V;
    const T = thrustN(a, { throttle: this.spool, ab: this.abT, alt: this.pos[1], mach: M, spool: this.spool });
    const co = coeffs(P, alpha);

    // --- control power (needed first: the limiter brakes by what is available) ---
    const aeroPitch = .3 * qd * P.S * P.c * (.15 + .85 * co.eff);      // N·m
    const tv = P.tvc, tvMax = (tv.pitch || 0) * D;
    const tvcPitch = tv.type === '2d' || tv.type === 'canted' ? T * Math.sin(tvMax) * P.armTVC * (tv.type === 'canted' ? Math.cos(tv.cant * D * .5) : 1) : 0;
    const viffOn = tv.type === 'swivel' && !!inp.sm;
    const viff = viffOn ? T * .18 * P.L * .12 : 0;
    const pitchCap = aeroPitch + tvcPitch * this._tvcAvail() + viff;
    const accAvail = pitchCap / P.Ipitch;                                 // rad/s²

    // --- assist / limiter ------------------------------------------------
    const sm = !!inp.sm;
    const stick = clamp(inp.pitch ?? 0, -1, 1), rud = clamp(inp.yaw ?? 0, -1, 1), ail = clamp(inp.roll ?? 0, -1, 1);
    const neutral = Math.abs(stick) < .08 && Math.abs(rud) < .08 && Math.abs(ail) < .08;
    this.releaseT = neutral ? this.releaseT + dt : 0;
    const gRate = (a.g * G0) / V;
    // Kulbit: thrust-vectoring jets at full stick + afterburner may rotate past the AoA ceiling.
    const kulbit = sm && a.sm === 'tvc' && tv.type === 'canted' && stick > .95 && this.abT > .5 && P.aSM > 90 * D;
    const aLim = kulbit ? Infinity : sm ? P.aSM : P.aNorm;
    let qCmd;
    if (sm) {
      // SM mode: stick commands angle of attack (full aft = class/load ceiling)
      const rMax = Math.max(P.rateSM, gRate);
      const aCmd = stick >= 0 ? stick * P.aSM : stick * P.aSM * .4;
      qCmd = kulbit ? rMax : clamp((aCmd - alpha) * 3, -rMax, rMax);
    } else {
      const rMax = Math.min(gRate, (a.sm === 'tvc' ? 38 : 28) * D);
      qCmd = stick * rMax;
    }
    // predictive wall: never command a rate the airframe cannot stop before the ceiling
    if (qCmd > 0 && isFinite(aLim)) qCmd = Math.min(qCmd, Math.sqrt(Math.max(0, 2 * accAvail * (a.sm === 'aero' ? 1.3 : .8) * (aLim - alpha))));  // aero class: strong natural nose-down helps stop
    if (alpha > aLim) qCmd = Math.min(qCmd, -(alpha - aLim) * 2.5);
    if (alpha < -P.aNorm * .6) qCmd = Math.max(qCmd, (-P.aNorm * .6 - alpha) * 2.5);
    // auto-recovery after the stick is released for 0.6 s: fly AoA back to ~8°
    if (this.releaseT > .6) qCmd = clamp(-(alpha - 8 * D) * 1.6, -P.rateSM, P.rateSM);
    const pCmd = ail * (a.sm === 'heavy' ? 60 : 200) * D * (alpha > P.aStall ? .35 : 1);
    const rCmd = rud * 35 * D;

    // --- control power ---------------------------------------------------
    const aeroRoll = .06 * qd * P.S * P.b * co.eff * (alpha > 35 * D ? .3 : 1);
    const aeroYaw = .05 * qd * P.S * P.b * Math.max(.25, Math.cos(alpha) * co.eff + .25);
    const tvcYaw = tv.type === 'canted' ? T * Math.sin((tv.yaw || 0) * D) * Math.sin(tv.cant * D) * P.armTVC : 0;
    const tvcRoll = tv.type === 'canted' ? T * .5 * Math.sin(tvMax) * Math.cos(tv.cant * D) * .9 : 0; // differential, ~0.9 m half-spacing

    // --- natural aero moments ------------------------------------------
    const relaxed = a.sm === 'heavy' ? 1 : .35;                         // FBW fighters: near-neutral static margin
    const mStatic = -qd * P.S * P.c * (relaxed * .05 * Math.sin(2 * alpha) + P.cmNose * Math.max(0, Math.sin(Math.abs(alpha)) - .55) * sgn(alpha));
    const mDamp = -qd * P.S * P.c * 6 * this.w[0] * P.c / (2 * V);
    // directional stability fades with AoA → wing rock / falling leaf
    const cnb = .12 * (1 - 2 * clamp((Math.abs(alpha) - cls.cnFade * D * .7) / (cls.cnFade * D * .6), 0, 1));
    const nStatic = qd * P.S * P.b * cnb * beta;
    const lStatic = -qd * P.S * P.b * .05 * beta * (1 + 2 * Math.sin(Math.abs(alpha)));
    const nDamp = -qd * P.S * P.b * .25 * this.w[1] * P.b / (2 * V);
    const lDamp = -qd * P.S * P.b * .35 * this.w[2] * P.b / (2 * V);

    // --- controller: rate error → moment, saturated by available power ---
    const sat = (want, cap) => clamp(want, -cap, cap);
    const Mp = sat(P.Ipitch * 6 * (qCmd - this.w[0]) - mStatic, pitchCap);
    const yawCap = aeroYaw * .6 + tvcYaw * this._tvcAvail();
    const Myaw = sat(P.Iyaw * 4 * (rCmd - this.w[1]) - (sm ? 0 : nStatic), yawCap);
    const rollCap = aeroRoll + tvcRoll * this._tvcAvail();
    const Mroll = sat(P.Iroll * 5 * (pCmd - this.w[2]) - (sm ? 0 : lStatic), rollCap);

    // departure: pulling hard past the limit on a non-TVC airframe can spin it
    if (alpha > P.aSM + 8 * D && stick > .6 && tv.type === 'none') this.departed = Math.min(1, this.departed + dt * cls.depart);
    if (alpha > 95 * D && tv.type === 'none' && this.w[0] > 0) this.departed = Math.min(1, this.departed + dt * cls.depart * .5);
    else this.departed = Math.max(0, this.departed - dt * (neutral ? .6 : .15));
    const spinYaw = this.departed * qd * P.S * P.b * .05 * sgn(this.w[1] || beta || 1);

    // --- integrate rotation --------------------------------------------
    this.w[0] += (Mp + mStatic + mDamp) / P.Ipitch * dt;
    this.w[1] += (Myaw + nStatic + nDamp + spinYaw) / P.Iyaw * dt;
    this.w[2] += (Mroll + lStatic + lDamp) / P.Iroll * dt;
    // body axis rotation: pitch-up = -X, yaw-right = -Y, roll-right = +Z
    const wx = -this.w[0], wy = -this.w[1], wz = this.w[2];
    const ang = Math.hypot(wx, wy, wz) * dt;
    if (ang > 1e-9) { const s = Math.sin(ang / 2) / (ang / dt); this.q = qnorm(qmul(this.q, [wx * s, wy * s, wz * s, Math.cos(ang / 2)])); }

    // --- forces (world) ------------------------------------------------
    const vhat = nrm(vb), X = [1, 0, 0];
    const liftDir = nrm(cross(vhat, X));
    const L = qd * P.S * co.cl, Dg = qd * P.S * co.cd;
    const Yf = -qd * P.S * .6 * beta;
    // nozzle deflection used this step (for visuals and thrust direction)
    // FCS shares the pitch moment between surfaces and nozzles in proportion to their power
    const tvcUse = tvcPitch > 0 ? clamp(Mp / Math.max(1, pitchCap), -1, 1) * this._tvcAvail() : 0;
    const dP = tvcUse * tvMax;
    const fb = [-Dg * vhat[0] + L * liftDir[0] + Yf, -Dg * vhat[1] + L * liftDir[1], -Dg * vhat[2] + L * liftDir[2]];
    fb[1] += -T * Math.sin(dP); fb[2] += T * Math.cos(dP);
    if (viffOn) { const th = this.nozzle.pitch * D; fb[1] += T * Math.sin(th) * .9 + T * Math.sin(dP); fb[2] -= T * (1 - Math.cos(th)); } // nozzles swung down: thrust → lift
    const fw = qrot(this.q, fb);
    const m = P.mass;
    this.vel[0] += fw[0] / m * dt; this.vel[1] += (fw[1] / m - G0) * dt; this.vel[2] += fw[2] / m * dt;
    for (let k = 0; k < 3; k++) this.pos[k] += this.vel[k] * dt;

    // nozzle visual state (deg)
    const yawUse = tvcYaw > 0 ? clamp(Myaw / Math.max(1, yawCap), -1, 1) : 0;
    const rollUse = tvcRoll > 0 ? clamp(Mroll / Math.max(1, rollCap), -1, 1) : 0;
    const nz = this.nozzle;
    const rate = (tv.rate || 60) * dt;
    const toward = (cur, tgt) => cur + clamp(tgt - cur, -rate, rate);
    nz.pitch = toward(nz.pitch, dP / D);
    nz.yaw = toward(nz.yaw, yawUse * (tv.yaw || 0));
    nz.left = toward(nz.left, clamp(dP / D + rollUse * (tv.pitch || 0) * .6, -tv.pitch || 0, tv.pitch || 0));
    nz.right = toward(nz.right, clamp(dP / D - rollUse * (tv.pitch || 0) * .6, -tv.pitch || 0, tv.pitch || 0));
    if (tv.type === 'swivel') nz.pitch = toward(nz.pitch, sm ? 60 : 0);

    // stable → OK to hand back to the game's model
    const calm = Math.abs(alpha) < 14 * D && Math.abs(beta) < 6 * D && Math.hypot(...this.w) < 25 * D;
    this.calmT = calm ? this.calmT + dt : 0;
    const fwd = qrot(this.q, [0, 0, 1]);
    this.out = { alpha: alpha / D, beta: beta / D, speed: len(this.vel), mach: M, thrust: T, departed: this.departed,
      pitchRate: this.w[0] / D, yawRate: this.w[1] / D, rollRate: this.w[2] / D, nozzle: { ...nz }, canExit: this.calmT > .5,
      pitchAngle: Math.asin(clamp(fwd[1], -1, 1)) / D, alt: this.pos[1], camera: cameraHint(alpha, this.w, P),
      loadG: L / (m * G0), aLimit: aLim / D };
  }

  _tvcAvail() { return clamp((this.spool - .3) / .5, 0, 1); }     // nozzles need engine flow

  /** Game state to write back each frame. */
  toGame() {
    const s = len(this.vel);
    return { q: [...this.q], x: this.pos[0], y: this.pos[1], z: this.pos[2], vx: this.vel[0], vy: this.vel[1], vz: this.vel[2], speed: s, thr: this.spool, ab: this.abT > .5 };
  }
}

/** When the game should switch a jet into the post-stall sim. */
export function shouldEnter(id, gameState, input) {
  const a = BY_ID[id];
  if (!input.sm) return false;
  if (a.sm === 'heavy') return false;
  return input.pitch > .5 || Math.abs(input.yaw) > .6;
}

/**
 * Camera framing: during the move pull the chase camera back and up and aim
 * between nose and flight path, so the player sees the nose rising over the
 * velocity vector (“镜头拉远拉高”).
 */
export function cameraHint(alpha, w, P) {
  const ab = Math.min(1, Math.abs(alpha) / (70 * D));
  const spin = Math.min(1, Math.hypot(...w) / (90 * D));
  return {
    distance: 1 + .55 * ab + .35 * spin,        // × normal chase distance
    height: .25 * ab + .15 * spin,              // × aircraft length, extra height
    lookAtVelocity: .35 + .4 * ab,              // 0 = look along nose, 1 = along flight path
    fovAdd: 6 * ab,                              // degrees
  };
}

/** Feasibility summary per aircraft and load (for the table / docs). */
export function feasibility(id, load) {
  const P = smProfile(id, load), a = P.a;
  const tw = thrustN(a, { throttle: 1, ab: a.ab ? 1 : 0 }) / .95 / (P.mass * G0);
  const tvc = a.tvc.type;
  const can = {
    cobra: P.aSM > 80 * D,
    kulbit: a.sm === 'tvc' && tw > .85 && P.aSM > 90 * D && tvc !== '2d',
    fallingLeaf: P.aSM > 45 * D,
    jturn: a.sm === 'tvc' && P.aSM > 70 * D,
    viff: a.sm === 'viff',
  };
  return { aNorm: +(P.aNorm / D).toFixed(0), aSM: +(P.aSM / D).toFixed(0), tw: +tw.toFixed(2), thrustGate: +P.gate.toFixed(2), ...can };
}
