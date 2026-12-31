// Visible z-fighting scan: render from several directions keeping the two nearest fragments per pixel from different
// meshes; a pixel z-fights when both are within 2 cm, nearly parallel and facing the same way. Points are traced to
// source lines through the piece log. usage: node tools/zfscan.mjs <geoDir> <out.json> [ids]
import fs from 'node:fs';
import { loadGeo, makeCam, project } from './raster.mjs';
const [dir, outF, ...rest] = process.argv.slice(2);
const summary = JSON.parse(fs.readFileSync(`${dir}/summary.json`, 'utf8'));
const ids = rest.length ? rest : Object.keys(summary);
const res = {};
for (const id of ids) {
  const g = loadGeo(dir, id, 'near'); const { P, I, M, hdr } = g;
  const pieces = fs.existsSync(`${dir}/${id}.pieces.json`) ? JSON.parse(fs.readFileSync(`${dir}/${id}.pieces.json`, 'utf8')) : [];
  const bb = summary[id].bbox, c = bb.min.map((m, i) => (m + bb.max[i]) / 2), L = bb.max[2] - bb.min[2];
  const W = 1100, H = 700; let zfPix = 0, shipPix = 0; const pts = [];
  const views = [];
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; views.push({ pos: [c[0] + Math.sin(a) * L * 0.42, c[1] + L * 0.22, c[2] + Math.cos(a) * L * 0.42], target: [c[0], c[1] * 0.5, c[2] + Math.cos(a) * L * 0.1], fov: 60 }); }
  views.push({ pos: [c[0] + 1, c[1] + L * 0.7, c[2]], target: c, fov: 60 });
  const fn = new Float32Array(I.length);
  for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, cc = I[t + 2] * 3; const e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], e2 = [P[cc] - P[a], P[cc + 1] - P[a + 1], P[cc + 2] - P[a + 2]]; let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n) || 1; fn[t] = n[0] / l; fn[t + 1] = n[1] / l; fn[t + 2] = n[2] / l; }
  for (const v of views) {
    const cam = makeCam(v, W, H);
    const z1 = new Float32Array(W * H).fill(Infinity), z2 = new Float32Array(W * H).fill(Infinity), t1 = new Int32Array(W * H).fill(-1), t2 = new Int32Array(W * H).fill(-1);
    const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0];
    for (let t = 0; t < I.length; t += 3) {
      const mat = hdr.mats[M[t / 3]]; if (mat.transparent) continue;
      project(cam, P[I[t] * 3], P[I[t] * 3 + 1], P[I[t] * 3 + 2], A); project(cam, P[I[t + 1] * 3], P[I[t + 1] * 3 + 1], P[I[t + 1] * 3 + 2], B); project(cam, P[I[t + 2] * 3], P[I[t + 2] * 3 + 1], P[I[t + 2] * 3 + 2], C);
      if (A[2] < 0 || B[2] < 0 || C[2] < 0) continue;
      const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (area === 0) continue;
      if (area > 0 && mat.side !== 2) continue;
      const minx = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), maxx = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
      const miny = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), maxy = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
      const inv = 1 / area;
      for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
        const px = x + .5, py = y + .5;
        const w0 = ((B[0] - px) * (C[1] - py) - (B[1] - py) * (C[0] - px)) * inv, w1 = ((C[0] - px) * (A[1] - py) - (C[1] - py) * (A[0] - px)) * inv, w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const d = 1 / (w0 / A[2] + w1 / B[2] + w2 / C[2]); const k = y * W + x;
        if (d < z1[k]) { if (t1[k] >= 0 && M[t1[k] / 3] !== M[t / 3]) { z2[k] = z1[k]; t2[k] = t1[k]; } else if (t1[k] >= 0 && z1[k] < z2[k] && M[t2[k] / 3] !== M[t / 3]) { /* keep z2 */ } z1[k] = d; t1[k] = t; }
        else if (d < z2[k] && M[t / 3] !== M[t1[k] / 3]) { z2[k] = d; t2[k] = t; }
      }
    }
    for (let k = 0; k < W * H; k++) {
      if (t1[k] < 0) continue; shipPix++;
      if (t2[k] < 0 || z2[k] - z1[k] > 0.02) continue;
      const a = t1[k], b = t2[k]; const dot = fn[a] * fn[b] + fn[a + 1] * fn[b + 1] + fn[a + 2] * fn[b + 2];
      if (dot < 0.995) continue;
      zfPix++;
      if (pts.length < 6000 && (k % 7 === 0)) {
        const x = k % W, y = (k / W) | 0, sx = ((x + .5) / W) * 2 - 1, sy = 1 - ((y + .5) / H) * 2, d = z1[k];
        pts.push([0, 1, 2].map((i) => cam.pos[i] + d * (cam.f[i] + cam.u[i] * sy * cam.th + cam.r[i] * sx * cam.th * cam.asp)).concat([M[a / 3], M[b / 3], z2[k] - z1[k]]));
      }
    }
  }
  // trace
  const src = new Map();
  for (const p of pts) {
    const c2 = pieces.filter((e) => e.min.every((m, i) => m - 0.05 <= p[i]) && e.max.every((m, i) => m + 0.05 >= p[i]));
    const vol = (e) => (e.max[0] - e.min[0] + .1) * (e.max[1] - e.min[1] + .1) * (e.max[2] - e.min[2] + .1);
    c2.sort((x, y) => vol(x) - vol(y));
    const ws = [...new Set(c2.slice(0, 3).map((e) => e.w[0] + (e.w[1] ? ' < ' + e.w[1] : '')))].slice(0, 2).sort();
    const key = ws.join(' & ') || '?';
    const e = src.get(key) || { n: 0, exact: 0, at: p.slice(0, 3).map((x) => +x.toFixed(1)), meshes: [hdr.mats[p[3]].path, hdr.mats[p[4]].path] }; e.n++; if (p[5] < 0.003) e.exact++; src.set(key, e);
  }
  res[id] = { zfFrac: +(zfPix / Math.max(1, shipPix) * 100).toFixed(3), zfPix, shipPix, exactPix: pts.filter((p) => p[5] < 0.003).length, src: [...src].sort((a, b) => b[1].exact - a[1].exact || b[1].n - a[1].n).slice(0, 15).map(([k, v]) => ({ src: k, samples: v.n, exact: v.exact, at: v.at })) };
  console.log(id, 'zf%', res[id].zfFrac, res[id].src.slice(0, 4).map((s) => `${s.src} (${s.samples}) @${s.at}`).join(' | ').slice(0, 330));
}
fs.writeFileSync(outF, JSON.stringify(res, null, 1));
