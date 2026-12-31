// Loading content and maps without Node's file system, so the same bridge runs in V165's Node server and in the
// browser's offline mode (LocalTransport). engine-core/tools/packs.ts reads from disk with fs + zlib; this reads
// through any fetch-like function and gunzips with the standard DecompressionStream (browsers, Node >= 18).
import type { ContentPack } from '../../engine-core/src/content/schema.ts';
import type { MapPack } from '../../engine-core/src/world/heightmap.ts';
import { Content } from '../../engine-core/src/content/registry.ts';
import { HeightmapTerrain } from '../../engine-core/src/world/heightmap.ts';
import { MovementRegistry } from '../../engine-core/src/movement/port.ts';
import { legacyAir } from '../../engine-core/src/movement/legacyAir.ts';
import { legacyGround } from '../../engine-core/src/movement/legacyGround.ts';
import { legacyNaval } from '../../engine-core/src/movement/legacyNaval.ts';

/** Minimal fetch: returns the bytes at a path relative to the packs folder (engine-core/content/legacy/). */
export type FetchBytes = (path: string) => Promise<Uint8Array>;

async function gunzip(bytes: Uint8Array): Promise<string> {
  const stream = new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

export interface Packs { content: ContentPack; maps: Map<string, MapPack> }

/** Load content.json and the named maps (`maps/<id>.json.gz`). */
export async function loadPacks(get: FetchBytes, mapIds: readonly string[]): Promise<Packs> {
  const content = JSON.parse(new TextDecoder().decode(await get('content.json'))) as ContentPack;
  const maps = new Map<string, MapPack>();
  for (const id of mapIds) maps.set(id, JSON.parse(await gunzip(await get(`maps/${id}.json.gz`))) as MapPack);
  return { content, maps };
}

/** A fetch-based FetchBytes for the browser (baseUrl = where content.json is served). */
export const httpFetch = (baseUrl: string): FetchBytes => async (path) => {
  const r = await fetch(baseUrl.replace(/\/?$/, '/') + path);
  if (!r.ok) throw new Error(`load ${path}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
};

/** The movement models the bridge registers by default: V165's, ported. A new flight model registers over 'air'. */
export function defaultMovement(): MovementRegistry {
  return new MovementRegistry().register('air', legacyAir).register('ground', legacyGround).register('naval', legacyNaval);
}

export const contentFrom = (p: Packs) => new Content(p.content);
export function terrainFrom(p: Packs, mapId: string) {
  const m = p.maps.get(mapId);
  if (!m) throw new Error('map not loaded: ' + mapId);
  return new HeightmapTerrain(m);
}
