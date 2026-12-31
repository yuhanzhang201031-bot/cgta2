// Silhouette agreement of distant LODs against the close model: IoU of the coverage masks in four views.
// usage: node tools/iou.mjs <geoDir> <out.json> [ids]
import fs from 'node:fs';
import { loadGeo, makeCam, render } from './raster.mjs';
const [dir, outF, ...rest] = process.argv.slice(2);
const summary = JSON.parse(fs.readFileSync(`${dir}/summary.json`, 'utf8'));
const ids = rest.length ? rest : Object.keys(summary);
const res = {};
function mask(g, cam) { const r = render([g], cam, { water: false, edges: false }); const m = new Uint8Array(r.z.length); for (let i = 0; i < m.length; i++) m[i] = r.z[i] !== Infinity && (r.wy === undefined) ? 1 : 0; return { m, r }; }
for (const id of ids) {
  const near = loadGeo(dir, id, 'near'), prox = loadGeo(dir, id, 'proxy'), far = fs.existsSync(`${dir}/${id}.far.json`) ? loadGeo(dir, id, 'far') : null;
  const bb = summary[id].bbox, c = bb.min.map((m, i) => (m + bb.max[i]) / 2), L = bb.max[2] - bb.min[2], Hy = bb.max[1];
  const views = {
    side: { pos: [1000, Hy / 2, c[2]], target: [0, Hy / 2, c[2]], ortho: (Hy + 4) / 2, W: 640, H: Math.round(640 * (Hy + 4) / (L + 8)) },
    quarter: { pos: [L * 0.8, L * 0.25, c[2] + L * 0.8], target: [0, Hy * 0.3, c[2]], fov: 30, W: 640, H: 320 },
    bow: { pos: [0, Hy / 2, 1000], target: [0, Hy / 2, 0], ortho: (Hy + 4) / 2, W: 320, H: 320 },
    high: { pos: [L * 0.9, L * 0.9, c[2] - L * 0.3], target: [0, 0, c[2]], fov: 30, W: 640, H: 320 },
  };
  const out = {};
  for (const [k, v] of Object.entries(views)) {
    const cam = makeCam(v, v.W, v.H);
    // only above-water coverage counts (what is visible at sea)
    const above = (g) => { const r = render([g], cam, { water: false, edges: false }); const m = new Uint8Array(r.z.length); for (let y = 0; y < v.H; y++) for (let x = 0; x < v.W; x++) { const i = y * v.W + x; if (r.z[i] === Infinity) continue; const sx = ((x + .5) / v.W) * 2 - 1, sy = 1 - ((y + .5) / v.H) * 2; const wy = cam.ortho ? cam.pos[1] + cam.u[1] * sy * cam.th + cam.r[1] * sx * cam.th * cam.asp + cam.f[1] * r.z[i] : cam.pos[1] + r.z[i] * (cam.f[1] + cam.u[1] * sy * cam.th + cam.r[1] * sx * cam.th * cam.asp); m[i] = wy > 0 ? 1 : 0; } return m; };
    const a = above(near);
    const score = (g) => { const b = above(g); let I = 0, U = 0; for (let i = 0; i < a.length; i++) { if (a[i] && b[i]) I++; if (a[i] || b[i]) U++; } return +(I / U).toFixed(3); };
    out[k] = { proxy: score(prox), far: far ? score(far) : null };
  }
  out.proxyTris = prox.hdr.tris;
  res[id] = out;
  console.log(id, Object.entries(out).map(([k, v]) => typeof v === 'object' ? `${k} P${v.proxy} F${v.far}` : `${k} ${v}`).join(' | '));
}
fs.writeFileSync(outF, JSON.stringify(res, null, 1));
