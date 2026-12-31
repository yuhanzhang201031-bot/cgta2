// Builds aircraft with the new-jets builder, applies airframe detail and
// writes flat geometry for the preview renderer.
// usage: node export.mjs <specs module> <out dir> [id ...]
import * as THREE from 'three';
import fs from 'node:fs';
import path from 'node:path';
import { buildJet } from '/home/user/work/base/Steel-Horizon-V165-full/src/client/ext/newjets/buildJet.js';
import { applyAirframeDetail } from '/home/user/work/base/Steel-Horizon-V165-full/src/client/ext/airframe/airframeDetail.js';

const [specMod, outDir, ...ids] = process.argv.slice(2);
const { SPECS } = await import(path.resolve(specMod));
fs.mkdirSync(outDir, { recursive: true });
const summary = {};
for (const spec of SPECS) {
  if (ids.length && !ids.includes(spec.id)) continue;
  const t0 = performance.now();
  const { root } = buildJet(spec);
  const tb = performance.now() - t0;
  const st = applyAirframeDetail(root, spec);
  root.updateMatrixWorld(true);
  const near = root.children.find(c => c.name === 'near');
  const chunks = [], meshes = [];
  let off = 0;
  near.traverse(o => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    const n = g.attributes.position.count;
    const get = (name, sz) => g.attributes[name] ? Float32Array.from(g.attributes[name].array) : new Float32Array(n * sz);
    const arrs = [get('position', 3), get('normal', 3), get('color', 3), get('aSkin', 4)];
    const mat = o.material.name || 'x';
    meshes.push({ mat, n, offset: off, detail: !!o.material.userData?.airframeDetail,
      rough: o.material.roughness ?? 1, metal: o.material.metalness ?? 0, basic: !o.material.isMeshStandardMaterial });
    for (const a of arrs) { chunks.push(Buffer.from(a.buffer)); off += a.byteLength; }
  });
  fs.writeFileSync(path.join(outDir, spec.id + '.bin'), Buffer.concat(chunks));
  const box = new THREE.Box3().setFromObject(near);
  const U = Object.values(root.userData.airframeDetail.params);
  summary[spec.id] = { spec: JSON.parse(JSON.stringify(spec)), name: spec.name, nameZh: spec.nameZh, L: spec.L, meshes, box: [box.min.toArray(), box.max.toArray()],
    buildMs: +tb.toFixed(1), detail: { ...st, params: root.userData.airframeDetail.params }, tris: root.userData.air?.tris };
  console.log(spec.id, 'build', tb.toFixed(0), 'ms; detail', st.ms.toFixed(0), 'ms; parts', JSON.stringify(st.parts), 'mixed', st.mixed, 'wrapped', st.wrapped, 'added', st.added);
  void U;
}
fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(summary, null, 1));
