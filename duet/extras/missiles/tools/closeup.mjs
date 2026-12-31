import * as THREE from 'three';
import { Raster } from './raster.mjs';
import { buildLevel } from '../src/missileModels.js';
import { MISSILES } from '../src/missileSpecs.js';
const [id='aim120', out='/tmp/prev/test.png', mode='hero'] = process.argv.slice(2);
const sp = MISSILES[id]; const g = buildLevel(id, 'near');
const root = new THREE.Group(); root.add(g); g.rotation.y = 0;
const meshes = Raster.collect(root);
const W = 1000, H = 560, R = new Raster(W, H, { ss: 2, exposure: .95, sky: [.25, .42, .68], horizon: [.62, .7, .8] });
const L = sp.L;
if (mode === 'hero') { const d = L * 1.15; R.setCamera([d * .62, d * .22, d * .75], [0, -L * .02, 0], 30); }
else if (mode === 'macro') R.setCamera([sp.d * 2.2, sp.d * 1.4, L * .5 - .1], [0, 0, L * .5 - .55], 30);
else if (mode === 'under') R.setCamera([L * .35, -L * .22, L * .2], [0, -sp.d * .3, -L * .1], 30);
else if (mode === 'nose') R.setCamera([sp.d * 3.2, sp.d * 1.5, L * .5 + sp.d * 2.4], [0, 0, L * .5 - sp.d * 1.2], 30);
else if (mode === 'tail') R.setCamera([-L * .25, L * .12, -L * .75], [0, 0, -L * .35], 30);
R.background(); R.buildShadow(meshes, L * .7); R.drawMeshes(meshes); R.drawMeshes(meshes, true); R.toPNG(out);
console.log(out, R.stats);
