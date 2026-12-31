// Map pictures for the HUD on the streamed map, cut from the same aerial tiles the ground uses.
import { ROOT_HALF } from '../../shared/big/format';
import type { BigWorld } from '../../shared/big/bigworld';
import { bigMapBase } from './load';

export class MiniTiles {
  private img = new Map<string, HTMLImageElement>();
  private base: string;
  constructor(private w: BigWorld) { this.base = bigMapBase(w.def.tiles!); }
  private get(L: number, x: number, z: number): HTMLImageElement | null {
    if (!this.w.store.exists('c' + L, x, z)) return null;
    const k = L + '/' + x + '/' + z; let i = this.img.get(k);
    if (!i) {
      i = new Image(); i.decoding = 'async'; i.src = `${this.base}/c/${k}.webp`; this.img.set(k, i);
      if (this.img.size > 24) this.img.delete(this.img.keys().next().value!);
    } else { this.img.delete(k); this.img.set(k, i); }
    return i.complete && i.naturalWidth ? i : null;
  }
  /** Draw the square with corner (ox, oz) and side `span` metres into the whole canvas. */
  draw(c: CanvasRenderingContext2D, ox: number, oz: number, span: number, S: number) {
    c.fillStyle = '#16384c'; c.fillRect(0, 0, S, S);
    const L = Math.max(0, Math.min(7, Math.floor(Math.log2((ROOT_HALF * 2) / span)))), k = S / span;
    for (const l of L > 1 ? [L - 1, L] : [L]) {
      const size = (ROOT_HALF * 2) / 2 ** l;
      for (let z = Math.floor((oz + ROOT_HALF) / size); z <= Math.floor((oz + span + ROOT_HALF) / size); z++) for (let x = Math.floor((ox + ROOT_HALF) / size); x <= Math.floor((ox + span + ROOT_HALF) / size); x++) {
        const i = this.get(l, x, z);
        if (i) c.drawImage(i, (x * size - ROOT_HALF - ox) * k, (z * size - ROOT_HALF - oz) * k, size * k + 0.5, size * k + 0.5);
      }
    }
  }
}
