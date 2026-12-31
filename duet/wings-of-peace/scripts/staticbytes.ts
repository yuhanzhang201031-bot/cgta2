// First-load download size: fetches the page and every script, stylesheet, icon and manifest it links, once per Accept-Encoding,
// counts the bytes that arrive and checks that each decoded body equals the plain file.
// usage: npx tsx scripts/staticbytes.ts [http://127.0.0.1:8080/]   (production server running)
import { request } from 'node:http';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
const base = process.argv[2] ?? 'http://127.0.0.1:8080/';
const get = (path: string, ae: string) => new Promise<{ body: Buffer; enc: string; status: number }>((res, rej) => {
  const r = request(new URL(path, base), { headers: ae ? { 'accept-encoding': ae } : {} }, (m) => {
    const chunks: Buffer[] = []; m.on('data', (c) => chunks.push(c)); m.on('end', () => res({ body: Buffer.concat(chunks), enc: String(m.headers['content-encoding'] ?? 'identity'), status: m.statusCode ?? 0 }));
  });
  r.on('error', rej); r.end();
});
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex').slice(0, 16);
const page = await get('/', '');
const paths = ['/', ...[...page.body.toString().matchAll(/(?:src|href)="(?:\.?\/)?([^"]+\.(?:js|css|svg|webmanifest))"/g)].map((m) => '/' + m[1])];
const plain = new Map<string, string>();
let fail = 0;
const rows: Record<string, unknown>[] = [];
for (const ae of ['', 'gzip, deflate', 'gzip, deflate, br, zstd']) {
  let total = 0; const encs: string[] = [];
  for (const p of paths) {
    const r = await get(p, ae);
    total += r.body.length; encs.push(r.enc);
    const dec = r.enc === 'br' ? brotliDecompressSync(r.body) : r.enc === 'gzip' ? gunzipSync(r.body) : r.body;
    if (!ae) plain.set(p, sha(dec));
    else if (plain.get(p) !== sha(dec)) { fail++; console.log(`FAIL ${p} with "${ae}": decoded body differs from the plain file`); }
    if (r.status !== 200) { fail++; console.log(`FAIL ${p}: status ${r.status}`); }
  }
  rows.push({ acceptEncoding: ae || '(none)', files: paths.length, KB: +(total / 1024).toFixed(1), encodings: [...new Set(encs)].join('/') });
}
for (const r of rows) console.log(JSON.stringify(r));
console.log(fail ? `FAIL ${fail}` : 'PASS every decoded file equals the plain one');
process.exitCode = fail ? 1 : 0;
