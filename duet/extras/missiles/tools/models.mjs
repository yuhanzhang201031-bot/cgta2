// Renders every missile model: a 3/4 hero view (near LOD, flight shape), a carried
// (stores) side view, plus LOD comparison and macro shots for a few.
import * as THREE from 'three';
import fs from 'node:fs';
import { Raster } from './raster.mjs';
import { buildLevel } from '../src/missileModels.js';
import { MISSILES } from '../src/missileSpecs.js';
const out = process.argv[2] || '/tmp/prev/models'; fs.mkdirSync(out, { recursive: true });
const only = process.argv.slice(3);
const SKY = { exposure: .95, sky: [.25, .42, .68], horizon: [.62, .7, .8] };
function shot(obj, file, cam, W = 640, H = 360, fov = 26) {
  const root = new THREE.Group(); root.add(obj); const meshes = Raster.collect(root);
  const R = new Raster(W, H, { ss: 2, ...SKY }); R.setCamera(cam.pos, cam.target, fov); R.background();
  const box = new THREE.Box3().setFromObject(root), rad = box.getSize(new THREE.Vector3()).length() * .6;
  R.buildShadow(meshes, rad, box.getCenter(new THREE.Vector3()).toArray()); R.drawMeshes(meshes); R.drawMeshes(meshes, true); R.toPNG(file); return R.stats.tris;
}
const stats = {};
for (const id of Object.keys(MISSILES)) {
  if (only.length && !only.includes(id)) continue;
  const sp = MISSILES[id], L = sp.L, span = Math.max(sp.d, ...sp.surfaces.map(f => f.span * 2 + sp.d));
  const fit = Math.max(L * 1.02, span * 1.6) / (2 * Math.tan(13 * Math.PI / 180)) / 1.55;
  const near = buildLevel(id, 'near'), mid = buildLevel(id, 'mid'), far = buildLevel(id, 'far'), st = buildLevel(id, 'near', { stores: true });
  stats[id] = { name: sp.name, L, d: sp.d, near: near.userData.tris, mid: mid.userData.tris, far: far.userData.tris, approx: !!sp.approx };
  const dir = new THREE.Vector3(.62, .24, .74).normalize();
  shot(near, `${out}/${id}-hero.png`, { pos: dir.clone().multiplyScalar(fit).toArray(), target: [0, 0, 0] });
  shot(st, `${out}/${id}-stores.png`, { pos: [fit * .95, -fit * .18, 0], target: [0, 0, 0] }, 640, 200, 14);
  console.log(id, stats[id].near, stats[id].mid, stats[id].far);
}
if (!only.length) fs.writeFileSync(`${out}/stats.json`, JSON.stringify(stats, null, 1));
