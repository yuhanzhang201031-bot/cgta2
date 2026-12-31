// CPU timing and size figures (Node / V8 on this machine, not a phone).
import * as THREE from 'three';
import fs from 'node:fs';
import { MISSILES } from '../src/missileSpecs.js';
import { buildMissileModel, SKIN } from '../src/missileModels.js';
import { createMissileVisual, MissileFX } from '../src/index.js';
import { MissileTrails, TRAIL_QUALITY } from '../src/missileTrails.js';
const out = {};
// 1. model build (first use of a type: geometry for 3 LODs + skin painting)
{ const t = []; for (const id of Object.keys(MISSILES)) { const a = performance.now(); buildMissileModel(id, { quality: 'high' }); t.push(performance.now() - a); }
  t.sort((a, b) => a - b); out.buildMs = { median: +t[t.length >> 1].toFixed(1), max: +t[t.length - 1].toFixed(1), note: 'per missile type, first use only (cached after)' };
  const tl = []; for (const id of ['aim9m', 'aim120', 'agm84']) { const a = performance.now(); buildMissileModel(id, { quality: 'low' }); tl.push(performance.now() - a); } out.buildMsLow = +(tl.reduce((a, b) => a + b) / tl.length).toFixed(1); }
// 2. texture memory per missile type (RGBA8 + mip chain = x1.33)
const mb = (w, h, n) => +(w * h * 4 * n * 1.333 / 1048576).toFixed(2);
out.textureMB = { high: mb(...SKIN.near, 2) + mb(...SKIN.mid, 1), medium: mb(...SKIN.medium, 2) + mb(...SKIN.mid, 1), low: mb(...SKIN.low, 2) + mb(...SKIN.mid, 1), note: 'near skin (albedo+normal) + mid skin (albedo), per missile type in use' };
// 3. triangle counts
const tri = Object.keys(MISSILES).map(id => { const m = buildMissileModel(id); return m.levels.map(l => l.object.userData.tris); });
out.tris = { nearMax: Math.max(...tri.map(t => t[0])), nearMedian: tri.map(t => t[0]).sort((a, b) => a - b)[tri.length >> 1], midMax: Math.max(...tri.map(t => t[1])), farMax: Math.max(...tri.map(t => t[2])) };
// 4. trail CPU cost: 16 missiles burning at once for 6 s at 60 fps
for (const q of ['high', 'medium', 'low']) {
  const tr = new MissileTrails({ quality: q }), N = 16, dt = 1 / 60, ms = [];
  const st = Array.from({ length: N }, (_, k) => ({ p: new THREE.Vector3(k * 50, 3000, 0), d: new THREE.Vector3(1, .05 * (k % 3), .02 * k).normalize(), v: 260 }));
  let written0 = 0, bytes = 0;
  for (let f = 0; f < 360; f++) {
    const a = performance.now();
    for (let k = 0; k < N; k++) { const s = st[k]; s.v += 230 * dt; s.p.addScaledVector(s.d, s.v * dt); tr.emit(k + 1, s.p, s.d, { motorKind: k % 2 ? 'heavy' : 'reduced', diameter: .18, age: f * dt, motorOn: true, camDist: 300 + k * 200 }); }
    const [lo, hi] = tr.dirty; if (hi >= lo) bytes += (hi - lo + 1) * 6 * 16;
    tr.update(dt); ms.push(performance.now() - a);
  }
  ms.sort((a, b) => a - b);
  out['trails_' + q] = { cap: TRAIL_QUALITY[q].cap, msPerFrameMedian: +ms[180].toFixed(3), msPerFrameP95: +ms[342].toFixed(3), segmentsWrittenPerFrame: +(tr.stats.written / 360).toFixed(1), uploadKBPerFrame: +(bytes / 360 / 1024).toFixed(1), gpuVerticesPerFrame: TRAIL_QUALITY[q].cap * 8, drawCalls: 2 };
}
// 5. the V143 system for comparison: every live puff is updated on the CPU each frame
out.v143 = { puffsPerSecondPerMissile: { srAAM: +(1 / (.025 / .9)).toFixed(0), mrAAM: +(1 / (.025 / .45)).toFixed(0) }, puffLifeS: 3.5, livePuffsPerMissile: { srAAM: Math.round(3.5 / (.025 / .9)), mrAAM: Math.round(3.5 / (.025 / .45)) }, note: 'from updateMissiles()/smokePuff() in the V143 bundle' };
// 6. API smoke test with fake game records
{ const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xb8c6d4, .00012); const fx = new MissileFX(scene, { quality: 'medium' });
  const cam = new THREE.PerspectiveCamera(); cam.position.set(0, 3010, -30);
  const recs = ['aim9x', 'r77', 'meteor'].map((id, k) => { const spec = { id, size: 1, motor: 3, guidance: 'radar' }; const v = createMissileVisual(spec, { quality: 'medium' }); scene.add(v.g);
    return { id: k + 1, spec, vis: v, mesh: v.g, pos: new THREE.Vector3(0, 3000, k * 30), dir: new THREE.Vector3(1, 0, 0), age: 0 }; });
  for (let f = 0; f < 300; f++) { for (const r of recs) { r.age += 1 / 60; r.pos.x += 600 / 60; r.mesh.position.copy(r.pos); r.mesh.lookAt(r.pos.clone().add(r.dir)); fx.updateMissile(r, 1 / 60, cam); } fx.frame(1 / 60, scene); }
  recs.forEach(r => fx.removeMissile(r));
  let live = 0; const B = fx.trails.buf; for (let i = 0; i < fx.trails.cap; i++) if (B.iD[i * 4 + 3] > 0) live++;
  out.apiSmokeTest = { ok: true, liveSegments: live, emittersLeft: fx.trails.emitters.size, plumeVisibleAfterBurnout: recs.map(r => r.vis.plume.group.visible) }; }
const s = JSON.stringify(out, null, 1); console.log(s); if (process.argv[2]) fs.writeFileSync(process.argv[2], s);
