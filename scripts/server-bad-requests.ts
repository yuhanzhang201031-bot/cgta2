// Does a badly formed request take the multiplayer server down? Starts the real server on a free port with a small
// made-up site and map folder, sends bad addresses, bad WebSocket messages and broken-off downloads one at a time,
// and after each one checks that the same process still answers and a player already in a match still gets snapshots.
// Usage: npx tsx scripts/server-bad-requests.ts [server entry, default src/server/index.ts]
import { ChildProcess, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, truncateSync, writeFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import WebSocket from 'ws';
import { PROTOCOL_VERSION } from '../src/shared/protocol';

const entry = resolve(process.argv[2] ?? 'src/server/index.ts');
const root = mkdtempSync(join(tmpdir(), 'bad-requests-')), site = join(root, 'client'), maps = join(root, 'maps');
mkdirSync(join(site, 'assets'), { recursive: true }); mkdirSync(join(maps, 'demo'), { recursive: true });
writeFileSync(join(site, 'index.html'), '<title>home</title>');
writeFileSync(join(site, 'assets', '地图 50%.txt'), 'named');
// a .br copy that cannot be read (it is a folder): the file system fails after the headers have gone out
writeFileSync(join(site, 'broken.js'), 'let a;'); mkdirSync(join(site, 'broken.js.br'));
writeFileSync(join(maps, 'demo', 'tile.bin'), 'tile');
writeFileSync(join(maps, 'demo', 'big.bin'), ''); truncateSync(join(maps, 'demo', 'big.bin'), 64 << 20);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (f: () => unknown, what: string, ms = 10_000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('no ' + what); await wait(20); } };
const freePort = () => new Promise<number>((done) => { const s = createServer().listen(0, '127.0.0.1', () => { const p = (s.address() as any).port; s.close(() => done(p)); }); });
let bad = 0;
const ok = (c: boolean, m: string) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };

let port = 0, server: ChildProcess, output = '';
async function start() {
  port = await freePort(); output = '';
  server = spawn(process.execPath, [...(entry.endsWith('.ts') ? ['--import', 'tsx'] : []), entry], { env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', STATIC_DIR: site, MAPS_DIR: maps }, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const s of [server.stdout!, server.stderr!]) s.on('data', (d) => { output = (output + d).slice(-20_000); });
  await until(() => output.includes('server on http') || dead(), 'server start', 30_000);
  if (dead()) throw new Error('the server did not start:\n' + output);
}
const dead = () => server.exitCode !== null || server.signalCode !== null;

/** One raw request, so the address reaches the server exactly as written. Status 0: closed without an answer. */
const get = (path: string, headers = '', method = 'GET') => new Promise<{ status: number; body: string }>((done) => {
  let text = ''; const s = connect(port, '127.0.0.1', () => s.write(`${method} ${path} HTTP/1.1\r\nHost: x\r\n${headers}Connection: close\r\n\r\n`));
  s.setTimeout(5000, () => s.destroy()); s.on('data', (d) => { text += d.toString('utf8'); }); s.on('error', () => { /* close follows */ });
  s.on('close', () => done({ status: Number(/^HTTP\/1\.1 (\d+)/.exec(text)?.[1] ?? 0), body: text.split('\r\n\r\n').slice(1).join('\r\n\r\n') }));
});
/** Asks for a big file and hangs up once the first bytes arrive. */
const hangUp = () => new Promise<void>((done) => { const s = connect(port, '127.0.0.1', () => s.write('GET /maps/demo/big.bin HTTP/1.1\r\nHost: x\r\n\r\n')); s.once('data', () => s.destroy()); s.on('error', () => { /* close follows */ }); s.on('close', () => done()); });

interface Client { ws: WebSocket; snaps: number; got: Record<string, any>; send(m: unknown): void; raw(m: string | Buffer): void }
async function player(hello = true): Promise<Client> {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`), c: Client = { ws, snaps: 0, got: {}, send: (m) => ws.send(JSON.stringify(m)), raw: (m) => ws.send(m) };
  ws.on('error', () => { /* seen as a closed socket */ });
  ws.on('message', (d) => { const m = JSON.parse(d.toString()); c.got[m.t] = m; if (m.t === 'snap') c.snaps++; });
  await new Promise<void>((r) => { ws.on('open', () => r()); ws.on('close', () => r()); });
  if (hello) { c.send({ t: 'hello', v: PROTOCOL_VERSION, name: 'Tester' }); await until(() => c.got.welcome, 'welcome'); }
  return c;
}
async function inMatch() {
  const c = await player();
  c.send({ t: 'create', opts: { map: 'desert', mode: 'ground', maxPlayers: 8, teamSize: 2 } }); await until(() => c.got.joined, 'room');
  c.send({ t: 'spawn', vid: 'm1a2', loadout: 0, at: 'ground' }); await until(() => c.got.spawned?.ok, 'tank');
  return c;
}

let watcher: Client;
/** Runs one bad request, then checks the server; a server that went down is started again so the rest still get a turn. */
async function survives(name: string, run: () => Promise<string | void>) {
  let wrong: string | void;
  try { wrong = await run(); } catch (e) { wrong = (e as Error).message; }
  await wait(60);
  if (!dead()) {
    const snaps = watcher.snaps, h = await get('/health');
    try { await until(() => watcher.snaps > snaps + 1 || dead(), 'snapshots', 3000); } catch (e) { wrong ||= 'the other player gets ' + (e as Error).message; }
    if (!dead() && h.status !== 200) wrong ||= 'health answers ' + h.status;
    if (output.includes('room error')) wrong ||= 'a room stopped stepping';
  }
  if (!dead()) { ok(!wrong, name + (wrong ? ': ' + wrong : '')); return; }
  ok(false, `${name}: the server exited (${/^\w*Error.*$/m.exec(output)?.[0] ?? 'code ' + server.exitCode})`);
  await start(); watcher = await inMatch();
}
const answers = (path: string, want: number, headers = '', method = 'GET') => survives(`${method} ${path} -> ${want}`, async () => { const r = await get(path, headers, method); if (r.status !== want) return 'answered ' + (r.status || 'nothing'); });

// JSON objects that JavaScript cannot turn into text or a number
const knot = { toString: 1, valueOf: 1 };
const deep = '['.repeat(15_000) + ']'.repeat(15_000);

try {
  await start(); watcher = await inMatch();

  for (const p of ['/%', '/%zz', '/%E0%A4%A', '/assets/%c0%af', '/maps/%', '//', '///', 'http://[', 'http://x:99999/']) await answers(p, 400);
  await answers('/%', 400, '', 'HEAD');
  await answers('/%00', 200); await answers('/maps/%00', 404); await answers('/maps/../../../etc/passwd', 200); await answers('/maps/..%2f..%2fclient%2findex.html', 404);
  await survives('GET /broken.js, unreadable on disk', async () => { await get('/broken.js', 'Accept-Encoding: br\r\n'); });
  await survives('60 map downloads broken off half way', async () => {
    const files = () => readdirSync(`/proc/${server.pid}/fd`).length, before = process.platform === 'linux' ? files() : 0;
    for (let i = 0; i < 6; i++) await Promise.all(Array.from({ length: 10 }, hangUp));
    await wait(300);
    if (process.platform === 'linux' && !dead() && files() > before + 10) return `${files() - before} files left open`;
  });

  const ws = (name: string, run: (c: Client) => unknown, opts: 'new' | 'lobby' | 'match' = 'lobby') => survives('ws ' + name, async () => {
    const c = opts === 'match' ? await inMatch() : await player(opts !== 'new');
    await run(c); await wait(60);
    // the sender is still served too: bad messages are ignored, not punished
    if (!dead() && opts !== 'new') { delete c.got.pong; c.send({ t: 'ping', c: 7 }); await until(() => c.got.pong?.c === 7 || dead(), 'answer to the sender'); }
    c.ws.terminate();
  });
  await ws('broken JSON and non-objects', (c) => { for (const m of ['', '{', 'null', '1', '"x"', '[]', '{"t":1}', '{"t":{}}']) c.raw(m); c.raw(Buffer.from([0xff, 0, 1])); });
  await ws('hello with an unusable name', (c) => c.send({ t: 'hello', v: PROTOCOL_VERSION, name: knot }), 'new');
  await ws('hello with an unusable token', (c) => c.send({ t: 'hello', v: PROTOCOL_VERSION, token: knot }), 'new');
  await ws('invalid text frame', (c) => { (c.ws as any)._socket.write(Buffer.from([0x81, 0x82, 0, 0, 0, 0, 0xff, 0xff])); }, 'new');
  await ws('message over the size limit', (c) => c.raw('x'.repeat(40_000)), 'new');
  for (const k of ['name', 'map', 'mode', 'maxPlayers', 'teamSize', 'timeLimit', 'tod', 'front', 'frontSide', 'radar']) await ws(`create with an unusable ${k}`, (c) => c.send({ t: 'create', opts: { [k]: knot } }));
  await ws('create with no usable options', (c) => { for (const opts of [null, 1, 'x', []]) c.send({ t: 'create', opts }); });
  await ws('a bad create keeps the player in the room', async (c) => {
    c.send({ t: 'create', opts: { name: knot } }); await wait(100);
    const n = c.snaps; await until(() => c.snaps > n + 1 || dead(), 'snapshots for the sender', 3000);
  }, 'match');
  await ws('join with an unusable code', (c) => c.send({ t: 'join', code: knot }));
  await ws('ping nested 15,000 deep', (c) => c.raw(`{"t":"ping","c":${deep}}`));
  await ws('ping with an unusable rtt', (c) => { c.send({ t: 'ping', rtt: knot }); c.raw('{"t":"ping","rtt":1e999}'); }, 'match');
  for (const m of [{ t: 'spawn', vid: knot }, { t: 'spawn', vid: 'm1a2', loadout: knot }, { t: 'spawn', vid: '__proto__' }, { t: 'chat', m: knot }, { t: 'st', trig: knot }, { t: 'st', ws: knot }, { t: 'st', d: [knot] }, { t: 'st', d: Array(18).fill(1e300), sh: 1e300, lock: 1e300 }, { t: 'act', a: 'shell', v: knot }, { t: 'act', a: 'adpri', v: knot }, { t: 'act', a: 'radar', v: knot }, { t: 'act', a: knot }])
    await ws(JSON.stringify(m).slice(0, 60), (c) => c.send(m), 'match');

  // ordinary use is unchanged
  const home = await get('/'), route = await get('/some/page?x=%'), named = await get('/assets/' + encodeURIComponent('地图 50%.txt')), tile = await get('/maps/demo/tile.bin'), list = await get('/api/rooms');
  ok(home.status === 200 && home.body.includes('home'), 'the page'); ok(route.status === 200 && route.body.includes('home'), 'an unknown address gives the page');
  ok(named.status === 200 && named.body.includes('named'), 'a file with a % and Chinese in its name'); ok(tile.status === 200 && tile.body === 'tile', 'a map tile');
  ok(list.status === 200 && list.body.includes('"code"'), 'the room list');
  const a = await inMatch(), b = await player(); b.send({ t: 'join', code: a.got.joined.code }); await until(() => b.got.joined, 'join');
  ok(b.got.joined.code === a.got.joined.code, 'two players meet in one room');
  a.ws.terminate(); b.ws.terminate();
} catch (e) { ok(false, 'could not finish: ' + (e as Error).message); } finally {
  server!?.kill(); rmSync(root, { recursive: true, force: true });
}
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
