// The built game server with the 200 km map installed: it offers the map, serves its files, refuses paths outside the
// folder, runs a room on it for two players, and without the data falls back instead of failing.
// Usage (after npm run build): MAPS_DIR=/path/to/maps npx tsx scripts/big/servercheck.mts
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import WebSocket from 'ws';
import { PROTOCOL_VERSION } from '../../src/shared/protocol';
let fails = 0; const check = (ok: boolean, s: string) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + s); };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const get = (port: number, path: string) => new Promise<{ code: number; type: string; body: Buffer }>((ok, no) => request({ port, path }, (r) => { const b: Buffer[] = []; r.on('data', (d) => b.push(d)); r.on('end', () => ok({ code: r.statusCode!, type: String(r.headers['content-type']), body: Buffer.concat(b) })); }).on('error', no).end());
function join(port: number, first: any) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`), got: any = { snaps: 0, bytes: 0 };
  ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL_VERSION, name: 'Check' })));
  ws.on('message', (d) => { const m = JSON.parse(String(d)); got.bytes += (d as Buffer).length; if (m.t === 'welcome') { got.maps = m.maps; ws.send(JSON.stringify(first)); } else if (m.t === 'joined') got.joined = m; else if (m.t === 'snap') { got.snaps++; got.last = m; } else if (m.t === 'error') got.error = m; });
  return { ws, got };
}
async function serve(port: number, dir: string) {
  const p = spawn(process.execPath, ['dist/server/server.mjs'], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', MAPS_DIR: dir }, stdio: ['ignore', 'pipe', 'inherit'] });
  let log = ''; p.stdout.on('data', (d) => { log += d; }); for (let i = 0; i < 100 && !log.includes('server on'); i++) await wait(100);
  return { p, log: () => log };
}
const opts = { name: 'big', map: 'strait200', mode: 'combined', objective: 'capture', isPublic: true, maxPlayers: 8, teamSize: 6, bots: true, difficulty: 'normal', timeLimit: 900 };
const a = await serve(18231, process.env.MAPS_DIR ?? 'maps');
try {
  const m = await get(18231, '/maps/map200/manifest.json'), j = JSON.parse(m.body.toString());
  check(m.code === 200 && j.id === 'map200', `manifest served, ${m.type}`);
  const t = await get(18231, '/maps/map200/base.bin'); check(t.code === 200 && t.body.length > 1e6, `tile served, ${t.body.length} bytes`);
  const none = await get(18231, '/maps/map200/land/0_0.bin'); check(none.code === 404, `missing tile gives ${none.code}`);
  for (const p of ['/maps/../package.json', '/maps/%2e%2e/%2e%2e/etc/passwd', '/maps/map200/..%2f..%2f..%2fetc/passwd', '/maps/map200']) { const r = await get(18231, p); check(r.code === 404 || r.code === 403 || r.type.includes('html'), `${p} gives ${r.code} ${r.type}`); }
  const one = join(18231, { t: 'create', opts }); await wait(2500);
  check(one.got.maps?.includes('strait200') && one.got.joined?.opts.map === 'strait200', `room made on ${one.got.joined?.opts.map}, server lists ${one.got.maps}`);
  const two = join(18231, { t: 'join', code: one.got.joined?.code }); await wait(6000);
  check(one.got.snaps > 60 && two.got.snaps > 60, `states received: ${one.got.snaps} and ${two.got.snaps}, ${(one.got.bytes / 1024 / 8.5).toFixed(0)} KB/s before compression, ${one.got.last?.e?.length} vehicles`);
  one.ws.close(); two.ws.close();
} finally { a.p.kill(); }
const b = await serve(18232, '/nonexistent');
try { const c = join(18232, { t: 'create', opts }); await wait(2500); check(c.got.joined?.opts.map === 'pacific' && !c.got.maps?.length, `without the data: server lists [${c.got.maps}], room falls back to ${c.got.joined?.opts.map}`); c.ws.close(); } finally { b.p.kill(); }
console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
