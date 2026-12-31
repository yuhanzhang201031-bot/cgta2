// The 200 km map's files themselves: every listed tile is there and unpacks, neighbours agree along their shared edge,
// the coarse grids agree with the fine one, and nothing unlisted lies about.
// Usage: MAPS_DIR=/path/to/maps npx tsx scripts/big/tilecheck.ts [every Nth land tile = 1]
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { join } from 'node:path';
import { BASE_N, BigManifest, LAND_N, TileSet, decodeHeights, decodeLand, openTile } from '../../src/shared/big/format';
import { MAPS_DIR } from './open';
const dir = join(MAPS_DIR, 'map200'), m = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as BigManifest, every = Number(process.argv[2] ?? 1);
let fails = 0; const check = (ok: boolean, s: string) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + s); };
const raw = (p: string) => { const { body, raw } = openTile(readFileSync(join(dir, p))); const u = inflateRawSync(body); if (u.length !== raw) throw new Error('length'); return new Uint8Array(u.buffer, u.byteOffset, u.length); };
const has = Object.fromEntries(Object.entries(m.has).map(([k, v]) => [k, new TileSet(v.side, v.bits)]));
let files = 2, bytes = statSync(join(dir, 'base.bin')).size, missing = 0, big = 0, badHead = 0;
for (const [k, v] of Object.entries(m.has)) for (let z = 0; z < v.side; z++) for (let x = 0; x < v.side; x++) if (has[k].has(x, z)) {
  const p = join(dir, k[0] === 'c' ? `c/${k.slice(1)}/${x}/${z}.webp` : `${k}/${x}_${z}.bin`);
  if (!existsSync(p)) { missing++; continue; } const s = statSync(p).size; files++; bytes += s; big = Math.max(big, s);
}
check(!missing, `${files} files, ${(bytes / 1e9).toFixed(3)} GB, largest ${(big / 1024).toFixed(0)} KB, missing ${missing}`);
check(files === m.files && bytes === m.bytes, `manifest says ${m.files} files, ${(m.bytes / 1e9).toFixed(3)} GB`);
let extra = 0; const walk = (d: string) => { for (const f of readdirSync(d, { withFileTypes: true })) if (f.isDirectory()) walk(join(d, f.name)); else extra++; }; walk(dir);
check(extra === files, `files in the folder: ${extra}`); check(files < 20000, 'fewer than 20,000 files');
const base = decodeHeights(raw('base.bin'), 0, BASE_N + 1, BASE_N + 1);
const edge = new Map<string, Int16Array>(); let n = 0, seam = 0, off = 0, nB = 0, nR = 0, nG = 0, own = 0, lo = 1e9, hi = -1e9, badB = 0;
const L = m.has.land, W = LAND_N + 1;
for (let z = 0; z < L.side; z++) for (let x = 0; x < L.side; x++) {
  if (!has.land.has(x, z) || (every > 1 && (x + z * 7) % every)) continue;
  const d = decodeLand(raw(`land/${x}_${z}.bin`)); n++; nB += d.nB; nR += d.roads.length; nG += d.bridges.length / 7;
  for (let i = 0; i < d.nB; i++) { if (!d.bd[i]) own++; const o = i * 7; if (!(d.bf[o + 3] > 1 && d.bf[o + 4] > 1 && d.bf[o + 5] > 1.5 && d.bf[o + 5] < 200 && d.bt[i] < 11)) badB++; }
  const col = (i: number) => { const a = new Int16Array(W); for (let j = 0; j < W; j++) a[j] = d.h[j * W + i]; return a; }, row = (j: number) => d.h.slice(j * W, j * W + W);
  for (const h of d.h) { if (h < lo) lo = h; if (h > hi) hi = h; }
  for (const [k, a] of [[`v${x},${z}`, col(0)], [`v${x + 1},${z}`, col(W - 1)], [`h${x},${z}`, row(0)], [`h${x},${z + 1}`, row(W - 1)]] as [string, Int16Array][]) { const b = edge.get(k); if (!b) edge.set(k, a); else { for (let i = 0; i < W; i++) if (a[i] !== b[i]) seam++; edge.delete(k); } }
  // base nodes are 200 m apart: 32 land cells
  for (let j = 0; j <= 16; j++) for (let i = 0; i <= 16; i++) if (base[(z * 16 + j) * (BASE_N + 1) + x * 16 + i] !== d.h[j * 32 * W + i * 32]) off++;
}
check(!seam, `${n} ground tiles unpacked; shared edge heights that differ: ${seam}`); check(!off, `coarse grid nodes that differ from the ground tiles: ${off}`);
check(!badB, `buildings ${own} (${nB} with copies on edges), odd sizes ${badB}; road pieces ${nR}, bridge pieces ${nG}; heights ${lo / 10}..${hi / 10} m`);
let webp = 0, badW = 0; for (const k of Object.keys(m.has)) if (k[0] === 'c') { const v = m.has[k]; for (let i = 0; i < v.side * v.side; i += Math.max(1, Math.floor(v.side * v.side / 4000))) { const x = i % v.side, z = Math.floor(i / v.side); if (!has[k].has(x, z)) continue; const b = readFileSync(join(dir, `c/${k.slice(1)}/${x}/${z}.webp`)); webp++; if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP' || b.readUInt32LE(4) + 8 !== b.length) badW++; } }
check(!badW, `aerial pictures sampled ${webp}, damaged ${badW}`);
console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
