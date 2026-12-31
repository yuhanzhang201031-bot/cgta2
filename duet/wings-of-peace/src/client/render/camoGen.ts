// Camouflage pattern generator for the V166 ground and naval skins.
//
// Ported to TypeScript from gocamo by BRADSEC (https://github.com/bradsec/gocamo, commit b8b750b), MIT License:
//
//   MIT License
//   Copyright (c) 2024 BRADSEC
//   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
//   documentation files (the "Software"), to deal in the Software without restriction, including without limitation
//   the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and
//   to permit persons to whom the Software is furnished to do so, subject to the following conditions:
//   The above copyright notice and this permission notice shall be included in all copies or substantial portions of
//   the Software.
//   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO
//   THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
//   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF
//   CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS
//   IN THE SOFTWARE.
//
// What was taken: the layered "share" painting (each colour claims a set fraction of the still unpainted cells, where
// its own noise field is highest; internal/generator/canvas.go), the seeded gradient noise and its fractal sum
// (noise.go), and three field shapes: the digital field (marpat.go), the warped lobe and branch fields (woodland.go)
// and the rectangular slab field (blocks.go). Changes for the game: the noise repeats over the tile so textures wrap
// seamlessly, seeds are fixed so every player sees the same pattern, the 64-bit hash is a 32-bit one, and there is no
// photo guide, effects pass or file output.

type Field = (x: number, y: number) => number;

/** Seeded gradient noise that repeats every `period` lattice units (gocamo noise.go, made periodic). */
class Noise {
  constructor(private seed: number, private period = 0) {}
  hash(x: number, y: number) {
    if (this.period) { x = ((x % this.period) + this.period) % this.period; y = ((y % this.period) + this.period) % this.period; }
    let h = (this.seed ^ Math.imul(x | 0, 0x9e3779b1) ^ Math.imul(y | 0, 0x85ebca77)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
    return (h ^ (h >>> 16)) >>> 0;
  }
  value(x: number, y: number) { return this.hash(x, y) / 4294967296; }
  private corner(x: number, y: number, dx: number, dy: number) {
    const a = (this.hash(x, y) >>> 29) * (Math.PI / 4);
    return Math.cos(a) * dx + Math.sin(a) * dy;
  }
  at(x: number, y: number) {
    const fx = Math.floor(x), fy = Math.floor(y), dx = x - fx, dy = y - fy, u = fade(dx), v = fade(dy);
    const top = lerp(this.corner(fx, fy, dx, dy), this.corner(fx + 1, fy, dx - 1, dy), u);
    const bot = lerp(this.corner(fx, fy + 1, dx, dy - 1), this.corner(fx + 1, fy + 1, dx - 1, dy - 1), u);
    return lerp(top, bot, v) * Math.SQRT2;
  }
  /** Octaves of noise; each octave doubles the frequency (exactly 2, so the tile still repeats). */
  fractal(x: number, y: number, octaves: number) {
    let sum = 0, amp = 1, total = 0, p = this.period;
    for (let i = 0; i < octaves; i++) {
      const n = new Noise(this.seed + i * 7919, p);
      sum += n.at(x, y) * amp; total += amp; amp *= 0.5; x *= 2; y *= 2; p *= 2;
    }
    return sum / total;
  }
}
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a: number, b: number, t: number) => a + t * (b - a);

/**
 * A field sampler where one tile of `cells` x `cells` covers `scale` noise units in each direction: the noise period
 * is the scale, so the pattern wraps. Returns noise on cell coordinates.
 */
const tileNoise = (seed: number, cells: number, unitsPerTile: number) => {
  const n = new Noise(seed, unitsPerTile), k = unitsPerTile / cells;
  return { at: (x: number, y: number) => n.at(x * k, y * k), fractal: (x: number, y: number, o: number) => n.fractal(x * k, y * k, o), value: (x: number, y: number) => n.value(x, y) };
};

/** gocamo digitalField: a macro shape plus per-tile jitter that breaks the contours into pixels. */
function digitalField(seed: number, cells: number): Field {
  const shape = tileNoise(seed, cells, 4), detail = tileNoise(seed + 1, cells, 16);
  const wide = new Noise(seed + 2), tall = new Noise(seed + 3), single = new Noise(seed + 4);
  const w = (x: number) => ((x % cells) + cells) % cells;
  return (x, y) => {
    const ix = w(x), iy = w(y);
    const jitter = wide.value(Math.floor((ix + (iy % 2)) / 2), iy) + tall.value(ix, Math.floor((iy + (ix % 2)) / 2)) + single.value(ix, iy) - 1.5;
    return shape.fractal(x, y, 2) + 0.55 * detail.at(x, y) + 0.24 * jitter;
  };
}
/** gocamo lobeField: warped noise islands give hooked, tapering lobes. */
function lobeField(seed: number, cells: number): Field {
  const shape = tileNoise(seed, cells, 3), wx = tileNoise(seed + 1, cells, 5), wy = tileNoise(seed + 2, cells, 5);
  return (x, y) => shape.fractal(x + cells * 0.06 * wx.fractal(x, y, 3), y + cells * 0.06 * wy.fractal(x, y, 3), 4);
}
/** gocamo branchField: crest lines of a warped field, broken into separate twigs. */
function branchField(seed: number, cells: number): Field {
  const ridge = tileNoise(seed, cells, 3), gate = tileNoise(seed + 1, cells, 5), wx = tileNoise(seed + 2, cells, 6), wy = tileNoise(seed + 3, cells, 6);
  return (x, y) => {
    const px = x + cells * 0.05 * wx.fractal(x, y, 3), py = y + cells * 0.05 * wy.fractal(x, y, 3);
    return 1 - Math.abs(ridge.fractal(px, py, 2)) * 2.6 + 1.5 * gate.fractal(px, py, 3);
  };
}
/** gocamo slabField: blocks split into wide, tall or quartered slabs, so every contour is straight. */
function slabField(seed: number, cells: number): Field {
  const block = 12, shape = tileNoise(seed, cells, 4), split = new Noise(seed + 1), level = new Noise(seed + 2);
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), bx = Math.floor(ix / block), by = Math.floor(iy / block);
    const kind = split.value(bx, by);
    const [w, h] = kind < 0.32 ? [block, 4] : kind < 0.64 ? [4, block] : kind < 0.9 ? [6, 6] : [3, 3];
    const tx = Math.floor(ix / w), ty = Math.floor(iy / h), cx = tx * w + w / 2, cy = ty * h + h / 2;
    return shape.fractal(cx, cy, 2) + 0.35 * (level.value(tx + bx * 977, ty + by * 977) - 0.5);
  };
}

export type CamoKind = 'digital' | 'woodland' | 'blocks';
/**
 * Paint a camouflage tile: `cells` x `cells` palette cells, colours[0] the background, `shares` the fraction each
 * colour covers (gocamo canvas.go: topmost layer first, each claims its share of what is still unpainted).
 * Returns palette indices per cell.
 */
export function camoCells(kind: CamoKind, cells: number, shares: number[], seed: number): Int8Array {
  const n = shares.length, out = new Int8Array(cells * cells).fill(-1);
  let remaining = shares.reduce((a, b) => a + b, 0);
  for (let li = n - 1; li >= 1; li--) {
    const field = kind === 'digital' ? digitalField(seed + li * 101, cells) : kind === 'blocks' ? slabField(seed + li * 101, cells)
      : li === n - 1 ? branchField(seed + li * 101, cells) : lobeField(seed + li * 101, cells);
    const vals = new Float32Array(cells * cells);
    for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) vals[y * cells + x] = field(x, y);
    // threshold: the value exceeded by this layer's share of the unpainted cells
    const free: number[] = []; for (let i = 0; i < vals.length; i++) if (out[i] < 0) free.push(vals[i]);
    free.sort((a, b) => a - b);
    const count = Math.round((shares[li] / remaining) * free.length);
    if (count > 0) { const th = free[free.length - Math.min(count, free.length)]; for (let i = 0; i < vals.length; i++) if (out[i] < 0 && vals[i] >= th) out[i] = li; }
    remaining -= shares[li];
  }
  for (let i = 0; i < out.length; i++) if (out[i] < 0) out[i] = 0;
  return out;
}

/** Draw a camouflage tile onto a canvas context of size S (cells scaled up, crisp edges for the digital kinds). */
export function drawCamo(g: CanvasRenderingContext2D, S: number, kind: CamoKind, colors: string[], shares: number[], seed: number) {
  const cells = kind === 'woodland' ? 128 : 96, c = camoCells(kind, cells, shares, seed), px = S / cells;
  for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) {
    g.fillStyle = colors[c[y * cells + x]];
    g.fillRect(Math.floor(x * px), Math.floor(y * px), Math.ceil(px) + (kind === 'woodland' ? 1 : 0), Math.ceil(px) + (kind === 'woodland' ? 1 : 0));
  }
}
