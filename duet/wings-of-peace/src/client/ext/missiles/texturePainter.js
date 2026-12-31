// Tiny pure-JS raster painter used to make each missile's skin texture.
// It needs no <canvas>, so the same code runs in the game (wrapped in a
// THREE.DataTexture) and in the headless preview tools. Two layers are painted:
//   rgba  – albedo (paint, bands, stencils, screw heads, grime)
//   h     – height (panel seams and screw slots are recessed) -> normal map
// Texture layout (u = x across, v = y down):
//   x: distance along the body, nose (x=0) to tail (x=W); row r is sampled at uv.y = r/H
//   y: 0..BODY_ROWS = angle around the body (0..2π)
//   y: BODY_ROWS..H  = four fin slots side by side (strakes, wings, tail fins, booster fins)

const FONT = { // 5x7, rows top->bottom, bit 4 = left column
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14],
  4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8],
  8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12],
  '-': [0, 0, 0, 31, 0, 0, 0], '.': [0, 0, 0, 0, 0, 12, 12], '/': [1, 1, 2, 4, 8, 16, 16], '(': [2, 4, 8, 8, 8, 4, 2], ')': [8, 4, 2, 2, 2, 4, 8], ' ': [0, 0, 0, 0, 0, 0, 0],
};

export function rng(seed) { let s = (seed >>> 0) || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909), (s >>>= 0) / 4294967296)); }
export const hexRGB = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];

export class Painter {
  constructor(W, H) { this.W = W; this.H = H; this.rgb = new Float32Array(W * H * 3); this.h = new Float32Array(W * H); }
  idx(x, y) { x = ((x % this.W) + this.W) % this.W; return y < 0 || y >= this.H ? -1 : y * this.W + x; }
  fill(x0, y0, x1, y1, c, a = 1) {
    x0 = Math.round(x0); x1 = Math.round(x1); y0 = Math.max(0, Math.round(y0)); y1 = Math.min(this.H, Math.round(y1));
    // same arithmetic as before, without the per-pixel index helper (x wraps around the body)
    const W = this.W, rgb = this.rgb, c0 = c[0], c1 = c[1], c2 = c[2];
    for (let y = y0; y < y1; y++) {
      const row = y * W;
      for (let x = x0; x < x1; x++) {
        const j = (row + (x >= 0 && x < W ? x : ((x % W) + W) % W)) * 3;
        rgb[j] += (c0 - rgb[j]) * a; rgb[j + 1] += (c1 - rgb[j + 1]) * a; rgb[j + 2] += (c2 - rgb[j + 2]) * a;
      }
    }
  }
  // wrap-around in y inside a band (body rows wrap around the circumference)
  fillWrapY(x0, y0, x1, y1, c, a, rows) {
    for (let y = Math.round(y0); y < Math.round(y1); y++) { const yy = ((y % rows) + rows) % rows; this.fill(x0, yy, x1, yy + 1, c, a); }
  }
  dent(x0, y0, x1, y1, d) {
    x0 = Math.round(x0); x1 = Math.round(x1); y0 = Math.max(0, Math.round(y0)); y1 = Math.min(this.H, Math.round(y1));
    const W = this.W, h = this.h, v = -d;
    for (let y = y0; y < y1; y++) { const row = y * W; for (let x = x0; x < x1; x++) { const i = row + (x >= 0 && x < W ? x : ((x % W) + W) % W); if (h[i] > v) h[i] = v; } }
  }
  bump(x0, y0, x1, y1, d) {
    x0 = Math.round(x0); x1 = Math.round(x1); y0 = Math.max(0, Math.round(y0)); y1 = Math.min(this.H, Math.round(y1));
    const W = this.W, h = this.h;
    for (let y = y0; y < y1; y++) { const row = y * W; for (let x = x0; x < x1; x++) { const i = row + (x >= 0 && x < W ? x : ((x % W) + W) % W); if (h[i] < d) h[i] = d; } }
  }
  screw(x, y, r, rows, dark) { // countersunk screw: dark ring, lighter head, slot dent
    const R = Math.max(1, r);
    for (let dy = -R - 1; dy <= R + 1; dy++) for (let dx = -R - 1; dx <= R + 1; dx++) {
      const d = Math.hypot(dx, dy); let yy = y + dy; if (rows) yy = ((yy % rows) + rows) % rows;
      const i = this.idx(x + dx, yy); if (i < 0) continue;
      if (d <= R + .5 && d > R - .6) { for (let k = 0; k < 3; k++) this.rgb[i * 3 + k] *= .62; this.h[i] = Math.min(this.h[i], -.5); }
      else if (d <= R - .6) { for (let k = 0; k < 3; k++) this.rgb[i * 3 + k] = this.rgb[i * 3 + k] * .8 + dark[k] * .2 + .03; this.h[i] = Math.max(this.h[i], .15); }
    }
  }
  text(str, x, y, scale, c, rows, vertical = false) { // stencil letters; scale = px per font pixel
    let cx = 0;
    for (const ch of String(str).toUpperCase()) {
      const g = FONT[ch] || FONT[' '];
      for (let r = 0; r < 7; r++) for (let b = 0; b < 5; b++) if (g[r] >> (4 - b) & 1) {
        for (let sy = 0; sy < scale; sy++) for (let sx = 0; sx < scale; sx++) {
          const px = vertical ? x + r * scale + sy : x + (cx + b) * scale + sx;
          // rows run around the body the opposite way to a reader's 'down', so letters are painted bottom-up
          let py = vertical ? y - (cx + b) * scale - sx : y + (6 - r) * scale + (scale - 1 - sy); if (rows) py = ((py % rows) + rows) % rows;
          const i = this.idx(px, py); if (i < 0) continue; for (let k = 0; k < 3; k++) this.rgb[i * 3 + k] = this.rgb[i * 3 + k] * .12 + c[k] * .88;
        }
      }
      cx += 6;
    }
    return cx * scale;
  }
  grime(seed, amt) { run(this.grimeSteps(seed, amt, Infinity)); }
  // the same work as grime(), in slices of about `rows` image rows (for painting across several frames)
  *grimeSteps(seed, amt, rows = 32) { // soft streaks and mottling, strongest toward the tail
    const R = rng(seed), W = this.W, H = this.H;
    for (let n = 0; n < W * H / 900; n++) {
      const x = R() * W | 0, y = R() * H | 0, len = 6 + R() * 40, a = (R() * .06 + .02) * amt * (.4 + x / W);
      for (let k = 0; k < len; k++) { const i = this.idx(x + k, y); if (i < 0) continue; for (let c = 0; c < 3; c++) this.rgb[i * 3 + c] *= 1 - a * (1 - k / len); }
    }
    yield;
    // low-frequency mottling (bilinear value noise, 16 px cells) + a whisper of per-pixel grain
    const gw = Math.ceil(W / 16) + 1, gh = Math.ceil(H / 16) + 1, grid = new Float32Array(gw * gh).map(() => R() - .5);
    const rgb = this.rgb;
    for (let y = 0; y < H; y++) {
      const fy = y / 16, y0 = Math.floor(fy), ty = fy - y0, ra = Math.min(gh - 1, y0) * gw, rb = Math.min(gh - 1, y0 + 1) * gw;
      for (let x = 0; x < W; x++) {
        const fx = x / 16, x0 = Math.floor(fx), tx = fx - x0, ia = Math.min(gw - 1, x0), ib = Math.min(gw - 1, x0 + 1);
        const v = (grid[ra + ia] * (1 - tx) + grid[ra + ib] * tx) * (1 - ty) + (grid[rb + ia] * (1 - tx) + grid[rb + ib] * tx) * ty;
        const f = 1 + v * .06 * amt + (R() - .5) * .008 * amt, j = (y * W + x) * 3; rgb[j] *= f; rgb[j + 1] *= f; rgb[j + 2] *= f;
      }
      if ((y + 1) % rows === 0) yield;
    }
  }
  // RGBA8 albedo (sRGB values, as painted)
  albedo() { return run(this.albedoSteps(Infinity)); }
  *albedoSteps(rows = 64) {
    const W = this.W, H = this.H, o = new Uint8Array(W * H * 4), rgb = this.rgb;
    for (let y = 0; y < H; y++) {
      for (let i = y * W, e = i + W; i < e; i++) { const j = i * 3, q = i * 4; let v;
        v = Math.round(rgb[j] * 255); o[q] = v < 0 ? 0 : v > 255 ? 255 : v;
        v = Math.round(rgb[j + 1] * 255); o[q + 1] = v < 0 ? 0 : v > 255 ? 255 : v;
        v = Math.round(rgb[j + 2] * 255); o[q + 2] = v < 0 ? 0 : v > 255 ? 255 : v; o[q + 3] = 255; }
      if ((y + 1) % rows === 0) yield;
    }
    return o;
  }
  // Tangent-space normal map (RGBA8) from height; strength in "height units per px"
  normal(strength = 1.6, rows = this.H) { return run(this.normalSteps(strength, rows, Infinity)); }
  *normalSteps(strength = 1.6, rows = this.H, step = 16) {
    const W = this.W, H = this.H, o = new Uint8Array(W * H * 4), h = this.h;
    // neighbour rows: body rows wrap around the circumference, the fin rows below them clamp
    const rowOf = (y) => (y < rows ? ((y % rows) + rows) % rows : Math.max(rows, Math.min(H - 1, y))) * W;
    for (let y = 0; y < H; y++) {
      const r0 = rowOf(y), ru = rowOf(y + 1), rd = rowOf(y - 1);
      for (let x = 0; x < W; x++) {
        const xr = x + 1 < W ? x + 1 : 0, xl = x > 0 ? x - 1 : W - 1;
        const dx = (h[r0 + xr] - h[r0 + xl]) * strength, dy = (h[ru + x] - h[rd + x]) * strength;
        let nx = -dx, ny = -dy, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; // image row index increases with uv.y (= tangent-space +v)
        const i = (y * W + x) * 4; o[i] = Math.round((nx * .5 + .5) * 255); o[i + 1] = Math.round((ny * .5 + .5) * 255); o[i + 2] = Math.round((nz * .5 + .5) * 255); o[i + 3] = 255;
      }
      if ((y + 1) % step === 0) yield;
    }
    return o;
  }
}
/** Runs a step generator to the end and returns its result. */
export function run(gen) { let r; do r = gen.next(); while (!r.done); return r.value; }
