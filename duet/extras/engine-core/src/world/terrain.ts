// Terrain port: everything the simulation asks of a map. The reference implementation is HeightmapTerrain
// (heightmap.ts, from maps exported by tools/import-legacy.ts); the docking work can also wrap V165's World.
// Coordinates as V165: x/z horizontal, y up, map centred on the origin.
import type { Vec3 } from '../core/math.ts';

export type Surface = 'grass' | 'sand' | 'rock' | 'snow' | 'road' | 'urban' | 'runway' | 'forest' | 'dirt' | 'seabed';
export const PAVED: ReadonlySet<Surface> = new Set<Surface>(['runway', 'urban', 'road']);
export const OPEN_GROUND: ReadonlySet<Surface> = new Set<Surface>(['grass', 'dirt', 'sand', 'snow']);

export interface Airfield { team: number; x: number; z: number; heading: number; length: number; width: number; y: number }
export interface CaptureDef { id: string; name: string; x: number; z: number; r: number; kind: 'land' | 'sea' }
export interface ServiceDef { team: number; x: number; z: number; r: number; kind: 'ground' | 'air' | 'naval' }
export interface SpawnSpot { x: number; z: number; heading: number; y?: number }
export interface TeamSpawns { ground: SpawnSpot[]; naval: SpawnSpot[]; air: SpawnSpot[]; airfield: number }
export interface LaserSiteDef { team: number; x: number; z: number }
export interface MapEnv { laserWeather: number; night?: boolean; weatherName: string; rain: number; fogDensity: number; [k: string]: unknown }

/** A building or other fixed structure. `id` is its index in structures(). */
export interface StructureDef { id: number; x: number; z: number; y: number; w: number; d: number; h: number; rot: number; type: string }

export interface TerrainPort {
  readonly id: string;
  /** map edge length (m) */
  readonly size: number;
  readonly env: MapEnv;
  heightAt(x: number, z: number): number;
  /** standing height for vehicles and landing aircraft: terrain plus bridge decks, piers and platforms (y picks over/under) */
  groundAt(x: number, z: number, y?: number): number;
  /** groundAt plus roofs a vehicle is already level with or above */
  vehicleGroundAt(x: number, z: number, y?: number): number;
  surfAt(x: number, z: number): Surface;
  inBounds(x: number, z: number, margin?: number): boolean;
  /** first obstruction (terrain or standing structure) along a→b as a fraction 0..1, or -1 when clear */
  raycast(ax: number, ay: number, az: number, bx: number, by: number, bz: number, step?: number, ignoreStructures?: boolean): number;
  /** structure id containing the point, or -1 */
  structureAt(x: number, y: number, z: number): number;
  /** ground footprint circle clear of structures and solid boulders */
  circleClear(x: number, y: number, z: number, r: number): boolean;
  /** push a ground-vehicle circle out of structures and boulders; true on contact */
  collideCircle(p: Vec3, r: number): boolean;
  /** ship obstacle: pier footprint */
  pierAt(x: number, z: number, pad?: number): boolean;
  /** top of the highest standing structure within pad metres of (x, z), or -Infinity */
  structureTopNear(x: number, z: number, pad: number): number;
  /** floor height when (x, z) is inside a tunnel's footprint, else null */
  tunnelFloor(x: number, z: number): number | null;
  structures(): readonly StructureDef[];
  /** height of a structure now (collapsed structures become low rubble) */
  structureHeight(id: number): number;
  /** the simulation tells the terrain a structure collapsed (it stops blocking sight, shots and vehicles above rubble) */
  setCollapsed(id: number, collapsed: boolean): void;
  airfields(): readonly Airfield[];
  captures(): readonly CaptureDef[];
  service(): readonly ServiceDef[];
  spawns(team: number): TeamSpawns;
  laserSites(): readonly LaserSiteDef[];
}
