// 钢铁前线 · 机体蒙皮细节（铆钉 / 口盖 / 面板接缝）
// Steel Horizon — airframe skin detail for any aircraft built from a spec in
// the game's table format (V143 `t6`, new-jets/specs.js).
//
//   import { applyAirframeDetail } from './airframeDetail.js';
//   const info = applyAirframeDetail(root, spec);   // after the model is built
//
// What it does, once per aircraft at load time:
//   1. For every near-LOD mesh that uses the paint material, works out where
//      each vertex sits on the airframe (fuselage / intake or pod / wing upper
//      / wing lower / fin) from the spec, and stores skin coordinates in a new
//      vertex attribute `aSkin` (see detailChunk.js).
//   2. Swaps that mesh's material for a per-aircraft clone of it, patched with
//      the procedural detail shader. All clones share one compiled program
//      (fixed customProgramCacheKey); only a few uniforms differ per type.
// Far LOD, glass, dark parts, gear and nozzles are left untouched.
//
// Geometry conventions (same as the game builder): metres, Y up, nose +Z,
// zN = L / 2, body station f maps to z = zN - f * L * k (k = fit scale).

import * as THREE from 'three';
import { DETAIL_GLSL, VERT_PARS, FRAG_COLOR, FRAG_AFTER_COLOR, FRAG_AFTER_ROUGH, FRAG_AFTER_NORMAL } from './detailChunk.js';

// ------------------------------------------------------------ spec geometry
const catmull = (a, e, t, i, r) => { const n = r * r, s = n * r;
  return .5 * (2 * e + (-a + t) * r + (2 * a - 5 * e + 4 * t - i) * n + (-a + 3 * e - 3 * t + i) * s); };
const naca = x => 5 * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4);
const clamp01 = v => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const asRows = rows => rows.map(r => Array.isArray(r) ? { f: r[0], w: r[1], t: r[2], b: r[3], n: r[4] ?? 2.2, y: r[5] ?? 0, nb: r[6] ?? r[4] ?? 2.2 } : r);
const asTube = rows => rows.map(r => Array.isArray(r) ? { f: r[0], x: r[1], y: r[2], w: r[3], t: r[4], b: r[5], n: r[6] ?? 2.6, nb: r[7] ?? r[6] ?? 2.6 } : r);

function station(rows, e, linear = false) { // Catmull-Rom between stations, clamped (same as the builder)
  let t = 0;
  while (t < rows.length - 2 && rows[t + 1].f < e) t++;
  const i = rows[Math.max(0, t - 1)], r = rows[t], n = rows[t + 1] ?? r, s = rows[Math.min(rows.length - 1, t + 2)];
  const o = clamp01((e - r.f) / Math.max(1e-6, n.f - r.f));
  const l = (c, h) => {
    if (linear) return lerp(r[c] ?? h, n[c] ?? h, o);
    const u = catmull(i[c] ?? h, r[c] ?? h, n[c] ?? h, s[c] ?? h, o);
    const d = Math.min(r[c] ?? h, n[c] ?? h), p = Math.max(r[c] ?? h, n[c] ?? h), f = (p - d) * .25 + .02;
    return Math.max(d - f, Math.min(p + f, u));
  };
  return { w: Math.max(.005, l('w', 0)), t: Math.max(.003, l('t', 0)), b: Math.max(.003, l('b', 0)),
    y: l('y', 0), x: l('x', 0), n: l('n', 2.2), nb: l('nb', 2.2) };
}
const spow = (a, e) => Math.sign(a) * Math.pow(Math.abs(a), e);
function ringPt(st, th) {
  const c = Math.cos(th), s = Math.sin(th), up = s >= 0, p = 2 / (up ? st.n : st.nb);
  return [st.w * spow(c, p), (up ? st.t : st.b) * spow(s, p)];
}
// arc length along the section from the top centre line (th = pi/2) to th,
// and half perimeter; th in [-pi/2, 3pi/2). Tables are cached per station,
// since every vertex of one loft ring shares its station.
const ARC_N = 128;
function arcTable(st) {
  const cum = new Float32Array(ARC_N + 1);
  let [px, py] = ringPt(st, -Math.PI / 2);
  for (let i = 1; i <= ARC_N; i++) {
    const [x, y] = ringPt(st, -Math.PI / 2 + i * 2 * Math.PI / ARC_N);
    cum[i] = cum[i - 1] + Math.hypot(x - px, y - py); px = x; py = y;
  }
  return cum;
}
function arcFromTop(cum, th) {
  const u = (th + Math.PI / 2) / (2 * Math.PI) * ARC_N, i = Math.max(0, Math.min(ARC_N - 1, Math.floor(u)));
  const c = cum[i] + (cum[i + 1] - cum[i]) * (u - i), top = cum[ARC_N / 2];
  return [top - c, top - cum[0]];
}
// where a point sits relative to a superellipse section: [rho, theta]; rho = 1 on the surface
// tol: when given, points that cannot be within tol of the surface return null before any power or angle is taken
// (rho always lies between max(|X|,|Y|) and 2^(1/n) times that, so the same points pass as before)
function sectionCoords(st, x, y, tol) {
  const X = (x - (st.x ?? 0)) / st.w, dy = y - (st.y ?? 0), up = dy >= 0;
  const Y = dy / (up ? st.t : st.b), n = up ? st.n : st.nb;
  if (tol !== undefined) {
    const m = Math.max(Math.abs(X), Math.abs(Y));
    if (m > (1 + tol) * (1 + 1e-9) || m * Math.pow(2, 1 / n) * (1 + 1e-9) < 1 - tol) return null;
  }
  const rho = Math.pow(Math.pow(Math.abs(X), n) + Math.pow(Math.abs(Y), n), 1 / n);
  const c = Math.sign(X) * Math.pow(Math.abs(X), n / 2), s = Math.sign(Y) * Math.pow(Math.abs(Y), n / 2);
  let th = Math.atan2(s, c); if (th < -Math.PI / 2) th += Math.PI * 2;
  return [rho, th];
}
function fitScale(s) { // the game's Sq(): shrink chord-wise distances so parts stay within L
  let e = 1; const t = (i, r = 0) => { if (i > 1e-6) e = Math.min(e, (s.L - r) / i); };
  for (const i of s.noz || []) if (i.kind === 'round') t(i.zf, .62 * i.len);
  for (const i of [...(s.wings || []).filter(r => !r.swing), s.lex, s.stab, s.canard]) i && t(Math.max(i.le0 + i.c0, i.le1 + i.c1));
  for (const i of [...(s.fins || []), s.ventral]) i && t(Math.max(i.le0 + i.c0, i.le1 + i.c1));
  return e;
}
function surfAt(a, e) {
  const t = [[0, a.rootLE, a.rootC], ...a.kinks, [1, a.tipLE, a.tipC]];
  let i = 0; while (i < t.length - 2 && t[i + 1][0] < e) i++;
  const r = t[i], n = t[i + 1], s = (e - r[0]) / Math.max(1e-6, n[0] - r[0]);
  return { x: a.rootX + (a.tipX - a.rootX) * e, y: a.rootY + (a.tipY - a.rootY) * e,
    le: r[1] + (n[1] - r[1]) * s, c: r[2] + (n[2] - r[2]) * s, tc: a.tc + ((a.tcTip ?? a.tc) - a.tc) * e };
}

// every lifting surface as { def, toLocal(p) -> local point or null, part }
function surfaceList(spec, k, zN) {
  const Ei = d => zN - k * d, out = [];
  const plain = s => ({ rootX: s.x0, tipX: s.x1, rootLE: Ei(s.le0), tipLE: Ei(s.le1), rootC: s.c0 * k, tipC: s.c1 * k,
    rootY: s.y0 ?? 0, tipY: s.y1 ?? s.y0 ?? 0, tc: s.tc ?? .05, tcTip: s.tcTip, kinks: (s.kinks || []).map(([f, le, c]) => [f, Ei(le), c * k]) });
  const horiz = s => {
    if (s.swing) { // geometry relative to the pivot, root LE .45 c0 ahead of it (spread position)
      const def = { rootX: 0, tipX: s.x1, rootLE: s.c0 * .45 * k, tipLE: (s.c0 * .45 - s.le1) * k, rootC: s.c0 * k, tipC: s.c1 * k,
        rootY: 0, tipY: s.y1 ?? 0, tc: s.tc ?? .06, kinks: [] };
      const py = s.y0 ?? .12, pz = Ei(s.swing.pz);
      for (const sd of [1, -1]) { const v = new THREE.Vector3(); out.push({ def, kind: 'h', toLocal: p => (Math.sign(p.x || 1) !== sd ? null : v.set(p.x * sd - s.swing.px, p.y - py, p.z - pz)) }); }
      return;
    }
    const def = plain(s);
    for (const sd of [1, -1]) { const v = new THREE.Vector3(); out.push({ def, kind: 'h', toLocal: p => (Math.sign(p.x || 1) !== sd ? null : v.set(p.x * sd, p.y, p.z)) }); }
  };
  for (const w of spec.wings || []) horiz(w);
  for (const key of ['lex', 'stab', 'canard']) if (spec[key]) horiz(spec[key]);
  const fins = (spec.fins || []).map(f => ({ f, ventral: false }));
  if (spec.ventral) fins.push({ f: spec.ventral, ventral: true });
  for (const { f, ventral } of fins) {
    const def = { rootX: 0, tipX: f.h, rootLE: Ei(f.le0), tipLE: Ei(f.le1), rootC: f.c0 * k, tipC: f.c1 * k, rootY: 0, tipY: 0, tc: f.tc ?? .05, kinks: [] };
    for (const sd of f.x > .01 ? [1, -1] : [0]) {
      const m = new THREE.Matrix4().makeRotationZ((ventral ? -Math.PI / 2 : Math.PI / 2) + (sd ? -sd * (f.cant ?? 0) * (ventral ? -1 : 1) : 0)).setPosition(sd * f.x, f.y, 0);
      const inv = m.clone().invert();
      const v = new THREE.Vector3(); // reused: the caller reads it before the next call
      out.push({ def, kind: 'v', toLocal: p => v.copy(p).applyMatrix4(inv) });
    }
  }
  return out;
}

// ------------------------------------------------------------ per-type parameters
// Defaults by size; any of these can be overridden with spec.skinDetail = {...}
export function detailParams(spec) {
  const L = spec.L, big = L > 24;
  const sd = spec.skinDetail || {};
  const radome = sd.radome ?? (spec.livery?.radomeTo ?? (spec.noseIntake ? 0 : .07)) * L;
  const seams = [radome];
  if (spec.canopy) seams.push(spec.canopy.zf1 + .15);
  const w = spec.wings?.[0];
  if (w && !w.swing) seams.push(w.le0 - .1, w.le0 + w.c0 * .55);
  if (spec.fins?.[0]) seams.push(spec.fins[0].le0 + .05);
  for (const n of spec.noz || []) seams.push(n.zf - .38 * n.len - .1);
  for (const s of sd.seams || []) seams.push(s);
  // slot 0 is always the radome joint (0 = no radome); the shader skips detail ahead of it
  const S = [radome, ...seams.slice(1).filter(v => v > 0)].slice(0, 12); while (S.length < 12) S.push(-1);
  let seed = 0; for (const ch of String(spec.id ?? 'x')) seed = (seed * 31 + ch.charCodeAt(0)) % 997;
  return {
    framePitch: sd.framePitch ?? (big ? .6 : .48),
    stringerPitch: sd.stringerPitch ?? (big ? .24 : .19),
    seed: sd.seed ?? seed / 10,
    strength: sd.strength ?? 1,
    ribPitch: sd.ribPitch ?? (big ? .55 : .42),
    rivetPitch: sd.rivetPitch ?? (big ? .038 : .032),
    rivetRadius: sd.rivetRadius ?? (big ? .0052 : .0045),
    seamHalfWidth: sd.seamHalfWidth ?? .0032,
    hatch: sd.hatch ?? [spec.stealth || spec.facet ? .12 : .2, .1, .34],
    grime: sd.grime ?? (spec.lowVis || spec.stealth ? .55 : .8),
    seams: S,
  };
}

// ------------------------------------------------------------ skin coordinates
const PART = { none: 0, body: 1, upper: 2, lower: 3, fin: 4, tube: 5 };

function classifier(spec) {
  const k = fitScale(spec), zN = spec.L / 2, Lb = spec.L * k;
  const body = asRows(spec.body);
  const tubes = [];
  for (const it of [...(spec.intakes || []), ...(spec.pods || []).map(p => ({ rows: p.rows ?? p }))]) {
    const rows = asTube(it.rows);
    for (const sd of rows[0].x > .01 ? [1, -1] : [0]) tubes.push(rows.map(r => ({ ...r, x: sd ? r.x * sd : 0 })));
  }
  const surfs = surfaceList(spec, k, zN);
  const facet = !!spec.facet;

  const cache = new Map(), exact = new Map();
  const sect = (rows, key, f, linear) => { // station + arc table, cached by position
    // most vertices sit on rings that share the very same f: look that up first, without building the string key
    // (the entry is still the one the rounded key selects, so the result is unchanged)
    let byF = exact.get(key); if (!byF) exact.set(key, byF = new Map());
    let e = byF.get(f); if (e) return e;
    const ck = key + ':' + f.toFixed(5);
    e = cache.get(ck);
    if (!e) { const st = station(rows, f, linear); e = { st, _c: null, get cum() { return this._c ??= arcTable(this.st); } }; cache.set(ck, e); }
    byF.set(f, e);
    return e;
  };
  return (p, nrm) => {
    const f = (zN - p.z) / Lb;
    let best = null;
    // fuselage
    if (f >= -.01 && f <= 1.01) {
      const sb = sect(body, 'b', clamp01(f), facet), st = sb.st;
      const tol = facet ? .12 : .05;
      const sc = sectionCoords(st, p.x, p.y, tol), rho = sc ? sc[0] : Infinity, th = sc ? sc[1] : 0;
      if (Math.abs(rho - 1) < tol) {
        const [v, half] = arcFromTop(sb.cum, th);
        best = { sid: 1, part: PART.body, x: zN - p.z, y: v, w: half, score: Math.abs(rho - 1) * Math.min(st.w, st.t) };
      }
    }
    // intakes / pods
    for (let ti = 0; ti < tubes.length; ti++) {
      const rows = tubes[ti];
      if (f < rows[0].f - .02 || f > rows[rows.length - 1].f + .02) continue;
      const se = sect(rows, 't' + ti, Math.max(rows[0].f, Math.min(rows[rows.length - 1].f, f)));
      const st = se.st, sc = sectionCoords(st, p.x, p.y, .07), rho = sc ? sc[0] : Infinity, th = sc ? sc[1] : 0;
      if (Math.abs(rho - 1) < .07) {
        const score = Math.abs(rho - 1) * Math.min(st.w, st.t);
        if (!best || score < best.score) { const [v, half] = arcFromTop(se.cum, th); best = { sid: 100 + ti, part: PART.tube, x: zN - p.z, y: v, w: half, score }; }
      }
    }
    // lifting surfaces
    for (let si = 0; si < surfs.length; si++) {
      const s = surfs[si], q = s.toLocal(p); if (!q) continue;
      const a = s.def, e = (q.x - a.rootX) / (a.tipX - a.rootX);
      if (e < -.04 || e > 1.04) continue;
      const n = surfAt(a, clamp01(e)), t = (n.le - q.z) / Math.max(1e-4, n.c);
      if (t < -.03 || t > 1.03) continue;
      const half = naca(clamp01(t)) * n.tc * n.c, dy = q.y - n.y;
      const off = Math.abs(dy) - half;
      if (off > .035 + .02 * n.c * n.tc) continue;
      const score = Math.max(0, off) + .002;
      if (!best || score < best.score) {
        const part = s.kind === 'v' ? PART.fin : (dy >= 0 ? PART.upper : PART.lower);
        best = { sid: 200 + si, part, x: clamp01(t), y: clamp01(e) * (a.tipX - a.rootX), w: n.c, score };
      }
    }
    void nrm;
    return best;
  };
}

// adds aSkin to one geometry; matrix = mesh-to-model transform at rest pose
export function skinGeometry(geo, classify, matrix) {
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const n = pos.count, sk = new Float32Array(n * 4), p = new THREE.Vector3(), q = new THREE.Vector3();
  const nm = new THREE.Matrix3().getNormalMatrix(matrix);
  const stat = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const sids = new Int32Array(n); // which body / tube / surface each vertex was matched to
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(matrix);
    if (nor) q.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
    const r = classify(p, q);
    if (r) { sk[i * 4] = r.x; sk[i * 4 + 1] = r.y; sk[i * 4 + 2] = r.part; sk[i * 4 + 3] = r.w; sids[i] = r.sid; stat[r.part]++; }
    else stat[0]++;
  }
  // triangles: drop detail where vertices disagree on the part, and unwrap the
  // fuselage arc where a triangle crosses the bottom centre line
  const idx = geo.index ? geo.index.array : null, triCount = (idx ? idx.length : n) / 3;
  const extra = [], newIdx = idx ? Array.from(idx) : null;
  const vid = j => (idx ? idx[j] : j);
  let mixed = 0, wrapped = 0;
  const dup = (src, fix) => { // returns new vertex index (indexed) with patched skin
    const v = sk.slice(src * 4, src * 4 + 4); fix(v); extra.push({ src, v }); return n + extra.length - 1;
  };
  for (let t = 0; t < triCount; t++) {
    const a = vid(3 * t), b = vid(3 * t + 1), c = vid(3 * t + 2), tri = [a, b, c];
    const parts = tri.map(i => sk[i * 4 + 2]);
    // vertices matched to different surfaces have unrelated coordinates: no detail there
    if (sids[a] !== sids[b] || sids[b] !== sids[c]) {
      mixed++;
      if (idx) for (let j = 0; j < 3; j++) newIdx[3 * t + j] = dup(tri[j], v => { v[2] = 0; });
      else for (const i of tri) sk[i * 4 + 2] = 0;
      continue;
    }
    // upper / lower meet at the leading and trailing edges: same skin, keep it
    if (parts.every(x => x === PART.upper || x === PART.lower) && !(parts[0] === parts[1] && parts[1] === parts[2])) {
      const up = parts.filter(x => x === PART.upper).length >= 2 ? PART.upper : PART.lower;
      for (let j = 0; j < 3; j++) if (parts[j] !== up) {
        if (idx) newIdx[3 * t + j] = dup(tri[j], v => { v[2] = up; });
        else sk[tri[j] * 4 + 2] = up;
      }
      continue;
    }
    if (parts[0] !== parts[1] || parts[1] !== parts[2]) {
      mixed++;
      if (idx) for (let j = 0; j < 3; j++) newIdx[3 * t + j] = dup(tri[j], v => { v[2] = 0; });
      else for (const i of tri) sk[i * 4 + 2] = 0;
      continue;
    }
    if (parts[0] === PART.body || parts[0] === PART.tube) {
      const ys = tri.map(i => sk[i * 4 + 1]), P = Math.max(...tri.map(i => sk[i * 4 + 3]));
      if (Math.max(...ys) - Math.min(...ys) > P) {
        wrapped++;
        for (let j = 0; j < 3; j++) if (ys[j] < 0) {
          if (idx) newIdx[3 * t + j] = dup(tri[j], v => { v[1] += 2 * v[3]; });
          else sk[tri[j] * 4 + 1] += 2 * sk[tri[j] * 4 + 3];
        }
      }
    }
  }
  if (idx && extra.length) { // append duplicated vertices to every attribute
    for (const name of Object.keys(geo.attributes)) {
      const at = geo.attributes[name], sz = at.itemSize, arr = new at.array.constructor((n + extra.length) * sz);
      arr.set(at.array.subarray(0, n * sz));
      extra.forEach((e, j) => { for (let c = 0; c < sz; c++) arr[(n + j) * sz + c] = at.array[e.src * sz + c]; });
      geo.setAttribute(name, new THREE.BufferAttribute(arr, sz, at.normalized));
    }
    const sk2 = new Float32Array((n + extra.length) * 4); sk2.set(sk); extra.forEach((e, j) => sk2.set(e.v, (n + j) * 4));
    geo.setAttribute('aSkin', new THREE.BufferAttribute(sk2, 4));
    geo.setIndex(newIdx);
  } else geo.setAttribute('aSkin', new THREE.BufferAttribute(sk, 4));
  return { vertices: n, added: extra.length, mixed, wrapped, parts: stat };
}

// ------------------------------------------------------------ material
const PROGRAM_KEY = 'steel-horizon-airframe-detail-v1';
export function patchShader(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\n' + VERT_PARS)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAdSkin = aSkin;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec4 vAdSkin;\n' + DETAIL_GLSL)
    .replace('#include <color_fragment>', FRAG_COLOR + '#include <color_fragment>\n' + FRAG_AFTER_COLOR)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + FRAG_AFTER_ROUGH)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FRAG_AFTER_NORMAL);
  return shader;
}
export function makeDetailMaterial(base, P) {
  const m = base.clone();
  m.name = (base.name || 'paint') + ':skin';
  const U = {
    uAD0: { value: new THREE.Vector4(P.framePitch, P.stringerPitch, P.seed, P.strength) },
    uAD1: { value: new THREE.Vector4(P.ribPitch, P.rivetPitch, P.rivetRadius, P.seamHalfWidth) },
    uAD2: { value: new THREE.Vector4(P.hatch[0], P.hatch[1], P.hatch[2], P.grime) },
    uADSeam: { value: [0, 4, 8].map(i => new THREE.Vector4(...P.seams.slice(i, i + 4))) },
  };
  m.userData.airframeDetail = U;
  m.onBeforeCompile = shader => { Object.assign(shader.uniforms, U); patchShader(shader); };
  m.customProgramCacheKey = () => PROGRAM_KEY;
  return m;
}

// ------------------------------------------------------------ entry point
// opts.materialTest(material) -> true for meshes that get detail
// (default: name contains 'paint'); opts.lodGroup: name/role of the near group
export function applyAirframeDetail(root, spec, opts = {}) {
  const t0 = (globalThis.performance ?? Date).now();
  const isPaint = opts.materialTest ?? (m => /paint/i.test(m?.name || ''));
  const near = opts.near ?? root.children.find(c => c.name === 'near' || c.userData?.role === 'lod') ?? root;
  const P = detailParams(spec), classify = classifier(spec);
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), cache = new Map();
  const stats = { meshes: 0, vertices: 0, added: 0, mixed: 0, wrapped: 0, parts: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };
  near.traverse(o => {
    if (!o.isMesh || !isPaint(o.material)) return;
    const M = inv.clone().multiply(o.matrixWorld);
    const s = skinGeometry(o.geometry, classify, M);
    stats.meshes++; stats.vertices += s.vertices; stats.added += s.added; stats.mixed += s.mixed; stats.wrapped += s.wrapped;
    for (const kk in s.parts) stats.parts[kk] += s.parts[kk];
    if (!cache.has(o.material)) cache.set(o.material, makeDetailMaterial(o.material, P));
    o.material = cache.get(o.material);
  });
  stats.ms = (globalThis.performance ?? Date).now() - t0;
  stats.params = P;
  stats.extraBytes = (stats.vertices + stats.added) * 16;
  root.userData.airframeDetail = stats;
  return stats;
}
// turn the effect up / down / off at run time (e.g. graphics setting)
export function setDetailStrength(root, s) {
  root.traverse(o => { const U = o.material?.userData?.airframeDetail; if (U) U.uAD0.value.w = s; });
}
