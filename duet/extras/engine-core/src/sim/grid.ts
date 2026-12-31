// Uniform spatial hash over the horizontal plane, rebuilt once per tick, for broad-phase queries (shells,
// missiles, splash, detection). Results come back in entity-id order so the simulation stays deterministic.
import type { Entity } from './entity.ts';

export const CELL = 256;
const key = (cx: number, cz: number) => (cx + 4096) * 8192 + (cz + 4096);

export class SpatialGrid {
  private cells = new Map<number, Entity[]>();
  private stamp = new Map<number, number>();
  private q = 0;
  /** largest entity radius in the grid (query padding) */
  maxR = 0;
  rebuild(list: readonly Entity[]) {
    for (const a of this.cells.values()) a.length = 0;
    this.maxR = 0;
    for (const e of list) {
      if (!e.alive) continue;
      const k = key(Math.floor(e.body.p.x / CELL), Math.floor(e.body.p.z / CELL));
      let a = this.cells.get(k); if (!a) this.cells.set(k, (a = []));
      a.push(e);
      const r = e.def.size * 0.62 + 3;
      if (r > this.maxR) this.maxR = r;
    }
  }
  /** live entities whose position lies within the box (x0..x1, z0..z1) grown by pad, in id order */
  box(x0: number, z0: number, x1: number, z1: number, pad: number, out: Entity[] = []): Entity[] {
    out.length = 0;
    const qid = ++this.q;
    const cx0 = Math.floor((Math.min(x0, x1) - pad) / CELL), cx1 = Math.floor((Math.max(x0, x1) + pad) / CELL);
    const cz0 = Math.floor((Math.min(z0, z1) - pad) / CELL), cz1 = Math.floor((Math.max(z0, z1) + pad) / CELL);
    if ((cx1 - cx0 + 1) * (cz1 - cz0 + 1) > 4096) return out; // absurd query: caller falls back
    for (let cx = cx0; cx <= cx1; cx++) for (let cz = cz0; cz <= cz1; cz++) {
      const a = this.cells.get(key(cx, cz));
      if (!a) continue;
      for (const e of a) { if (this.stamp.get(e.id) === qid) continue; this.stamp.set(e.id, qid); out.push(e); }
    }
    if (out.length > 1) out.sort((a, b) => a.id - b.id);
    return out;
  }
  /** candidates for a segment test */
  seg(ax: number, az: number, bx: number, bz: number, pad: number, out?: Entity[]) { return this.box(ax, az, bx, bz, pad + this.maxR, out); }
  near(x: number, z: number, r: number, out?: Entity[]) { return this.box(x, z, x, z, r + this.maxR, out); }
}
