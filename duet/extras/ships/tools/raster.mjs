// Small software rasteriser for exported ship geometry (z-buffer, backface culling like the game, Lambert + hemi light).
import fs from 'node:fs';
export function loadGeo(dir, id, lod) {
  const hdr = JSON.parse(fs.readFileSync(`${dir}/${id}.${lod}.json`, 'utf8'));
  const buf = fs.readFileSync(`${dir}/${id}.${lod}.bin`);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  let o = 0; const take = (T, n) => { const a = new T(ab, o, n / T.BYTES_PER_ELEMENT); o += n; return a; };
  const [sp, sn, sc, si, sm] = hdr.sizes;
  return { hdr, P: take(Float32Array, sp), N: take(Float32Array, sn), C: take(Float32Array, sc), I: take(Uint32Array, si), M: take(Uint16Array, sm) };
}
const lin2s = (x) => { x = Math.max(0, Math.min(1, x)); return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055; };
// cam: {pos:[x,y,z], target:[x,y,z], up:[0,1,0], ortho: halfHeight | 0, fov: deg}
export function makeCam(c, W, H) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], nrm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const f = nrm(sub(c.target, c.pos)), r = nrm(cross(f, c.up || [0, 1, 0])), u = cross(r, f);
  const asp = W / H;
  return { f, r, u, pos: c.pos, ortho: c.ortho || 0, th: c.ortho ? c.ortho : Math.tan(((c.fov || 30) * Math.PI) / 360), asp, W, H };
}
export function project(cam, x, y, z, out) {
  const dx = x - cam.pos[0], dy = y - cam.pos[1], dz = z - cam.pos[2];
  const cx = dx * cam.r[0] + dy * cam.r[1] + dz * cam.r[2], cy = dx * cam.u[0] + dy * cam.u[1] + dz * cam.u[2], cz = dx * cam.f[0] + dy * cam.f[1] + dz * cam.f[2];
  let sx, sy;
  if (cam.ortho) { sx = cx / (cam.th * cam.asp); sy = cy / cam.th; } else { if (cz < 0.05) { out[2] = -1; return; } sx = cx / (cz * cam.th * cam.asp); sy = cy / (cz * cam.th); }
  out[0] = (sx * 0.5 + 0.5) * cam.W; out[1] = (0.5 - sy * 0.5) * cam.H; out[2] = cz;
}
// opts: {bg:[r,g,b], water:true, diag:false, cull:true, highlight:Set(meshIds)|null, light}
export function render(geos, cam, opts = {}) {
  const { W, H } = cam;
  const col = new Float32Array(W * H * 3), z = new Float32Array(W * H).fill(Infinity), idb = new Int32Array(W * H).fill(-1);
  const bg = opts.bg || [0.62, 0.71, 0.8];
  for (let i = 0; i < W * H; i++) { col[i * 3] = bg[0]; col[i * 3 + 1] = bg[1]; col[i * 3 + 2] = bg[2]; }
  const L = (() => { const l = opts.light || [-0.45, 0.75, 0.5]; const n = Math.hypot(...l); return l.map((x) => x / n); })();
  const a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0];
  let gi = 0;
  const stats = { culledBack: 0, drawn: 0 };
  for (const g of geos) {
    const { P, N, C, I, M, hdr } = g;
    const mats = hdr.mats;
    for (let t = 0; t < I.length; t += 3) {
      const i0 = I[t], i1 = I[t + 1], i2 = I[t + 2];
      const mat = mats[M[t / 3]];
      project(cam, P[i0 * 3], P[i0 * 3 + 1], P[i0 * 3 + 2], a); project(cam, P[i1 * 3], P[i1 * 3 + 1], P[i1 * 3 + 2], b); project(cam, P[i2 * 3], P[i2 * 3 + 1], P[i2 * 3 + 2], c);
      if (a[2] < 0 || b[2] < 0 || c[2] < 0) continue;
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (area === 0) continue;
      const back = area > 0; // screen y down: CCW in world appears negative area
      const doubleSided = mat.side === 2;
      let diagBack = false;
      if (back && !doubleSided) { if (opts.diag) diagBack = true; else { stats.culledBack++; if (opts.cull !== false) continue; } }
      // face normal (world)
      const e1x = P[i1 * 3] - P[i0 * 3], e1y = P[i1 * 3 + 1] - P[i0 * 3 + 1], e1z = P[i1 * 3 + 2] - P[i0 * 3 + 2];
      const e2x = P[i2 * 3] - P[i0 * 3], e2y = P[i2 * 3 + 1] - P[i0 * 3 + 1], e2z = P[i2 * 3 + 2] - P[i0 * 3 + 2];
      let fx = e1y * e2z - e1z * e2y, fy = e1z * e2x - e1x * e2z, fz = e1x * e2y - e1y * e2x; const fl = Math.hypot(fx, fy, fz) || 1; fx /= fl; fy /= fl; fz /= fl;
      if (back && doubleSided) { fx = -fx; fy = -fy; fz = -fz; }
      const minx = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), maxx = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
      const miny = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), maxy = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
      if (minx > maxx || miny > maxy) continue;
      stats.drawn++;
      const inv = 1 / area;
      const za = cam.ortho ? a[2] : 1 / a[2], zb = cam.ortho ? b[2] : 1 / b[2], zc = cam.ortho ? c[2] : 1 / c[2];
      for (let y = miny; y <= maxy; y++) {
        const py = y + 0.5;
        for (let x = minx; x <= maxx; x++) {
          const px = x + 0.5;
          const w0 = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) * inv;
          const w1 = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) * inv;
          const w2 = 1 - w0 - w1;
          if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
          let d = w0 * za + w1 * zb + w2 * zc; if (!cam.ortho) d = 1 / d;
          const k = y * W + x;
          if (d >= z[k]) continue;
          z[k] = d; idb[k] = gi * 65536 + M[t / 3];
          let r, gg, bb;
          if (diagBack) { r = 1; gg = 0; bb = 1; }
          else {
            // smooth normal if provided and consistent, else face normal
            let nx = w0 * N[i0 * 3] + w1 * N[i1 * 3] + w2 * N[i2 * 3], ny = w0 * N[i0 * 3 + 1] + w1 * N[i1 * 3 + 1] + w2 * N[i2 * 3 + 1], nz = w0 * N[i0 * 3 + 2] + w1 * N[i1 * 3 + 2] + w2 * N[i2 * 3 + 2];
            const nl = Math.hypot(nx, ny, nz);
            if (nl < 0.3 || opts.flat) { nx = fx; ny = fy; nz = fz; } else { nx /= nl; ny /= nl; nz /= nl; if (back && doubleSided) { nx = -nx; ny = -ny; nz = -nz; } }
            const ndl = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
            const hemi = 0.5 + 0.5 * ny;
            const lum = 0.22 + 0.2 * hemi + 0.85 * ndl;
            const cr = C[i0 * 3] * w0 + C[i1 * 3] * w1 + C[i2 * 3] * w2, cg = C[i0 * 3 + 1] * w0 + C[i1 * 3 + 1] * w1 + C[i2 * 3 + 1] * w2, cb = C[i0 * 3 + 2] * w0 + C[i1 * 3 + 2] * w1 + C[i2 * 3 + 2] * w2;
            r = cr * lum; gg = cg * lum; bb = cb * lum;
            if (mat.emissive) { r += ((mat.emissive >> 16) & 255) / 255 * 0.6; gg += ((mat.emissive >> 8) & 255) / 255 * 0.6; bb += (mat.emissive & 255) / 255 * 0.6; }
            if (opts.highlight && opts.highlight(gi, M[t / 3], mat)) { r = r * 0.4 + 0.6; gg *= 0.4; bb *= 0.4; }
          }
          col[k * 3] = r; col[k * 3 + 1] = gg; col[k * 3 + 2] = bb;
        }
      }
    }
    gi++;
  }
  // world position of pixel for water tint: reconstruct y from depth
  if (opts.water !== false) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = y * W + x; if (z[k] === Infinity) continue;
      const sx = ((x + 0.5) / W) * 2 - 1, sy = 1 - ((y + 0.5) / H) * 2;
      let wy;
      if (cam.ortho) wy = cam.pos[1] + cam.u[1] * sy * cam.th + cam.r[1] * sx * cam.th * cam.asp + cam.f[1] * z[k];
      else { const d = z[k]; wy = cam.pos[1] + d * (cam.f[1] + cam.u[1] * sy * cam.th + cam.r[1] * sx * cam.th * cam.asp); }
      if (wy < 0) { col[k * 3] = col[k * 3] * 0.45 + 0.05; col[k * 3 + 1] = col[k * 3 + 1] * 0.5 + 0.12; col[k * 3 + 2] = col[k * 3 + 2] * 0.5 + 0.2; }
      else if (wy < 0.12 * (opts.wlw || 1)) { col[k * 3] = 0.05; col[k * 3 + 1] = 0.3; col[k * 3 + 2] = 0.55; }
    }
  }
  // outlines from depth/id discontinuities
  const outc = new Uint8Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x;
    let edge = false;
    if (opts.edges !== false && x > 0 && y > 0) {
      const d = z[k], dl = z[k - 1], du = z[k - W];
      if ((d === Infinity) !== (dl === Infinity) || (d === Infinity) !== (du === Infinity)) edge = true;
      else if (d !== Infinity) { const th = cam.ortho ? 0.6 : d * 0.012; if (Math.abs(d - dl) > th || Math.abs(d - du) > th) edge = true; }
    }
    const f = edge ? 0.55 : 1;
    outc[k * 3] = Math.round(lin2s(col[k * 3] * f) * 255); outc[k * 3 + 1] = Math.round(lin2s(col[k * 3 + 1] * f) * 255); outc[k * 3 + 2] = Math.round(lin2s(col[k * 3 + 2] * f) * 255);
  }
  return { rgb: outc, z, idb, stats };
}
export function writePPM(path, W, H, rgb) { fs.writeFileSync(path, Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), Buffer.from(rgb.buffer, rgb.byteOffset, rgb.byteLength)])); }
