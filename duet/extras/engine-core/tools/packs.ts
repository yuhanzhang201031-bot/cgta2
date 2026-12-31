// Node helpers to load the imported content and map packs from disk.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ContentPack } from '../src/content/schema.ts';
import type { MapPack } from '../src/world/heightmap.ts';
import { Content } from '../src/content/registry.ts';
import { HeightmapTerrain } from '../src/world/heightmap.ts';

export const LEGACY_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'content', 'legacy');
export const MAP_IDS = ['pacific', 'desert', 'alpine', 'metro'];
let contentPack: ContentPack | null = null;
const mapPacks = new Map<string, MapPack>();

export function contentPackFromDisk(dir = LEGACY_DIR): ContentPack {
  return (contentPack ??= JSON.parse(readFileSync(join(dir, 'content.json'), 'utf8')));
}
export function mapPackFromDisk(id: string, dir = LEGACY_DIR): MapPack {
  let p = mapPacks.get(id);
  if (!p) { p = JSON.parse(gunzipSync(readFileSync(join(dir, 'maps', id + '.json.gz'))).toString('utf8')) as MapPack; mapPacks.set(id, p); }
  return p;
}
export const legacyContent = () => new Content(contentPackFromDisk());
export const legacyTerrain = (id: string) => new HeightmapTerrain(mapPackFromDisk(id));
