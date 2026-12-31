// Writes a .br and a .gz copy next to every text file of the built client, for the server to send to browsers that
// accept them (it falls back to the plain file). Runs at the end of `npm run build`.
// usage: node scripts/precompress.mjs [dir]   (default dist/client)
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { brotliCompressSync, gzipSync, constants } from 'node:zlib';

const dir = process.argv[2] ?? 'dist/client';
const TEXT = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.webmanifest', '.wasm']);
let plain = 0, br = 0, gz = 0, n = 0;
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    if (!TEXT.has(extname(p))) continue;
    const buf = readFileSync(p);
    if (buf.length < 1024) continue;
    const b = brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: buf.length } });
    const g = gzipSync(buf, { level: 9 });
    writeFileSync(p + '.br', b); writeFileSync(p + '.gz', g);
    plain += buf.length; br += b.length; gz += g.length; n++;
  }
};
walk(dir);
const kb = (x) => (x / 1024).toFixed(0) + ' KB';
console.log(`precompressed ${n} files: ${kb(plain)} -> brotli ${kb(br)}, gzip ${kb(gz)}`);
