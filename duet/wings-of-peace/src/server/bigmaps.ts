// Server side of the streamed map: tiles are read from disk the moment a match asks for them.
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { BigStore, TileSource } from '../shared/big/store';
import { BASE_N, BigManifest, decodeHeights, openTile } from '../shared/big/format';
import { installStore } from '../shared/big/bigworld';

const unpack = (buf: Uint8Array) => {
  const { body, raw } = openTile(buf), out = inflateRawSync(body, { maxOutputLength: Math.max(1, raw) });
  if (out.length !== raw) throw new Error('tile cut short');
  return new Uint8Array(out.buffer, out.byteOffset, out.length);
};

/** Install a map's tiles from `root/id`. False when they are not there. `tiles` full-detail tiles stay in memory (about 1.5 MB each). */
export function openBigMap(id: string, root: string, tiles = 160): BigStore | false {
  const dir = join(root, id), file = join(dir, 'manifest.json');
  if (!existsSync(file)) return false;
  const m = JSON.parse(readFileSync(file, 'utf8')) as BigManifest;
  if (m.version !== 1 || m.id !== id) throw new Error('unknown map version');
  const src: TileSource = { sync: (p) => unpack(readFileSync(join(dir, p))), load: async (p) => unpack(await readFile(join(dir, p))) };
  const s = new BigStore(m, decodeHeights(src.sync!('base.bin'), 0, BASE_N + 1, BASE_N + 1), src, tiles);
  installStore(id, s);
  return s;
}
