// Seeded random numbers. One match seed derives independent streams per system (AI, spread, damage...),
// so one system drawing an extra number never shifts the numbers another system sees.

/** 32-bit string/number hash (FNV-1a), used to derive stream seeds. */
export function hash32(s: string, seed = 0x811c9dc5): number {
  let h = seed >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

export class Rng {
  private s: number;
  constructor(seed: number) { this.s = (seed >>> 0) || 1; }
  /** mulberry32 (the same generator as V165's RNG), uniform in [0, 1). */
  next(): number {
    let t = (this.s = (this.s + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  /** integer in [a, b] inclusive */
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)); }
  chance(p: number) { return this.next() < p; }
  pick<T>(arr: readonly T[]): T { return arr[Math.floor(this.next() * arr.length) % arr.length]; }
  /** symmetric in [-1, 1) */
  sym() { return this.next() * 2 - 1; }
  /** independent child stream named `label` */
  fork(label: string): Rng { return new Rng(hash32(label, this.s ^ 0x9e3779b9)); }
  get state() { return this.s >>> 0; }
  set state(v: number) { this.s = v | 0; }
}

/** Named streams from one match seed. */
export class RngStreams {
  private map = new Map<string, Rng>();
  readonly seed: number;
  constructor(seed: number) { this.seed = seed; }
  get(name: string): Rng {
    let r = this.map.get(name);
    if (!r) { r = new Rng(hash32(name, this.seed >>> 0)); this.map.set(name, r); }
    return r;
  }
  /** every stream's state, for the match hash */
  states(): number[] { return [...this.map.keys()].sort().map((k) => this.map.get(k)!.state); }
}
