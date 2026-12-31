// Headless preview renderer for the engine aft sections + exhaust (no GPU).
// Opaque geometry: z-buffer rasteriser (Lambert + Blinn spec, vertex colours,
// morph targets and instanced rivets applied, cavity darkening inside the
// tailpipe). Flame: ray-marched through the cone using the SAME emission()
// function the shader evaluates, composited additively in front of geometry.
// Usage: node --preserve-symlinks tools/render.mjs <outDir> [id ...]
import * as THREE from 'three';
import { PNG } from 'pngjs';
import fs from 'node:fs';
import { buildEngineAft, updateEngineAft, defaultNozzleSize } from '../src/nozzles.js';
import { exhaustState, emission } from '../src/exhaust.js';
import { AIRCRAFT, BY_ID } from '../src/engineData.js';

const out = process.argv[2] || 'preview/aft';
const only = process.argv.slice(3);
fs.mkdirSync(out, { recursive: true });
const KEY = new THREE.Vector3(-.5, .75, .45).normalize();

function triangles(root, R) {
  root.updateMatrixWorld(true);
  const tris = [];
  const V = new THREE.Vector3(), N = new THREE.Vector3(), M = new THREE.Matrix4();
  root.traverse(o => {
    if (!o.isMesh) return; let vis = o.visible; o.traverseAncestors(a => { if (!a.visible) vis = false; }); if (!vis) return;
    const g = o.geometry, p = g.attributes.position, c = g.attributes.color, idx = g.index;
    const morph = g.morphAttributes.position?.[0], inf = o.morphTargetInfluences?.[0] ?? 0;
    const cnt = idx ? idx.count : p.count, m = o.material;
    const base = m.color ? m.color : new THREE.Color(1, 1, 1);
    const inst = o.isInstancedMesh ? o.count : 1;
    for (let k = 0; k < inst; k++) {
      const W = o.matrixWorld.clone(); if (o.isInstancedMesh) { o.getMatrixAt(k, M); W.multiply(M); }
      for (let t = 0; t < cnt; t += 3) {
        const tri = [];
        for (let j = 0; j < 3; j++) {
          const i = idx ? idx.getX(t + j) : t + j;
          V.fromBufferAttribute(p, i); if (morph) V.lerp(new THREE.Vector3().fromBufferAttribute(morph, i), inf);
          const local = V.clone();
          V.applyMatrix4(W);
          const col = c ? new THREE.Color(c.getX(i), c.getY(i), c.getZ(i)) : base.clone();
          tri.push({ p: V.clone(), col, local });
        }
        N.subVectors(tri[1].p, tri[0].p).cross(new THREE.Vector3().subVectors(tri[2].p, tri[0].p)); if (N.lengthSq() < 1e-14) continue; N.normalize();
        tris.push({ v: tri, n: N.clone(), metal: m.metalness ?? .2, rough: m.roughness ?? .6, R });
      }
    }
  });
  return tris;
}

export function render(file, root, { R, eye, target, fov = 30, W = 900, H = 560, flame = null, bg = [0.07, 0.08, 0.1] }) {
  const cam = new THREE.PerspectiveCamera(fov, W / H, .01, 500); cam.position.copy(eye); cam.lookAt(target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const VP = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  const zb = new Float32Array(W * H).fill(Infinity), img = new Float32Array(W * H * 3);
  for (let i = 0; i < W * H; i++) { const y = Math.floor(i / W) / H; img[i * 3] = bg[0] + .05 * (1 - y); img[i * 3 + 1] = bg[1] + .06 * (1 - y); img[i * 3 + 2] = bg[2] + .09 * (1 - y); }
  const tris = triangles(root, R);
  const eyeV = cam.position;
  for (const t of tris) {
    const s = t.v.map(v => { const q = v.p.clone().applyMatrix4(VP); return { x: (q.x * .5 + .5) * W, y: (1 - (q.y * .5 + .5)) * H, z: q.z, w: v }; });
    if (s.some(q => q.z < -1 || q.z > 1)) continue;
    const minX = Math.max(0, Math.floor(Math.min(s[0].x, s[1].x, s[2].x))), maxX = Math.min(W - 1, Math.ceil(Math.max(s[0].x, s[1].x, s[2].x)));
    const minY = Math.max(0, Math.floor(Math.min(s[0].y, s[1].y, s[2].y))), maxY = Math.min(H - 1, Math.ceil(Math.max(s[0].y, s[1].y, s[2].y)));
    const area = (s[1].x - s[0].x) * (s[2].y - s[0].y) - (s[2].x - s[0].x) * (s[1].y - s[0].y); if (Math.abs(area) < 1e-9) continue;
    // shading (flat normal, facing the camera)
    const cen = t.v[0].p.clone().add(t.v[1].p).add(t.v[2].p).divideScalar(3);
    const view = eyeV.clone().sub(cen).normalize(); const n = t.n.clone(); if (n.dot(view) < 0) n.negate();
    const dif = Math.max(0, n.dot(KEY)), h = KEY.clone().add(view).normalize(), spec = Math.pow(Math.max(0, n.dot(h)), 8 + (1 - t.rough) * 60) * (.25 + t.metal * .9);
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const px = x + .5, py = y + .5;
      const w0 = ((s[1].x - px) * (s[2].y - py) - (s[2].x - px) * (s[1].y - py)) / area, w1 = ((s[2].x - px) * (s[0].y - py) - (s[0].x - px) * (s[2].y - py)) / area, w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w0 * s[0].z + w1 * s[1].z + w2 * s[2].z, k = y * W + x; if (z >= zb[k]) continue; zb[k] = z;
      const L = t.v[0].local.clone().multiplyScalar(w0).add(t.v[1].local.clone().multiplyScalar(w1)).add(t.v[2].local.clone().multiplyScalar(w2));
      const inside = Math.hypot(L.x, L.y) < t.R * 1.0 && L.z > -t.R * .2 ? Math.exp(-Math.max(0, L.z + t.R * .2) / (1.6 * t.R)) : 1; // cavity darkening
      for (let ch = 0; ch < 3; ch++) {
        const col = t.v[0].col.toArray()[ch] * w0 + t.v[1].col.toArray()[ch] * w1 + t.v[2].col.toArray()[ch] * w2;
        img[k * 3 + ch] = (col * (.28 + .85 * dif) + spec) * (.25 + .75 * inside);
      }
    }
  }
  if (flame) { // volumetric flame along −Z of the pivot frame
    const { st, pivot, glow = 1 } = flame; pivot.updateMatrixWorld(true);
    const inv = pivot.matrixWorld.clone().invert(), Lm = st.length * R;
    const ray = new THREE.Ray(), o = new THREE.Vector3(), d = new THREE.Vector3(), ndc = new THREE.Vector3(), zf = new THREE.Vector3();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      ndc.set((x + .5) / W * 2 - 1, -((y + .5) / H * 2 - 1), .5).unproject(cam);
      o.copy(cam.position).applyMatrix4(inv); d.copy(ndc).applyMatrix4(inv).sub(o).normalize();
      // geometry depth limit in world distance
      const k = y * W + x; let tmax = 1e9;
      if (zb[k] < Infinity) { ndc.set((x + .5) / W * 2 - 1, -((y + .5) / H * 2 - 1), zb[k]).unproject(cam); tmax = ndc.distanceTo(cam.position); }
      // intersect bounding slab z ∈ [−Lm, 0]
      if (Math.abs(d.z) < 1e-6) continue;
      let t0 = (0 - o.z) / d.z, t1 = (-Lm - o.z) / d.z; if (t0 > t1) [t0, t1] = [t1, t0];
      // clip to the bounding cylinder r ≤ 1.9R
      const A = d.x * d.x + d.y * d.y, Bq = 2 * (o.x * d.x + o.y * d.y), Cq = o.x * o.x + o.y * o.y - (1.95 * R) ** 2;
      if (A > 1e-9) { const disc = Bq * Bq - 4 * A * Cq; if (disc <= 0) continue; const sq = Math.sqrt(disc); t0 = Math.max(t0, (-Bq - sq) / (2 * A)); t1 = Math.min(t1, (-Bq + sq) / (2 * A)); }
      t0 = Math.max(t0, 0); t1 = Math.min(t1, tmax); if (t1 <= t0) continue;
      const steps = 120, dt = (t1 - t0) / steps, jit = Math.random(); let r = 0, g = 0, b = 0;
      for (let i = 0; i < steps; i++) {
        const tt = t0 + (i + jit) * dt, px = o.x + d.x * tt, py = o.y + d.y * tt, pz = o.z + d.z * tt;
        const xr = -pz / R, rad = 1 + .9 * xr / st.length, rr = Math.hypot(px, py) / R / rad;
        if (rr > 1) continue;
        const e = emission(st, xr, rr); const s2 = dt / R * 1.3 * glow;
        r += e[0] * s2; g += e[1] * s2; b += e[2] * s2;
      }
      img[k * 3] += r; img[k * 3 + 1] += g; img[k * 3 + 2] += b;
    }
  }
  const png = new PNG({ width: W, height: H });
  for (let i = 0; i < W * H; i++) for (let ch = 0; ch < 3; ch++) { const v = img[i * 3 + ch]; png.data[i * 4 + ch] = Math.round(255 * Math.pow(1 - Math.exp(-v * 1.25), 1 / 2.0)); }
  for (let i = 0; i < W * H; i++) png.data[i * 4 + 3] = 255;
  fs.writeFileSync(file, PNG.sync.write(png));
}

// ------------------------------------------------------------------ scenes
const VIEWS = {
  rear: R => ({ eye: new THREE.Vector3(R * .55, R * .35, -R * 6.5), target: new THREE.Vector3(0, 0, 0), fov: 30 }),       // look up the tailpipe
  closeup: R => ({ eye: new THREE.Vector3(R * 3.4, R * 1.7, -R * 4.6), target: new THREE.Vector3(0, 0, -R * 1.1), fov: 34 }),       // petals, actuators, rivets
  plume: (R, L) => ({ eye: new THREE.Vector3(R * L * .55, R * L * .12, -R * L * .45), target: new THREE.Vector3(0, 0, -R * L * .42), fov: 40 }),
};
const STATES = { idle: { spool: .1, ab: 0 }, mil: { spool: 1, ab: 0 }, ab: { spool: 1, ab: 1 } };

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('render.mjs')) {
  const list = only.length ? only : AIRCRAFT.map(a => a.id);
  const stats = {};
  for (const id of list) {
    const a = BY_ID[id], { r: R } = defaultNozzleSize(id);
    const root = buildEngineAft(id, { side: 1, lod: 'near' });
    let tc = 0; root.traverse(o => { if (o.isMesh) tc += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); });
    stats[id] = { triangles: Math.round(tc), kind: a.nozzle, R };
    const H = root.userData.engine;
    // 1) rear view at MIL (turbine, flameholder, liner visible)
    updateEngineAft(root, { ...STATES.mil, vec: 0 }, 0.016);
    render(`${out}/${id}-rear.png`, root, { R, ...VIEWS.rear(R) });
    // 2) close-up of petals at full reheat (open)
    updateEngineAft(root, { ...STATES.ab, vec: a.tvc.type === 'canted' || a.tvc.type === '2d' ? a.tvc.pitch * .8 : 0, swivel: 80 }, 0.016);
    render(`${out}/${id}-closeup.png`, root, { R, ...VIEWS.closeup(R) });
    // 3) plumes: sea level reheat / MIL / 10 km reheat
    for (const [tag, s, alt] of [['ab-sl', STATES.ab, 0], ['mil-sl', STATES.mil, 0], ['ab-10km', STATES.ab, 10000]]) {
      const st = exhaustState(id, { ...s, alt, mach: .8 });
      updateEngineAft(root, { ...s, vec: 0, swivel: 0 }, 0.016);
      const L = Math.max(st.length, 6) + 1;
      render(`${out}/${id}-plume-${tag}.png`, root, { R, ...VIEWS.plume(R, L), flame: { st, pivot: H.flamePivot }, bg: [.015, .018, .03] });
      stats[id][tag] = { diamonds: st.diamonds.count && st.diamonds.strength > .05 ? st.diamonds.count : 0, jetMach: st.jetMach };
    }
    console.log(id, stats[id].triangles, a.nozzle);
  }
  fs.writeFileSync(`${out}/stats.json`, JSON.stringify(stats, null, 1));
}
