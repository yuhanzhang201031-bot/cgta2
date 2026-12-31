// Steel Horizon — detailed exterior missile models (visual only).
// Conventions copied from the V143 bundle's own missile builder (Nj / fT):
//   metres, nose toward +Z, origin at the body's mid-length, Y up.
// Each missile gets three levels of detail in a THREE.LOD:
//   near – 36-sided body, fins with real thickness, seeker glass, nozzle with jet
//          vanes, wire raceway with launch lugs, intakes, 1024x256 skin with a
//          normal map (panel seams, screw heads, access hatches, stencils, bands)
//   mid  – 14-sided body, same shapes simplified, 512x128 skin without normal map
//   far  – 6-sided body + flat fins, shares the mid material (2–3 dozen triangles)
// The builder writes plain triangle lists, so it needs only three's core classes.

import * as THREE from 'three';
import { missileSpec, MOTORS } from './missileSpecs.js';
import { Painter, rng, hexRGB, run } from './texturePainter.js';

const TAU = Math.PI * 2;
// near-LOD skin per graphics quality; the mid LOD always uses 'mid' (albedo only)
export const SKIN = { near: [2048, 256], medium: [1024, 256], low: [512, 128], mid: [512, 128] };
const BODY_FRAC = 7 / 8; // texture rows used by the body; the rest holds four fin slots

// ------------------------------------------------------------------ profile
function ogive(pts, s0, r0, r1, len, n, tip = .004) { // tangent-ogive-like ease from r0 to r1
  for (let i = 0; i <= n; i++) { const f = i / n; pts.push([s0 + f * len, Math.max(tip, r0 + (r1 - r0) * Math.sin(f * Math.PI / 2) ** .85)]); }
}
function tangentOgive(pts, R, Ln, n) {
  const rho = (R * R + Ln * Ln) / (2 * R);
  for (let i = 0; i <= n; i++) { const x = (i / n) ** 1.35 * Ln; pts.push([x, Math.max(.004, Math.sqrt(Math.max(0, rho * rho - (Ln - x) ** 2)) + R - rho)]); }
}
function cap(pts, rd, s0, n) { for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; pts.push([s0 + rd - rd * Math.cos(a), Math.max(.002, rd * Math.sin(a))]); } }

export function bodyProfile(sp) {
  const L = sp.L, R = sp.d / 2, Rf = (sp.dFwd ?? sp.d) / 2, pts = [];
  let glass = null, noseEnd = 0, radomeEnd = 0;
  switch (sp.nose) {
    case 'irdome': { const rd = Rf * .93; glass = []; cap(glass, rd, 0, 10); pts.push([rd, rd * .99], [rd + .012, Rf * .975], [rd + .035, Rf]); noseEnd = rd; break; }
    case 'radome': case 'ogive': case 'facet': { const Ln = (sp.noseCal ?? 2.5) * 2 * Rf; tangentOgive(pts, Rf, Ln, 16); noseEnd = radomeEnd = Ln; break; }
    case 'blunt': { const Ln = 2.2 * Rf; for (let i = 0; i <= 12; i++) { const f = (i / 12) ** 1.4; pts.push([f * Ln, Math.max(.01, Rf * Math.sqrt(1 - (1 - f) ** 2.2))]); } noseEnd = radomeEnd = Ln; break; }
    case 'tv': { const Rs = Rf * 1.25, rg = Rf * .8, hc = Rs - Math.sqrt(Rs * Rs - rg * rg); glass = []; for (let i = 0; i <= 8; i++) { const x = i / 8 * hc; glass.push([x, Math.max(.002, Math.sqrt(Math.max(0, Rs * Rs - (Rs - x) ** 2)))]); }
      pts.push([hc, rg * .99], [hc + .008, rg * 1.07], [hc + Rf * .25, Rf * .96], [hc + Rf * .45, Rf]); noseEnd = hc; break; }
    case 'laser': { const Rs = Rf * .62, rg = Rf * .5, hc = Rs - Math.sqrt(Rs * Rs - rg * rg); glass = []; for (let i = 0; i <= 8; i++) { const x = i / 8 * hc; glass.push([x, Math.max(.002, Math.sqrt(Math.max(0, Rs * Rs - (Rs - x) ** 2)))]); }
      pts.push([hc, rg * 1.04]); ogive(pts, hc + .01, rg * 1.08, Rf, Rf * 1.6, 8); noseEnd = hc; break; }
    case 'round': cap(pts, Rf, 0, 10); noseEnd = Rf; break;
    case 'probe': { const p = sp.probe ?? .35; pts.push([0, .002], [.003, .021], [.03, .021], [.036, .013], [p, .013]); cap(pts, Rf, p, 8); noseEnd = p + Rf; break; }
    case 'laserkit': { const rd = Rf * .42; glass = []; cap(glass, rd, 0, 8); pts.push([rd, rd * 1.02], [rd + .015, Rf * .52], [.36, Rf * .53], [.37, Rf * .6], [.4, Rf * .6], [.66, Rf * .6]); ogive(pts, .68, Rf * .62, Rf, 2.4 * Rf, 10); noseEnd = rd; break; }
    case 'bomb': { pts.push([0, .002], [.004, Rf * .1], [.05, Rf * .12]); ogive(pts, .06, Rf * .16, Rf, 4.6 * Rf, 14); noseEnd = .05; break; }
    case 'annular': pts.push([0, Rf * .84], [.015, Rf * .9], [.05, Rf * .93], [.35, Rf]); noseEnd = .05; break;
    default: tangentOgive(pts, Rf, 4 * Rf, 12); noseEnd = 4 * Rf;
  }
  let s = pts[pts.length - 1][0];
  if (sp.dFwd && sp.dFwd !== sp.d) { pts.push([1.35, Rf], [1.6, R]); s = 1.6; }
  const bst = sp.booster, Lm = bst ? L - bst.len : L;
  if (sp.bomb) {
    const t0 = L - 2.4 * R; pts.push([t0, R]); ogive(pts, t0, R, R * .55, 1.7 * R, 6, R * .55); pts[pts.length - 1][1] = R * .55;
    pts.push([L - .01, R * .55], [L, R * .5], [L, .002]);
  } else if (bst) {
    const Rb = bst.d / 2;
    pts.push([Lm - .005, R], [Lm, R * .985], [Lm + .005, Math.max(R, Rb) * .985]);
    if (Rb > R * 1.05) pts.push([Lm + .02, R * .99], [Lm + .18, Rb]);
    pts.push([L - Rb * .6, Rb], [L, Rb * .86], [L, Rb * .62]);
  } else pts.push([L - R * .55, R], [L, R * .86], [L, R * .62]);
  // remove backward steps
  const out = [pts[0]]; for (const p of pts.slice(1)) if (p[0] >= out[out.length - 1][0] - 1e-6) out.push(p);
  return { pts: out, glass, noseEnd, radomeEnd, Lmain: Lm, R };
}
export function radiusAt(prof, s) {
  const p = prof.pts; if (s <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (p[i][0] >= s) { const a = p[i - 1], b = p[i], f = (s - a[0]) / Math.max(1e-6, b[0] - a[0]); return a[1] + (b[1] - a[1]) * f; }
  return p[p.length - 1][1];
}

// ------------------------------------------------------------------ mesher
class Tris {
  constructor() { this.p = []; this.n = []; this.uv = []; }
  v(p, n, uv) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.uv.push(uv[0], uv[1]); }
  tri(a, b, c) { this.v(...a); this.v(...b); this.v(...c); }
  quadFlat(a, b, c, d, uva, uvb, uvc, uvd) { // a b c d counter-clockwise seen from outside
    const n = norm(cross(sub(b, a), sub(d, a))); if (!isFinite(n[0])) return;
    this.tri([a, n, uva], [b, n, uvb], [c, n, uvc]); this.tri([a, n, uva], [c, n, uvc], [d, n, uvd]);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere(); return g;
  }
  get count() { return this.p.length / 9; }
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Generic loft: stations [s, a, b], cross-section superellipse (exp 2 = round),
// centred at (cx, cy) and rotated by phi. uvFn(s, frac) -> [u, v]. inward flips normals.
function loft(T, L, st, seg, { e = 2, cx = 0, cy = 0, phi = 0, uvFn, inward = false } = {}) {
  const cp = Math.cos(phi), spn = Math.sin(phi);
  const P = (i, j) => {
    const [s, a, b] = st[i], t = j / seg * TAU, c = Math.cos(t), sn = Math.sin(t);
    const x = a * Math.sign(c) * Math.abs(c) ** (2 / e), y = b * Math.sign(sn) * Math.abs(sn) ** (2 / e);
    return [cx + x * cp - y * spn, cy + x * spn + y * cp, L / 2 - s];
  };
  const G = st.map((_, i) => Array.from({ length: seg + 1 }, (_, j) => P(i, j)));
  const N = (i, j) => {
    const jm = (j - 1 + seg) % seg, jp = (j + 1) % seg;
    const dt = sub(G[i][jp], G[i][jm]);
    const i0 = Math.max(0, i - 1), i1 = Math.min(st.length - 1, i + 1);
    let ds = sub(G[i1][j % seg], G[i0][j % seg]);
    let n = cross(ds, dt); // outward for CCW angle and +s backward (z decreasing)
    if (Math.hypot(...n) < 1e-9) n = [0, 0, i < st.length / 2 ? 1 : -1];
    n = norm(n); return inward ? mul(n, -1) : n;
  };
  for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < seg; j++) {
    const a = [G[i][j], N(i, j), uvFn(st[i][0], j / seg)], b = [G[i + 1][j], N(i + 1, j), uvFn(st[i + 1][0], j / seg)];
    const c = [G[i + 1][j + 1], N(i + 1, j + 1), uvFn(st[i + 1][0], (j + 1) / seg)], d = [G[i][j + 1], N(i, j + 1), uvFn(st[i][0], (j + 1) / seg)];
    if (inward) { T.tri(a, c, b); T.tri(a, d, c); } else { T.tri(a, b, c); T.tri(a, c, d); }
  }
}
function disc(T, L, s, r, seg, facing, uv = [.99, .99], cx = 0, cy = 0) { // facing +1 = toward nose
  const z = L / 2 - s, n = [0, 0, facing];
  for (let j = 0; j < seg; j++) {
    const t0 = j / seg * TAU, t1 = (j + 1) / seg * TAU, a = [cx + Math.cos(t0) * r, cy + Math.sin(t0) * r, z], b = [cx + Math.cos(t1) * r, cy + Math.sin(t1) * r, z];
    if (facing > 0) T.tri([[cx, cy, z], n, uv], [a, n, uv], [b, n, uv]); else T.tri([[cx, cy, z], n, uv], [b, n, uv], [a, n, uv]);
  }
}
function box(T, c, ax, ay, az, hx, hy, hz, uv = [.99, .99]) { // oriented box, axes unit vectors
  { const k = cross(ax, ay); if (k[0] * az[0] + k[1] * az[1] + k[2] * az[2] < 0) az = mul(az, -1); }
  const C = (sx, sy, sz) => add(add(add(c, mul(ax, sx * hx)), mul(ay, sy * hy)), mul(az, sz * hz));
  const f = (p, q, r, s) => T.quadFlat(p, q, r, s, uv, uv, uv, uv);
  f(C(1, -1, -1), C(1, 1, -1), C(1, 1, 1), C(1, -1, 1)); f(C(-1, -1, 1), C(-1, 1, 1), C(-1, 1, -1), C(-1, -1, -1));
  f(C(-1, 1, -1), C(-1, 1, 1), C(1, 1, 1), C(1, 1, -1)); f(C(-1, -1, 1), C(-1, -1, -1), C(1, -1, -1), C(1, -1, 1));
  f(C(-1, -1, 1), C(1, -1, 1), C(1, 1, 1), C(-1, 1, 1)); f(C(1, -1, -1), C(-1, -1, -1), C(-1, 1, -1), C(1, 1, -1));
}

// ------------------------------------------------------------------ surfaces
export const finSlot = (sp, i) => { const n = (sp.surfaces || []).length; return Math.min(2, i === n - 1 && n > 1 ? 2 : i); };
// texture data row r is sampled at uv.y = r / H (DataTexture, flipY false)
const PLAIN_UV = [.9985, BODY_FRAC + (1 - BODY_FRAC) * .5]; // reserved plain-paint patch (see paintSkin)
const finUV = (slot, c, b) => [(slot + Math.min(.985, Math.max(.001, c))) / 4, BODY_FRAC + (1 - BODY_FRAC) * Math.min(.98, Math.max(.02, b))];
function surfaceAngles(f) {
  const n = f.n ?? 4, base = (f.roll ?? 45) * Math.PI / 180;
  if (f.top) return [0, Math.PI];
  return Array.from({ length: n }, (_, k) => base + k * TAU / n);
}
function addFin(T, sp, prof, f, slot, lod, stores) {
  const L = sp.L, span0 = f.span * (stores && f.fold ? .14 : 1);
  if (f.grid) return addGridFin(T, sp, prof, f, slot, lod, stores);
  const thick = lod === 'far' ? 0 : (f.t ?? .05);
  for (const phi of surfaceAngles(f)) {
    const dir = [Math.cos(phi), Math.sin(phi), 0], tn = [-Math.sin(phi), Math.cos(phi), 0];
    const rRoot = f.top ? 0 : radiusAt(prof, f.s + f.root * .5) * .97;
    const base = f.top ? [0, (sp.body === 'box' ? prof.R * (sp.boxH ?? 1) : prof.R) * .96, 0] : [0, 0, 0];
    const span = f.top ? span0 + prof.R * .2 : span0;
    const pt = (c, b, th) => { const s = f.s + c, r = rRoot + b; return [base[0] + dir[0] * r + tn[0] * th, base[1] + dir[1] * r + tn[1] * th, L / 2 - s]; };
    const rLE = 0, rTE = f.root, tLE = f.sweep * (span / Math.max(1e-6, f.span)), tTE = tLE + f.tip;
    const rm = f.root * .5, tm = tLE + f.tip * .5, rt = f.root * thick * .5, tt = f.tip * thick * .5;
    const uvR = c => finUV(slot, c / f.root, 0), uvT = c => finUV(slot, (c - tLE) / Math.max(1e-6, f.tip), 1);
    if (thick === 0) { // far LOD: double-sided flat plate
      const A = pt(rLE, 0, 0), B = pt(rTE, 0, 0), C = pt(tTE, span, 0), D = pt(tLE, span, 0);
      T.quadFlat(A, B, C, D, uvR(0), uvR(f.root), uvT(tTE), uvT(tLE)); T.quadFlat(A, D, C, B, uvR(0), uvT(tLE), uvT(tTE), uvR(f.root)); continue;
    }
    const rL = pt(rLE, 0, 0), rMt = pt(rm, 0, rt), rMb = pt(rm, 0, -rt), rT = pt(rTE, 0, 0);
    const tL = pt(tLE, span, 0), tMt = pt(tm, span, tt), tMb = pt(tm, span, -tt), tT = pt(tTE, span, 0);
    // top side (+tn)
    T.quadFlat(rL, tL, tMt, rMt, uvR(0), uvT(tLE), uvT(tm), uvR(rm)); T.quadFlat(rMt, tMt, tT, rT, uvR(rm), uvT(tm), uvT(tTE), uvR(rTE));
    // bottom side (-tn)
    T.quadFlat(rL, rMb, tMb, tL, uvR(0), uvR(rm), uvT(tm), uvT(tLE)); T.quadFlat(rMb, rT, tT, tMb, uvR(rm), uvR(rTE), uvT(tTE), uvT(tm));
    // tip cap
    const u1 = uvT(tm); T.tri([tL, norm(dir), u1], [tT, norm(dir), u1], [tMt, norm(dir), u1]); T.tri([tL, norm(dir), u1], [tMb, norm(dir), u1], [tT, norm(dir), u1]);
    if (f.rolleron && lod === 'near' && !(stores && f.fold)) { // AIM-9 rolleron wheel at the tip trailing corner
      const c = pt(tTE - .035, span - .02, 0), zz = [0, 0, 1], d45 = norm(add(zz, dir)), e45 = norm(sub(zz, dir));
      box(T, c, zz, dir, tn, .03, .03, .006, u1); box(T, c, d45, e45, tn, .03, .03, .006, u1);
    }
  }
}
function addGridFin(T, sp, prof, f, slot, lod, stores) {
  const L = sp.L, w = f.width ?? .2, h = f.span, depth = f.root, rRoot = radiusAt(prof, f.s) * .98;
  const folded = stores && f.fold;
  for (const phi of surfaceAngles(f)) {
    const dir = [Math.cos(phi), Math.sin(phi), 0], tn = [-Math.sin(phi), Math.cos(phi), 0], ax = [0, 0, -1];
    const z0 = L / 2 - f.s - depth / 2, uv = finUV(slot, .5, .5);
    const at = (b, t) => [dir[0] * (rRoot + b) + tn[0] * t, dir[1] * (rRoot + b) + tn[1] * t, z0];
    // plates: [centre, long axis, half length, thin axis, half thickness]; depth runs along the body
    const web = .0035, hi = (h - .035) / 2, mid = .035 + hi, plates = [];
    plates.push([at(h, 0), tn, w / 2 + web, dir, web], [at(.035, 0), tn, w / 2 + web, dir, web]); // outer and inner rails
    plates.push([at(mid, w / 2), dir, hi, tn, web], [at(mid, -w / 2), dir, hi, tn, web]); // side rails
    if (lod === 'near') { // lattice: 4 x 5 cells
      for (let k = 1; k < 4; k++) plates.push([at(mid, -w / 2 + k * w / 4), dir, hi, tn, web * .7]);
      for (let k = 1; k < 5; k++) plates.push([at(.035 + k * (h - .035) / 5, 0), tn, w / 2, dir, web * .7]);
    } else plates.push([at(mid, 0), dir, hi, tn, web * .4]); // mid/far: a thin panel instead of the lattice
    for (const [c, la, a, ta, b] of plates) box(T, c, la, ta, ax, a, b, depth / 2, uv);
    box(T, at(.018, 0), dir, tn, ax, .018, .012, depth * .4, uv); // root hinge stub
    if (folded) break; // carried grid fins sit folded back; one is enough to suggest them
  }
}

// ------------------------------------------------------------------ details
function addIntake(T, D, sp, prof, it, seg, lod) {
  const L = sp.L, R = prof.R, uv = (s, fr) => [Math.min(.999, s / L), BODY_FRAC * Math.min(.999, Math.max(.001, fr))];
  const make = (phi, a, b, offset) => {
    const st = [[it.s, a * .9, b * .9], [it.s + .02, a, b], [it.s + it.len * .75, a, b], [it.s + it.len, a * .2, b * .2]];
    const cx = Math.cos(phi) * offset, cy = Math.sin(phi) * offset;
    loft(T, L, st, lod === 'near' ? 16 : 8, { e: 3.2, cx, cy, phi: phi + Math.PI / 2, uvFn: uv });
    // dark inlet face
    const z = L / 2 - it.s - .005, n = [0, 0, 1], q = [.995, .995]; const k = 12;
    for (let j = 0; j < k; j++) { const t0 = j / k * TAU, t1 = (j + 1) / k * TAU, cp = Math.cos(phi + Math.PI / 2), spn = Math.sin(phi + Math.PI / 2);
      const P = t => { const c = Math.cos(t), s = Math.sin(t), x = a * .85 * Math.sign(c) * Math.abs(c) ** (2 / 3.2), y = b * .85 * Math.sign(s) * Math.abs(s) ** (2 / 3.2); return [cx + x * cp - y * spn, cy + x * spn + y * cp, z]; };
      D.tri([[cx, cy, z - .02], n, q], [P(t0), n, q], [P(t1), n, q]); }
  };
  if (it.kind === 'ventral') make(-Math.PI / 2, R * .55, R * .36, R * 1.0);
  else if (it.kind === 'side2') for (const p of [-Math.PI / 4, -3 * Math.PI / 4]) make(p, R * .34, R * .3, R * 1.02);
  else if (it.kind === 'side4') for (let k = 0; k < 4; k++) make(Math.PI / 4 + k * Math.PI / 2, R * .36, R * .3, R * 1.02);
  else if (it.kind === 'pod') make(-Math.PI / 2, R * .5, R * .42, R * 1.05);
  else if (it.kind === 'ventralFlush') { const s = it.s, z = L / 2 - s, y = -prof.R * (sp.boxH ?? 1) * .99, q = [.995, .995];
    D.quadFlat([-R * .35, y, z], [-R * .35, y, z - it.len * .25], [R * .35, y, z - it.len * .25], [R * .35, y, z], q, q, q, q); }
}

// ------------------------------------------------------------------ skin
export function paintSkin(sp, prof, W, H, withNormal) { return run(paintSkinSteps(sp, prof, W, H, withNormal)); }
// paintSkin as a step generator: the same painting, with pauses between slices of rows so it can be spread over frames
export function* paintSkinSteps(sp, prof, W, H, withNormal) {
  const P = new Painter(W, H), rows = Math.round(H * BODY_FRAC), L = sp.L, R = rng(hash(sp.id || sp.name));
  const px = s => s / L * W, circ = TAU * prof.R, pxRow = rows / circ; // pixels per metre around
  const paint = hexRGB(sp.paint), dark = [.12, .12, .12];
  yield;
  // the base coat in bands of rows (the same per-pixel result as one fill)
  for (let y = 0, band = Math.max(8, Math.round(16384 / W)); y < H; y += band) { P.fill(0, y, W, Math.min(H, y + band), paint); yield; }
  if (sp.radome && prof.radomeEnd) P.fill(0, 0, px(prof.radomeEnd), rows, hexRGB(sp.radome));
  if (sp.nose === 'tv' || sp.nose === 'laser' || sp.nose === 'laserkit') P.fill(px(prof.noseEnd), 0, px(prof.noseEnd) + 3, rows, dark, .7);
  for (const b of sp.bands || []) P.fill(px(b.s), 0, px(b.s + b.w), rows, hexRGB(b.c));
  if (sp.booster) { const sb = prof.Lmain; P.fill(px(sb), 0, W, rows, paint.map(c => c * .96)); }
  yield;
  const seamD = 1.0, screwR = Math.max(1, Math.round(.0024 * W / L));
  const screwRing = (s, side) => { const n = Math.max(8, Math.round(circ / .045)); for (let k = 0; k < n; k++) P.screw(Math.round(px(s) + side * Math.max(3, W / L * .012)), Math.round(k * rows / n + (side > 0 ? rows / n / 2 : 0)), screwR, rows, dark); };
  const seams = [...(sp.seams || [])]; if (prof.radomeEnd) seams.push(prof.radomeEnd); if (sp.booster) seams.push(prof.Lmain);
  for (const s of seams) { const x = Math.round(px(s)); P.fill(x, 0, x + 1, rows, dark, .55); P.dent(x, 0, x + 1, rows, seamD); if (W >= 1024) { screwRing(s, -1); screwRing(s, 1); } yield; }
  // access hatches on both sides (rows at 0° and 180°), plus one under the belly
  const hatch = (s0, s1, ang, hw) => { const yc = ang / TAU * rows, h = hw * pxRow, x0 = Math.round(px(s0)), x1 = Math.round(px(s1));
    for (const [a, b, c, d] of [[x0, yc - h, x1, yc - h + 1], [x0, yc + h, x1, yc + h + 1], [x0, yc - h, x0 + 1, yc + h + 1], [x1, yc - h, x1 + 1, yc + h + 1]]) { P.fillWrapY(a, b, c, d, dark, .45, rows); for (let y = Math.round(b); y < Math.round(d); y++) P.dent(a, ((y % rows) + rows) % rows, c, ((y % rows) + rows) % rows + 1, .7); }
    if (W >= 1024) for (const [x, y] of [[x0 + 3, yc - h + 3], [x1 - 3, yc - h + 3], [x0 + 3, yc + h - 3], [x1 - 3, yc + h - 3], [(x0 + x1) / 2 | 0, yc - h + 3], [(x0 + x1) / 2 | 0, yc + h - 3]]) P.screw(Math.round(x), Math.round(y), screwR, rows, dark); };
  const ss = seams.slice().sort((a, b) => a - b);
  for (let i = 0; i < ss.length - 1; i++) { const a = ss[i], b = ss[i + 1]; if (b - a < .18) continue; yield; const m = (a + b) / 2, hl = Math.min(.14, (b - a) * .3);
    if (R() < .7) hatch(m - hl, m + hl, 0, Math.min(.05, circ * .06)); if (R() < .5) hatch(m - hl * .6, m + hl * .6, Math.PI, Math.min(.04, circ * .05)); if (R() < .35) hatch(m - hl * .5, m + hl * .5, 1.5 * Math.PI, Math.min(.035, circ * .04)); }
  yield;
  // umbilical connector cover near the raceway (top = 90°)
  if (sp.raceway) { const y = rows / 4; P.fill(px(L * .45), y - 6, px(L * .45) + 14, y + 6, paint.map(c => c * .8)); P.dent(px(L * .45), y - 6, px(L * .45) + 14, y - 5, .6); }
  // stencils along the left side (about 200°) and a small serial on the right
  const sc = hexRGB(sp.stencilColor ?? (sp.paint === 0x5d6450 || sp.paint === 0x4c5241 ? 0xe8e4c8 : 0x222422));
  const letterH = Math.min(.03, Math.max(.011, sp.d * .1)); // stencil letter height in metres
  const fs = Math.max(1, Math.round(Math.min(W / L, pxRow) * letterH / 7));
  const sx = px((sp.bands?.[0]?.s ?? prof.noseEnd) + (sp.bands?.[0]?.w ?? 0)) + 6;
  const yRow = Math.round(rows * .58);
  P.text(sp.stencil || sp.name, Math.round(sx), yRow, fs, sc, rows);
  P.text('LOT ' + (1000 + (R() * 8999 | 0)) + ' ' + (sp.id || '').toUpperCase(), Math.round(sx), yRow + 9 * fs, Math.max(1, fs - 1), sc, rows);
  if (sp.motor !== 'none' && W >= 512) P.text('ROCKET MOTOR', Math.round(px(L * .62)), Math.round(rows * .1), Math.max(1, fs - 1), sc, rows);
  yield;
  // nozzle-end heat discolouration
  if (!sp.bomb) for (let x = Math.round(px(L - prof.R * .9)); x < W; x++) { const k = (x - px(L - prof.R * .9)) / Math.max(1, W - px(L - prof.R * .9)); P.fill(x, 0, x + 1, rows, [.22, .2, .18], k * .5); }
  yield;
  // fins: four slots (0 front surfaces, 1 wings/strakes, 2 tail, 3 booster)
  const fr = H - rows;
  for (let slot = 0; slot < 4; slot++) {
    const f = slot === 3 ? sp.booster?.fins : (sp.surfaces || []).find((_, i) => finSlot(sp, i) === slot); const x0 = slot * W / 4, x1 = x0 + W / 4;
    P.fill(x0, rows, x1, H, paint.map(c => c * .985));
    if (!f) continue;
    if (f.hinge) { const hx = Math.round(x0 + (1 - f.hinge) * W / 4); P.fill(hx, rows, hx + 1, H, dark, .6); P.dent(hx, rows, hx + 1, H, .8); }
    P.fill(x0, rows, x0 + 2, H, paint.map(c => c * 1.05)); // leading-edge wear
    if (W >= 1024) for (let k = 1; k < 6; k++) P.screw(Math.round(x0 + k * W / 4 / 6), rows + 3, Math.max(1, screwR - 1), 0, dark);
  }
  yield;
  yield* P.grimeSteps(hash(sp.id || 'x') + 7, sp.paint === 0xeceee9 ? .7 : 1, Math.max(8, Math.round(16384 / W)));
  P.fill(W - 4, rows, W, H, paint.map(c => c * .97)); // reserved plain patch used by the raceway and intake fairings
  const albedo = yield* P.albedoSteps(Math.max(16, Math.round(65536 / W)));
  const normal = withNormal ? yield* P.normalSteps(1.8, rows, Math.max(8, Math.round(16384 / W))) : null;
  return { W, H, rows, albedo, normal };
}
function hash(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

// ------------------------------------------------------------------ materials
const matCache = new Map();
function dataTex(arr, W, H, srgb) {
  const t = new THREE.DataTexture(arr, W, H, THREE.RGBAFormat); t.flipY = false; // data row 0 is sampled at uv.y = 0
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// ------------------------------------------------------------------ background skin baking
// Painting a near skin takes tens of milliseconds (2048x256 with a normal map); done when a missile type is first
// carried or fired in a battle, it froze the frame. While a battle runs (setSkinBaking(true)) a large skin is painted
// a slice at a time by pumpSkinBakes(), called once a frame with a time budget; until it is done the near level shows
// the mid skin (same layout, lower resolution) with flat normals. The finished texture is pixel-for-pixel the one
// paintSkin() makes. Outside a battle (hangar, previews, tools) skins are painted at once, as before.
const bake = { on: false, jobs: [] };
let flatN = null;
const flatNormal = () => flatN ??= dataTex(new Uint8Array([128, 128, 255, 255]), 1, 1, false);
export function setSkinBaking(on) { bake.on = !!on; if (!on) pumpSkinBakes(Infinity); }
/** Paints queued skins for up to budgetMs (at least one slice); returns how many are still waiting. */
export function pumpSkinBakes(budgetMs = 2) {
  const now = () => (globalThis.performance ?? Date).now(), t0 = now();
  while (bake.jobs.length) {
    const j = bake.jobs[0], r = j.gen.next();
    if (r.done) { bake.jobs.shift(); finishSkin(j.m, r.value, j.W, j.H); }
    if (now() - t0 >= budgetMs) break;
  }
  return bake.jobs.length;
}
// Only the skin's size is kept on the material: three copies userData through JSON whenever a material is cloned
// (a wreck's charred copy, for one), and with the pixel arrays in it that one clone took seconds (4 MB of typed
// arrays turned into JSON text: a 3.4 s frame when a jet carrying such a missile was shot down).
const skinInfo = (skin) => ({ W: skin.W, H: skin.H, rows: skin.rows });
function finishSkin(m, skin, W, H) {
  m.map = dataTex(skin.albedo, W, H, true);
  if (skin.normal) m.normalMap = dataTex(skin.normal, W, H, false);
  m.userData.skin = skinInfo(skin); m.userData.baking = false;
}
export function skinMaterial(sp, prof, tier) {
  const key = sp.id + ':' + tier; let m = matCache.get(key); if (m) return m;
  const [W, H] = SKIN[tier] ?? SKIN.mid, withN = tier !== 'mid';
  if (bake.on && W * H > SKIN.mid[0] * SKIN.mid[1]) {
    const mid = skinMaterial(sp, prof, 'mid');
    m = new THREE.MeshStandardMaterial({ map: mid.map, roughness: sp.paint === 0x5b5f60 ? .62 : .46, metalness: .12, envMapIntensity: .6 });
    // same program as the finished material: the normal map is there from the start (flat until painted)
    if (withN) { m.normalMap = flatNormal(); m.normalScale = new THREE.Vector2(.9, .9); }
    m.name = 'msl2:skin:' + key; m.userData.baking = true; matCache.set(key, m);
    bake.jobs.push({ m, W, H, gen: paintSkinSteps(sp, prof, W, H, withN) });
    return m;
  }
  const skin = paintSkin(sp, prof, W, H, withN);
  m = new THREE.MeshStandardMaterial({ map: dataTex(skin.albedo, W, H, true), roughness: sp.paint === 0x5b5f60 ? .62 : .46, metalness: .12, envMapIntensity: .6 });
  if (skin.normal) { m.normalMap = dataTex(skin.normal, W, H, false); m.normalScale = new THREE.Vector2(.9, .9); }
  m.name = 'msl2:skin:' + key; m.userData.skin = skinInfo(skin); matCache.set(key, m); return m;
}
const shared = {};
export const MAT = {
  glass: () => shared.glass ??= Object.assign(new THREE.MeshStandardMaterial({ color: 0x2a2f45, roughness: .04, metalness: .65, transparent: true, opacity: .82, envMapIntensity: 1.4 }), { name: 'msl2:glass' }),
  eye: () => shared.eye ??= Object.assign(new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: .3, metalness: .8 }), { name: 'msl2:eye' }),
  dark: () => shared.dark ??= Object.assign(new THREE.MeshStandardMaterial({ color: 0x2b2926, roughness: .55, metalness: .7, side: THREE.DoubleSide }), { name: 'msl2:dark' }),
  soot: () => shared.soot ??= Object.assign(new THREE.MeshStandardMaterial({ color: 0x0d0c0b, roughness: .9, metalness: .2, side: THREE.DoubleSide }), { name: 'msl2:soot' }),
};

// ------------------------------------------------------------------ build one LOD level
export function buildLevel(spIn, lod = 'near', { stores = false, tier } = {}) {
  const sp = missileSpec(spIn); const prof = bodyProfile(sp), L = sp.L, R = prof.R;
  const seg = lod === 'near' ? 36 : lod === 'mid' ? 14 : 6;
  const S = new Tris(), G = new Tris(), D = new Tris(), K = new Tris(); // skin, glass, dark metal, soot/inner
  const uvB = (s, fr) => [Math.min(.999, Math.max(.001, s / L)), BODY_FRAC * Math.min(.999, Math.max(.001, fr))];
  const isBox = sp.body === 'box', e = isBox ? 5 : 2, bh = sp.boxH ?? 1;
  let st = prof.pts.map(([s, r]) => [s, r, r * (isBox ? bh : 1)]);
  if (isBox && sp.nose === 'facet') st = st.map(([s, a, b]) => s < prof.noseEnd ? [s, a, b * (.35 + .65 * (s / prof.noseEnd))] : [s, a, b]);
  if (lod === 'far') st = st.filter((p, i) => i === 0 || i === st.length - 1 || i % 3 === 0);
  loft(S, L, st, seg, { e, uvFn: uvB });
  // seeker glass + inner eye
  if (prof.glass && lod !== 'far') {
    loft(G, L, prof.glass.map(([s, r]) => [s, r, r]), lod === 'near' ? 32 : 12, { uvFn: () => [.5, .5] });
    if (lod === 'near') { const g = prof.glass, rg = g[g.length - 1][1], sg = g[g.length - 1][0];
      if (sp.nose === 'irdome' || sp.nose === 'laserkit') { disc(K, L, sg * .55, rg * .55, 16, 1); loft(K, L, [[sg * .5, rg * .5, rg * .5], [sg * .55, rg * .62, rg * .62], [sg * .95, rg * .62, rg * .62]], 16, { uvFn: () => [.5, .5] }); }
      else disc(K, L, sg * .8, rg * .9, 16, 1); }
  }
  if (sp.nose === 'annular' && lod !== 'far') { disc(K, L, .06, R * .86, seg, 1); loft(S, L, [[-.12, .002, .002], [.04, R * .22, R * .22], [.3, R * .38, R * .38]], seg, { uvFn: uvB }); }
  // nozzle: open cone inside the tail with jet vanes (near) and soot
  if (!sp.bomb && lod !== 'far') {
    const rb = sp.booster ? sp.booster.d / 2 : R;
    loft(D, L, [[L, rb * .62, rb * .62], [L + .01, rb * .6, rb * .6], [L - rb * .3, rb * .45, rb * .45]], lod === 'near' ? 24 : 10, { inward: true, uvFn: () => [.5, .5] });
    disc(K, L, L - rb * .3, rb * .46, lod === 'near' ? 24 : 10, -1);
    if (sp.jetVanes && lod === 'near') for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2, d = [Math.cos(a), Math.sin(a), 0], t = [-Math.sin(a), Math.cos(a), 0];
      box(D, [d[0] * rb * .38, d[1] * rb * .38, L / 2 - L - .012], d, t, [0, 0, 1], rb * .2, .003, .022); }
  } else if (sp.bomb && lod !== 'far') disc(K, L, L - .002, R * .45, seg, -1);
  // surfaces
  const slots = sp.surfaces || [];
  slots.forEach((f, i) => addFin(S, sp, prof, f, finSlot(sp, i), lod, stores));
  if (sp.booster?.fins) addFin(S, sp, prof, { ...sp.booster.fins, s: L - sp.booster.fins.root - .03 }, 3, lod, stores);
  // raceway + launch lugs
  if (sp.raceway && lod !== 'far') {
    const s0 = Math.max(prof.noseEnd + .1, L * .22), s1 = L * .86, w = R * .22, h = R * .14;
    const rw = [[s0, w * .35, h * .25], [s0 + .1, w, h], [s1 - .06, w, h], [s1, w * .4, h * .35]].map(([q, a, b]) => [q, a, b + R * .25]);
    loft(S, L, rw, lod === 'near' ? 12 : 6, { e: 4, cy: R * .78, uvFn: () => PLAIN_UV });
    if (lod === 'near') for (const s of [L * .33, L * .62]) box(D, [0, R + h + .008, L / 2 - s], [1, 0, 0], [0, 1, 0], [0, 0, 1], w * .9, .008, .03);
  }
  if (sp.intake && lod !== 'far') addIntake(S, K, sp, prof, sp.intake, seg, lod);
  if (sp.rfHorns && lod === 'near') for (const sx of [-1, 1]) box(D, [sx * R * .9, 0, L / 2 - .2], [1, 0, 0], [0, 1, 0], [0, 0, 1], .01, .01, .09);
  // assemble
  const grp = new THREE.Group(); grp.name = 'msl2:' + sp.id + ':' + lod;
  const t = tier ?? (lod === 'near' ? 'near' : 'mid');
  const add_ = (T, m, name) => { if (!T.count) return; const mesh = new THREE.Mesh(T.geometry(), m); mesh.name = name; grp.add(mesh); };
  add_(S, skinMaterial(sp, prof, t), 'skin'); add_(D, MAT.dark(), 'metal'); add_(K, MAT.soot(), 'inner'); add_(G, MAT.glass(), 'glass');
  grp.userData = { id: sp.id, L, r: R, lod, tris: S.count + G.count + D.count + K.count, nozzleZ: -L / 2, nozzleR: (sp.booster ? sp.booster.d / 2 : R) * .55 };
  return grp;
}

// ------------------------------------------------------------------ public API
// buildMissileModel(spec | id, { stores, quality:'low'|'medium'|'high' })
// Returns a THREE.LOD (nose +Z, true size). Use exactly where the game used Dk()/fT().
export function buildMissileModel(spec, { stores = false, quality = 'high' } = {}) {
  const sp = missileSpec(spec), lod = new THREE.LOD();
  const nearTier = quality === 'low' ? 'low' : quality === 'medium' ? 'medium' : 'near';
  const k = quality === 'low' ? .5 : quality === 'medium' ? .75 : 1;
  lod.addLevel(buildLevel(sp, 'near', { stores, tier: nearTier }), 0);
  lod.addLevel(buildLevel(sp, 'mid', { stores }), sp.L * 14 * k);
  lod.addLevel(buildLevel(sp, 'far', { stores }), sp.L * 110 * k);
  lod.name = 'msl2:' + sp.id + (stores ? ':s' : ':f'); lod.userData = { id: sp.id, L: sp.L, r: sp.d / 2, motor: MOTORS[sp.motor] ?? MOTORS.none, motorKind: sp.motor };
  return lod;
}
// Cached template per id + mode, cloned per use (the game's Dk() caches the same way).
const tplCache = new Map();
export function missileModel(spec, opts = {}) {
  const sp = missileSpec(spec), key = sp.id + (opts.stores ? ':s' : ':f') + ':' + (opts.quality || 'high');
  let t = tplCache.get(key); if (!t) { t = buildMissileModel(sp, opts); tplCache.set(key, t); }
  const c = t.clone(); c.userData = { ...t.userData }; return c;
}
