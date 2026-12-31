import fs from 'node:fs';
import * as THREE from '/home/user/work/src/Steel-Horizon-V165/node_modules/three/build/three.module.js';
const { render, model } = await import('./raster');
const slots = [{ x: 0, y: 0, z: 0 }, { x: -0.82, y: -0.04, z: -0.62 }, { x: 0.82, y: -0.04, z: -0.62 }, { x: 0, y: -0.1, z: -1.3 }];
const { createCanvas } = await import('./dom');
const jobs = [['f16c', 'tm-thunder'], ['fa18e', 'tm-blue'], ['su35', 'tm-knights'], ['j10c', 'tm-bayi']];
const sheet = createCanvas(1440, 960), g = sheet.getContext('2d');
jobs.forEach(([vid, skin], i) => {
  const grp = new THREE.Group(); let span = 10, len = 15;
  slots.forEach((s, k) => { const r = model(vid, skin, k + 1); if (k === 0) { const sz = new THREE.Box3().setFromObject(r).getSize(new THREE.Vector3()); span = sz.x; len = sz.z; } r.position.set(s.x * span, s.y * len, s.z * len); grp.add(r); });
  const c = render(vid, skin, i % 2 ? 'top' : 'chase', 720, 480, 1, grp); g.drawImage(c, (i % 2) * 720, Math.floor(i / 2) * 480);
});
fs.writeFileSync('/home/user/work/out/formation.png', sheet.toBuffer('image/png'));
