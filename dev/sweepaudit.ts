// Sweep audit for the parts of a ship that turn on their own (main-battery directors and air-search radars): the
// fixed structure around each one is sampled as points on its surfaces, and at every bearing (7.5 degree steps) the
// audit reports fixed geometry that ends up inside a turning part. That finds masts piercing a radar head, rangefinder
// arms sweeping through a tower, and antennas buried in a wall, which a static check cannot see.
// Results in window.result; driver: dev/sweepaudit-run.ts
import * as THREE from 'three';
import { ALL_VEHICLES, isNaval } from '../src/shared/vehicles';
import { createModel } from '../src/client/render/models';
const q = new URLSearchParams(location.search);
const ids = q.get('ids')?.split(',') ?? ALL_VEHICLES.filter((v) => isNaval(v.cls)).map((v) => v.id);
const EPS = Number(q.get('eps') ?? 0.05), STEP = 7.5, H = 0.15;
const out: any = {};
const visible = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; };
const skipMat = (m: any) => !m || Array.isArray(m) || m.userData?.flame || m.userData?.glow || m.userData?.haze || (m.transparent && m.blending === THREE.AdditiveBlending);
for (const id of ids) {
  const m = createModel(id);
  m.lod?.forEach((o) => (o.visible = true)); m.lodFar?.forEach((o) => (o.visible = false));
  m.root.updateMatrixWorld(true);
  const turning: { g: THREE.Object3D; name: string }[] = [...m.dirs.map((g) => ({ g, name: String(g.userData.role ?? 'dir') })), ...m.radars.filter(Boolean).map((g, i) => ({ g, name: 'radar:' + i }))];
  if (!turning.length) continue;
  // everything that moves on its own is not fixed structure: directors, radars, turrets, AD heads
  const moving = new Set<THREE.Object3D>();
  const mark = (o: THREE.Object3D) => o.traverse((x) => moving.add(x));
  turning.forEach((t) => mark(t.g)); m.mounts.forEach((row) => row?.forEach((mt) => mt?.yaw && mark(mt.yaw))); m.adHeads.forEach((h) => mark(h));
  const res: any[] = [];
  for (const T of turning) {
    const G = T.g, inv = new THREE.Matrix4().copy(G.matrixWorld).invert();
    // turning pieces in the group's own frame, split into welded connected pieces
    // Turning pieces in the group's own frame. Part merges everything per material into unindexed triangles, so a
    // piece is a set of triangles joined by shared edges (welded by position): one box, cylinder or rod each, as
    // primitives that only touch or overlap share no edge. A convex piece is tested against its face planes; a closed
    // non-convex one (a torus) by ray parity; an open shell (the SK-2 dish) counts points within 5 cm of its surface.
    type Piece = { b: THREE.Box3; n: string; ped: boolean; kind: 'convex' | 'closed' | 'open'; planes: number[]; tri: number[] };
    const pieces: Piece[] = [];
    G.traverse((o) => {
      const mesh = o as THREE.Mesh; if (!mesh.isMesh || !visible(mesh) || skipMat(mesh.material)) return;
      const rel = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
      const pos = mesh.geometry.getAttribute('position'), idx = mesh.geometry.getIndex(), nv = pos.count, nt = (idx ? idx.count : nv) / 3;
      const wp = Array.from({ length: nv }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(rel));
      const key = new Map<string, number>(), vid = new Int32Array(nv);
      for (let i = 0; i < nv; i++) { const k = `${Math.round(wp[i].x * 1000)},${Math.round(wp[i].y * 1000)},${Math.round(wp[i].z * 1000)}`; let v = key.get(k); if (v === undefined) { v = key.size; key.set(k, v); } vid[i] = v; }
      const tv = (t: number, k: number) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
      const up = Array.from({ length: nt }, (_, i) => i), f = (i: number): number => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
      const edges = new Map<string, number[]>();
      for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
        const a = vid[tv(t, k)], b = vid[tv(t, (k + 1) % 3)]; if (a === b) continue;
        const e = a < b ? a + ',' + b : b + ',' + a; let l = edges.get(e); if (!l) edges.set(e, (l = [])); l.push(t);
      }
      for (const l of edges.values()) for (let i = 1; i < l.length; i++) up[f(l[i])] = f(l[0]);
      const groups = new Map<number, number[]>();
      for (let t = 0; t < nt; t++) { const r = f(t); let g = groups.get(r); if (!g) groups.set(r, (g = [])); g.push(t); }
      const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nrm = new THREE.Vector3();
      for (const ts of groups.values()) {
        const bb = new THREE.Box3(), vs: THREE.Vector3[] = [], tri: number[] = [];
        for (const t of ts) for (let k = 0; k < 3; k++) { const p = wp[tv(t, k)]; bb.expandByPoint(p); vs.push(p); tri.push(p.x, p.y, p.z); }
        const c = bb.getCenter(new THREE.Vector3()), size = bb.getSize(new THREE.Vector3());
        // the pedestal under a radar head turns about the same axis as the fixed column it sits on: that joint is intended
        const ped = Math.abs(c.x) < 0.3 && Math.abs(c.z) < 0.3 && bb.max.y < -0.3;
        let planes: number[] = [], convex = true;
        const tol = 0.01 + 0.002 * size.length();
        for (const t of ts) {
          const A0 = wp[tv(t, 0)], B0 = wp[tv(t, 1)], C0 = wp[tv(t, 2)];
          nrm.crossVectors(e1.subVectors(B0, A0), e2.subVectors(C0, A0)); if (nrm.length() < 1e-7) continue;
          nrm.normalize(); const d = nrm.dot(A0);
          for (const v of vs) if (nrm.dot(v) - d > tol) { convex = false; break; }
          if (!convex) break;
          planes.push(nrm.x, nrm.y, nrm.z, d);
        }
        // closed when every edge of the piece is shared by exactly two of its triangles
        let closed = true;
        if (!convex) {
          const cnt = new Map<string, number>();
          for (const t of ts) for (let k = 0; k < 3; k++) { const a = vid[tv(t, k)], b = vid[tv(t, (k + 1) % 3)]; const e = a < b ? a + ',' + b : b + ',' + a; cnt.set(e, (cnt.get(e) ?? 0) + 1); }
          for (const n of cnt.values()) if (n !== 2) { closed = false; break; }
          planes = [];
        }
        const kind = convex && planes.length ? 'convex' : !convex && closed ? 'closed' : 'open';
        pieces.push({ b: kind === 'open' ? bb.clone().expandByScalar(0.05) : bb.clone().expandByScalar(-EPS), n: `${kind}@(${c.x.toFixed(2)},${c.y.toFixed(2)},${c.z.toFixed(2)}) size(${size.x.toFixed(2)},${size.y.toFixed(2)},${size.z.toFixed(2)})`, ped, kind, planes, tri });
      }
    });
    // distance from a point to a triangle (for the open-shell test and the depth of a closed non-convex hit)
    const triDist = (px: number, py: number, pz: number, t: number[], o: number) => {
      const P = new THREE.Vector3(px, py, pz), T = new THREE.Triangle(new THREE.Vector3(t[o], t[o + 1], t[o + 2]), new THREE.Vector3(t[o + 3], t[o + 4], t[o + 5]), new THREE.Vector3(t[o + 6], t[o + 7], t[o + 8]));
      return T.closestPointToPoint(P, new THREE.Vector3()).distanceTo(P);
    };
    const ray = new THREE.Ray(), hitV = new THREE.Vector3();
    const insideClosed = (x: number, y: number, z: number, t: number[]) => {
      ray.set(new THREE.Vector3(x, y, z), new THREE.Vector3(1, 0.000123, 0.000457).normalize());
      let n = 0;
      for (let o = 0; o < t.length; o += 9) if (ray.intersectTriangle(new THREE.Vector3(t[o], t[o + 1], t[o + 2]), new THREE.Vector3(t[o + 3], t[o + 4], t[o + 5]), new THREE.Vector3(t[o + 6], t[o + 7], t[o + 8]), false, hitV)) n++;
      return n % 2 === 1;
    };
    let R = 0, y0 = Infinity, y1 = -Infinity;
    for (const p of pieces) { R = Math.max(R, Math.hypot(Math.max(Math.abs(p.b.min.x), Math.abs(p.b.max.x)), Math.max(Math.abs(p.b.min.z), Math.abs(p.b.max.z)))); y0 = Math.min(y0, p.b.min.y); y1 = Math.max(y1, p.b.max.y); }
    // fixed surfaces near the swept volume, sampled every 15 cm
    const pts: number[] = [], src: string[] = [], srcOf: number[] = [];
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), P = new THREE.Vector3();
    m.root.traverse((o) => {
      const mesh = o as THREE.Mesh; if (!mesh.isMesh || moving.has(mesh) || !visible(mesh) || skipMat(mesh.material)) return;
      const rel = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
      const pos = mesh.geometry.getAttribute('position'), idx = mesh.geometry.getIndex(), tri = idx ? idx.count : pos.count;
      const si = src.length; src.push(String(mesh.userData.role ?? mesh.parent?.userData.role ?? mesh.name ?? 'fixed') || 'fixed');
      for (let t = 0; t < tri; t += 3) {
        A.fromBufferAttribute(pos, idx ? idx.getX(t) : t).applyMatrix4(rel); B.fromBufferAttribute(pos, idx ? idx.getX(t + 1) : t + 1).applyMatrix4(rel); C.fromBufferAttribute(pos, idx ? idx.getX(t + 2) : t + 2).applyMatrix4(rel);
        const minY = Math.min(A.y, B.y, C.y), maxY = Math.max(A.y, B.y, C.y);
        if (maxY < y0 || minY > y1) continue;
        const rMin = Math.min(Math.hypot(A.x, A.z), Math.hypot(B.x, B.z), Math.hypot(C.x, C.z));
        const span = Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A));
        if (rMin > R + span) continue;
        const n = Math.min(80, Math.max(1, Math.ceil(span / H)));
        for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
          const u = i / n, v = j / n, w = 1 - u - v;
          P.set(A.x * w + B.x * u + C.x * v, A.y * w + B.y * u + C.y * v, A.z * w + B.z * u + C.z * v);
          if (P.y < y0 || P.y > y1 || Math.hypot(P.x, P.z) > R) continue;
          pts.push(P.x, P.y, P.z); srcOf.push(si);
        }
      }
    });
    const hits = new Map<string, { bearings: Set<number>; depth: number; at: number[]; src: string }>();
    for (let deg = 0; deg < 360; deg += STEP) {
      const a = (-deg * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
      for (let k = 0; k < pts.length; k += 3) {
        const x = pts[k] * ca + pts[k + 2] * sa, y = pts[k + 1], z = -pts[k] * sa + pts[k + 2] * ca;
        for (let pi = 0; pi < pieces.length; pi++) {
          const p = pieces[pi]; if (p.ped) continue; const b = p.b;
          if (x <= b.min.x || x >= b.max.x || y <= b.min.y || y >= b.max.y || z <= b.min.z || z >= b.max.z) continue;
          let depth = Math.min(x - b.min.x, b.max.x - x, y - b.min.y, b.max.y - y, z - b.min.z, b.max.z - z) + EPS;
          if (p.kind === 'convex') {
            // inside the actual convex surface: depth is the distance to the nearest face plane
            let inside = Infinity;
            for (let q = 0; q < p.planes.length; q += 4) inside = Math.min(inside, p.planes[q + 3] - (p.planes[q] * x + p.planes[q + 1] * y + p.planes[q + 2] * z));
            if (inside <= EPS) continue;
            depth = Math.min(depth, inside);
          } else {
            let dmin = Infinity;
            for (let o = 0; o < p.tri.length; o += 9) dmin = Math.min(dmin, triDist(x, y, z, p.tri, o));
            if (p.kind === 'open') { if (dmin > 0.05) continue; depth = 0.1; }
            else { if (dmin <= EPS || !insideClosed(x, y, z, p.tri)) continue; depth = Math.min(depth, dmin); }
          }
          const key = pi + '|' + srcOf[k / 3];
          let h = hits.get(key); if (!h) { h = { bearings: new Set(), depth: 0, at: [pts[k], pts[k + 1], pts[k + 2]], src: src[srcOf[k / 3]] }; hits.set(key, h); }
          h.bearings.add(deg); if (depth > h.depth) { h.depth = depth; h.at = [pts[k], pts[k + 1], pts[k + 2]]; }
        }
      }
    }
    const wp = (l: number[]) => new THREE.Vector3().fromArray(l).applyMatrix4(G.matrixWorld).toArray().map((v) => +v.toFixed(2));
    for (const [key, h] of hits) {
      const pi = +key.split('|')[0];
      res.push({ group: T.name, at: G.getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2)), piece: pieces[pi].n, fixed: h.src, fixedAt: wp(h.at), depth: +h.depth.toFixed(2), bearings: h.bearings.size === 360 / STEP ? 'all' : [...h.bearings].sort((a, b) => a - b).join(',') });
    }
  }
  out[id] = res.sort((a, b) => b.depth - a.depth);
}
(window as any).result = out;
