// Steel Horizon multiplayer server: serves the built client and runs authoritative game rooms over WebSocket.
import { createServer, IncomingMessage, ServerResponse } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, dirname, sep } from 'node:path';
import { pipeline } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { RawData, WebSocketServer, WebSocket } from 'ws';
import { Room, makeCode, sanitizeOpts } from '../shared/room';
import { PROTOCOL_VERSION } from '../shared/protocol';
import { BIG_MAPS } from '../shared/maps';
import { openBigMap } from './bigmaps';
import { warmGunnery } from '../shared/mapFit';

const PORT = Number(process.env.PORT ?? 8080);
const HOST = process.env.HOST ?? '0.0.0.0';
const here = dirname(fileURLToPath(import.meta.url));
const STATIC_DIR = resolve(process.env.STATIC_DIR ?? join(here, '../client'));
/** Streamed map tiles: a folder per map. Served under /maps/, and read from here by the matches themselves. */
const MAPS_DIR = resolve(process.env.MAPS_DIR ?? join(here, '../../maps'));
const MAX_ROOMS = Number(process.env.MAX_ROOMS ?? 40);
const RESUME_WINDOW_MS = 90_000;
const EMPTY_ROOM_MS = 60_000;

interface Session { token: string; pid: number; name: string; ws: WebSocket | null; room: Room | null; droppedAt: number; msgCount: number; msgWindow: number }

const rooms = new Map<string, Room>();
const sessions = new Map<string, Session>();
let nextPid = 1;

const log = (...a: unknown[]) => console.log(new Date().toISOString(), ...a);
// 舰炮弹道表启动时先算好，免得第一局海战开打时卡一下（mapFit.ts warmGunnery）
warmGunnery();

const bigMaps = BIG_MAPS.filter((m) => {
  try { return openBigMap(m.tiles!, MAPS_DIR); } catch (e) { log('map', m.id, 'not loaded:', (e as Error).message); return false; }
}).map((m) => m.id);
log('streamed maps:', bigMaps.length ? bigMaps.join(', ') : 'none installed (' + MAPS_DIR + ')');

// ------------------------------------------------------------------------------- static files
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm',
};

/** File types `scripts/precompress.mjs` writes .br and .gz copies of (files under 1 KB are left plain). */
const PRECOMPRESSED = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt', '.webmanifest', '.wasm']);

function serveStatic(req: IncomingMessage, res: ServerResponse) {
  // an address that cannot be read (a stray %, //) is the caller's mistake: 400, never an exception that ends the process
  let url: URL, p: string;
  try { url = new URL(req.url ?? '/', 'http://x'); p = decodeURIComponent(url.pathname); }
  catch { res.writeHead(400, { 'content-type': 'text/plain' }); res.end('bad address'); return; }
  if (url.pathname === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: sessions.size, v: PROTOCOL_VERSION })); return; }
  if (url.pathname === '/api/rooms') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }); res.end(JSON.stringify(publicRooms())); return; }
  if (p.endsWith('/')) p += 'index.html';
  if (p.startsWith('/maps/')) { serveTile(req, res, p.slice(6)); return; }
  const file = normalize(join(STATIC_DIR, p));
  if (!file.startsWith(STATIC_DIR)) { res.writeHead(403); res.end(); return; }
  let target = file;
  if (!existsSync(target) || !statSync(target).isFile()) target = join(STATIC_DIR, 'index.html');
  if (!existsSync(target)) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Client not built. Run "npm run build" first.'); return; }
  const ext = extname(target);
  const immutable = target.includes(`${join(STATIC_DIR, 'assets')}`);
  // text files go out as the .br or .gz copy the build wrote beside them when the browser takes that encoding
  const enc = PRECOMPRESSED.has(ext) ? pickEncoding(req.headers['accept-encoding'], target) : null;
  res.writeHead(200, {
    'content-type': MIME[ext] ?? 'application/octet-stream', 'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
    ...(enc ? { 'content-encoding': enc.name } : {}), vary: 'Accept-Encoding',
  });
  if (req.method === 'HEAD') { res.end(); return; }
  sendFile(enc ? target + enc.ext : target, res);
}

/** Map tiles: a missing one is a plain 404 (never the page), and one that is there never changes under its name. */
function serveTile(req: IncomingMessage, res: ServerResponse, p: string) {
  const file = normalize(join(MAPS_DIR, p));
  if (!file.startsWith(MAPS_DIR + sep) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('no such tile'); return; }
  const ext = extname(file);
  res.writeHead(200, { 'content-type': MIME[ext] ?? 'application/octet-stream', 'content-length': statSync(file).size, 'cache-control': ext === '.json' ? 'no-cache' : 'public, max-age=604800', 'access-control-allow-origin': '*' });
  if (req.method === 'HEAD') { res.end(); return; }
  sendFile(file, res);
}

/** Streams a file out. One that cannot be read ends this answer only, and a caller who hangs up half way leaves no file open. */
function sendFile(file: string, res: ServerResponse) { pipeline(createReadStream(file), res, () => { /* pipeline has closed both ends */ }); }

/** Brotli, else gzip, when the request accepts it (q > 0) and the precompressed copy exists. */
function pickEncoding(header: string | string[] | undefined, file: string): { name: string; ext: string } | null {
  const ok = new Set<string>();
  for (const part of String(header ?? '').split(',')) {
    const [name, ...params] = part.trim().toLowerCase().split(';');
    const q = params.map((x) => x.trim()).find((x) => x.startsWith('q='));
    if (name && (!q || Number(q.slice(2)) > 0)) ok.add(name);
  }
  if (ok.has('br') && existsSync(file + '.br')) return { name: 'br', ext: '.br' };
  if (ok.has('gzip') && existsSync(file + '.gz')) return { name: 'gzip', ext: '.gz' };
  return null;
}

function publicRooms() {
  return [...rooms.values()].filter((r) => r.opts.isPublic).map((r) => r.info()).sort((a, b) => b.players - a.players);
}

// ------------------------------------------------------------------------------- websocket
const http = createServer(serveStatic);
// permessage-deflate (all browsers offer it), keeping the window between messages so each snapshot can refer back
// to the last one. Level 1 sends 29% of the plain bytes for about 2.6 ms of CPU per player per second; level 6 sends
// 23% for twice the CPU (`scripts/netbytes.ts`, REBUILD_REPORT.md). WS_DEFLATE_LEVEL=0 turns it off.
const DEFLATE_LEVEL = Math.max(0, Math.min(9, Number(process.env.WS_DEFLATE_LEVEL ?? 1)));
const wss = new WebSocketServer({
  server: http, path: '/ws', maxPayload: 32 * 1024,
  perMessageDeflate: DEFLATE_LEVEL > 0 ? { threshold: 256, zlibDeflateOptions: { level: DEFLATE_LEVEL, memLevel: 8 } } : false,
});

// a snapshot is the same for every player in a room apart from its private part (`me`): serialise the rest once
const snapHead = new WeakMap<object, string>();
function send(ws: WebSocket | null, msg: any) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    if (msg.t === 'snap') {
      // drop snapshots for clients that cannot keep up instead of buffering unbounded data
      if (ws.bufferedAmount > 512 * 1024) return;
      let head = snapHead.get(msg.e);
      if (head === undefined) { const { me: _me, ...rest } = msg; head = JSON.stringify(rest).slice(0, -1); snapHead.set(msg.e, head); }
      ws.send(msg.me === undefined ? head + '}' : head + ',"me":' + JSON.stringify(msg.me) + '}');
      return;
    }
    ws.send(JSON.stringify(msg));
  }
}

function leaveRoom(s: Session) {
  if (!s.room) return;
  s.room.leave(s.pid);
  s.room = null;
}

function cleanName(n: any) {
  const v = String(n ?? '').replace(/[^\p{L}\p{N} _\-.]/gu, '').trim().slice(0, 16);
  return v || 'Pilot' + Math.floor(Math.random() * 900 + 100);
}

wss.on('connection', (ws, req) => {
  let s: Session | null = null;
  const ip = req.socket.remoteAddress;
  const onMessage = (raw: RawData) => {
    let msg: any;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (!msg || typeof msg.t !== 'string') return;
    if (!s) {
      if (msg.t !== 'hello') return;
      if (msg.v !== PROTOCOL_VERSION) { send(ws, { t: 'error', code: 'version', m: 'Client and server versions differ. Reload the page.' }); ws.close(); return; }
      const prev = typeof msg.token === 'string' ? sessions.get(msg.token) : undefined;
      if (prev) {
        // reconnect: take over the existing session
        if (prev.ws && prev.ws !== ws) { try { prev.ws.close(4000, 'replaced'); } catch { /* ignore */ } }
        s = prev; s.ws = ws; s.droppedAt = 0;
        if (msg.name) s.name = cleanName(msg.name);
        send(ws, { t: 'welcome', pid: s.pid, token: s.token, name: s.name, maps: bigMaps });
        if (s.room && rooms.get(s.room.code) === s.room) {
          const sess = s;
          s.room.resume(s.pid, (m) => send(sess.ws, m));
          log('resume', s.name, s.room.code);
        } else s.room = null;
      } else {
        s = { token: randomBytes(16).toString('hex'), pid: nextPid++, name: cleanName(msg.name), ws, room: null, droppedAt: 0, msgCount: 0, msgWindow: Date.now() };
        sessions.set(s.token, s);
        send(ws, { t: 'welcome', pid: s.pid, token: s.token, name: s.name, maps: bigMaps });
        log('hello', s.name, ip);
      }
      return;
    }
    // simple flood protection
    const now = Date.now();
    if (now - s.msgWindow > 1000) { s.msgWindow = now; s.msgCount = 0; }
    if (++s.msgCount > 150) return;
    const sess = s;
    switch (msg.t) {
      case 'ping':
        send(ws, { t: 'pong', c: msg.c, n: now });
        if (s.room && typeof msg.rtt === 'number') s.room.setPing(s.pid, msg.rtt);
        return;
      case 'list': send(ws, { t: 'rooms', list: publicRooms() }); return;
      case 'create': {
        if (rooms.size >= MAX_ROOMS) { send(ws, { t: 'error', code: 'full', m: 'The server has reached its room limit. Try joining an existing room.' }); return; }
        const opts = sanitizeOpts(msg.opts); // before leaving the old room: unusable options must not cost the player it
        leaveRoom(s);
        let code = makeCode();
        while (rooms.has(code)) code = makeCode();
        const room = new Room(code, opts);
        rooms.set(code, room);
        s.room = room;
        room.join(s.pid, s.name, s.token, (m) => send(sess.ws, m));
        log('create', code, room.opts.map, room.opts.mode, 'by', s.name);
        return;
      }
      case 'join': {
        const code = String(msg.code ?? '').toUpperCase().trim();
        const room = rooms.get(code);
        if (!room) { send(ws, { t: 'error', code: 'noroom', c: code, m: `No room with code ${code}.` }); return; }
        if (s.room === room) { room.resume(s.pid, (m) => send(sess.ws, m)); return; }
        if (room.full()) { send(ws, { t: 'error', code: 'roomfull', m: 'That room is full.' }); return; }
        leaveRoom(s);
        s.room = room;
        room.join(s.pid, s.name, s.token, (m) => send(sess.ws, m));
        log('join', code, s.name);
        return;
      }
      case 'leave': leaveRoom(s); send(ws, { t: 'left' }); return;
      default:
        if (s.room) s.room.message(s.pid, msg);
    }
  };
  // fields come straight from the network, so one of the wrong kind can throw anywhere in there: that message is
  // dropped (the first from each connection is logged) and every room plays on
  let logged = false;
  ws.on('message', (raw) => {
    try { onMessage(raw); } catch (err) { if (!logged) { logged = true; log('bad message from', s?.name ?? ip, (err as Error).message); } }
  });
  ws.on('close', () => {
    if (!s || s.ws !== ws) return;
    s.ws = null; s.droppedAt = Date.now();
    if (s.room) s.room.drop(s.pid);
  });
  ws.on('error', () => { /* close follows */ });
});

// ------------------------------------------------------------------------------- loops
let last = performance.now();
setInterval(() => {
  const now = performance.now();
  const el = (now - last) / 1000; last = now;
  for (const r of rooms.values()) {
    try { r.advance(el); } catch (err) { log('room error', r.code, err); }
  }
}, 1000 / 40);

setInterval(() => {
  const now = Date.now();
  for (const [tok, s] of sessions) {
    if (!s.ws && s.droppedAt && now - s.droppedAt > RESUME_WINDOW_MS) { leaveRoom(s); sessions.delete(tok); }
  }
  for (const [code, r] of rooms) {
    if (r.connectedCount() === 0) {
      if (!r.emptySince) r.emptySince = now;
      else if (now - r.emptySince > EMPTY_ROOM_MS) {
        for (const s of sessions.values()) if (s.room === r) s.room = null;
        rooms.delete(code); r.close(); log('close room', code);
      }
    } else r.emptySince = 0;
  }
}, 5000);

http.listen(PORT, HOST, () => log(`Steel Horizon server on http://${HOST}:${PORT} (static: ${STATIC_DIR})`));
