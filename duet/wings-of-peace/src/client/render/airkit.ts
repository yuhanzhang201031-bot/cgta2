// Geometry for aircraft: smooth lofted bodies from cross-section stations, airfoil-section lifting surfaces
// split into fixed panels and hinged control surfaces, lathed stores and wheels. Everything is built as
// continuous indexed surfaces with shared vertices, so the airframe shades as one skin rather than as a
// collection of boxes and cylinders.
import * as THREE from 'three';

/**
 * One fuselage cross-section. `f` is the distance from the nose as a fraction of the length (0 = nose tip),
 * `w` the half width, `t` the height above and `b` the depth below the section centre `y`, `x` a sideways
 * offset (nacelles), `n` and `nb` the superellipse exponents of the upper and lower halves (2 = ellipse,
 * larger = squarer, below 2 = chined / diamond-like).
 */
export interface Station { f: number; w: number; t: number; b: number; y?: number; x?: number; n?: number; nb?: number }
export type St = [number, number, number, number, number?, number?, number?];
/** Compact station: [f, halfWidth, top, bottom, n, y, nb]. */
export const st = (a: St[]): Station[] => a.map(([f, w, t, b, n, y, nb]) => ({ f, w, t, b, n: n ?? 2.2, y: y ?? 0, nb: nb ?? n ?? 2.2 }));

const cr = (p0: number, p1: number, p2: number, p3: number, t: number) => {
  // centripetal-free uniform Catmull-Rom; clamps overshoot so thin sections never go negative
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
};

/** Station at fraction f, smoothly interpolated between the given stations. */
export function sampleStation(s: Station[], f: number): Station {
  let i = 0;
  while (i < s.length - 2 && s[i + 1].f < f) i++;
  const a = s[Math.max(0, i - 1)], b = s[i], c = s[i + 1], d = s[Math.min(s.length - 1, i + 2)];
  const t = Math.max(0, Math.min(1, (f - b.f) / Math.max(1e-6, c.f - b.f)));
  const k = (key: keyof Station, def: number) => {
    const v = cr((a[key] as number) ?? def, (b[key] as number) ?? def, (c[key] as number) ?? def, (d[key] as number) ?? def, t);
    const lo = Math.min((b[key] as number) ?? def, (c[key] as number) ?? def), hi = Math.max((b[key] as number) ?? def, (c[key] as number) ?? def);
    // keep within a small margin of the neighbouring values (no ringing between close stations)
    const m = (hi - lo) * 0.25 + 0.02;
    return Math.max(lo - m, Math.min(hi + m, v));
  };
  return { f, w: Math.max(0.005, k('w', 0)), t: Math.max(0.003, k('t', 0)), b: Math.max(0.003, k('b', 0)), y: k('y', 0), x: k('x', 0), n: k('n', 2.2), nb: k('nb', 2.2) };
}

const sp = (v: number, e: number) => Math.sign(v) * Math.pow(Math.abs(v), e);

/** Point on a station's outline at angle a (0 = right side, pi/2 = top). */
export function ringPoint(s: Station, a: number, out = new THREE.Vector3()) {
  const c = Math.cos(a), sn = Math.sin(a);
  const up = sn >= 0, n = up ? s.n ?? 2.2 : s.nb ?? s.n ?? 2.2;
  const e = 2 / n;
  out.x = (s.x ?? 0) + s.w * sp(c, e);
  out.y = (s.y ?? 0) + (up ? s.t : s.b) * sp(sn, e);
  return out;
}

/**
 * Lofted body along z (nose toward +z). `L` is the overall length: station fraction f maps to z = zNose - f*L.
 * `ring` points around, `rows` samples along. Ends are closed to a point (nose) or capped (tail) unless open.
 * `from`/`to` restrict the loft to part of the station range. UV: u around, v along (metres).
 */
export function loftBody(stations: Station[], L: number, zNose: number, ring = 28, rows = 60, opts: { from?: number; to?: number; openTail?: boolean; openNose?: boolean; tilt?: number } = {}) {
  const f0 = opts.from ?? stations[0].f, f1 = opts.to ?? stations[stations.length - 1].f;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const p = new THREE.Vector3();
  // denser sampling near the nose where curvature is highest
  const fs: number[] = [];
  for (let i = 0; i <= rows; i++) { const u = i / rows; fs.push(f0 + (f1 - f0) * (u * u * 0.35 + u * 0.65)); }
  for (const f of fs) {
    const s = sampleStation(stations, f);
    for (let j = 0; j <= ring; j++) {
      ringPoint(s, (j / ring) * Math.PI * 2, p);
      const z = zNose - f * L + (opts.tilt ?? 0) * (p.y - (s.y ?? 0));
      pos.push(p.x, p.y, z); uv.push(j / ring, f * L);
    }
  }
  const W = ring + 1;
  for (let i = 0; i < fs.length - 1; i++) for (let j = 0; j < ring; j++) {
    const a = i * W + j, b = a + 1, c = a + W, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const cap = (row: number, z: number, flip: boolean) => {
    const s = sampleStation(stations, fs[row]);
    const ci = pos.length / 3; pos.push(s.x ?? 0, s.y ?? 0, z); uv.push(0.5, fs[row] * L);
    for (let j = 0; j < ring; j++) { const a = row * W + j, b = a + 1; if (flip) idx.push(ci, a, b); else idx.push(ci, b, a); }
  };
  if (!opts.openNose) cap(0, zNose - fs[0] * L + (fs[0] <= 0.0001 ? 0.0 : 0), true);
  if (!opts.openTail) cap(fs.length - 1, zNose - fs[fs.length - 1] * L, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Intake duct: an outer cowl surface and an inner (dark) duct surface joined by a rounded lip at the mouth.
 * Built from the same stations as a body; the inside is inset by `wall`. Returns { outer, inner }.
 * The mouth can be raked (z changes with height) with `rake` metres per metre of height.
 */
export function duct(stations: Station[], L: number, zNose: number, wall: number, depth: number, ring = 24, rows = 24, rake = 0) {
  const outer = loftBody(stations, L, zNose, ring, rows, { openNose: true, openTail: true, tilt: rake });
  // inner surface: the first `depth` metres of the duct, inset, normals inward
  const f0 = stations[0].f, f1 = Math.min(stations[stations.length - 1].f, f0 + depth / L);
  const inset = stations.map((s) => ({ ...s, w: Math.max(0.02, s.w - wall), t: Math.max(0.02, s.t - wall), b: Math.max(0.02, s.b - wall) }));
  const pos: number[] = [], idx: number[] = [];
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  const R = 10;
  for (let i = 0; i <= R; i++) {
    const f = f0 + (f1 - f0) * (i / R);
    const s = sampleStation(inset, f);
    for (let j = 0; j <= ring; j++) { ringPoint(s, (j / ring) * Math.PI * 2, p); pos.push(p.x, p.y, zNose - f * L + rake * (p.y - (s.y ?? 0))); }
  }
  const W = ring + 1;
  for (let i = 0; i < R; i++) for (let j = 0; j < ring; j++) { const a = i * W + j, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, c, b, d, c); }
  const inner = new THREE.BufferGeometry();
  inner.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); inner.setIndex(idx); inner.computeVertexNormals();
  // lip: joins the outer and inner outlines at the mouth with a half-round
  const lp: number[] = [], li: number[] = [];
  const so = sampleStation(stations, f0), si = sampleStation(inset, f0);
  const LS = 4;
  for (let k = 0; k <= LS; k++) {
    const t = k / LS, bulge = Math.sin(t * Math.PI) * wall * 0.6;
    for (let j = 0; j <= ring; j++) {
      const a = (j / ring) * Math.PI * 2;
      ringPoint(so, a, p); ringPoint(si, a, q);
      const x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t;
      const z = zNose - f0 * L + rake * (y - (so.y ?? 0)) + bulge;
      lp.push(x, y, z);
    }
  }
  for (let k = 0; k < LS; k++) for (let j = 0; j < ring; j++) { const a = k * W + j, b = a + 1, c = a + W, d = c + 1; li.push(a, c, b, b, c, d); }
  const lip = new THREE.BufferGeometry();
  lip.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lip.setIndex(li); lip.computeVertexNormals();
  return { outer, inner, lip };
}

// ------------------------------------------------------------------------------------ lifting surfaces

/**
 * Planform of a lifting surface in its own frame: span runs along +x from the root (x = rootX) to the tip,
 * chord along -z from the leading edge, thickness along y. Values at the root and the tip; everything is
 * interpolated linearly along the span (a straight-tapered panel). `kinks` adds intermediate planform
 * breaks (cranked deltas, LERX blends) as extra [spanFraction, leZ, chord] points.
 */
export interface Planform {
  rootX: number; tipX: number; rootLE: number; tipLE: number; rootC: number; tipC: number;
  rootY?: number; tipY?: number; tc?: number; tcTip?: number; kinks?: [number, number, number][];
}

function pfAt(p: Planform, s: number) {
  // piecewise-linear through kinks
  const pts: [number, number, number][] = [[0, p.rootLE, p.rootC], ...(p.kinks ?? []), [1, p.tipLE, p.tipC]];
  let i = 0; while (i < pts.length - 2 && pts[i + 1][0] < s) i++;
  const a = pts[i], b = pts[i + 1], t = (s - a[0]) / Math.max(1e-6, b[0] - a[0]);
  return {
    x: p.rootX + (p.tipX - p.rootX) * s, y: (p.rootY ?? 0) + ((p.tipY ?? 0) - (p.rootY ?? 0)) * s,
    le: a[1] + (b[1] - a[1]) * t, c: a[2] + (b[2] - a[2]) * t, tc: (p.tc ?? 0.05) + ((p.tcTip ?? p.tc ?? 0.05) - (p.tc ?? 0.05)) * s,
  };
}

/** Half-thickness of a symmetric NACA four-digit section at chord fraction c, per unit chord and thickness. */
const naca = (c: number) => 5 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);

/** Point of the planform at span fraction s, chord fraction c, upper (+1) or lower (-1) surface. */
export function pfPoint(p: Planform, s: number, c: number, side: 1 | -1 | 0, out = new THREE.Vector3()) {
  const a = pfAt(p, s);
  const th = naca(Math.max(0, Math.min(1, c))) * a.tc * a.c;
  return out.set(a.x, a.y + side * th, a.le - c * a.c);
}

/**
 * A patch of a lifting surface between span fractions [s0, s1] and chord fractions [c0, c1], closed with caps
 * on all open sides. `mirror` builds the left-hand copy (x negated, winding flipped).
 */
export function wingPatch(p: Planform, s0: number, s1: number, c0 = 0, c1 = 1, mirror = false, spanN = 8, chordN = 12) {
  const pos: number[] = [], idx: number[] = [], uv: number[] = [];
  const v = new THREE.Vector3();
  // around the section: upper surface c0 -> c1, then lower c1 -> c0 (cosine spacing for the round nose)
  const cs: number[] = [];
  for (let j = 0; j <= chordN; j++) { const t = j / chordN; cs.push(c0 + (c1 - c0) * (c0 === 0 ? 1 - Math.cos(t * Math.PI / 2) : t)); }
  const around: [number, 1 | -1][] = [];
  cs.forEach((c) => around.push([c, 1]));
  for (let j = cs.length - 1; j >= 0; j--) around.push([cs[j], -1]);
  const M = around.length;
  const sx = mirror ? -1 : 1;
  // Include creases in the sampled outline at EVERY detail setting.
  const span = Array.from({length:spanN+1},(_,i)=>s0 + (s1-s0)*i/spanN);
  for(const [k] of p.kinks ?? []) if(k>s0 && k<s1 && !span.some(a=>Math.abs(a-k)<1e-5))span.push(k);
  span.sort((a,b)=>a-b);
  spanN=span.length-1;
  for (const s of span) {
    for (let j = 0; j < M; j++) {
      const [c, side] = around[j];
      pfPoint(p, s, c, side, v);
      pos.push(v.x * sx, v.y, v.z); uv.push(v.x, v.z);
    }
  }
  const tri = (a: number, b: number, c: number) => (mirror ? idx.push(a, c, b) : idx.push(a, b, c));
  for (let i = 0; i < spanN; i++) for (let j = 0; j < M - 1; j++) {
    // Last and first samples coincide on a sharp uncut edge.
    if(j===cs.length-1 && c1===1) continue;
    const a = i * M + j, b = a + 1, c = a + M, d = c + 1;
    tri(a, c, b); tri(b, c, d);
  }
  // leading cut edge when the patch starts aft of the leading edge
  if (c0 > 0) for (let i = 0; i < spanN; i++) { const a = i * M + (M - 1), b = i * M, c = a + M, d = b + M; tri(a, c, b); tri(b, c, d); }
  // end caps: fan from the section centroid
  const cap = (row: number, flip: boolean) => {
    let cx = 0, cy = 0, cz = 0;
    for (let j = 0; j < M; j++) { cx += pos[(row * M + j) * 3]; cy += pos[(row * M + j) * 3 + 1]; cz += pos[(row * M + j) * 3 + 2]; }
    // Hard silhouette edge: sharing these vertices with the skin produced
    // conspicuous fake triangular highlights on coarsely sampled distant tips.
    const ci = pos.length / 3; pos.push(cx / M, cy / M, cz / M); uv.push(sx*cx/M,cz/M);
    pos.push(...pos.slice(3*row*M,3*(row+1)*M));
    uv.push(...uv.slice(2*row*M,2*(row+1)*M));
    for (let j=0;j<M;j++) {
      if ((j===M-1 && c0===0) || (j===cs.length-1 && c1===1)) continue;
      const a=ci+1+j,b=ci+1+(j+1)%M;
      if(flip)tri(ci,a,b);else tri(ci,b,a);
    }
  };
  cap(0, true); cap(spanN, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Hinge frame for a control surface on the planform: local x along the hinge line, local z forward and
 * local y toward the planform's upper side, so rotation.x > 0 lifts the trailing edge.
 * Returns the hinge object (positioned in planform coordinates) and the matrix that takes planform-space
 * geometry into the hinge's local space.
 */
export function hingeFrame(p: Planform, s0: number, s1: number, c: number, mirror: boolean) {
  const sx = mirror ? -1 : 1;
  const a = pfPoint(p, s0, c, 0), b = pfPoint(p, s1, c, 0);
  a.x *= sx; b.x *= sx;
  let X = b.clone().sub(a).normalize();
  const upv = new THREE.Vector3(0, 1, 0);
  let Z = new THREE.Vector3().crossVectors(X, upv).normalize();
  if (Z.z < 0) { X.negate(); Z.negate(); }
  const Y = new THREE.Vector3().crossVectors(Z, X).normalize();
  Z = new THREE.Vector3().crossVectors(X, Y).normalize();
  const m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(a);
  const o = new THREE.Group();
  o.position.copy(a); o.quaternion.setFromRotationMatrix(m);
  return { o, inv: m.clone().invert() };
}

// ------------------------------------------------------------------------------------ lathes

/** Lathe around z: profile [z, r] from nose (+z) to tail. */
export function latheZ(profile: [number, number][], seg = 16) {
  const pts = profile.map(([z, r]) => new THREE.Vector2(Math.max(0.0005, r), -z));
  const g = new THREE.LatheGeometry(pts, seg);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Tyre: a rounded torus-like profile around the x axis, radius r, width w. */
export function tyre(r: number, w: number, seg = 20) {
  const pts: THREE.Vector2[] = [];
  const hr = w / 2, ir = r * 0.62;
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI; pts.push(new THREE.Vector2(r - hr * 0.55 + Math.cos(a) * hr * 0.55, Math.sin(a) * hr)); }
  pts.unshift(new THREE.Vector2(ir, -hr * 0.85)); pts.push(new THREE.Vector2(ir, hr * 0.85));
  const g = new THREE.LatheGeometry(pts, seg);
  g.rotateZ(Math.PI / 2);
  return g;
}

/** Wheel hub (disc with a raised boss) around the x axis. */
export function hub(r: number, w: number, seg = 16) {
  const g = new THREE.LatheGeometry([new THREE.Vector2(0.001, -w * 0.5), new THREE.Vector2(r * 0.35, -w * 0.5), new THREE.Vector2(r * 0.45, -w * 0.35), new THREE.Vector2(r, -w * 0.32), new THREE.Vector2(r, w * 0.32), new THREE.Vector2(r * 0.45, w * 0.35), new THREE.Vector2(r * 0.35, w * 0.5), new THREE.Vector2(0.001, w * 0.5)], seg);
  g.rotateZ(Math.PI / 2);
  return g;
}

/** A straight rod between two points (struts, braces), radius r. */
export function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 8) {
  const d = b.clone().sub(a), len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  g.applyQuaternion(q); g.translate(a.x, a.y, a.z);
  return g;
}

/** Thin flat plate polygon in the (x, z) plane at y, with thickness t (for doors, fins of stores, blades). */
export function flat(pts: [number, number][], t: number) {
  const s = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
  g.rotateX(-Math.PI / 2); g.translate(0, -t / 2, 0);
  return g;
}

/** Drop the triangles of an indexed surface whose centroid passes `cut` (used to open the cockpit in the skin). */
export function cutTris(g: THREE.BufferGeometry, cut: (x: number, y: number, z: number) => boolean) {
  const p = g.attributes.position, idx = g.index!.array, keep: number[] = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    const x = (p.getX(a) + p.getX(b) + p.getX(c)) / 3, y = (p.getY(a) + p.getY(b) + p.getY(c)) / 3, z = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3;
    if (!cut(x, y, z)) keep.push(a, b, c);
  }
  g.setIndex(keep);
  return g;
}
