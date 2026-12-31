// Browser side of the streamed map: finds the tiles, unpacks them off the main thread and prepares a map before a match.
import { BigStore, TileSource } from '../../shared/big/store';
import { BASE_N, BigManifest, decodeHeights, openTile } from '../../shared/big/format';
import { FRONT, installStore, storeOf } from '../../shared/big/bigworld';
import { settings } from '../settings';

/** Folder of a tile set: `?maps=` or window.SH_MAPS for a separate file host, else maps/ next to the page. */
export function bigMapBase(id: string) {
  const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('maps');
  const own = (globalThis as { SH_MAPS?: string }).SH_MAPS;
  // only plain web addresses: this comes from the page's own address line
  const root = q && /^https?:\/\/[^\s"'<>]+$/.test(q) ? q : own ?? 'maps';
  return root.replace(/\/+$/, '') + '/' + id;
}

/** Inflate a raw deflate stream with the browser's own decoder. */
export async function inflate(body: Uint8Array, size: number): Promise<Uint8Array> {
  const s = new Blob([body as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw')), r = s.getReader(), out = new Uint8Array(size);
  let o = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; if (o + value.length > size) throw new Error('tile too long'); out.set(value, o); o += value.length; }
  if (o !== size) throw new Error('tile cut short');
  return out;
}

export class HttpSource implements TileSource {
  constructor(private base: string) {}
  async load(path: string) {
    const r = await fetch(this.base + '/' + path);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const { body, raw } = openTile(new Uint8Array(await r.arrayBuffer()));
    return inflate(body, raw);
  }
}

const probes = new Map<string, Promise<BigManifest | null>>();
/** The manifest of a tile set, or null when the page's host does not have it (the offline single file never has). */
export function probeBigMap(id: string): Promise<BigManifest | null> {
  let p = probes.get(id);
  if (!p) probes.set(id, (p = (async () => {
    if (typeof DecompressionStream === 'undefined' || (location.protocol === 'file:' && !/^https?:/.test(bigMapBase(id)))) return null;
    try {
      const r = await fetch(bigMapBase(id) + '/manifest.json');
      if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return null;
      const m = await r.json() as BigManifest;
      return m.version === 1 && m.id === id ? m : null;
    } catch { return null; }
  })()));
  return p;
}

/** The ground a match starts on: both sides' vehicle parks, their first airfields and the land objectives. */
const startPoints = (m: BigManifest) => [
  ...FRONT.spawn.map((s) => ({ x: s.ground[0], z: s.ground[1] })),
  ...FRONT.captures.filter((c) => c.kind === 'land').map((c) => ({ x: c.x, z: c.z })),
  ...[0, 1].flatMap((t) => m.airfields.filter((a) => a.team === t).slice(0, 1)).map((a) => ({ x: a.x, z: a.z })),
];

/** Load what a match on the map cannot start without: the manifest, the coarse grid, and the ground at the start. */
export async function prepareBigMap(id: string, progress?: (f: number) => void): Promise<BigStore> {
  let s = storeOf(id);
  if (!s) {
    const m = await probeBigMap(id);
    if (!m) { probes.delete(id); throw new Error('map data not found'); }
    const src = new HttpSource(bigMapBase(id)), base = decodeHeights(await src.load('base.bin'), 0, BASE_N + 1, BASE_N + 1);
    const q = settings.gfx.effects;
    s = new BigStore(m, base, src, q === 'low' ? 20 : q === 'medium' ? 36 : 56, q === 'low' ? 4 : 8);
    installStore(id, s);
  }
  progress?.(0.3);
  // the start areas at full detail, for as long as a slow connection reasonably takes
  const pts = startPoints(s.manifest).map((p) => ({ ...p, r: 700 })), t0 = performance.now();
  for (;;) {
    s.focus(pts);
    const n = pts.filter((p) => s!.ready(p.x, p.z)).length;
    progress?.(0.3 + 0.7 * n / Math.max(1, pts.length));
    if (n === pts.length || performance.now() - t0 > 25000) break;
    await new Promise((r) => setTimeout(r, 120));
  }
  return s;
}
