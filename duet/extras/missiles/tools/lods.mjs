import * as THREE from 'three';
import { Raster } from './raster.mjs';
import { buildLevel } from '../src/missileModels.js';
import { MISSILES } from '../src/missileSpecs.js';
const out = process.argv[2] || '/tmp/prev/lod';
for (const id of ['aim120', 'r77', 'agm84']) for (const lod of ['near', 'mid', 'far']) {
  const sp = MISSILES[id], g = buildLevel(id, lod), root = new THREE.Group(); root.add(g); const meshes = Raster.collect(root);
  const R = new Raster(560, 260, { ss: 2, exposure: .95, sky: [.25, .42, .68], horizon: [.62, .7, .8] });
  const d = sp.L * .95; R.setCamera([d * .55, d * .22, d * .55], [0, 0, 0], 30); R.background(); R.buildShadow(meshes, sp.L * .7); R.drawMeshes(meshes); R.drawMeshes(meshes, true);
  R.toPNG(`${out}/${id}-${lod}.png`); console.log(id, lod, g.userData.tris);
}
