// Deterministic seeded random numbers and gradient noise shared by client and server.

export class RNG {
  private s: number;
  constructor(seed: number) { this.s = (seed >>> 0) || 1; }
  next(): number {
    // mulberry32
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)); }
  pick<T>(arr: readonly T[]): T { return arr[Math.floor(this.next() * arr.length) % arr.length]; }
  chance(p: number) { return this.next() < p; }
}

export class Noise2D {
  private perm = new Uint8Array(512);
  private grad: Float32Array;
  constructor(seed: number) {
    const r = new RNG(seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(r.next() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
    this.grad = new Float32Array(512);
    for (let i = 0; i < 256; i++) { const a = r.next() * Math.PI * 2; this.grad[i * 2] = Math.cos(a); this.grad[i * 2 + 1] = Math.sin(a); }
  }
  /** Gradient noise in roughly [-1,1]. */
  noise(x: number, y: number): number {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const X = xi & 255, Y = yi & 255;
    const p = this.perm, g = this.grad;
    const aa = p[p[X] + Y] << 1, ab = p[p[X] + Y + 1] << 1, ba = p[p[X + 1] + Y] << 1, bb = p[p[X + 1] + Y + 1] << 1;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const daa = g[aa] * xf + g[aa + 1] * yf;
    const dba = g[ba] * (xf - 1) + g[ba + 1] * yf;
    const dab = g[ab] * xf + g[ab + 1] * (yf - 1);
    const dbb = g[bb] * (xf - 1) + g[bb + 1] * (yf - 1);
    const x1 = daa + u * (dba - daa);
    const x2 = dab + u * (dbb - dab);
    return (x1 + v * (x2 - x1)) * 1.41;
  }
  fbm(x: number, y: number, oct = 5, lac = 2, gain = 0.5): number {
    let a = 1, f = 1, s = 0, n = 0;
    for (let i = 0; i < oct; i++) { s += a * this.noise(x * f, y * f); n += a; a *= gain; f *= lac; }
    return s / n;
  }
  ridged(x: number, y: number, oct = 5): number {
    let a = 1, f = 1, s = 0, n = 0;
    for (let i = 0; i < oct; i++) { const v = 1 - Math.abs(this.noise(x * f, y * f)); s += a * v * v; n += a; a *= 0.5; f *= 2.02; }
    return s / n;
  }
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrapAngle = (a: number) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
export const approach = (cur: number, target: number, maxDelta: number) => cur < target ? Math.min(cur + maxDelta, target) : Math.max(cur - maxDelta, target);
export const approachAngle = (cur: number, target: number, maxDelta: number) => { const d = wrapAngle(target - cur); return wrapAngle(cur + clamp(d, -maxDelta, maxDelta)); };
