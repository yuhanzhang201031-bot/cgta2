// Import V165 game data into engine-core content and map packs (read-only on the V165 sources).
//
//   LEGACY_ROOT=<V165>/src/shared node --no-warnings --import ./tools/legacy-loader.mjs tools/import-legacy.ts [outDir]
//
// Writes:
//   content/legacy/content.json      vehicles, weapons, missiles, roles, air-defence systems, armory, skins, VID order
//   content/legacy/maps/<id>.json.gz height and surface grids, buildings, bridges, tunnels, piers, airfields, spawns,
//                                    capture zones, service points, laser sites, solid rocks, environment
//   content/legacy/terrain-samples.json  V165 World query results at fixed points (parity fixtures for tests)
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.env.LEGACY_ROOT;
if (!root) { console.error('set LEGACY_ROOT to the V165 src/shared folder'); process.exit(2); }
const out = resolve(process.argv[2] ?? 'content/legacy');
const L = (f: string) => import(pathToFileURL(join(root, f)).href);

const V = await L('vehicles.ts');
const M = await L('missiles.ts');
const N = await L('naval.ts');
const A = await L('armory.ts');
const F = await L('fleet.ts');
const S = await L('skins.ts');
const W = await L('world.ts');
const MP = await L('maps.ts');

// ------------------------------------------------------------------------------------------- content
const all: any[] = V.ALL_VEHICLES;
const strip = (o: any) => JSON.parse(JSON.stringify(o)); // plain data, functions and caches dropped
const vehicles = all.map((d) => ({ ...strip(d), kind: 'veh', offline: F.offlineHull(d.id) || undefined, workboat: F.isWorkboat(d.id) || undefined }));
vehicles.push({ ...strip(V.DRONE), kind: 'drone' }, { ...strip(V.LASER_SITE), kind: 'site' });
const ids = all.map((v) => v.id);
const vidList = [...ids.filter((id: string) => !F.offlineHull(id)), 'drone', 'laser_site', ...ids.filter((id: string) => F.offlineHull(id))];

const roles: Record<string, any> = {};
for (const [k, r] of Object.entries<any>(M.ROLES)) { const { look: _look, stats: _stats, cm: _cm, ...rest } = r; roles[k] = strip(rest); }

const airframes: Record<string, any> = {};
for (const d of V.AIRCRAFT) airframes[d.id] = strip(A.airframe(d));
// armory tables that are private in armory.ts are rebuilt from its public functions
const nations = [...new Set<string>(V.AIRCRAFT.map((d: any) => d.nation))];
const originsByNation: Record<string, string[]> = {};
for (const n of [...nations, 'usa', 'russia', 'china', 'france', 'uk', 'europe', 'sweden']) originsByNation[n] = A.storeOrigins({ id: '', nation: n } as any, n);
const originsByAircraft: Record<string, string[]> = {};
for (const d of V.AIRCRAFT) { const o = A.storeOrigins(d); if (JSON.stringify(o) !== JSON.stringify(originsByNation[d.nation])) originsByAircraft[d.id] = o; }
const looks: Record<string, any> = {};
for (const id of ['j35', 'f16a', 'f16b', 'f16d', 'f15a', 'f15c', 'f15e', 'su27', 'su27ub', 'su30sm', 'su33', 'j11b', 'j15', 'meteorf8', 'mirage3c', 't4', 'h6k', 'tu22m', 'b1b', 'b2', 'b21', 'h6n']) {
  const l = A.lookLoadout(id); if (l) looks[id] = strip(l);
}
const skins: Record<string, string[]> = {};
for (const d of all) skins[d.id] = [...S.skinsFor(d)];

const content = {
  format: 'sh-content@1',
  source: 'Steel Horizon V165 src/shared (vehicles, missiles, naval, armory, fleet, skins), imported ' + new Date().toISOString().slice(0, 10),
  vehicles, vidList, roles,
  adSystems: strip(N.AD_SYSTEMS), adChoices: [...N.AD_CHOICES],
  airStores: strip(A.AIR_STORES),
  armory: { maxStoreTypes: A.MAX_STORE_TYPES, airframes, originsByNation, originsByAircraft, lookBase: A.LOOK_BASE, looks },
  skins,
};
mkdirSync(join(out, 'maps'), { recursive: true });
writeFileSync(join(out, 'content.json'), JSON.stringify(content));
console.log(`content: ${vehicles.length} vehicles (${V.AIRCRAFT.length} aircraft), ${content.airStores.length} air stores, ${Object.keys(content.adSystems).length} AD systems`);

// ------------------------------------------------------------------------------------------- maps
const b64 = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const SURF = ['grass', 'sand', 'rock', 'snow', 'road', 'urban', 'runway', 'forest', 'dirt', 'seabed'];
const samples: Record<string, any> = {};
for (const def of MP.MAPS) {
  const t0 = Date.now();
  const w = W.buildWorld(def, false);
  const types: string[] = [];
  const ti = (t: string) => { let i = types.indexOf(t); if (i < 0) { i = types.length; types.push(t); } return i; };
  const solid: number[] = [];
  for (let i = 0; i < w.rocks.length; i += 5) if (w.rocks[i + 3] >= W.ROCK_SOLID) solid.push(w.rocks[i], w.rocks[i + 1], w.rocks[i + 2], w.rocks[i + 3]);
  const pack = {
    format: 'sh-map@1', id: def.id, name: def.name, description: def.description, seed: def.seed,
    size: W.WORLD_SIZE, grid: W.GRID, surfNames: SURF,
    env: strip(def.env),
    heights: b64(w.heights), surf: b64(w.surf),
    buildingTypes: types,
    buildings: w.buildings.map((b: any) => [b.x, b.z, b.y, b.w, b.d, b.h, b.rot, ti(b.type)]),
    bridges: strip(w.bridges), tunnels: strip(w.tunnels), piers: strip(w.piers),
    airfields: strip(w.airfields), captures: strip(w.captures), service: strip(w.service), laserSites: strip(w.laserSites),
    spawns: strip(w.spawns), rocks: solid, rockSolid: W.ROCK_SOLID,
    // the walkable deck of the Pacific scenery (V165 floatingScenery.ts): one platform, paved
    platforms: def.id === 'pacific' ? [{ x: 0, z: 4100, y: 18, heading: Math.PI / 2, length: 374, width: 76, surf: 'road', below: 4 }] : [],
  };
  writeFileSync(join(out, 'maps', def.id + '.json.gz'), gzipSync(JSON.stringify(pack)));
  // parity fixtures: fixed pseudo-random points, plus points on airfields, bridges and inside buildings
  const pts: number[][] = [];
  let s = 12345;
  const rnd = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < 400; i++) pts.push([(rnd() - 0.5) * 10000, (rnd() - 0.5) * 10000, rnd() * 300 - 20]);
  for (const a of w.airfields) for (let i = 0; i < 20; i++) pts.push([a.x + (rnd() - 0.5) * 300, a.z + (rnd() - 0.5) * 300, a.y + 2]);
  for (const b of w.bridges) for (let i = 0; i <= 10; i++) pts.push([b.x1 + (b.x2 - b.x1) * i / 10, b.z1 + (b.z2 - b.z1) * i / 10, Math.max(b.y1, b.y2) + 1]);
  for (const b of w.buildings.slice(0, 60)) pts.push([b.x, b.z, b.y + b.h / 2]);
  const rays: number[][] = [];
  for (let i = 0; i < 200; i++) {
    const ax = (rnd() - 0.5) * 9000, az = (rnd() - 0.5) * 9000, bx = ax + (rnd() - 0.5) * 3000, bz = az + (rnd() - 0.5) * 3000;
    const ay = w.heightAt(ax, az) + 2 + rnd() * 100, by = w.heightAt(bx, bz) + 2 + rnd() * 100;
    rays.push([ax, ay, az, bx, by, bz, w.raycast(ax, ay, az, bx, by, bz, 12)]);
  }
  samples[def.id] = {
    points: pts.map(([x, z, y]) => [x, z, y, w.heightAt(x, z), w.groundAt(x, z, y), w.vehicleGroundAt(x, z, y), w.surfAt(x, z), w.pointInBuilding(x, y, z) ? 1 : 0, w.circleClear(x, w.groundAt(x, z, y) + 0.3, z, 3) ? 1 : 0]),
    rays,
  };
  console.log(`map ${def.id}: ${w.buildings.length} buildings, ${w.airfields.length} airfields, ${w.captures.length} zones, ${solid.length / 4} solid rocks, ${Date.now() - t0} ms`);
}
writeFileSync(join(out, 'terrain-samples.json'), JSON.stringify(samples));
