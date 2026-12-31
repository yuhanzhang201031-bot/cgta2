// The streamed map's data in memory: which tiles exist, which are loaded, and height, surface and building lookups.
// A browser loads tiles in the background and answers from the next coarser level until they arrive; a server reads
// them from disk the moment they are asked for, so its answers are always the full-detail ones.
import type { Bridge, Building, BuildingType } from '../world';
import { BASE_CELL, BASE_N, BIG_HALF, BUILDING_TYPES, BigManifest, CANOPY_N, LAND_CELL, LAND_N, LAND_SIDE, LAND_SIZE, LandData, MID, MidLevel, ROOT_HALF, SURF_N, TileSet, decodeHeights, decodeLand } from './format';

/** Unpacked tile bodies by path. `sync` is there only where files can be read on the spot (the server). */
export interface TileSource { load(path: string): Promise<Uint8Array>; sync?(path: string): Uint8Array }

export interface LandTile {
  x: number; z: number; x0: number; z0: number; data: LandData; used: number;
  /** buildings whose centre lies in the tile come first */
  buildings: Building[]; own: number; cells: Map<number, Building[]>; bridges: Bridge[];
}
interface MidTile { h: Int16Array; used: number }

/** Height on a triangulated grid, split the way the terrain mesh and the small maps split a cell. */
function tri(h: Int16Array, W: number, gx: number, gz: number) {
  const ix = Math.min(W - 2, Math.floor(gx)), iz = Math.min(W - 2, Math.floor(gz)), fx = gx - ix, fz = gz - iz, i = iz * W + ix;
  const a = h[i], b = h[i + 1], c = h[i + W], d = h[i + W + 1];
  return (fx > fz ? a + fx * (b - a) + fz * (d - b) : a + fz * (c - a) + fx * (d - c)) * 0.1;
}

export class BigStore {
  land = new Map<number, LandTile>();
  private mid: Record<MidLevel, Map<number, MidTile>> = { h5: new Map(), h6: new Map() };
  private has: Record<string, TileSet> = {};
  private busy = new Set<string>();
  private failed = new Map<string, { n: number; at: number }>();
  private queue: { path: string; d: number; go: () => Promise<void> }[] = [];
  private clock = 0;
  /** called after a full-detail tile has arrived or is about to be dropped (the renderer builds and frees its scenery) */
  onLand = new Set<(t: LandTile, loaded: boolean) => void>();
  stats = { loaded: 0, dropped: 0, errors: 0, bytes: 0 };

  constructor(public manifest: BigManifest, public base: Int16Array, public source: TileSource, public capacity = 48, private parallel = 6) {
    for (const [k, v] of Object.entries(manifest.has)) this.has[k] = new TileSet(v.side, v.bits);
  }

  exists(layer: string, x: number, z: number) { return this.has[layer]?.has(x, z) ?? false; }

  // ------------------------------------------------------------------------------------------- loading
  private wantTile(path: string, d: number, put: (raw: Uint8Array) => void) {
    if (this.busy.has(path)) return;
    const f = this.failed.get(path);
    if (f && this.now() < f.at) return;
    this.busy.add(path);
    this.queue.push({ path, d, go: async () => {
      try { const raw = await this.source.load(path); this.stats.bytes += raw.byteLength; put(raw); this.failed.delete(path); }
      catch (e) {
        // a lost connection or a missing file: try again later, and keep answering from the coarser level meanwhile
        this.stats.errors++;
        const n = (this.failed.get(path)?.n ?? 0) + 1;
        this.failed.set(path, { n, at: this.now() + Math.min(30, 2 ** n / 4) });
        if (n === 1) console.warn('map tile', path, (e as Error)?.message);
      }
    } });
  }
  /** seconds; the checks put a simulated clock here */
  now = () => Date.now() / 1000;
  private running = 0;
  private pump() {
    if (!this.queue.length) return;
    this.queue.sort((a, b) => a.d - b.d);
    while (this.running < this.parallel && this.queue.length) {
      const q = this.queue.shift()!; this.running++;
      q.go().finally(() => { this.busy.delete(q.path); this.running--; this.pump(); });
    }
  }

  private putLand(x: number, z: number, raw: Uint8Array): LandTile {
    const k = z * LAND_SIDE + x, old = this.land.get(k);
    if (old) return old;
    const data = decodeLand(raw), x0 = x * LAND_SIZE - ROOT_HALF, z0 = z * LAND_SIZE - ROOT_HALF;
    const t: LandTile = { x, z, x0, z0, data, used: ++this.clock, buildings: [], own: 0, cells: new Map(), bridges: [] };
    for (const dup of [0, 1]) {
      for (let i = 0; i < data.nB; i++) {
        if (data.bd[i] !== dup) continue;
        const f = data.bf, o = i * 7, rot = f[o + 6];
        const b: Building = { x: x0 + f[o], z: z0 + f[o + 1], y: f[o + 2], w: f[o + 3], d: f[o + 4], h: f[o + 5], rot, type: BUILDING_TYPES[data.bt[i]] as BuildingType, color: data.bc[i], cos: Math.cos(rot), sin: Math.sin(rot) };
        t.buildings.push(b);
        const r = Math.hypot(b.w, b.d) / 2;
        for (let gx = Math.floor((b.x - r) / 100); gx <= Math.floor((b.x + r) / 100); gx++) for (let gz = Math.floor((b.z - r) / 100); gz <= Math.floor((b.z + r) / 100); gz++) {
          const c = gx * 10007 + gz; let a = t.cells.get(c); if (!a) t.cells.set(c, (a = [])); a.push(b);
        }
      }
      if (!dup) t.own = t.buildings.length;
    }
    const g = data.bridges;
    for (let i = 0; i < g.length; i += 7) t.bridges.push({ x1: x0 + g[i], z1: z0 + g[i + 1], x2: x0 + g[i + 2], z2: z0 + g[i + 3], y1: g[i + 4], y2: g[i + 5], width: g[i + 6] });
    this.land.set(k, t); this.stats.loaded++;
    for (const f of this.onLand) f(t, true);
    return t;
  }

  /** Keep the full-detail ground within r of each point loaded, nearest first, and drop what has not been used lately. */
  focus(points: { x: number; z: number; r: number }[]) {
    const stamp = ++this.clock;
    // a request still waiting may be for ground nobody is near any more
    for (const q of this.queue) this.busy.delete(q.path);
    this.queue.length = 0;
    for (const p of points) {
      this.around(p, LAND_SIZE, LAND_SIDE, (x, z, d) => {
        if (!this.exists('land', x, z)) return;
        const t = this.land.get(z * LAND_SIDE + x);
        if (t) t.used = stamp; else this.wantTile(`land/${x}_${z}.bin`, d, (raw) => this.putLand(x, z, raw));
      });
      for (const l of ['h6', 'h5'] as const) this.around({ ...p, r: p.r * (l === 'h6' ? 2 : 4) }, MID[l].size, MID[l].side, (x, z, d) => { this.wantMid(l, x, z, d + 500, stamp); });
    }
    this.pump();
    this.trim(stamp);
  }
  private around(p: { x: number; z: number; r: number }, size: number, side: number, f: (x: number, z: number, d: number) => void) {
    const c = (v: number) => Math.floor((v + ROOT_HALF) / size);
    for (let z = Math.max(0, c(p.z - p.r)); z <= Math.min(side - 1, c(p.z + p.r)); z++) for (let x = Math.max(0, c(p.x - p.r)); x <= Math.min(side - 1, c(p.x + p.r)); x++) {
      const cx = (x + 0.5) * size - ROOT_HALF, cz = (z + 0.5) * size - ROOT_HALF;
      f(x, z, Math.hypot(Math.max(0, Math.abs(p.x - cx) - size / 2), Math.max(0, Math.abs(p.z - cz) - size / 2)));
    }
  }
  private wantMid(l: MidLevel, x: number, z: number, d: number, stamp = ++this.clock): MidTile | undefined {
    if (!this.exists(l, x, z)) return undefined;
    const k = z * MID[l].side + x, t = this.mid[l].get(k);
    if (t) { t.used = stamp; return t; }
    this.wantTile(`${l}/${x}_${z}.bin`, d, (raw) => { this.mid[l].set(k, { h: decodeHeights(raw, 0, 257, 257), used: this.clock }); });
    return undefined;
  }
  /** Ask for a coarse tile for drawing; undefined until it is there. */
  midTile(l: MidLevel, x: number, z: number, d: number): Int16Array | undefined { return this.wantMid(l, x, z, d)?.h; }
  /** Start requests queued by midTile/landTile outside focus(). */
  flush() { this.pump(); }
  landTile(x: number, z: number, d = -1): LandTile | undefined {
    const t = this.land.get(z * LAND_SIDE + x);
    if (t) { t.used = this.clock; return t; }
    if (d >= 0 && this.exists('land', x, z)) this.wantTile(`land/${x}_${z}.bin`, d, (raw) => this.putLand(x, z, raw));
    return undefined;
  }

  private trim(stamp: number) {
    const cut = (m: Map<number, { used: number }>, cap: number, drop?: (t: any) => void) => {
      if (m.size <= cap) return;
      const old = [...m].filter(([, t]) => t.used < stamp).sort((a, b) => a[1].used - b[1].used);
      for (const [k, t] of old.slice(0, m.size - cap)) { drop?.(t); m.delete(k); }
    };
    cut(this.land, this.capacity, (t: LandTile) => { this.stats.dropped++; for (const f of this.onLand) f(t, false); });
    cut(this.mid.h6, this.capacity * 2); cut(this.mid.h5, this.capacity * 2);
  }

  // ------------------------------------------------------------------------------------------- server: near ground first
  /**
   * Server only (where tiles can be read on the spot). Full-detail tiles that units stand on or are about to reach,
   * set by keepNear(). With it set, a question about ground outside it, such as a long sight line or an AI looking
   * far ahead, is answered from the coarse levels and that tile is read in the background, instead of reading and
   * unpacking about 1.5 MB from disk in the middle of a step. Null (never called): every tile is read on the spot.
   */
  private hot: Set<number> | null = null;
  private midReads = 0;
  /** coarse tiles a server may still read on the spot in one step; past that the base grid answers */
  midBudget = 4;
  /** counts since the match began: tiles read on the spot near units, coarse tiles read on the spot, questions answered coarse, background reads queued */
  farStats = { nearReads: 0, midReads: 0, coarse: 0, queued: 0, hot: 0 };
  /**
   * `need`: ground that units stand on now; only these tiles may still be read on the spot. `want`: ground they are
   * about to reach; read in the background (focus) so it is there when they arrive. Old tiles are dropped.
   */
  keepNear(need: { x: number; z: number; r: number }[], want: { x: number; z: number; r: number }[] = []) {
    const hot = new Set<number>();
    for (const p of need) this.around(p, LAND_SIZE, LAND_SIDE, (x, z) => { if (this.exists('land', x, z)) hot.add(z * LAND_SIDE + x); });
    this.hot = hot; this.farStats.hot = hot.size;
    // never drop what is needed now or about to be
    let all = hot.size; for (const p of want) this.around(p, LAND_SIZE, LAND_SIDE, (x, z) => { if (this.exists('land', x, z) && !hot.has(z * LAND_SIDE + x)) all++; });
    if (all + 8 > this.capacity) this.capacity = all + 8;
    this.focus([...need, ...want]);
  }
  /** start of a server step */
  stepStart() { this.midReads = 0; }

  /** Is the full-detail ground at a point ready (or known to be open sea)? */
  ready(x: number, z: number) {
    const tx = Math.floor((x + ROOT_HALF) / LAND_SIZE), tz = Math.floor((z + ROOT_HALF) / LAND_SIZE);
    return !this.exists('land', tx, tz) || this.land.has(tz * LAND_SIDE + tx);
  }

  // ------------------------------------------------------------------------------------------- lookups
  private last: LandTile | null = null;
  /** The full-detail tile under a point, if loaded; a server loads it here and now. */
  tileAt(x: number, z: number): LandTile | undefined {
    const l = this.last;
    if (l && x >= l.x0 && z >= l.z0 && x < l.x0 + LAND_SIZE && z < l.z0 + LAND_SIZE && this.land.get(l.z * LAND_SIDE + l.x) === l) return l;
    const tx = Math.floor((x + ROOT_HALF) / LAND_SIZE), tz = Math.floor((z + ROOT_HALF) / LAND_SIZE);
    let t = this.land.get(tz * LAND_SIDE + tx);
    if (!t && this.source.sync && this.exists('land', tx, tz)) {
      const k = tz * LAND_SIDE + tx;
      if (!this.hot || this.hot.has(k)) {
        t = this.putLand(tx, tz, this.source.sync(`land/${tx}_${tz}.bin`));
        this.trim(this.clock);
        if (this.hot) this.farStats.nearReads++;
      } else {
        // ground no unit is near: answer from the coarse levels and fetch the tile in the background (keepNear)
        this.farStats.coarse++;
        if (!this.busy.has(`land/${tx}_${tz}.bin`)) { this.farStats.queued++; this.wantTile(`land/${tx}_${tz}.bin`, 1e6, (raw) => this.putLand(tx, tz, raw)); this.pump(); }
      }
    }
    if (t) { t.used = this.clock; this.last = t; }
    return t;
  }

  height(x: number, z: number): number {
    const t = this.tileAt(x, z);
    if (t) return tri(t.data.h, LAND_N + 1, (x - t.x0) / LAND_CELL, (z - t.z0) / LAND_CELL);
    if (Math.abs(x) >= ROOT_HALF || Math.abs(z) >= ROOT_HALF) return -60;
    for (const l of ['h6', 'h5'] as const) {
      const { size, n, side } = MID[l], tx = Math.floor((x + ROOT_HALF) / size), tz = Math.floor((z + ROOT_HALF) / size), k = tz * side + tx;
      let m = this.mid[l].get(k);
      if (!m && this.source.sync && this.exists(l, tx, tz)) {
        if (!this.hot || this.midReads < this.midBudget) { this.midReads++; if (this.hot) this.farStats.midReads++; m = { h: decodeHeights(this.source.sync(`${l}/${tx}_${tz}.bin`), 0, n + 1, n + 1), used: this.clock }; this.mid[l].set(k, m); }
        else this.wantMid(l, tx, tz, 1e6);
      }
      if (m) { m.used = this.clock; return tri(m.h, n + 1, (x + ROOT_HALF - tx * size) / size * n, (z + ROOT_HALF - tz * size) / size * n); }
    }
    return tri(this.base, BASE_N + 1, (x + ROOT_HALF) / BASE_CELL, (z + ROOT_HALF) / BASE_CELL);
  }

  surface(x: number, z: number): number {
    const t = this.tileAt(x, z);
    if (!t) return this.height(x, z) < 0 ? 9 : 0;
    const c = LAND_SIZE / SURF_N;
    return t.data.surf[Math.min(SURF_N - 1, Math.floor((z - t.z0) / c)) * SURF_N + Math.min(SURF_N - 1, Math.floor((x - t.x0) / c))];
  }

  /** Height of the tree cover, metres (0 where there is none). */
  canopy(x: number, z: number): number {
    const t = this.tileAt(x, z);
    if (!t) return 0;
    const c = LAND_SIZE / CANOPY_N;
    return t.data.canopy[Math.min(CANOPY_N - 1, Math.floor((z - t.z0) / c)) * CANOPY_N + Math.min(CANOPY_N - 1, Math.floor((x - t.x0) / c))] / 2;
  }

  cell(gx: number, gz: number): Building[] | undefined { return this.tileAt(gx * 100 + 50, gz * 100 + 50)?.cells.get(gx * 10007 + gz); }

  /** true inside the playable square */
  static inside(x: number, z: number) { return Math.abs(x) < BIG_HALF && Math.abs(z) < BIG_HALF; }
}
