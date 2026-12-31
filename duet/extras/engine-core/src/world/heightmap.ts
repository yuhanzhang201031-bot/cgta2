// Reference terrain: a height and surface grid with structures, bridges, tunnels, piers and boulders, as exported
// from V165 by tools/import-legacy.ts. Queries are ported from V165 world.ts so results match it point for point
// (test/terrain.test.ts compares against V165 samples).
import { clamp, lerp, type Vec3 } from '../core/math.ts';
import type { Airfield, CaptureDef, LaserSiteDef, MapEnv, ServiceDef, StructureDef, Surface, TeamSpawns, TerrainPort } from './terrain.ts';

export interface Bridge { x1: number; z1: number; x2: number; z2: number; y1: number; y2: number; width: number }
export interface Pier { x: number; z: number; w: number; d: number; rot: number; y: number }
export interface Platform { x: number; z: number; y: number; heading: number; length: number; width: number; surf: Surface; below: number }

export interface MapPack {
  format: 'sh-map@1'; id: string; name: string; description?: string; seed: number;
  size: number; grid: number; surfNames: Surface[];
  env: MapEnv;
  heights: string; surf: string;
  buildingTypes: string[];
  /** [x, z, y, w, d, h, rot, typeIndex] */
  buildings: number[][];
  bridges: Bridge[]; tunnels: Bridge[]; piers: Pier[];
  airfields: Airfield[]; captures: CaptureDef[]; service: ServiceDef[]; laserSites: LaserSiteDef[];
  spawns: TeamSpawns[];
  /** solid boulders: x, y, z, scale repeated */
  rocks: number[]; rockSolid: number;
  platforms: Platform[];
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64I = new Int16Array(128).fill(-1);
for (let i = 0; i < 64; i++) B64I[B64.charCodeAt(i)] = i;
/** base64 → bytes without platform APIs (works in Node and browsers alike) */
export function decodeBase64(s: string): Uint8Array {
  let n = s.length; while (n > 0 && s[n - 1] === '=') n--;
  const out = new Uint8Array(Math.floor((n * 3) / 4));
  let o = 0, acc = 0, bits = 0;
  for (let i = 0; i < n; i++) {
    const v = B64I[s.charCodeAt(i)];
    if (v < 0) continue;
    acc = (acc << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out[o++] = (acc >> bits) & 0xff; }
  }
  return out.subarray(0, o);
}

interface Bld extends StructureDef { cos: number; sin: number; h0: number }
const segParam = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
  const t = ((px - ax) * dx + (pz - az) * dz) / l2;
  return { t, d: Math.hypot(px - (ax + dx * t), pz - (az + dz * t)) };
};
/** rubble left by a collapsed structure (m) */
export const RUBBLE_H = 2;
export const rockRadius = (sc: number) => sc * 0.88;

export class HeightmapTerrain implements TerrainPort {
  readonly id: string;
  readonly size: number;
  readonly env: MapEnv;
  readonly name: string;
  private readonly G: number;
  private readonly half: number;
  private readonly cell: number;
  private readonly h: Float32Array;
  private readonly sf: Uint8Array;
  private readonly surfNames: Surface[];
  private readonly blds: Bld[];
  private readonly bgrid = new Map<number, number[]>();
  private readonly rgrid = new Map<number, number[]>();
  private readonly rocks: number[];
  private readonly pack: MapPack;
  private readonly near: Bld[] = [];

  constructor(pack: MapPack) {
    this.pack = pack;
    this.id = pack.id; this.name = pack.name; this.size = pack.size; this.env = pack.env;
    this.G = pack.grid; this.half = pack.size / 2; this.cell = pack.size / pack.grid;
    const hb = decodeBase64(pack.heights);
    this.h = new Float32Array(hb.buffer.slice(hb.byteOffset, hb.byteOffset + hb.byteLength));
    this.sf = decodeBase64(pack.surf).slice();
    if (this.h.length !== (this.G + 1) ** 2 || this.sf.length !== (this.G + 1) ** 2) throw new Error('map ' + pack.id + ': bad grid size');
    this.surfNames = pack.surfNames;
    this.blds = pack.buildings.map(([x, z, y, w, d, h, rot, ti], id) => ({ id, x, z, y, w, d, h, h0: h, rot, type: pack.buildingTypes[ti], cos: Math.cos(rot), sin: Math.sin(rot) }));
    this.blds.forEach((b, i) => {
      const r = Math.hypot(b.w, b.d) / 2;
      for (let gx = Math.floor((b.x - r) / 100); gx <= Math.floor((b.x + r) / 100); gx++) for (let gz = Math.floor((b.z - r) / 100); gz <= Math.floor((b.z + r) / 100); gz++) {
        const k = gx * 10007 + gz; let a = this.bgrid.get(k); if (!a) this.bgrid.set(k, (a = [])); a.push(i);
      }
    });
    this.rocks = pack.rocks;
    for (let i = 0; i < this.rocks.length; i += 4) {
      const R = this.rocks, rad = rockRadius(R[i + 3]);
      for (let gx = Math.floor((R[i] - rad) / 100); gx <= Math.floor((R[i] + rad) / 100); gx++) for (let gz = Math.floor((R[i + 2] - rad) / 100); gz <= Math.floor((R[i + 2] + rad) / 100); gz++) {
        const k = gx * 10007 + gz; let a = this.rgrid.get(k); if (!a) this.rgrid.set(k, (a = [])); a.push(i);
      }
    }
  }

  heightAt(x: number, z: number): number {
    const G = this.G, gx = (x + this.half) / this.cell, gz = (z + this.half) / this.cell;
    if (gx < 0 || gz < 0 || gx >= G || gz >= G) return -60;
    const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz, W = G + 1, h = this.h;
    const h00 = h[iz * W + ix], h10 = h[iz * W + ix + 1], h01 = h[(iz + 1) * W + ix], h11 = h[(iz + 1) * W + ix + 1];
    return fx > fz ? h00 + fx * (h10 - h00) + fz * (h11 - h10) : h00 + fz * (h01 - h00) + fx * (h11 - h01);
  }
  private overPlatform(p: Platform, x: number, z: number) {
    const c = Math.cos(p.heading), s = Math.sin(p.heading), dx = x - p.x, dz = z - p.z;
    return Math.abs(dx * c - dz * s) < p.width * 0.5 && Math.abs(dx * s + dz * c) < p.length * 0.5;
  }
  surfAt(x: number, z: number): Surface {
    for (const p of this.pack.platforms) if (this.overPlatform(p, x, z)) return p.surf;
    const gx = Math.round((x + this.half) / this.cell), gz = Math.round((z + this.half) / this.cell);
    if (gx < 0 || gz < 0 || gx > this.G || gz > this.G) return 'seabed';
    return this.surfNames[this.sf[gz * (this.G + 1) + gx]];
  }
  groundAt(x: number, z: number, curY = 1e9): number {
    let g = this.heightAt(x, z);
    for (const p of this.pack.platforms) if (curY > p.y - p.below && this.overPlatform(p, x, z)) g = Math.max(g, p.y);
    for (const b of this.pack.bridges) {
      const t = segParam(x, z, b.x1, b.z1, b.x2, b.z2);
      if (t.t >= 0 && t.t <= 1 && t.d < b.width / 2) { const deck = lerp(b.y1, b.y2, t.t); if (curY > deck - 4 && deck > g) g = deck; }
    }
    for (const tn of this.pack.tunnels) {
      const t = segParam(x, z, tn.x1, tn.z1, tn.x2, tn.z2);
      if (t.t >= 0 && t.t <= 1 && t.d < tn.width / 2) { const floor = lerp(tn.y1, tn.y2, t.t); if (curY < floor + 8 && g > floor) g = floor; }
    }
    for (const p of this.pack.piers) {
      const dx = x - p.x, dz = z - p.z, c = Math.cos(p.rot), s = Math.sin(p.rot);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lx) < p.w / 2 && Math.abs(lz) < p.d / 2 && p.y > g) g = p.y;
    }
    return g;
  }
  private buildingsNear(x: number, z: number): Bld[] {
    const out = this.near; out.length = 0;
    const a = this.bgrid.get(Math.floor(x / 100) * 10007 + Math.floor(z / 100));
    if (a) for (const i of a) out.push(this.blds[i]);
    return out;
  }
  vehicleGroundAt(x: number, z: number, curY = 1e9): number {
    let g = this.groundAt(x, z, curY);
    for (const b of this.buildingsNear(x, z)) {
      if (b.type === 'crane') continue;
      const top = b.y + b.h;
      if (top <= g || curY < top - 1.2) continue;
      const dx = x - b.x, dz = z - b.z, lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos;
      if (Math.abs(lx) < b.w / 2 && Math.abs(lz) < b.d / 2) g = top;
    }
    return g;
  }
  private inTunnel(x: number, z: number, y: number) {
    for (const tn of this.pack.tunnels) {
      const t = segParam(x, z, tn.x1, tn.z1, tn.x2, tn.z2);
      if (t.t >= 0 && t.t <= 1 && t.d < tn.width / 2 + 2 && y < lerp(tn.y1, tn.y2, t.t) + 9) return true;
    }
    return false;
  }
  pierAt(x: number, z: number, pad = 0): boolean {
    for (const p of this.pack.piers) {
      const dx = x - p.x, dz = z - p.z, c = Math.cos(p.rot), s = Math.sin(p.rot);
      if (Math.abs(dx * c - dz * s) < p.w / 2 + pad && Math.abs(dx * s + dz * c) < p.d / 2 + pad) return true;
    }
    return false;
  }
  structureAt(x: number, y: number, z: number): number {
    for (const b of this.buildingsNear(x, z)) {
      if (y < b.y - 2 || y > b.y + b.h) continue;
      const dx = x - b.x, dz = z - b.z, lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos;
      if (Math.abs(lx) < b.w / 2 && Math.abs(lz) < b.d / 2) return b.id;
    }
    return -1;
  }
  private collideBuildings(pos: Vec3, r: number): boolean {
    let hit = false;
    for (const b of this.buildingsNear(pos.x, pos.z)) {
      if (b.type === 'crane' || pos.y > b.y + b.h - 0.5) continue;
      const dx = pos.x - b.x, dz = pos.z - b.z, lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos;
      const hw = b.w / 2, hd = b.d / 2, cx = clamp(lx, -hw, hw), cz = clamp(lz, -hd, hd);
      const ox = lx - cx, oz = lz - cz, d = Math.hypot(ox, oz);
      if (d >= r) continue;
      hit = true;
      let nlx: number, nlz: number;
      if (d < 1e-4) {
        const px = hw - Math.abs(lx), pz = hd - Math.abs(lz);
        if (px < pz) { nlx = lx + (Math.sign(lx) || 1) * (px + r); nlz = lz; } else { nlx = lx; nlz = lz + (Math.sign(lz) || 1) * (pz + r); }
      } else { nlx = lx + (ox / d) * (r - d); nlz = lz + (oz / d) * (r - d); }
      pos.x = b.x + nlx * b.cos + nlz * b.sin; pos.z = b.z - nlx * b.sin + nlz * b.cos;
    }
    return hit;
  }
  private collideRocks(pos: Vec3, r: number): boolean {
    const a = this.rgrid.get(Math.floor(pos.x / 100) * 10007 + Math.floor(pos.z / 100));
    if (!a) return false;
    let hit = false;
    const R = this.rocks;
    for (const i of a) {
      const rad = rockRadius(R[i + 3]);
      if (pos.y > R[i + 1] + R[i + 3] * 0.8) continue;
      const dx = pos.x - R[i], dz = pos.z - R[i + 2], d = Math.hypot(dx, dz), min = rad + r;
      if (d >= min) continue;
      hit = true;
      const nx = d > 1e-4 ? dx / d : 1, nz = d > 1e-4 ? dz / d : 0;
      pos.x = R[i] + nx * min; pos.z = R[i + 2] + nz * min;
    }
    return hit;
  }
  collideCircle(p: Vec3, r: number): boolean { const a = this.collideBuildings(p, r); const b = this.collideRocks(p, r); return a || b; }
  circleClear(x: number, y: number, z: number, r: number): boolean {
    const p = { x, y, z };
    if (this.collideBuildings(p, r)) return false;
    return !this.collideRocks(p, r);
  }
  raycast(ax: number, ay: number, az: number, bx: number, by: number, bz: number, step = 12, ignoreStructures = false): number {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz), n = Math.max(1, Math.ceil(len / step));
    const tun = this.pack.tunnels.length > 0;
    const gr = (x: number, z: number, y: number) => (tun && this.inTunnel(x, z, y) ? -1000 : this.heightAt(x, z));
    let prev = ay - gr(ax, az, ay);
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = ax + dx * t, y = ay + dy * t, z = az + dz * t;
      const above = y - gr(x, z, y);
      if (above < 0) return clamp((i - 1) / n + prev / (prev - above) / n, 0, 1);
      prev = above;
      if (!ignoreStructures && this.structureAt(x, y, z) >= 0) return Math.max(0, (i - 0.5) / n);
    }
    return -1;
  }
  inBounds(x: number, z: number, margin = 0) { return Math.abs(x) < this.half - margin && Math.abs(z) < this.half - margin; }
  structureTopNear(x: number, z: number, pad: number): number {
    let top = -Infinity;
    for (let gx = Math.floor((x - pad) / 100); gx <= Math.floor((x + pad) / 100); gx++) for (let gz = Math.floor((z - pad) / 100); gz <= Math.floor((z + pad) / 100); gz++) {
      const a = this.bgrid.get(gx * 10007 + gz);
      if (a) for (const i of a) { const b = this.blds[i]; if (b.y + b.h > top && Math.hypot(b.x - x, b.z - z) < Math.hypot(b.w, b.d) / 2 + pad) top = b.y + b.h; }
    }
    return top;
  }
  tunnelFloor(x: number, z: number): number | null {
    for (const t of this.pack.tunnels) { const p = segParam(x, z, t.x1, t.z1, t.x2, t.z2); if (p.t >= 0 && p.t <= 1 && p.d < t.width / 2) return t.y1 + (t.y2 - t.y1) * p.t; }
    return null;
  }
  structures(): readonly StructureDef[] { return this.blds; }
  structureHeight(id: number) { return this.blds[id]?.h ?? 0; }
  setCollapsed(id: number, collapsed: boolean) { const b = this.blds[id]; if (b) b.h = collapsed ? Math.min(b.h0, RUBBLE_H) : b.h0; }
  airfields() { return this.pack.airfields; }
  captures() { return this.pack.captures; }
  service() { return this.pack.service; }
  spawns(team: number) { return this.pack.spawns[team]; }
  laserSites() { return this.pack.laserSites; }
}
