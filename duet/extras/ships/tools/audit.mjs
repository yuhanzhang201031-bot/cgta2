// Geometry audit for exported ship models: inverted faces, coplanar overlaps (z-fighting), floating parts,
// open edges, overhang past the hull, LOD budgets. usage: node tools/audit.mjs <geoDir> <out.json> [ids]
import fs from 'node:fs';
import { loadGeo } from './raster.mjs';
const [dir, outF, ...rest] = process.argv.slice(2);
const summary = JSON.parse(fs.readFileSync(`${dir}/summary.json`, 'utf8'));
const ids = rest.length ? rest : Object.keys(summary);
const res = {};
function triInfo(P, I, t) {
  const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
  const e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], e2 = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]];
  const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const l = Math.hypot(...n); return { n: l ? n.map((x) => x / l) : [0, 0, 0], area: l / 2, a, b, c };
}
for (const id of ids) {
  const g = loadGeo(dir, id, 'near'); const { P, N, I, M, hdr } = g; const mats = hdr.mats.map((m, i) => ({ ...m, path: `${i}:${m.path.replace(/^\/+/, '') || 'root'}#${m.color}${m.vc ? 'vc' : ''}${m.skin ? 'skin' : ''}${m.name ? '(' + m.name + ')' : ''}` })); const shape = summary[id].shape;
  const r = { inverted: {}, zfight: [], floating: [], overhang: null, openEdges: {} };
  const pieces = fs.existsSync(`${dir}/${id}.pieces.json`) ? JSON.parse(fs.readFileSync(`${dir}/${id}.pieces.json`, 'utf8')) : [];
  function srcAt(pts) {
    const out = new Map();
    for (const p of pts) {
      const c = pieces.filter((e) => e.min.every((m, i) => m - 0.04 <= p[i]) && e.max.every((m, i) => m + 0.04 >= p[i]));
      c.sort((a, b) => (a.max[0] - a.min[0] + 0.1) * (a.max[1] - a.min[1] + 0.1) * (a.max[2] - a.min[2] + 0.1) - (b.max[0] - b.min[0] + 0.1) * (b.max[1] - b.min[1] + 0.1) * (b.max[2] - b.min[2] + 0.1));
      for (const e of c.slice(0, 3)) { const k = e.w[0] + (e.w[1] ? ' < ' + e.w[1] : ''); out.set(k, (out.get(k) || 0) + 1); }
    }
    return [...out].sort((a, b) => b[1] - a[1]).slice(0, 4).map((x) => x[0]);
  }
  // 1 inverted
  const tris = [];
  for (let t = 0; t < I.length; t += 3) {
    const ti = triInfo(P, I, t); if (ti.area < 1e-6) continue;
    const vn = [0, 1, 2].map((k) => I[t + k] * 3).reduce((s, v) => [s[0] + N[v], s[1] + N[v + 1], s[2] + N[v + 2]], [0, 0, 0]);
    const vl = Math.hypot(...vn);
    const mid = M[t / 3];
    if (vl > 0.5 && (vn[0] * ti.n[0] + vn[1] * ti.n[1] + vn[2] * ti.n[2]) / vl < -0.3 && mats[mid].side !== 2) {
      const k = mats[mid].path || '(root)'; r.inverted[k] = (r.inverted[k] || 0) + ti.area;
    }
    tris.push({ t, mid, ...ti });
  }
  for (const k in r.inverted) r.inverted[k] = +r.inverted[k].toFixed(2);
  // 2 coplanar overlap between different meshes: bucket by plane
  const buckets = new Map();
  for (const tr of tris) {
    if (tr.area < 0.02) continue;
    const d = tr.n[0] * P[tr.a] + tr.n[1] * P[tr.a + 1] + tr.n[2] * P[tr.a + 2];
    const key = [Math.round(tr.n[0] * 60), Math.round(tr.n[1] * 60), Math.round(tr.n[2] * 60), Math.round(d / 0.03)].join(',');
    let b = buckets.get(key); if (!b) buckets.set(key, (b = [])); b.push(tr);
  }
  const zf = new Map();
  const pt = (tr, u, v) => [P[tr.a] + (P[tr.b] - P[tr.a]) * u + (P[tr.c] - P[tr.a]) * v, P[tr.a + 1] + (P[tr.b + 1] - P[tr.a + 1]) * u + (P[tr.c + 1] - P[tr.a + 1]) * v, P[tr.a + 2] + (P[tr.b + 2] - P[tr.a + 2]) * u + (P[tr.c + 2] - P[tr.a + 2]) * v];
  function inside(tr, p) { // barycentric in plane
    const ax = Math.abs(tr.n[0]) > Math.abs(tr.n[1]) ? (Math.abs(tr.n[0]) > Math.abs(tr.n[2]) ? 0 : 2) : (Math.abs(tr.n[1]) > Math.abs(tr.n[2]) ? 1 : 2);
    const i0 = (ax + 1) % 3, i1 = (ax + 2) % 3;
    const A = [P[tr.a + i0], P[tr.a + i1]], B = [P[tr.b + i0], P[tr.b + i1]], C = [P[tr.c + i0], P[tr.c + i1]], X = [p[i0], p[i1]];
    const s = (p1, p2, p3) => (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);
    const d1 = s(X, A, B), d2 = s(X, B, C), d3 = s(X, C, A);
    return !((d1 < -1e-9 || d2 < -1e-9 || d3 < -1e-9) && (d1 > 1e-9 || d2 > 1e-9 || d3 > 1e-9));
  }
  const samples = [[.33, .33], [.6, .2], [.2, .6], [.15, .15], [.7, .15], [.15, .7]];
  for (const b of buckets.values()) {
    if (b.length < 2 || b.length > 4000) continue;
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
      const A = b[i], B = b[j]; if (A.mid === B.mid) continue;
      const facing = A.n[0] * B.n[0] + A.n[1] * B.n[1] + A.n[2] * B.n[2]; if (facing < 0.99) continue;
      let hit = 0; for (const [u, v] of samples) if (inside(B, pt(A, u, v))) hit++;
      if (hit >= 2) { const k = [mats[A.mid].path, mats[B.mid].path].sort().join(' <> '); const e = zf.get(k) || { area: 0, n: 0, at: pt(A, .33, .33).map((x) => +x.toFixed(1)), pts: [] }; e.area += Math.min(A.area, B.area) * hit / 6; e.n++; if (e.pts.length < 6 && Math.min(A.area, B.area) > 0.05) e.pts.push(pt(A, .33, .33)); zf.set(k, e); }
    }
  }
  r.zfight = [...zf.entries()].map(([k, v]) => ({ pair: k, area: +v.area.toFixed(2), tris: v.n, at: v.at, src: srcAt(v.pts) })).filter((x) => x.area > 0.3).sort((a, b) => b.area - a.area).slice(0, 25);
  // 3 floating parts: weld vertices per mesh, connected components, check gap below
  const key = (i) => `${Math.round(P[i * 3] * 500)},${Math.round(P[i * 3 + 1] * 500)},${Math.round(P[i * 3 + 2] * 500)}`;
  const parent = new Int32Array(P.length / 3).map((_, i) => i);
  const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const weld = new Map();
  for (let i = 0; i < P.length / 3; i++) { const k = key(i); const w = weld.get(k); if (w === undefined) weld.set(k, i); else parent[find(i)] = find(w); }
  for (let t = 0; t < I.length; t += 3) { const a = find(I[t]), b = find(I[t + 1]), c = find(I[t + 2]); parent[b] = a; parent[find(c)] = a; }
  const comps = new Map();
  for (let t = 0; t < I.length; t += 3) { const c = find(I[t]); let o = comps.get(c); if (!o) comps.set(c, (o = { tris: [], min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], mid: M[t / 3] })); o.tris.push(t); for (let k = 0; k < 3; k++) { const v = I[t + k] * 3; for (let d = 0; d < 3; d++) { o.min[d] = Math.min(o.min[d], P[v + d]); o.max[d] = Math.max(o.max[d], P[v + d]); } } }
  // spatial grid of triangles (xz 2 m) for downward ray tests
  const G = new Map(), cell = 2;
  for (const tr of tris) { const xs = [P[tr.a], P[tr.b], P[tr.c]], zs = [P[tr.a + 2], P[tr.b + 2], P[tr.c + 2]]; for (let gx = Math.floor(Math.min(...xs) / cell); gx <= Math.floor(Math.max(...xs) / cell); gx++) for (let gz = Math.floor(Math.min(...zs) / cell); gz <= Math.floor(Math.max(...zs) / cell); gz++) { const k = gx + ',' + gz; let l = G.get(k); if (!l) G.set(k, (l = [])); l.push(tr); } }
  function downHit(x, y, z, skip) { // highest surface strictly below y at (x,z), ignoring component skip
    const l = G.get(Math.floor(x / cell) + ',' + Math.floor(z / cell)); if (!l) return -Infinity; let best = -Infinity;
    for (const tr of l) {
      if (skip.has(tr.t)) continue;
      const ax = P[tr.a], az = P[tr.a + 2], bx = P[tr.b], bz = P[tr.b + 2], cx = P[tr.c], cz = P[tr.c + 2];
      const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(den) < 1e-9) continue;
      const w0 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den, w1 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den, w2 = 1 - w0 - w1;
      if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
      const hy = w0 * P[tr.a + 1] + w1 * P[tr.b + 1] + w2 * P[tr.c + 1];
      if (hy < y && hy > best) best = hy;
    }
    return best;
  }
  const flo = [];
  for (const [c, o] of comps) {
    const sz = [o.max[0] - o.min[0], o.max[1] - o.min[1], o.max[2] - o.min[2]];
    if (o.min[1] < 0.5) continue; // touches the hull/water region
    const foot = Math.max(sz[0], sz[2]);
    if (foot < 0.6 || sz[0] * sz[2] < 0.4) continue; // thin rods, wires, small fittings
    const skip = new Set(o.tris);
    // probe a 3x3 grid under the component footprint
    let gaps = [];
    for (const fx of [.2, .5, .8]) for (const fz of [.2, .5, .8]) {
      const x = o.min[0] + sz[0] * fx, z = o.min[2] + sz[2] * fz;
      const h = downHit(x, o.max[1] - 0.01, z, skip); gaps.push(o.min[1] - h);
    }
    const gmin = Math.min(...gaps);
    if (gmin > 0.15 && gmin < 40) flo.push({ path: mats[o.mid].path, gap: +gmin.toFixed(2), at: o.min.map((x, i) => +((x + o.max[i]) / 2).toFixed(1)), size: sz.map((x) => +x.toFixed(1)), tris: o.tris.length });
  }
  r.floating = flo.sort((a, b) => b.gap * b.size[0] * b.size[2] - a.gap * a.size[0] * a.size[2]).slice(0, 30);
  r.floatingCount = flo.length;
  // 4 overhang past hull data
  const bb = summary[id].bbox; r.overhang = { bowPast: +(bb.max[2] - shape.L / 2).toFixed(2), sternPast: +(-shape.L / 2 - bb.min[2]).toFixed(2), beamPast: +(bb.max[0] * 2 - shape.B).toFixed(2), keel: bb.min[1], draft: shape.draft, height: bb.max[1] };
  // what sticks out past the bow
  const past = new Map();
  for (const tr of tris) { const z = Math.max(P[tr.a + 2], P[tr.b + 2], P[tr.c + 2]); if (z > shape.L / 2 + 0.5) { const k = mats[tr.mid].path; past.set(k, Math.max(past.get(k) || 0, z - shape.L / 2)); } }
  r.pastBow = Object.fromEntries([...past].map(([k, v]) => [k, +v.toFixed(2)]));
  // 5 open edges per mesh (after weld), measured length above water
  const edges = new Map();
  for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = find2(I[t + k]), b = find2(I[t + (k + 1) % 3]); if (a === b) continue;
    const ek = a < b ? a + '_' + b : b + '_' + a; const e = edges.get(ek); if (e) e.c++; else edges.set(ek, { c: 1, a, b, mid: M[t / 3] });
  }
  function find2(i) { return weld.get(key(i)); }
  for (const e of edges.values()) if (e.c === 1) { const pa = e.a * 3, pb = e.b * 3; if (P[pa + 1] < 0.3 && P[pb + 1] < 0.3) continue; const len = Math.hypot(P[pa] - P[pb], P[pa + 1] - P[pb + 1], P[pa + 2] - P[pb + 2]); const k = mats[e.mid].path; r.openEdges[k] = (r.openEdges[k] || 0) + len; }
  for (const k in r.openEdges) r.openEdges[k] = +r.openEdges[k].toFixed(1);
  res[id] = r;
  console.log(id, 'inv', JSON.stringify(r.inverted).slice(0, 160), '| zf', r.zfight.length, r.zfight.slice(0, 3).map((z) => z.pair + ':' + z.area).join('; ').slice(0, 200), '| float', r.floatingCount, '| bowPast', r.overhang.bowPast, JSON.stringify(r.pastBow).slice(0, 120));
}
fs.writeFileSync(outF, JSON.stringify(res, null, 1));
