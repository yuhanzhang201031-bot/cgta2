// Side overlay: close model coverage (grey) vs proxy (red outline/fill difference). usage: node tools/overlay.mjs geoDir id out.png lod
import fs from 'node:fs';
import { loadGeo, makeCam, render, writePPM } from './raster.mjs';
const [dir, id, out, lod = 'proxy'] = process.argv.slice(2);
const summary = JSON.parse(fs.readFileSync(`${dir}/summary.json`, 'utf8'));
const bb = summary[id].bbox, c = bb.min.map((m, i) => (m + bb.max[i]) / 2), L = bb.max[2] - bb.min[2], Hy = bb.max[1];
const views = [{ pos: [1000, Hy / 2, c[2]], target: [0, Hy / 2, c[2]], ortho: (Hy + 4) / 2, W: 1400, H: Math.round(1400 * (Hy + 4) / (L + 8)) }, { pos: [0, Hy / 2, 1000], target: [0, Hy / 2, 0], ortho: (Hy + 4) / 2, W: 400, H: 400 }];
const n = loadGeo(dir, id, 'near'), p = loadGeo(dir, id, lod);
let rows = [];
for (const v of views) {
  const cam = makeCam(v, v.W, v.H);
  const a = render([n], cam, { water: false, edges: false }).z, b = render([p], cam, { water: false, edges: false }).z;
  const rgb = new Uint8Array(v.W * v.H * 3);
  for (let i = 0; i < v.W * v.H; i++) { const A = a[i] !== Infinity, B = b[i] !== Infinity; const col = A && B ? [120, 120, 120] : A ? [40, 90, 220] : B ? [230, 60, 40] : [235, 238, 240]; rgb.set(col, i * 3); }
  rows.push({ W: v.W, H: v.H, rgb });
}
const W = 1400, H = rows[0].H + rows[1].H; const all = new Uint8Array(W * H * 3).fill(255);
let y0 = 0; for (const r of rows) { for (let y = 0; y < r.H; y++) all.set(r.rgb.subarray(y * r.W * 3, (y + 1) * r.W * 3), ((y0 + y) * W) * 3); y0 += r.H; }
writePPM(out, W, H, all);
