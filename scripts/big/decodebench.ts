// Cost of unpacking one ground tile in the browser's main thread, and of building what stands on it.
// Usage: MAPS_DIR=/path/to/maps npx tsx scripts/big/decodebench.ts
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { BASE_N, decodeHeights, openTile } from '../../src/shared/big/format';
import { BigStore } from '../../src/shared/big/store';
import { MAPS_DIR } from './open';
const dir = join(MAPS_DIR, 'map200'), m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')), un = (p: string) => { const { body } = openTile(readFileSync(join(dir, p))); return new Uint8Array(inflateRawSync(body)); };
const base = decodeHeights(un('base.bin'), 0, BASE_N + 1, BASE_N + 1), big = readdirSync(join(dir, 'land')).map((f) => ({ f, s: statSync(join(dir, 'land', f)).size })).sort((a, b) => b.s - a.s);
for (const [name, list] of [['largest 12', big.slice(0, 12)], ['middle 40', big.slice(big.length / 2, big.length / 2 + 40)]] as const) {
  const ms: number[] = []; let nb = 0;
  for (const { f } of list) { const raw = un('land/' + f); const s = new BigStore(m, base, { load: async () => raw, sync: () => raw }, 9); const [x, z] = f.slice(0, -4).split('_').map(Number); const t = performance.now(); const l = s.tileAt(x * 3200 - 204800 + 5, z * 3200 - 204800 + 5)!; ms.push(performance.now() - t); nb = Math.max(nb, l.own); }
  ms.sort((a, b) => a - b); console.log(name, 'tiles: median', ms[ms.length >> 1].toFixed(1), 'ms, worst', ms[ms.length - 1].toFixed(1), 'ms, most buildings', nb, ', file', (list[0].s / 1024).toFixed(0), 'KB');
}
