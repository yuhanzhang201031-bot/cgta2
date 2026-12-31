// Render a review sheet for a ship: side, top, bow-on, stern-on, bow quarter, stern quarter, bridge close-up, plus far LOD & proxy side views.
// usage: node tools/sheet.mjs <geoDir> <outDir> [ids]  env DIAG=1 for back-face diagnostic
import fs from 'node:fs';
import { loadGeo, makeCam, render, writePPM } from './raster.mjs';
const [dir, out, ...rest] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const summary = JSON.parse(fs.readFileSync(`${dir}/summary.json`, 'utf8'));
const ids = rest.length ? rest : Object.keys(summary);
const diag = !!process.env.DIAG;
for (const id of ids) {
  const near = loadGeo(dir, id, 'near');
  const bb = summary[id].bbox; const min = bb.min, max = bb.max;
  const cx = (min[0] + max[0]) / 2, cy = (min[1] + max[1]) / 2, cz = (min[2] + max[2]) / 2;
  const Lz = max[2] - min[2], Hy = max[1] - min[1], Bx = max[0] - min[0];
  const tiles = [];
  const W1 = 1600;
  const sideH = Math.round(W1 * (Hy + 4) / (Lz + 8));
  tiles.push({ name: 'side', W: W1, H: sideH, cam: { pos: [cx + 1000, cy, cz], target: [cx, cy, cz], ortho: (Hy + 4) / 2 } });
  tiles.push({ name: 'top', W: W1, H: Math.round(W1 * (Bx + 6) / (Lz + 8)), cam: { pos: [cx, cy + 1000, cz], target: [cx, cy, cz], up: [1, 0, 0], ortho: (Bx + 6) / 2 } });
  const dg = Math.hypot(Lz, Hy);
  tiles.push({ name: 'bowq', W: 800, H: 520, cam: { pos: [cx + Lz * 0.55, Hy * 0.55, max[2] + Lz * 0.35], target: [cx, cy * 0.7, cz + Lz * 0.18], fov: 34 } });
  tiles.push({ name: 'sternq', W: 800, H: 520, cam: { pos: [cx - Lz * 0.55, Hy * 0.55, min[2] - Lz * 0.35], target: [cx, cy * 0.7, cz - Lz * 0.18], fov: 34 } });
  tiles.push({ name: 'front', W: 400, H: 520, cam: { pos: [cx, cy, max[2] + 1000], target: [cx, cy, cz], ortho: (Hy + 6) / 2 } });
  tiles.push({ name: 'rear', W: 400, H: 520, cam: { pos: [cx, cy, min[2] - 1000], target: [cx, cy, cz], ortho: (Hy + 6) / 2 } });
  tiles.push({ name: 'close', W: 800, H: 520, cam: { pos: [cx + Bx * 2.2, Hy * 0.75, cz + Lz * 0.32], target: [cx, Hy * 0.32, cz + Lz * 0.05], fov: 36 } });
  tiles.push({ name: 'deck', W: 800, H: 520, cam: { pos: [cx - Bx * 1.4, Hy * 1.1, cz - Lz * 0.05], target: [cx, Hy * 0.15, cz + Lz * 0.12], fov: 40 } });
  const stats = {};
  for (const t of tiles) {
    const cam = makeCam(t.cam, t.W, t.H);
    const r = render([near], cam, { diag });
    writePPM(`${out}/${id}.${t.name}.ppm`, t.W, t.H, r.rgb);
    stats[t.name] = r.stats;
  }
  for (const lod of ['far', 'proxy']) {
    if (!fs.existsSync(`${dir}/${id}.${lod}.json`)) continue;
    const g = loadGeo(dir, id, lod);
    const t = tiles[0]; const cam = makeCam(t.cam, t.W, t.H);
    const r = render([g], cam, { diag });
    writePPM(`${out}/${id}.${lod}-side.ppm`, t.W, t.H, r.rgb);
    const t2 = tiles[2]; const cam2 = makeCam(t2.cam, t2.W, t2.H);
    writePPM(`${out}/${id}.${lod}-bowq.ppm`, t2.W, t2.H, render([g], cam2, { diag }).rgb);
  }
  console.log(id, JSON.stringify(stats.side));
}
