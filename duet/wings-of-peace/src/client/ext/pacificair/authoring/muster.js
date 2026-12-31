// Adapted from Kenton-GMI/muster-ww2 @ 7d2fa86ebc3b999eaf085831cdcd5dccefea63d4
// Copyright (c) 2026 Kenton Wang. MIT. See ../licenses/Muster-MIT.txt
// kit/geom.ts
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
var V3 = THREE.Vector3;
function curve(keys) {
  const n = keys.length;
  const xs = keys.map((k) => k[0]), ys = keys.map((k) => k[1]);
  const d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i], b = m[i + 1] / d[i];
    const h = a * a + b * b;
    if (h > 9) {
      const t = 3 / Math.sqrt(h);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0] + m[0] * (x - xs[0]);
    if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
var lerp = (a, b, t) => a + (b - a) * t;
var clamp = (x, a, b) => x < a ? a : x > b ? b : x;
var smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
function cosSpace(n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push((1 - Math.cos(i / (n - 1) * Math.PI)) / 2);
  return out;
}
function linspace(a, b, n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(a + (b - a) * i / (n - 1));
  return out;
}
function gridGeo(rows, opts = {}) {
  const nr = rows.length, nc = rows[0].length;
  const closed = opts.closedU ?? true;
  const pos = [];
  for (const r of rows) for (const p of r) pos.push(p.x, p.y, p.z);
  const idx = [];
  const at = (i, j) => i * nc + j % nc;
  const segU = closed ? nc : nc - 1;
  for (let i = 0; i < nr - 1; i++) {
    for (let j = 0; j < segU; j++) {
      if (opts.skip && opts.skip(i, j)) continue;
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
      idx.push(a, b, d, b, c, d);
    }
  }
  let score = 0;
  const cen = rows.map((r) => {
    const c = new V3();
    for (const p of r) c.add(p);
    return c.multiplyScalar(1 / r.length);
  });
  const pa = new V3(), pb = new V3(), pc = new V3(), fn = new V3(), mid = new V3();
  for (let t = 0; t < idx.length; t += 3 * Math.max(1, Math.floor(idx.length / 3 / 400))) {
    pa.fromArray(pos, idx[t] * 3);
    pb.fromArray(pos, idx[t + 1] * 3);
    pc.fromArray(pos, idx[t + 2] * 3);
    fn.subVectors(pb, pa).cross(pc.clone().sub(pa));
    mid.copy(pa).add(pb).add(pc).multiplyScalar(1 / 3);
    const ri = Math.floor(idx[t] / nc);
    score += Math.sign(fn.dot(mid.sub(cen[ri])));
  }
  const flip = opts.inward ? score > 0 : score < 0;
  if (flip) for (let t = 0; t < idx.length; t += 3) [idx[t + 1], idx[t + 2]] = [idx[t + 2], idx[t + 1]];
  const addCap = (i, atStart) => {
    const c = cen[i];
    const base = pos.length / 3;
    for (const p of rows[i]) pos.push(p.x, p.y, p.z);
    pos.push(c.x, c.y, c.z);
    const ci = base + nc;
    const out = c.clone().sub(cen[atStart ? 1 : nr - 2]);
    if (opts.inward) out.negate();
    for (let j = 0; j < segU; j++) {
      const a = base + j, b = base + (j + 1) % nc;
      const p0 = rows[i][j], p1 = rows[i][(j + 1) % nc];
      const f = p0.clone().sub(c).cross(p1.clone().sub(c));
      if (f.dot(out) >= 0) idx.push(a, b, ci);
      else idx.push(a, ci, b);
    }
  };
  if (opts.capStart) addCap(0, true);
  if (opts.capEnd) addCap(nr - 1, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function superRing(c, u, v, a, b, ex, n, phase = 0) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const t = k / n * Math.PI * 2 + phase;
    const cs = Math.cos(t), sn = Math.sin(t);
    const x = a * Math.sign(cs) * Math.pow(Math.abs(cs), 2 / ex);
    const y = b * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / ex);
    out.push(c.clone().addScaledVector(u, x).addScaledVector(v, y));
  }
  return out;
}
function nacaT(u, t) {
  const x = Math.max(0, Math.min(1, u));
  return 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
}
function nacaC(u, m, p) {
  if (m <= 0) return 0;
  return u < p ? m / (p * p) * (2 * p * u - u * u) : m / (1 - p) ** 2 * (1 - 2 * p + 2 * p * u - u * u);
}

// kit/fuselage.ts
import * as THREE2 from "three";
var cT = curve([
  [0.84, 0.393],
  [1, 0.405],
  [1.5, 0.437],
  [2, 0.469],
  [2.5, 0.503],
  [3, 0.536],
  [3.3, 0.556],
  [3.6, 0.6],
  [4.4, 0.62],
  [5, 0.607],
  [5.6, 0.565],
  [6.4, 0.497],
  [7.2, 0.435],
  [8, 0.378],
  [8.8, 0.332],
  [9.3, 0.3],
  [9.62, 0.27]
]);
var cB = curve([
  [0.84, -0.393],
  [1, -0.425],
  [1.5, -0.49],
  [2, -0.55],
  [2.5, -0.6],
  [3, -0.64],
  [4, -0.665],
  [5, -0.66],
  [5.6, -0.645],
  [6.4, -0.6],
  [7.2, -0.505],
  [8, -0.395],
  [8.6, -0.305],
  [9.1, -0.215],
  [9.62, -0.08]
]);
var cW = curve([
  [0.84, 0.393],
  [1, 0.401],
  [1.5, 0.409],
  [2, 0.414],
  [2.5, 0.419],
  [3, 0.424],
  [3.6, 0.43],
  [4.4, 0.43],
  [5, 0.42],
  [5.6, 0.39],
  [6.4, 0.335],
  [7.2, 0.27],
  [8, 0.2],
  [8.8, 0.13],
  [9.3, 0.075],
  [9.62, 0.03]
]);
var cM = curve([[0.84, 0], [2, -0.04], [3.3, -0.02], [4.4, 0], [5.6, -0.02], [7.2, -0.02], [8.8, 0], [9.62, 0.08]]);
var cNT = curve([[0.84, 2], [1.2, 2.2], [2.4, 2.5], [3.3, 3], [3.6, 3.3], [4.9, 3.3], [5.4, 2.6], [6.5, 2.3], [9.62, 2.2]]);
var cNB = curve([[0.84, 2], [1.5, 2.3], [3, 2.6], [5.5, 2.5], [7.5, 2.2], [9.62, 2.1]]);
function sec(s) {
  return { yT: cT(s), yB: cB(s), hw: cW(s), yM: cM(s), nT: cNT(s), nB: cNB(s) };
}
function secPt(c, a) {
  const sa = Math.sin(a), ca = Math.cos(a);
  const up = ca >= 0;
  const n = up ? c.nT : c.nB;
  const x = c.hw * Math.sign(sa) * Math.pow(Math.abs(sa), 2 / n);
  const h = up ? c.yT - c.yM : c.yM - c.yB;
  const y = c.yM + Math.sign(ca) * h * Math.pow(Math.abs(ca), 2 / n);
  return [x, y];
}
var rsBot = curve([[4.75, -1.055], [5.1, -1.115], [5.6, -1.13], [6.1, -1.1], [6.5, -1.03], [6.86, -0.95]]);
var rsHW = curve([[4.75, 0.285], [5.3, 0.305], [6, 0.3], [6.5, 0.275], [6.86, 0.25]]);
var rsTop = (s) => lerp(-0.745, -0.45, smooth(5, 5.35, s));

// kit/frame.ts
import * as THREE3 from "three";
var DEG = Math.PI / 180;
var B = (x, y, s) => new THREE3.Vector3(x, y, -s);
var DIM = {
  length: 9.83,
  span: 11.28,
  semi: 11.28 / 2,
  /** three-point ground angle, nose up */
  theta: 10 * DEG,
  /** propeller hub height above the ground in the three-point attitude (4.08 m - 1.70 m) */
  hubHeight: 2.38,
  /** main gear pivot (port side), body frame */
  pivot: { x: 1.97, y: -0.41, s: 3.3 },
  /** leg rake (forward, body frame) and track of the wheel centres */
  rake: 8 * DEG,
  track: 3.62,
  mainTyre: { r: 0.343, w: 0.2 },
  tailTyre: { r: 0.16, w: 0.105 },
  /** tail wheel strut attachment on the fuselage underside */
  tailAttach: { y: -0.3, s: 8.46 },
  prop: { r: 1.7, plane: 0.5 },
  spinner: { len: 0.86, r: 0.393 }
};
function bodyToAsset() {
  const rot = new THREE3.Matrix4().makeRotationX(-DIM.theta);
  const hub = B(0, 0, DIM.prop.plane).applyMatrix4(rot);
  const nose = new THREE3.Vector3(0, 0, 0).applyMatrix4(rot);
  const tail = B(0, 0.6, DIM.length).applyMatrix4(rot);
  const ty = DIM.hubHeight - hub.y;
  const tz = -(nose.z + tail.z) / 2;
  return new THREE3.Matrix4().makeTranslation(0, ty, tz).multiply(rot);
}
var BODY_TO_ASSET = bodyToAsset();
var ASSET_TO_BODY = BODY_TO_ASSET.clone().invert();

// kit/planform.ts
var WING = {
  semi: DIM.semi,
  cr: 2.64,
  ct: 1.23,
  /** s of the straight 30 % chord line */
  s30: 2.79 + 0.3 * 2.64,
  /** chord-line height at the 30 % point on the centre line */
  y0: -0.53,
  dihedral: 5 * DEG,
  incRoot: 1 * DEG,
  incTip: -0.5 * DEG,
  /** root extension: extra LE chord on the centre line, and where it ends */
  ext: 0.36,
  extAx: 1.42,
  /** tip rounding starts here */
  roundAx: 5.22,
  roundN: 2.5
};
var chordBasic = (ax) => WING.cr - (WING.cr - WING.ct) * Math.min(ax, WING.semi) / WING.semi;
function extAt(ax) {
  const b = 0.1;
  const x = ax / WING.extAx;
  const lin = WING.ext * (1 - x);
  if (ax >= WING.extAx + b) return 0;
  if (ax <= WING.extAx - b) return lin;
  const t = (ax - (WING.extAx - b)) / (2 * b);
  const slope = WING.ext / WING.extAx;
  return slope * b * (1 - t) * (1 - t);
}
function planform(ax) {
  const c = chordBasic(ax);
  let le = WING.s30 - 0.3 * c - extAt(ax);
  let te = WING.s30 + 0.7 * c;
  if (ax > WING.roundAx) {
    const q = clamp((ax - WING.roundAx) / (WING.semi - WING.roundAx), 0, 1);
    const n = WING.roundN;
    const e = Math.pow(Math.max(0, 1 - Math.pow(q, n)), 1 / n);
    const sp = WING.s30 + 0.12 * c;
    le = sp - (sp - le) * Math.pow(e, 1);
    te = sp + (te - sp) * Math.pow(e, 1.25);
  }
  return { le, te };
}
function tipFactor(ax) {
  if (ax <= WING.roundAx) return 1;
  const q = clamp((ax - WING.roundAx) / (WING.semi - WING.roundAx), 0, 1);
  const n = WING.roundN;
  return Math.pow(Math.max(0, 1 - Math.pow(q, n)), 1 / n);
}
var X = [0, 5585e-6, 0.022214, 0.049516, 0.086881, 0.133474, 0.188255, 0.25, 0.31733, 0.38874, 0.462635, 0.537365, 0.611261, 0.682671, 0.75, 0.811745, 0.866526, 0.913119, 0.950485, 0.977786, 1];
var ROOT_U = [0, 0.015258, 0.030339, 0.044768, 0.058429, 0.069751, 0.079882, 0.087311, 0.093243, 0.094701, 0.090031, 0.081477, 0.071686, 0.061562, 0.050766, 0.038145, 0.024587, 0.013701, 672e-5, 2797e-6, 0];
var ROOT_L = [0, -0.013319, -0.026406, -0.036992, -0.046725, -0.05474, -0.061409, -0.067201, -0.070078, -0.070449, -0.067352, -0.059454, -0.047939, -0.036264, -0.026548, -0.018118, -0.010593, -5384e-6, -2509e-6, -102e-5, 0];
var TIP_U = [0, 80857e-7, 0.0171943, 0.0265966, 0.0357669, 0.0443234, 0.051949, 0.0586048, 0.0639389, 0.0675523, 0.0700939, 0.0689003, 0.062002, 0.0504744, 0.0370719, 0.0250994, 0.0161636, 94824e-7, 47928e-7, 20193e-7, 0];
var TIP_L = [0, -72395e-7, -0.0141771, -0.0199017, -0.025304, -0.0305286, -0.035021, -0.0385206, -0.0414433, -0.0429331, -0.0440883, -0.0435437, -0.0389807, -0.0301552, -0.0205715, -0.0123279, -63297e-7, -29648e-7, -14429e-7, -6126e-7, 0];
function ordinateCurve(ys) {
  const keys = X.map((x, i) => [Math.sqrt(x), ys[i]]);
  const f = curve(keys);
  return (u) => f(Math.sqrt(clamp(u, 0, 1)));
}
var rU = ordinateCurve(ROOT_U);
var rL = ordinateCurve(ROOT_L);
var tU = ordinateCurve(TIP_U);
var tL = ordinateCurve(TIP_L);
var secW = (ax) => clamp((ax - 0.445) / (5.46 - 0.445), 0, 1);
function ordinate(ax, u, upper) {
  const w = secW(ax);
  return upper ? lerp(rU(u), tU(u), w) : lerp(rL(u), tL(u), w);
}
function chordY(ax, s) {
  const inc = lerp(WING.incRoot, WING.incTip, Math.min(1, ax / WING.semi));
  return WING.y0 + ax * Math.tan(WING.dihedral) - (s - WING.s30) * Math.tan(inc);
}
function wingPt(ax, u, upper, side = 1) {
  const { le, te } = planform(ax);
  const c = te - le;
  const s = le + u * c;
  const tScale = chordBasic(ax) * tipFactor(ax);
  const y = chordY(ax, s) + tScale * ordinate(ax, u, upper);
  return B(side * ax, y, s);
}

// kit/tail.ts
var FIN_TOP = 1.585;
var hingeV = (y) => 9.2 + 0.035 * y;
var finLE = (y) => {
  const basic = 8.36 + (y - 0.8) * 0.78;
  const fil = 6.8 + (y - 0.46) * (8.36 - 6.8) / (0.8 - 0.46);
  return y < 0.8 ? Math.min(basic, Math.max(fil, 6)) : basic;
};
var finTopRound = curve([[1.2, 0], [1.4, 0.04], [1.5, 0.11], [1.56, 0.22], [1.585, 0.4]]);
var rudTE = curve([
  [-0.14, 9.66],
  [-0.04, 9.74],
  [0.1, 9.785],
  [0.4, 9.82],
  [0.8, 9.83],
  [1.1, 9.81],
  [1.3, 9.74],
  [1.45, 9.63],
  [1.54, 9.49],
  [1.575, 9.37],
  [1.585, 9.29]
]);
var vStation = (y) => {
  const le = Math.min(finLE(y) + (y > 1.2 ? finTopRound(Math.min(y, FIN_TOP)) : 0), hingeV(y) - 0.02);
  const basicC = Math.max(0.3, hingeV(y) + 0.5 - (8.36 + (y - 0.8) * 0.78));
  return { le, te: Math.max(rudTE(Math.min(y, FIN_TOP)), hingeV(y) + 0.03), hinge: hingeV(y), c: basicC, t: lerp(0.1, 0.085, y / FIN_TOP), at: (s, off) => B(off, y, s) };
};
var Y_TP = 0.1;
var HT = { semi: 2.05, round: 1.7 };
var hStation = (ax) => {
  const le0 = 8.25 + 0.2 * ax, te0 = 9.56 - 0.06 * ax;
  const hinge = le0 + 0.64 * (te0 - le0);
  let le = le0, te = te0;
  if (ax > HT.round) {
    const q = Math.min(1, (ax - HT.round) / (HT.semi - HT.round));
    const e = Math.sqrt(Math.max(4e-4, 1 - q * q));
    le = hinge - (hinge - le0) * e;
    te = hinge + (te0 - hinge) * e;
  }
  return { le, te, hinge, c: te0 - le0, t: lerp(0.11, 0.09, ax / HT.semi), at: (s, off) => B(ax, Y_TP + off, s) };
};
export {
  clamp,
  cosSpace,
  curve,
  gridGeo,
  hStation,
  lerp,
  linspace,
  nacaC,
  nacaT,
  planform,
  rsBot,
  rsHW,
  rsTop,
  sec,
  secPt,
  superRing,
  vStation,
  wingPt
};
