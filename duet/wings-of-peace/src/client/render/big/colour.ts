// Aerial colour tiles as textures: background download, a few uploads a frame, least recently used dropped first.
import * as THREE from 'three';
import { COLOUR_MAX, ROOT_HALF } from '../../../shared/big/format';
import type { BigStore } from '../../../shared/big/store';

export interface ColourTile { L: number; x: number; z: number; tex: THREE.Texture | null; image: ImageBitmap | null; state: 'wait' | 'load' | 'image' | 'ready' | 'none'; used: number; d: number; fails: number; at: number }

export class ColourCache {
  private tiles = new Map<string, ColourTile>();
  private running = 0;
  private frame = 0;
  private abort = new AbortController();
  stats = { bytes: 0, ready: 0, errors: 0 };
  constructor(private store: BigStore, private base: string, private renderer: THREE.WebGLRenderer | null, private opts: { capacity: number; size: number; maxLevel: number; parallel: number }) {}

  get maxLevel() { return this.opts.maxLevel; }

  /** Deepest level that has a tile over a square of the given level and index (its own, or an ancestor's). */
  private deepest(L: number, x: number, z: number): [number, number, number] {
    while (L > 0 && !this.store.exists('c' + L, x, z)) { L--; x >>= 1; z >>= 1; }
    return [L, x, z];
  }

  /** Best texture there is now for a square, asking for the best one that exists. */
  want(L: number, x: number, z: number, d: number): ColourTile | null {
    [L, x, z] = this.deepest(L, x, z);
    let best: ColourTile | null = null;
    for (let first = true; ; first = false) {
      const k = L + '/' + x + '/' + z;
      let t = this.tiles.get(k);
      if (!t && (first || L <= 2)) this.tiles.set(k, (t = { L, x, z, tex: null, image: null, state: 'wait', used: this.frame, d, fails: 0, at: 0 }));
      if (t) {
        if (t.used !== this.frame) t.d = d;
        t.used = this.frame; t.d = Math.min(t.d, d);
        if (t.tex) { best = t; break; }
      }
      if (L === 0) break;
      L--; x >>= 1; z >>= 1;
    }
    return best;
  }

  /** Every frame: start downloads, turn at most `uploads` images into textures, drop old ones. */
  update(uploads = 1) {
    this.frame++;
    const wait: ColourTile[] = [], images: ColourTile[] = []; let ready = 0;
    const now = performance.now();
    for (const t of this.tiles.values()) {
      if (t.state === 'wait') { if (this.frame - t.used > 30) this.tiles.delete(t.L + '/' + t.x + '/' + t.z); else if (now > t.at) wait.push(t); }
      else if (t.state === 'image') images.push(t); else if (t.state === 'ready') ready++;
    }
    images.sort((a, b) => a.d - b.d);
    for (const t of images.slice(0, uploads)) {
      const tex = new THREE.Texture(t.image as unknown as HTMLImageElement);
      tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.anisotropy = 8; tex.needsUpdate = true;
      this.renderer?.initTexture(tex);
      t.tex = tex; t.state = 'ready'; ready++;
      // the picture now lives on the graphics card
      t.image?.close(); t.image = null;
    }
    this.stats.ready = ready;
    if (this.running < this.opts.parallel && wait.length) {
      wait.sort((a, b) => (a.L <= 1 ? -1e9 : a.d) - (b.L <= 1 ? -1e9 : b.d));
      for (const t of wait.slice(0, this.opts.parallel - this.running)) this.load(t);
    }
    if (ready > this.opts.capacity) {
      const old = [...this.tiles.values()].filter((t) => t.state === 'ready' && t.L > 2 && this.frame - t.used > 60).sort((a, b) => a.used - b.used);
      for (const t of old.slice(0, ready - this.opts.capacity)) { t.tex?.dispose(); this.tiles.delete(t.L + '/' + t.x + '/' + t.z); }
    }
  }

  private async load(t: ColourTile) {
    t.state = 'load'; this.running++;
    try {
      const r = await fetch(`${this.base}/c/${t.L}/${t.x}/${t.z}.webp`, { signal: this.abort.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const b = await r.blob(); this.stats.bytes += b.size;
      const o: ImageBitmapOptions = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
      if (this.opts.size < 1024) { o.resizeWidth = o.resizeHeight = this.opts.size; o.resizeQuality = 'medium'; }
      const image = await createImageBitmap(b, o);
      if (this.abort.signal.aborted) { image.close(); return; }
      t.image = image; t.state = 'image';
    } catch (e) {
      if (this.abort.signal.aborted) return;
      this.stats.errors++; t.fails++;
      t.state = 'wait'; t.at = performance.now() + Math.min(30000, 500 * 2 ** t.fails);
    } finally { this.running--; }
  }

  dispose() { this.abort.abort(); for (const t of this.tiles.values()) { t.tex?.dispose(); t.image?.close(); } this.tiles.clear(); }

  /** offset x, offset z and scale of a square inside a tile's texture */
  static window(t: ColourTile, L: number, x: number, z: number, out: THREE.Vector3) {
    const s = 1 / 2 ** (L - t.L);
    return out.set((x - (t.x << (L - t.L))) * s, (z - (t.z << (L - t.L))) * s, s);
  }
}
export const colourSize = (L: number) => (ROOT_HALF * 2) / 2 ** L;
export { COLOUR_MAX };
