// Simulates missile launches and renders smoke-trail sequences headlessly.
// The flight path here is a made-up curve just to drive the visuals; the game's
// own guidance supplies positions in play. Usage: node tools/trails.mjs <outDir>
import * as THREE from 'three';
import fs from 'node:fs';
import { Raster } from './raster.mjs';
import { MissileTrails } from '../src/missileTrails.js';
import { MissilePlume } from '../src/missilePlume.js';
import { missileModel } from '../src/missileModels.js';
import { MISSILES, MOTORS } from '../src/missileSpecs.js';

const out = process.argv[2] || '/tmp/prev/trails'; fs.mkdirSync(out, { recursive: true });
const ALT = 3000, DT = 1 / 60;
const GAME = { aim9m: { motor: 2.4, size: .9, smoke: .9 }, r73: { motor: 2.4, size: .9, smoke: .9 }, aim120: { motor: 5, size: 1.1, smoke: .45 }, meteor: { motor: 5, size: 1.1, smoke: .45 }, aim7: { motor: 5, size: 1.1, smoke: .45 } };

// one launch: returns a stepper that advances missiles and emits trail segments
function launch(trails, id, { start = [0, ALT, 0], dir0 = [1, 0, 0], turn = [0, .16, -.22], v0 = 250, accel = 230, idNum = 1, oldPuffs = null } = {}) {
  const sp = MISSILES[id], g = GAME[id] ?? { motor: 4, size: 1, smoke: .5 };
  const m = { id: idNum, sp, pos: new THREE.Vector3(...start), dir: new THREE.Vector3(...dir0).normalize(), v: v0, age: 0, model: missileModel(id), trailT: 0 };
  m.plume = new MissilePlume(sp.motor, m.model.levels[0].object.userData.nozzleR, -sp.L / 2, 'high'); m.model.add(m.plume.group);
  const turnV = new THREE.Vector3(...turn);
  m.step = (dt, t) => {
    m.age += dt; const on = m.age < g.motor + .3;
    if (on) m.v += accel * dt; else m.v -= 25 * dt;
    if (m.age > .4) { m.dir.addScaledVector(turnV, dt * Math.min(1, (m.age - .4) * 2) * (300 / m.v)).normalize(); }
    m.pos.addScaledVector(m.dir, m.v * dt);
    m.model.position.copy(m.pos); m.model.lookAt(m.pos.clone().add(m.dir)); m.model.updateMatrixWorld(true);
    const noz = m.pos.clone().addScaledVector(m.dir, -sp.L / 2);
    trails.emit(m.id, noz, m.dir, { motorKind: sp.motor, diameter: sp.d, age: m.age, motorOn: on, camDist: 500, hasBooster: !!sp.booster });
    m.plume.update(t, on, m.pos.y);
    if (oldPuffs && on) { m.trailT -= dt; if (m.trailT <= 0) { m.trailT = .025 / Math.max(.15, g.smoke); const h = g.size, R = Math.random;
      const s = .9 * h * (.6 + .4 * g.smoke), p = m.pos.clone().addScaledVector(m.dir, -2 * h);
      oldPuffs.push({ x: p.x + (R() - .5) * s, y: p.y, z: p.z + (R() - .5) * s, vx: (R() - .5) * 1.5, vy: .3, vz: (R() - .5) * 1.5, t0: t, life: 3.5, size: s, grow: s * .9, c: .85 }); } }
    return on;
  };
  return m;
}
function render(file, { trails, missiles = [], cam, W = 960, H = 540, fov = 35, oldPuffs = null, t = 0, showTrails = true }) {
  const R = new Raster(W, H, { ss: 2, exposure: .95, sky: [.16, .32, .62], horizon: [.55, .64, .76], ground: [.16, .2, .14], fog: .00005 });
  R.setCamera(cam.pos, cam.target, fov); R.background();
  const root = new THREE.Group(); for (const m of missiles) { const c = m.model; root.add(c); } root.updateMatrixWorld(true);
  for (const m of missiles) m.model.update?.(R.cam); // LOD pick
  const meshes = Raster.collect(root);
  if (meshes.length) { const c = missiles[0].pos; R.buildShadow(meshes, 12, c.toArray()); R.drawMeshes(meshes); R.drawMeshes(meshes, true); }
  if (showTrails && trails) R.drawTrails(trails, trails.noise);
  if (oldPuffs) R.drawPuffs(oldPuffs, t);
  for (const m of missiles) R.drawPlume(m.plume, t);
  R.toPNG(file); const px = R.RW * R.RH;
  return { file, smokeQuads: R.stats.smokeQuads, overdraw: +(R.stats.smokeFrags / px).toFixed(3) };
}
function run(ids, { frames, views, quality = 'high', old = false, turns }) {
  const trails = new MissileTrails({ quality }); const oldPuffs = old ? [] : null;
  const ms = ids.map((id, k) => launch(trails, id, { idNum: k + 1, start: [0, ALT + k * 120, k * 160], turn: turns?.[k] ?? [0, .16, -.22], oldPuffs }));
  const res = []; let t = 0, fi = 0; const tEnd = Math.max(...frames);
  for (let step = 0; t < tEnd + 1e-6; step++) {
    for (const m of ms) m.step(DT, t);
    trails.update(DT); t += DT;
    while (fi < frames.length && t >= frames[fi] - 1e-6) { for (const v of views) res.push({ t: frames[fi], view: v.name, ...render(`${out}/${v.file}-t${String(frames[fi]).replace('.', '_')}.png`, { trails: old ? null : trails, missiles: ms, cam: v.cam(ms, t, trails), oldPuffs, t, fov: v.fov ?? 35 }) }); fi++; }
  }
  return res;
}
const results = [];
const nearSide = (name, file, back = 260, dist = 170) => ({ name, file, fov: 40, cam: ms => { const m = ms[0], tgt = m.pos.clone().addScaledVector(m.dir, -back); return { pos: [tgt.x - 40, tgt.y + 25, tgt.z + dist], target: tgt.toArray() }; } });
const plumeCam = (name, file) => ({ name, file, fov: 28, cam: ms => { const m = ms[0], noz = m.pos.clone().addScaledVector(m.dir, -m.sp.L / 2); const sd = new THREE.Vector3().crossVectors(m.dir, new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(-1); return { pos: noz.clone().addScaledVector(sd, 4.2).addScaledVector(m.dir, .9).add(new THREE.Vector3(0, .9, 0)).toArray(), target: noz.clone().addScaledVector(m.dir, -1.4).toArray() }; } });
// side view framed on the smoke itself (box of all trail points written so far)
const side = (name, file) => ({ name, file, cam: (ms, t, trails) => {
  const B = trails.buf, box = new THREE.Box3(); for (let i = 0; i < trails.cap; i++) if (B.iD[i * 4 + 3] > 0) box.expandByPoint(new THREE.Vector3(B.iA[i * 4], B.iA[i * 4 + 1], B.iA[i * 4 + 2]));
  if (box.isEmpty()) box.expandByPoint(ms[0].pos);
  const sz = box.getSize(new THREE.Vector3()), c = box.min.clone().add(sz.clone().multiply(new THREE.Vector3(.3, .3, .3))), dist = Math.min(800, Math.max(320, Math.max(sz.x, sz.z) * .6 / (2 * Math.tan(28 * Math.PI / 180))));
  return { pos: [c.x, c.y - dist * .08, c.z + dist], target: c.toArray() }; } });
// launching aircraft keeps flying +x at 250 m/s; camera 34 m behind and 9 m above it
const chase = (name, file) => ({ name, file, fov: 55, cam: (ms, t) => { const ax = 250 * t; return { pos: [ax - 34, ALT + 9, 0], target: [ax + 200, ALT + 2, -6] }; } });
const close = (name, file) => ({ name, file, fov: 30, cam: ms => { const m = ms[0], p = m.pos, side = new THREE.Vector3(0, .25, 1).normalize(); return { pos: p.clone().addScaledVector(m.dir, -2.5).addScaledVector(side, 7).toArray(), target: p.clone().addScaledVector(m.dir, -3.2).toArray() }; } });

results.push(...run(['aim9m'], { frames: [1.2, 3, 8, 20, 40], views: [side('side', 'heavy-side')] }));
results.push(...run(['aim9m'], { frames: [.6, 1.6, 3.2], views: [chase('chase', 'heavy-chase')] }));
results.push(...run(['aim120'], { frames: [1.2, 5, 12, 26], views: [side('side', 'reduced-side')] }));
results.push(...run(['aim9m'], { frames: [.9], views: [close('close', 'heavy-close')] }));
results.push(...run(['aim120'], { frames: [1.1], views: [close('close', 'reduced-close')] }));
results.push(...run(['meteor'], { frames: [1.0, 6.0], views: [close('close', 'ramjet-close')] }));
results.push(...run(['aim9m', 'aim120', 'meteor'], { frames: [6], views: [side('side', 'compare-3')], turns: [[0, .16, -.22], [0, .08, -.12], [0, .03, -.05]] }));
results.push(...run(['aim9m'], { frames: [3], views: [side('side', 'old-v143-side')], old: true }));
results.push(...run(['aim9m'], { frames: [3], views: [side('side', 'new-side-t3')] }));
results.push(...run(['aim9m'], { frames: [1.6], views: [chase('chase', 'old-v143-chase')], old: true }));
results.push(...run(['aim9m'], { frames: [8], views: [side('side', 'low-quality-side')], quality: 'low' }));
results.push(...run(['aim9m'], { frames: [1.4, 2.4], views: [nearSide('nearside', 'heavy-nearside', 90, 120)] }));
results.push(...run(['aim120'], { frames: [2.5], views: [nearSide('nearside', 'reduced-nearside', 90, 120)] }));
for (const id of ['aim9m', 'aim120', 'meteor', 'agm84']) results.push(...run([id], { frames: [.5], views: [plumeCam('plume', 'plume-' + id)] }));
fs.writeFileSync(`${out}/render-stats.json`, JSON.stringify(results, null, 1));
for (const r of results) console.log(r.file.split('/').pop(), 'quads', r.smokeQuads, 'overdraw', r.overdraw);
