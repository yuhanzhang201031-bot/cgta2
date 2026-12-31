// The streamed map as a World: the same questions the rest of the game asks (height, surface, buildings, what stands
// under a vehicle), answered from the tile store instead of the 10 km arrays.
import { Bridge, Building, MapDef, Surf, World, registerStreamedWorld, segParam } from '../world';
import { lerp } from '../noise';
import { BIG_HALF } from './format';
import type { BigStore } from './store';

const stores = new Map<string, BigStore>();
/** The tile data of a map must be in place before a match on it is created. */
export function installStore(id: string, s: BigStore) { stores.set(id, s); }
export function storeOf(id: string) { return stores.get(id); }

export class BigWorld extends World {
  constructor(def: MapDef, public store: BigStore) {
    super(def);
    this.half = BIG_HALF;
    // the 10 km arrays are not used here; keep them tiny
    this.heights = new Float32Array(0); this.surf = new Uint8Array(0);
  }
  override heightAt(x: number, z: number) { return this.store.height(x, z); }
  override surfAt(x: number, z: number): Surf { return this.store.surface(x, z) as Surf; }

  private deck(b: Bridge, x: number, z: number, curY: number, g: number) {
    const t = segParam(x, z, b.x1, b.z1, b.x2, b.z2);
    if (t.t < 0 || t.t > 1 || t.d >= b.width / 2) return g;
    const deck = lerp(b.y1, b.y2, t.t);
    return curY > deck - 4 && deck > g ? deck : g;
  }
  override groundAt(x: number, z: number, curY = 1e9): number {
    let g = this.heightAt(x, z);
    const t = this.store.tileAt(x, z);
    if (t) for (const b of t.bridges) g = this.deck(b, x, z, curY, g);
    return g;
  }
  protected override cellBuildings(gx: number, gz: number): readonly Building[] | undefined {
    const own = this.bgrid.get(gx * 10007 + gz), t = this.store.cell(gx, gz);
    return own ? (t ? own.concat(t) : own) : t;
  }
}

registerStreamedWorld((def) => {
  const s = stores.get(def.tiles!);
  if (!s) throw new Error(`map data for ${def.id} is not loaded`);
  const w = new BigWorld(def, s);
  layout(w);
  return w;
});

/** Where the two sides meet. Distances are kept close to the other maps' so matches start at once; the rest of the
 *  200 km is there to fly, sail and drive over. Positions are checked by scripts/big/layoutcheck.ts. */
export function layout(w: BigWorld) {
  for (const a of w.store.manifest.airfields) {
    const i = w.airfields.push({ team: a.team, x: a.x, z: a.z, y: a.y, heading: a.heading, length: a.length, width: a.width }) - 1;
    if (w.spawns[a.team].airfield < 0) w.spawns[a.team].airfield = i;
    const px = Math.cos(a.heading), pz = -Math.sin(a.heading);
    w.service.push({ team: a.team, x: a.x + px * 140, z: a.z + pz * 140, r: 220, kind: 'air' });
    w.landmarks.push({ x: a.x, z: a.z, name: a.name });
  }
  const F = FRONT;
  w.navCentre = F.nav;
  for (const c of F.captures) w.captures.push({ ...c });
  for (const team of [0, 1] as const) {
    const s = F.spawn[team], sp = w.spawns[team], [gx, gz, gh] = s.ground, px = Math.cos(gh), pz = -Math.sin(gh);
    for (let i = 0; i < 6; i++) sp.ground.push({ x: gx + px * (i - 2.5) * 22, z: gz + pz * (i - 2.5) * 22, heading: gh });
    w.service.push({ team, x: gx, z: gz, r: 110, kind: 'ground' });
    for (const [x, z, h] of s.naval) sp.naval.push({ x, z, heading: h });
    const [nx, nz] = s.navalBase; w.service.push({ team, x: nx, z: nz, r: 300, kind: 'naval' });
    for (const [x, z, y, h] of s.air) sp.air.push({ x, z, y, heading: h });
    w.laserSites.push({ team, x: s.laser[0], z: s.laser[1] });
  }
}

export interface FrontSide { ground: [number, number, number]; naval: [number, number, number][]; navalBase: [number, number]; air: [number, number, number, number][]; laser: [number, number] }
export const FRONT: { nav: [number, number]; captures: World['captures']; spawn: [FrontSide, FrontSide] } = {
  nav: [-36000, 40500],
  captures: [
    { id: 'A', name: 'River Town', x: -37700, z: 44400, r: 180, kind: 'land' },
    { id: 'B', name: 'Vineyards', x: -35500, z: 43000, r: 180, kind: 'land' },
    { id: 'C', name: 'South Airstrip', x: -40300, z: 47600, r: 180, kind: 'land' },
    { id: 'D', name: 'Cloud Bay', x: -21500, z: 38500, r: 900, kind: 'sea' },
    { id: 'E', name: 'Sound Entrance', x: -15500, z: 33500, r: 900, kind: 'sea' },
    { id: 'F', name: 'Cape Shoal', x: -16500, z: 44000, r: 900, kind: 'sea' },
  ],
  spawn: [
    { ground: [-32800, 42400, -1.6], naval: [[-11500, 36800, -1.6], [-11300, 38600, -1.6], [-11600, 40300, -1.6]], navalBase: [-10800, 38500], air: [[-6000, 41000, 2600, -1.6], [-6000, 43000, 2900, -1.6]], laser: [-32500, 42700] },
    { ground: [-42600, 43800, 1.6], naval: [[-25800, 36300, 1.6], [-26000, 38200, 1.6], [-25700, 40000, 1.6]], navalBase: [-26600, 38200], air: [[-66000, 41000, 2900, 1.6], [-66000, 43000, 3100, 1.6]], laser: [-42900, 43600] },
  ],
};
