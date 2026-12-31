import {overPacificTop,pacificSceneTop} from './floatingScenery';
// World data: heightfield terrain, roads, structures and gameplay markers.
// Generated deterministically from a map definition so client and server agree exactly.
import { sampleTile, type ReliefTile } from './relief';
import { Noise2D, RNG, clamp, lerp, smoothstep } from './noise';

export const WORLD_SIZE = 10240;
export const HALF = WORLD_SIZE / 2;
/**
 * Air capture: zones are taken by flying low through them. A jet's tightest turn at combat speed is over a kilometre
 * across, so each zone is widened to at least this radius (the closest pair of zones on any map is 1.57 km apart),
 * and only aircraft below AIR_ZONE_CEILING metres above the ground count.
 */
export const AIR_ZONE_MIN_R = 700;
export const AIR_ZONE_CEILING = 600;
/** Zone radius as played: widened in air capture matches. */
export const zoneRadius = (r: number, air: boolean) => (air ? Math.max(r, AIR_ZONE_MIN_R) : r);
export const GRID = 512;
export const CELL = WORLD_SIZE / GRID;
export const SEA_LEVEL = 0;

export enum Surf { Grass = 0, Sand = 1, Rock = 2, Snow = 3, Road = 4, Urban = 5, Runway = 6, Forest = 7, Dirt = 8, Seabed = 9 }

export type BuildingType =
  | 'house' | 'apartment' | 'tower' | 'skyscraper' | 'warehouse' | 'hangar' | 'control' | 'factory'
  | 'tank' | 'shed' | 'church' | 'container' | 'crane' | 'bunker' | 'chalet' | 'mudhouse' | 'dome' | 'lighthouse' | 'chimney' | 'temple';

export interface Building { x: number; z: number; y: number; w: number; d: number; h: number; rot: number; type: BuildingType; color: number; cos: number; sin: number }
export interface Road { pts: [number, number][]; width: number; kind: 'road' | 'highway' | 'dirt' | 'street'; ys?: number[]; /** the deck of a bridge */ deck?: boolean }
export interface Bridge { x1: number; z1: number; x2: number; z2: number; y1: number; y2: number; width: number }
export interface Tunnel { x1: number; z1: number; x2: number; z2: number; y1: number; y2: number; width: number }
export interface Airfield { team: number; x: number; z: number; heading: number; length: number; width: number; y: number }
export interface CapturePoint { id: string; name: string; x: number; z: number; r: number; kind: 'land' | 'sea' }
export interface ServicePoint { team: number; x: number; z: number; r: number; kind: 'ground' | 'air' | 'naval' }
export interface Spawn { x: number; z: number; heading: number; y?: number }
export interface Pier { x: number; z: number; w: number; d: number; rot: number; y: number }
export interface LaserSite { team: number; x: number; z: number }

export interface TeamSpawns { ground: Spawn[]; naval: Spawn[]; air: Spawn[]; airfield: number }

export interface WorldPalette { grass: number; grass2: number; forest: number; sand: number; rock: number; snow: number; dirt: number; urban: number; seabed: number; water: number; waterDeep: number }

export interface Environment {
  sunElevation: number; sunAzimuth: number; turbidity: number; rayleigh: number;
  fogColor: number; fogDensity: number; exposure: number; cloudCover: number;
  /** Laser effectiveness multiplier from humidity, dust or rain. */
  laserWeather: number; weatherName: string; rain: number;
  /** Moonlit night: the sun's light and position become the moon's, the sky is drawn dark with stars. */
  night?: boolean;
}

export interface MapDef {
  id: string; name: string; description: string; seed: number;
  env: Environment; palette: WorldPalette;
  generate(g: WorldGen): void;
  /** Tile set of a streamed map (see big/): the world is read from data tiles instead of being generated. */
  tiles?: string;
}

export class World {
  relief?: ReadonlyMap<number, ReliefTile>;
  heights = new Float32Array((GRID + 1) * (GRID + 1));
  surf = new Uint8Array((GRID + 1) * (GRID + 1));
  buildings: Building[] = [];
  roads: Road[] = [];
  bridges: Bridge[] = [];
  tunnels: Tunnel[] = [];
  piers: Pier[] = [];
  airfields: Airfield[] = [];
  captures: CapturePoint[] = [];
  service: ServicePoint[] = [];
  laserSites: LaserSite[] = [];
  spawns: TeamSpawns[] = [{ ground: [], naval: [], air: [], airfield: -1 }, { ground: [], naval: [], air: [], airfield: -1 }];
  /** Tree instances: x,y,z,scale,type,rot (type: 0 palm, 1 broadleaf, 2 conifer, 3 shrub, 4 cactus, 5 bamboo) */
  trees: number[] = [];
  /** Rock instances: x,y,z,scale,rot */
  rocks: number[] = [];
  landmarks: { x: number; z: number; name: string }[] = [];
  /** Half the side of the playable square, metres (the streamed 200 km map overrides it). */
  half = HALF;
  /** Centre of the grids that stay 10 km wide on every map (bot navigation). */
  navCentre: [number, number] = [0, 0];
  protected bgrid = new Map<number, Building[]>();
  private rgrid = new Map<number, number[]>();
  constructor(public def: MapDef) {}

  idx(ix: number, iz: number) { return iz * (GRID + 1) + ix; }

  heightAt(x: number, z: number): number {
    const gx = (x + HALF) / CELL, gz = (z + HALF) / CELL;
    if (gx < 0 || gz < 0 || gx >= GRID || gz >= GRID) return -60;
    const ix = Math.floor(gx), iz = Math.floor(gz);
    const fx = gx - ix, fz = gz - iz;
    const W = GRID + 1, h = this.heights;
    const h00 = h[iz * W + ix], h10 = h[iz * W + ix + 1], h01 = h[(iz + 1) * W + ix], h11 = h[(iz + 1) * W + ix + 1];
    const base = fx > fz ? h00 + fx * (h10 - h00) + fz * (h11 - h10) : h00 + fz * (h01 - h00) + fx * (h11 - h01);
    const tile = this.relief?.get(iz * GRID + ix);
    return tile ? base + sampleTile(tile.offset, fx, fz) : base;
  }

  normalAt(x: number, z: number): [number, number, number] {
    const e = 4;
    const hx = this.heightAt(x + e, z) - this.heightAt(x - e, z);
    const hz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
    const nx = -hx, ny = 2 * e, nz = -hz;
    const l = Math.hypot(nx, ny, nz);
    return [nx / l, ny / l, nz / l];
  }

  surfAt(x: number, z: number): Surf {
    if(this.def.id==='pacific' && overPacificTop(x,z))return Surf.Road;
    const gx = Math.round((x + HALF) / CELL), gz = Math.round((z + HALF) / CELL);
    if (gx < 0 || gz < 0 || gx > GRID || gz > GRID) return Surf.Seabed;
    return this.surf[this.idx(gx, gz)];
  }

  /** Height a ground vehicle stands on, taking bridges, piers and tunnels into account. */
  groundAt(x: number, z: number, curY = 1e9): number {
    let g = this.heightAt(x, z);
    // The same one-sided support as a bridge; leave water below and beside it alone.
    if(this.def.id==='pacific' && curY>pacificSceneTop.y-4 && overPacificTop(x,z))g=Math.max(g,pacificSceneTop.y);
    for (const b of this.bridges) {
      const t = segParam(x, z, b.x1, b.z1, b.x2, b.z2);
      if (t.t >= 0 && t.t <= 1 && t.d < b.width / 2) {
        const deck = lerp(b.y1, b.y2, t.t);
        if (curY > deck - 4 && deck > g) g = deck;
      }
    }
    for (const tn of this.tunnels) {
      const t = segParam(x, z, tn.x1, tn.z1, tn.x2, tn.z2);
      if (t.t >= 0 && t.t <= 1 && t.d < tn.width / 2) {
        const floor = lerp(tn.y1, tn.y2, t.t);
        if (curY < floor + 8 && g > floor) g = floor;
      }
    }
    for (const p of this.piers) {
      const dx = x - p.x, dz = z - p.z, c = Math.cos(p.rot), s = Math.sin(p.rot);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lx) < p.w / 2 && Math.abs(lz) < p.d / 2 && p.y > g) g = p.y;
    }
    return g;
  }

  /**
   * Surface a ground vehicle rests on: groundAt plus building roofs it is already level with or above
   * (buildings set into hillsides can be driven onto from the uphill side, never entered).
   */
  vehicleGroundAt(x: number, z: number, curY = 1e9): number {
    let g = this.groundAt(x, z, curY);
    const near = this.buildingsNear(x, z, tmpB2);
    for (const b of near) {
      if (b.type === 'crane') continue;
      const top = b.y + b.h;
      if (top <= g || curY < top - 1.2) continue;
      const dx = x - b.x, dz = z - b.z;
      const lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos;
      if (Math.abs(lx) < b.w / 2 && Math.abs(lz) < b.d / 2) g = top;
    }
    return g;
  }

  inTunnel(x: number, z: number, y: number): boolean {
    for (const tn of this.tunnels) {
      const t = segParam(x, z, tn.x1, tn.z1, tn.x2, tn.z2);
      if (t.t >= 0 && t.t <= 1 && t.d < tn.width / 2 + 2 && y < lerp(tn.y1, tn.y2, t.t) + 9) return true;
    }
    return false;
  }

  /** Pier footprint test used by ships as an obstacle. */
  pierAt(x: number, z: number, pad = 0): boolean {
    for (const p of this.piers) {
      const dx = x - p.x, dz = z - p.z, c = Math.cos(p.rot), s = Math.sin(p.rot);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lx) < p.w / 2 + pad && Math.abs(lz) < p.d / 2 + pad) return true;
    }
    return false;
  }

  indexBuildings() {
    this.bgrid.clear();
    this.buildings.forEach((b) => {
      b.cos = Math.cos(b.rot); b.sin = Math.sin(b.rot);
      const r = Math.hypot(b.w, b.d) / 2;
      const x0 = Math.floor((b.x - r) / 100), x1 = Math.floor((b.x + r) / 100);
      const z0 = Math.floor((b.z - r) / 100), z1 = Math.floor((b.z + r) / 100);
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
        const k = gx * 10007 + gz;
        let arr = this.bgrid.get(k); if (!arr) this.bgrid.set(k, (arr = [])); arr.push(b);
      }
    });
  }

  /** Index the solid boulders (scale >= ROCK_SOLID) on a 100 m grid. */
  indexRocks() {
    this.rgrid.clear();
    const R = this.rocks;
    for (let i = 0; i < R.length; i += 5) {
      if (R[i + 3] < ROCK_SOLID) continue;
      const rad = rockRadius(R[i + 3]);
      for (let gx = Math.floor((R[i] - rad) / 100); gx <= Math.floor((R[i] + rad) / 100); gx++) for (let gz = Math.floor((R[i + 2] - rad) / 100); gz <= Math.floor((R[i + 2] + rad) / 100); gz++) {
        const k = gx * 10007 + gz;
        let arr = this.rgrid.get(k); if (!arr) this.rgrid.set(k, (arr = [])); arr.push(i);
      }
    }
  }

  /** Push a circle out of solid boulders (vertical cylinders). Returns true on contact. */
  collideRocks(pos: { x: number; y: number; z: number }, r: number): boolean {
    const arr = this.rgrid.get(Math.floor(pos.x / 100) * 10007 + Math.floor(pos.z / 100));
    if (!arr) return false;
    let hit = false;
    const R = this.rocks;
    for (const i of arr) {
      const rad = rockRadius(R[i + 3]);
      if (pos.y > R[i + 1] + R[i + 3] * 0.8) continue; // driving over the top of a buried one
      const dx = pos.x - R[i], dz = pos.z - R[i + 2], d = Math.hypot(dx, dz), min = rad + r;
      if (d >= min) continue;
      hit = true;
      const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0;
      pos.x = R[i] + nx * min; pos.z = R[i + 2] + nz * min;
    }
    return hit;
  }

  /** Top of the highest building whose footprint circle comes within `pad` metres of (x, z), or -Infinity. */
  buildingTopNear(x: number, z: number, pad: number): number {
    let top = -Infinity;
    for (let gx = Math.floor((x - pad) / 100); gx <= Math.floor((x + pad) / 100); gx++) {
      for (let gz = Math.floor((z - pad) / 100); gz <= Math.floor((z + pad) / 100); gz++) {
        const arr = this.cellBuildings(gx, gz);
        if (!arr) continue;
        for (const b of arr) {
          if (b.y + b.h > top && Math.hypot(b.x - x, b.z - z) < Math.hypot(b.w, b.d) / 2 + pad) top = b.y + b.h;
        }
      }
    }
    return top;
  }

  /** Is a ground footprint circle clear of buildings and solid boulders? */
  circleClear(x: number, y: number, z: number, r: number): boolean {
    const p = { x, y, z };
    if (this.collideCircle(p, r)) return false;
    return !this.collideRocks(p, r);
  }

  buildingsNear(x: number, z: number, out: Building[] = []): Building[] {
    out.length = 0;
    const arr = this.cellBuildings(Math.floor(x / 100), Math.floor(z / 100));
    if (arr) for (const b of arr) out.push(b);
    return out;
  }

  /** Buildings whose footprint circle touches a 100 m cell. */
  protected cellBuildings(gx: number, gz: number): readonly Building[] | undefined { return this.bgrid.get(gx * 10007 + gz); }

  /** Push a circle (ground vehicle) out of buildings. Returns true on collision. */
  collideCircle(pos: { x: number; y: number; z: number }, r: number): boolean {
    let hit = false;
    const near = this.buildingsNear(pos.x, pos.z, tmpB);
    for (const b of near) {
      if (b.type === 'crane') continue;
      if (pos.y > b.y + b.h - 0.5) continue;
      const dx = pos.x - b.x, dz = pos.z - b.z;
      const lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos;
      const hw = b.w / 2, hd = b.d / 2;
      const cx = clamp(lx, -hw, hw), cz = clamp(lz, -hd, hd);
      let ox = lx - cx, oz = lz - cz;
      let d = Math.hypot(ox, oz);
      if (d < r) {
        hit = true;
        if (d < 1e-4) { // center inside: push along smallest axis
          const px = hw - Math.abs(lx), pz = hd - Math.abs(lz);
          if (px < pz) { ox = Math.sign(lx) || 1; oz = 0; d = 0; const push = px + r; const nlx = lx + ox * push; this.fromLocal(b, nlx, lz, pos); }
          else { oz = Math.sign(lz) || 1; ox = 0; const push = pz + r; this.fromLocal(b, lx, lz + oz * push, pos); }
          continue;
        }
        const push = r - d;
        this.fromLocal(b, lx + (ox / d) * push, lz + (oz / d) * push, pos);
      }
    }
    return hit;
  }
  private fromLocal(b: Building, lx: number, lz: number, pos: { x: number; z: number }) {
    // inverse rotation
    pos.x = b.x + lx * b.cos + lz * b.sin;
    pos.z = b.z - lx * b.sin + lz * b.cos;
  }

  /** Point inside any building volume? */
  pointInBuilding(x: number, y: number, z: number): Building | null {
    const near = this.buildingsNear(x, z, tmpB);
    for (const b of near) {
      if (y < b.y - 2 || y > b.y + b.h) continue;
      const dx = x - b.x, dz = z - b.z;
      const lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos;
      if (Math.abs(lx) < b.w / 2 && Math.abs(lz) < b.d / 2) return b;
    }
    return null;
  }

  /**
   * First obstruction along a segment (terrain or building). Returns fraction 0..1 or -1 if clear.
   * step controls terrain sampling resolution.
   */
  raycast(ax: number, ay: number, az: number, bx: number, by: number, bz: number, step = 12, ignoreBuildings = false): number {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    const n = Math.max(1, Math.ceil(len / step));
    let prevAbove = ay - this.groundForRay(ax, az, ay);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const x = ax + dx * t, y = ay + dy * t, z = az + dz * t;
      const above = y - this.groundForRay(x, z, y);
      if (above < 0) {
        // refine
        const tp = (i - 1) / n;
        const f = prevAbove / (prevAbove - above);
        return clamp(tp + f / n, 0, 1);
      }
      prevAbove = above;
      if (!ignoreBuildings && this.pointInBuilding(x, y, z)) return Math.max(0, (i - 0.5) / n);
    }
    return -1;
  }
  private groundForRay(x: number, z: number, y: number) {
    if (this.tunnels.length && this.inTunnel(x, z, y)) return -1000;
    return this.heightAt(x, z);
  }

  inBounds(x: number, z: number, margin = 0) { return Math.abs(x) < this.half - margin && Math.abs(z) < this.half - margin; }
}

const tmpB: Building[] = [], tmpB2: Building[] = [];
/** Boulders at least this large block ground vehicles; smaller ones are drawn sunk into the ground. */
export const ROCK_SOLID = 2.2;
/** Collision radius of a boulder of a given scale (the drawn rock is ~0.95-1.05 x scale across). */
export const rockRadius = (sc: number) => sc * 0.88;

export function segParam(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz || 1;
  const t = ((px - ax) * dx + (pz - az) * dz) / l2;
  const cx = ax + dx * t, cz = az + dz * t;
  return { t, d: Math.hypot(px - cx, pz - cz) };
}

// ---------------------------------------------------------------------------------------------
// World generation toolkit used by the map definitions.

export class WorldGen {
  w: World;
  n: Noise2D;
  n2: Noise2D;
  rng: RNG;
  /** 10 m occupancy grid: bit 1 road, 2 building, 4 runway/apron, 8 reserved/no-decor */
  occ = new Uint8Array(1024 * 1024);
  surfOverride = new Int8Array((GRID + 1) * (GRID + 1)).fill(-1);
  constructor(public def: MapDef, public withDecor: boolean) {
    this.w = new World(def);
    this.n = new Noise2D(def.seed);
    this.n2 = new Noise2D(def.seed * 7 + 13);
    this.rng = new RNG(def.seed * 31 + 7);
  }

  /** Fill heights from a function of world position. */
  heightField(fn: (x: number, z: number) => number) {
    const W = GRID + 1;
    for (let iz = 0; iz <= GRID; iz++) for (let ix = 0; ix <= GRID; ix++) {
      const x = ix * CELL - HALF, z = iz * CELL - HALF;
      this.w.heights[iz * W + ix] = fn(x, z);
    }
  }

  forEachVertexIn(x0: number, z0: number, x1: number, z1: number, cb: (i: number, x: number, z: number) => void) {
    const ix0 = clamp(Math.floor((x0 + HALF) / CELL), 0, GRID), ix1 = clamp(Math.ceil((x1 + HALF) / CELL), 0, GRID);
    const iz0 = clamp(Math.floor((z0 + HALF) / CELL), 0, GRID), iz1 = clamp(Math.ceil((z1 + HALF) / CELL), 0, GRID);
    for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) cb(iz * (GRID + 1) + ix, ix * CELL - HALF, iz * CELL - HALF);
  }

  markOcc(x: number, z: number, w: number, d: number, rot: number, bit: number) {
    const r = Math.hypot(w, d) / 2 + 5;
    const c = Math.cos(rot), s = Math.sin(rot);
    for (let gz = Math.floor((z - r + HALF) / 10); gz <= Math.ceil((z + r + HALF) / 10); gz++)
      for (let gx = Math.floor((x - r + HALF) / 10); gx <= Math.ceil((x + r + HALF) / 10); gx++) {
        if (gx < 0 || gz < 0 || gx >= 1024 || gz >= 1024) continue;
        const px = gx * 10 - HALF + 5 - x, pz = gz * 10 - HALF + 5 - z;
        const lx = px * c - pz * s, lz = px * s + pz * c;
        if (Math.abs(lx) <= w / 2 + 4 && Math.abs(lz) <= d / 2 + 4) this.occ[gz * 1024 + gx] |= bit;
      }
  }
  occAt(x: number, z: number): number {
    const gx = Math.floor((x + HALF) / 10), gz = Math.floor((z + HALF) / 10);
    if (gx < 0 || gz < 0 || gx >= 1024 || gz >= 1024) return 255;
    return this.occ[gz * 1024 + gx];
  }

  /** Flatten an oriented rectangle to a height with a smooth blend margin. */
  flattenRect(cx: number, cz: number, w: number, d: number, rot: number, y: number, blend = 60, surf?: Surf) {
    const c = Math.cos(rot), s = Math.sin(rot), r = Math.hypot(w, d) / 2 + blend;
    this.forEachVertexIn(cx - r, cz - r, cx + r, cz + r, (i, x, z) => {
      const dx = x - cx, dz = z - cz;
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      const ex = Math.max(0, Math.abs(lx) - w / 2), ez = Math.max(0, Math.abs(lz) - d / 2);
      const e = Math.hypot(ex, ez);
      const t = 1 - smoothstep(0, blend, e);
      if (t > 0) this.w.heights[i] = lerp(this.w.heights[i], y, t);
      if (surf !== undefined && e < CELL * 0.6) this.surfOverride[i] = surf;
    });
  }

  flattenCircle(cx: number, cz: number, r: number, y: number, blend = 60, surf?: Surf) {
    this.forEachVertexIn(cx - r - blend, cz - r - blend, cx + r + blend, cz + r + blend, (i, x, z) => {
      const e = Math.max(0, Math.hypot(x - cx, z - cz) - r);
      const t = 1 - smoothstep(0, blend, e);
      if (t > 0) this.w.heights[i] = lerp(this.w.heights[i], y, t);
      if (surf !== undefined && e <= 0) this.surfOverride[i] = surf;
    });
  }

  /**
   * Adds a road that follows smoothed terrain. Heights clamped above minY.
   * pinStart/pinEnd fix the height at an end (a bridge deck or tunnel floor); the profile then ramps to the
   * natural ground at no more than `grade`, and cut/fill banks are trimmed to a stable slope so the road
   * never ends at a cliff or runs along the bottom of a slot.
   */
  road(pts: [number, number][], width: number, kind: Road['kind'] = 'road', minY = 1.5,
    opts: { fixedYs?: number[]; noFlatten?: boolean; pinStart?: number; pinEnd?: number; grade?: number; banks?: boolean; bankUntil?: number; maxGrade?: number } = {}) {
    // resample polyline every ~10 m
    const rs: [number, number][] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 10));
      for (let k = 0; k < n; k++) rs.push([lerp(ax, bx, k / n), lerp(az, bz, k / n)]);
    }
    rs.push(pts[pts.length - 1]);
    let ys = rs.map(([x, z]) => Math.max(minY, this.w.heightAt(x, z)));
    const dist: number[] = [0];
    for (let i = 1; i < rs.length; i++) dist.push(dist[i - 1] + Math.hypot(rs[i][0] - rs[i - 1][0], rs[i][1] - rs[i - 1][1]));
    const total = dist[dist.length - 1];
    if (opts.fixedYs) { const [y0, y1] = opts.fixedYs; ys = rs.map((_, i) => lerp(y0, y1, i / Math.max(1, rs.length - 1))); }
    else {
      for (let pass = 0; pass < 6; pass++) {
        const n = ys.slice();
        for (let i = 1; i < ys.length - 1; i++) {
          let s = 0, c = 0;
          for (let k = -4; k <= 4; k++) { const j = clamp(i + k, 0, ys.length - 1); s += ys[j]; c++; }
          n[i] = Math.max(minY, s / c);
        }
        ys = n;
      }
      // pinned ends: limit the grade away from the pin so the profile ramps into the natural line
      const g = opts.grade ?? 0.08;
      if (opts.pinStart !== undefined) { const p = opts.pinStart; ys = ys.map((y, i) => clamp(y, p - g * dist[i], p + g * dist[i])); }
      if (opts.pinEnd !== undefined) { const p = opts.pinEnd; ys = ys.map((y, i) => clamp(y, p - g * (total - dist[i]), p + g * (total - dist[i]))); }
      // graded road (mountain roads): no stretch steeper than maxGrade; the profile keeps to the ground where it
      // can and cuts through crests or rides on an embankment where the ground is steeper
      if (opts.maxGrade !== undefined) {
        const mg = opts.maxGrade;
        for (let i = 1; i < ys.length; i++) { const ds = dist[i] - dist[i - 1]; ys[i] = clamp(ys[i], ys[i - 1] - mg * ds, ys[i - 1] + mg * ds); }
        for (let i = ys.length - 2; i >= 0; i--) { const ds = dist[i + 1] - dist[i]; ys[i] = Math.max(minY, clamp(ys[i], ys[i + 1] - mg * ds, ys[i + 1] + mg * ds)); }
      }
    }
    const road: Road = { pts: rs, width, kind, ys };
    this.w.roads.push(road);
    if (opts.noFlatten) return road;
    const blend = width * 0.9 + 20;
    // banks: terrain more than a stable slope above (cut) or below (fill) the road is trimmed back to it
    const banks = opts.banks ?? (opts.pinStart !== undefined || opts.pinEnd !== undefined || !!opts.fixedYs || opts.maxGrade !== undefined);
    const CUT = 0.8, FILL = 0.6, BANK_R = 160;
    // town streets keep the old narrow pull so the houses beside them stay seated
    const shoulder = kind === 'street' ? 0 : CELL * 0.6;
    for (let i = 0; i < rs.length - 1; i++) {
      const [ax, az] = rs[i], [bx, bz] = rs[i + 1];
      const r = width / 2 + (banks ? BANK_R : blend);
      this.forEachVertexIn(Math.min(ax, bx) - r, Math.min(az, bz) - r, Math.max(ax, bx) + r, Math.max(az, bz) + r, (vi, x, z) => {
        const p = segParam(x, z, ax, az, bx, bz);
        const inSeg = p.t >= -0.05 && p.t <= 1.05;
        if (!inSeg && !banks) return;
        const y = lerp(ys[i], ys[i + 1], clamp(p.t, 0, 1));
        const e = Math.max(0, p.d - width / 2);
        // full pull over a shoulder of about half a grid cell, so the terrain triangles under the road are level
        // with it (otherwise a road over a steep seabed or gully only got ~90% of the way there and the drawn road sat low)
        const t = inSeg ? 1 - smoothstep(0, blend, Math.max(0, e - shoulder)) : 0;
        let cur = this.w.heights[vi];
        if (t > 0) {
          // only pull towards road; keep cuts gentle
          cur = lerp(cur, y - 0.15, t);
        }
        if (banks && (dist[i] + clamp(p.t, 0, 1) * (dist[i + 1] - dist[i])) / total <= (opts.bankUntil ?? 1)) {
          // distance to the segment itself (segParam measures to the infinite line)
          const tc = clamp(p.t, 0, 1), qx = ax + (bx - ax) * tc, qz = az + (bz - az) * tc;
          const ee = Math.max(0, Math.hypot(x - qx, z - qz) - width / 2 - 3);
          cur = clamp(cur, y - 0.15 - FILL * ee, y - 0.15 + CUT * ee);
        }
        this.w.heights[vi] = cur;
        if (p.d < width / 2 + CELL * 0.4) this.surfOverride[vi] = Surf.Road;
      });
      const L = Math.hypot(bx - ax, bz - az);
      this.markOcc((ax + bx) / 2, (az + bz) / 2, width + 6, L + 4, Math.atan2(bx - ax, bz - az), 1);
    }
    return road;
  }

  bridge(x1: number, z1: number, x2: number, z2: number, y1: number, y2: number, width: number) {
    this.w.bridges.push({ x1, z1, x2, z2, y1, y2, width });
    const L = Math.hypot(x2 - x1, z2 - z1);
    this.markOcc((x1 + x2) / 2, (z1 + z2) / 2, width + 6, L, Math.atan2(x2 - x1, z2 - z1), 1 | 8);
    this.w.roads.push({ pts: [[x1, z1], [x2, z2]], width, kind: 'road', ys: [y1, y2], deck: true });
  }

  tunnel(x1: number, z1: number, x2: number, z2: number, y1: number, y2: number, width: number) {
    this.w.tunnels.push({ x1, z1, x2, z2, y1, y2, width });
  }

  building(x: number, z: number, w: number, d: number, h: number, rot: number, type: BuildingType, color?: number, y?: number): boolean {
    // Do not place over roads/runways/other buildings or in water
    const r = Math.max(w, d) / 2;
    for (const [ox, oz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]] as const) {
      const lx = ox * Math.cos(rot) + oz * Math.sin(rot), lz = -ox * Math.sin(rot) + oz * Math.cos(rot);
      if (this.occAt(x + lx * 0.9, z + lz * 0.9) & (1 | 2 | 4)) return false;
    }
    const by = y ?? this.minHeightUnder(x, z, w, d, rot);
    if (y === undefined && by < 0.8) return false;
    this.w.buildings.push({ x, z, y: by - 0.3, w, d, h, rot, type, color: color ?? 0xd8d0c0, cos: 1, sin: 0 });
    this.markOcc(x, z, w, d, rot, 2);
    return true;
  }

  minHeightUnder(x: number, z: number, w: number, d: number, rot: number) {
    let m = Infinity;
    const c = Math.cos(rot), s = Math.sin(rot);
    for (const fx of [-0.5, 0, 0.5]) for (const fz of [-0.5, 0, 0.5]) {
      const lx = fx * w, lz = fz * d;
      m = Math.min(m, this.w.heightAt(x + lx * c + lz * s, z - lx * s + lz * c));
    }
    return m;
  }

  /**
   * Airfield with runway, taxiway, apron, hangars, tower, service zone and a defensive laser site.
   * `blend` is how far the ground ramps from the airfield level back to the natural terrain.
   */
  airfield(team: number, x: number, z: number, heading: number, y?: number, length = 1500, blend = 120) {
    const width = 45;
    const fy = y ?? Math.max(4, this.w.heightAt(x, z));
    // runway direction vector (heading measured from +z towards +x)
    const dx = Math.sin(heading), dz = Math.cos(heading);
    const px = Math.cos(heading), pz = -Math.sin(heading); // perpendicular (right)
    this.flattenRect(x, z, width + 40, length + 120, heading, fy, blend, Surf.Runway);
    // apron & taxiway to the right side
    const ax = x + px * 140, az = z + pz * 140;
    this.flattenRect(ax, az, 160, length * 0.55, heading, fy, blend * 0.85, Surf.Urban);
    this.markOcc(x, z, width + 60, length + 140, heading, 4 | 8);
    this.markOcc(ax, az, 180, length * 0.6, heading, 4 | 8);
    const af: Airfield = { team, x, z, heading, length, width, y: fy };
    this.w.airfields.push(af);
    // hangars along apron edge
    for (let i = -2; i <= 2; i++) {
      const hx = x + px * 245 + dx * i * 70, hz = z + pz * 245 + dz * i * 70;
      this.w.buildings.push({ x: hx, z: hz, y: fy - 0.3, w: 50, d: 40, h: 16, rot: heading + Math.PI / 2, type: 'hangar', color: 0x9aa0a4, cos: 1, sin: 0 });
      this.markOcc(hx, hz, 55, 45, heading, 2);
    }
    const tx = x + px * 235 + dx * 230, tz = z + pz * 235 + dz * 230;
    this.w.buildings.push({ x: tx, z: tz, y: fy - 0.3, w: 12, d: 12, h: 32, rot: heading, type: 'control', color: 0xe4e0d6, cos: 1, sin: 0 });
    this.markOcc(tx, tz, 14, 14, 0, 2);
    // fuel tanks
    for (let i = 0; i < 3; i++) {
      const fx = x + px * 255 - dx * (260 + i * 26), fz = z + pz * 255 - dz * (260 + i * 26);
      this.w.buildings.push({ x: fx, z: fz, y: fy - 0.3, w: 18, d: 18, h: 12, rot: 0, type: 'tank', color: 0xd6d6d0, cos: 1, sin: 0 });
      this.markOcc(fx, fz, 20, 20, 0, 2);
    }
    this.w.service.push({ team, x: ax, z: az, r: 220, kind: 'air' });
    this.w.service.push({ team, x: ax + dx * 0, z: az, r: 120, kind: 'ground' });
    this.w.laserSites.push({ team, x: x - px * 140 + dx * length * 0.3, z: z - pz * 140 + dz * length * 0.3 });
    this.w.landmarks.push({ x, z, name: team === 0 ? 'Blue Airfield' : 'Red Airfield' });
    this.w.spawns[team].airfield = this.w.airfields.length - 1;
    return af;
  }

  /** Harbor: piers and port buildings on a straight coastline segment. Rotation: piers extend along -z local. */
  harbor(x: number, z: number, rot: number, count = 3, landY = 3) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const L = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
    this.flattenRect(...L(0, 90), 160 * count + 120, 200, rot, landY, 60, Surf.Urban);
    this.markOcc(...L(0, 90), 160 * count + 120, 200, rot, 8);
    for (let i = 0; i < count; i++) {
      const [px, pz] = L((i - (count - 1) / 2) * 160, -110);
      this.w.piers.push({ x: px, z: pz, w: 28, d: 240, rot, y: landY });
    }
    for (let i = 0; i < count + 1; i++) {
      const [bx, bz] = L((i - count / 2) * 140, 120);
      this.w.buildings.push({ x: bx, z: bz, y: landY - 0.3, w: 70, d: 40, h: 14, rot, type: 'warehouse', color: [0x8a6a50, 0x6f7d86, 0xa48d6d][i % 3], cos: 1, sin: 0 });
      this.markOcc(bx, bz, 72, 42, rot, 2);
    }
    for (let i = 0; i < count; i++) {
      const [cx, cz] = L((i - (count - 1) / 2) * 160 + 30, 25);
      this.w.buildings.push({ x: cx, z: cz, y: landY - 0.3, w: 14, d: 30, h: 46, rot, type: 'crane', color: 0xd09a20, cos: 1, sin: 0 });
    }
    // container stacks
    for (let i = 0; i < count * 6; i++) {
      const [cx, cz] = L((i / (count * 6) - 0.5) * 160 * count + this.rng.range(-8, 8), 55 + this.rng.range(0, 14));
      this.w.buildings.push({ x: cx, z: cz, y: landY - 0.3, w: 6.5, d: 13, h: 2.6 * this.rng.int(1, 3), rot: rot + Math.PI / 2, type: 'container', color: this.rng.pick([0xb03a2e, 0x2e6eb0, 0x3a8a4a, 0xc89a2a, 0x7a7a7a, 0x2aa0a0]), cos: 1, sin: 0 });
    }
  }

  /** Grid town with streets and buildings. */
  town(cx: number, cz: number, radius: number, rot: number, block: number, style: 'village' | 'desert' | 'alpine' | 'city' | 'suburb' | 'industrial', y?: number) {
    const ty = y ?? Math.max(3, this.w.heightAt(cx, cz));
    const c = Math.cos(rot), s = Math.sin(rot);
    const L = (lx: number, lz: number): [number, number] => [cx + lx * c + lz * s, cz - lx * s + lz * c];
    if (style !== 'alpine') this.flattenCircle(cx, cz, radius * 0.95, ty, radius * 0.5);
    const n = Math.floor(radius / block);
    const streetW = style === 'city' ? 18 : style === 'industrial' ? 16 : 11;
    for (let i = -n; i <= n; i++) {
      const off = i * block;
      const half = Math.sqrt(Math.max(0, radius * radius - off * off));
      if (half < block * 0.6) continue;
      this.road([L(off, -half), L(off, half)], streetW, 'street', 1.2);
      this.road([L(-half, off), L(half, off)], streetW, 'street', 1.2);
    }
    const r = this.rng;
    for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
      const bx = (i + 0.5) * block, bz = (j + 0.5) * block;
      const dist = Math.hypot(bx, bz);
      if (dist > radius - block * 0.3) continue;
      const inner = block - streetW - 6;
      const centerness = 1 - dist / radius;
      const lots = style === 'city' || style === 'industrial' ? 1 : 2;
      for (let a = 0; a < lots; a++) for (let b = 0; b < lots; b++) {
        if (r.chance(style === 'city' ? 0.06 : 0.18)) continue;
        const sz = inner / lots;
        const lx = bx + (a - (lots - 1) / 2) * sz, lz = bz + (b - (lots - 1) / 2) * sz;
        const [wx, wz] = L(lx, lz);
        let type: BuildingType = 'house', w = sz * 0.75, d = sz * 0.7, h = 7, color = 0xd8d0c0;
        switch (style) {
          case 'village': type = r.chance(0.04) ? 'church' : 'house'; h = r.range(6, 10); color = r.pick([0xe8dcc0, 0xd8b890, 0xc8c8c0, 0xe0c8a8]); break;
          case 'alpine': type = r.chance(0.05) ? 'church' : 'chalet'; h = r.range(8, 12); color = r.pick([0xf0ece0, 0xe8e0d0, 0xd8c8a8]); break;
          case 'desert': type = r.chance(0.04) ? 'dome' : 'mudhouse'; h = r.range(5, 11) + centerness * 8; color = r.pick([0xd8c098, 0xc8a878, 0xe0d0b0, 0xbfa07a]); break;
          case 'suburb': type = r.chance(0.15) ? 'apartment' : 'house'; h = type === 'apartment' ? r.range(15, 28) : r.range(6, 9); color = r.pick([0xe8e8e8, 0xd0d4d8, 0xe0d8c8, 0xc0c8d0]); break;
          case 'industrial': type = r.chance(0.5) ? 'warehouse' : r.chance(0.5) ? 'factory' : 'tank'; w = sz * 0.85; d = sz * 0.65; h = type === 'tank' ? 14 : r.range(10, 20); color = r.pick([0x8a8f94, 0x9a8a78, 0x6f7a80, 0xa09890]); if (type === 'tank') { w = d = sz * 0.45; } break;
          case 'city': {
            const tall = centerness * centerness;
            type = r.chance(0.2 + tall * 0.7) ? 'skyscraper' : 'apartment';
            w = sz * r.range(0.5, 0.82); d = sz * r.range(0.5, 0.82);
            h = type === 'skyscraper' ? r.range(50, 90) + tall * r.range(60, 200) : r.range(18, 40);
            color = r.pick([0xa8b4c0, 0x8c9aa8, 0xc8ccd0, 0x6e7c8a, 0xb0a898, 0x5a6a7a]);
            break;
          }
        }
        this.building(wx, wz, w, d, h, rot + (style === 'village' || style === 'desert' ? r.range(-0.08, 0.08) : 0), type, color);
      }
    }
    // trees in the gaps / parks
    return ty;
  }

  /** Random scatter of trees/rocks where allowed. */
  scatterTrees(count: number, fn: (x: number, z: number, h: number, slope: number) => number, typeFn: (x: number, z: number, h: number) => number, scale: [number, number] = [0.8, 1.3]) {
    if (!this.withDecor) return;
    const r = this.rng;
    let placed = 0;
    for (let i = 0; i < count * 3 && placed < count; i++) {
      const x = r.range(-HALF + 40, HALF - 40), z = r.range(-HALF + 40, HALF - 40);
      const h = this.w.heightAt(x, z);
      if (h < 1.2) continue;
      if (this.occAt(x, z) & 15) continue;
      const nrm = this.w.normalAt(x, z);
      const p = fn(x, z, h, 1 - nrm[1]);
      if (p <= 0 || r.next() > p) continue;
      this.w.trees.push(x, h, z, r.range(scale[0], scale[1]), typeFn(x, z, h), r.range(0, Math.PI * 2));
      placed++;
    }
  }

  /**
   * Boulders. Large ones are solid obstacles for ground vehicles, so they are generated on the server too,
   * from their own random stream (the shared one is also used by decorative trees, which the server skips).
   */
  scatterRocks(count: number, fn: (x: number, z: number, h: number, slope: number) => number) {
    const r = new RNG(this.w.def.seed * 97 + 13);
    for (let i = 0; i < count * 3; i++) {
      const x = r.range(-HALF, HALF), z = r.range(-HALF, HALF);
      const h = this.w.heightAt(x, z);
      if (this.occAt(x, z) & 15) continue;
      const nrm = this.w.normalAt(x, z);
      if (r.next() > fn(x, z, h, 1 - nrm[1])) continue;
      this.w.rocks.push(x, h, z, r.range(1.5, 7), r.range(0, 6.28));
      if (this.w.rocks.length / 5 >= count) break;
    }
  }

  /**
   * Terrain shaped after a building was placed (a road cut, a later flatten) can leave it standing proud of the
   * ground. Lower any such building onto the lowest ground under its footprint. Quay-side buildings over water
   * and cranes/containers keep their deck height.
   */
  settleBuildings() {
    for (const b of this.w.buildings) {
      if (b.type === 'crane' || b.type === 'container') continue;
      const m = this.minHeightUnder(b.x, b.z, b.w, b.d, b.rot);
      if (m < 0.8) continue;
      if (b.y > m - 0.3 + 0.25) b.y = m - 0.3;
    }
  }

  /** Compute surface types from height/slope plus overrides. */
  finalize(opts: { snowLine?: number; beach?: number; base?: (x: number, z: number, h: number, slope: number) => Surf } = {}) {
    const W = GRID + 1, H = this.w.heights;
    for (let iz = 0; iz <= GRID; iz++) for (let ix = 0; ix <= GRID; ix++) {
      const i = iz * W + ix;
      const o = this.surfOverride[i];
      if (o >= 0) { this.w.surf[i] = o; continue; }
      const h = H[i];
      const hx = H[iz * W + Math.min(GRID, ix + 1)] - H[iz * W + Math.max(0, ix - 1)];
      const hz = H[Math.min(GRID, iz + 1) * W + ix] - H[Math.max(0, iz - 1) * W + ix];
      const slope = Math.hypot(hx, hz) / (2 * CELL);
      const x = ix * CELL - HALF, z = iz * CELL - HALF;
      let s: Surf;
      if (h < -1.5) s = Surf.Seabed;
      else if (h < (opts.beach ?? 4) && slope < 0.35) s = Surf.Sand;
      else if (slope > 0.75) s = Surf.Rock;
      else if (opts.snowLine && h > opts.snowLine + this.n.noise(x * 0.004, z * 0.004) * 80 && slope < 0.9) s = Surf.Snow;
      else s = opts.base ? opts.base(x, z, h, slope) : Surf.Grass;
      this.w.surf[i] = s;
    }
    this.w.indexBuildings();
  }

  /** Flattened ground spawn zone with four slots and a repair point. */
  spawnZone(team: number, x: number, z: number, heading: number) {
    const y = Math.max(4, this.w.heightAt(x, z));
    this.flattenCircle(x, z, 80, y, 70, Surf.Dirt);
    this.markOcc(x, z, 170, 170, 0, 8);
    const px = Math.cos(heading), pz = -Math.sin(heading);
    for (let i = 0; i < 6; i++) {
      const o = (i - 2.5) * 22;
      this.w.spawns[team].ground.push({ x: x + px * o, z: z + pz * o, heading });
    }
    this.w.service.push({ team, x, z, r: 110, kind: 'ground' });
  }

  addCapture(id: string, name: string, x: number, z: number, r: number, kind: 'land' | 'sea' = 'land') {
    this.w.captures.push({ id, name, x, z, r, kind });
  }
}

let streamedWorld: (def: MapDef) => World = () => { throw new Error('streamed map support is not loaded'); };
/** big/bigworld.ts registers itself here (a direct import would be circular). */
export function registerStreamedWorld(make: (def: MapDef) => World) { streamedWorld = make; }

/** Build a world for a map. withDecor=false skips trees/rocks (server). */
export function buildWorld(def: MapDef, withDecor: boolean): World {
  if (def.tiles) return streamedWorld(def);
  const g = new WorldGen(def, withDecor);
  def.generate(g);
  // After every intersecting road and building pad has finished sculpting
  // the map, seat the deck ends. The middle of a span stays entirely free.
  for(const b of g.w.bridges){
    for(const [ax,az,h]of [[b.x1,b.z1,b.y1],[b.x2,b.z2,b.y2]]){
      g.forEachVertexIn(ax-84,az-84,ax+84,az+84,(i,x,z)=>{
        const r=Math.hypot(x-ax,z-az);
        if(r>=84)return;
        const original=g.w.heights[i];
        // Join the two slightly raised road skins at the abutment.
        const target=h+.08,run=Math.max(0,r-22);
        const blended=clamp(original,target-run*.14,target+run*.14);
        g.w.heights[i]=lerp(blended,original,smoothstep(39,84,r));
      });
    }
  }
  g.settleBuildings();
  g.w.indexBuildings();
  g.w.indexRocks();
  return g.w;
}
