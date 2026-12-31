// Incremental FNV-1a over numbers (exact float bits), for determinism checks of the whole match state.
const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);

export class Hasher {
  h = 0x811c9dc5;
  num(v: number): this {
    f64[0] = v === 0 ? 0 : v; // fold -0 into 0
    this.word(u32[0]); this.word(u32[1]);
    return this;
  }
  int(v: number): this { return this.word(v | 0); }
  bool(b: boolean): this { return this.word(b ? 1 : 0); }
  str(s: string): this { for (let i = 0; i < s.length; i++) this.word(s.charCodeAt(i)); return this.word(0xffff); }
  private word(w: number): this {
    let h = this.h;
    h ^= w & 0xff; h = Math.imul(h, 0x01000193);
    h ^= (w >>> 8) & 0xff; h = Math.imul(h, 0x01000193);
    h ^= (w >>> 16) & 0xff; h = Math.imul(h, 0x01000193);
    h ^= (w >>> 24) & 0xff; h = Math.imul(h, 0x01000193);
    this.h = h;
    return this;
  }
  get value() { return this.h >>> 0; }
}
