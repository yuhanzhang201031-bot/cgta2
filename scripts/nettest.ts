// Two headless WebSocket clients: A creates a room, B joins by code; both spawn and must see each other.
// Also checks reconnect with the session token and the public room list.
import WebSocket from 'ws';
import { skinsFor } from '../src/shared/skins';
import { VEHICLES } from '../src/shared/vehicles';
const URL = process.argv[2] ?? 'ws://127.0.0.1:8080/ws';
const V = 3;
function client(name: string, token?: string) {
  const ws = new WebSocket(URL);
  const c: any = { ws, name, token, msgs: [] as any[], snaps: 0, lastSnap: null, me: -1, pid: 0, code: '' };
  ws.on('message', (d) => { const m = JSON.parse(d.toString()); c.msgs.push(m.t); if (m.t === 'welcome') { c.token = m.token; c.pid = m.pid; } if (m.t === 'joined') c.code = m.code, c.joined = m; if (m.t === 'snap') { c.snaps++; c.lastSnap = m; } if (m.t === 'spawned') c.me = m.e; if (m.t === 'rooms') c.rooms = m.list; if (m.t === 'pong') c.pong = Date.now() - m.c; });
  c.open = new Promise((r) => ws.on('open', () => { ws.send(JSON.stringify({ t: 'hello', v: V, name, token })); r(0); }));
  c.send = (m: any) => ws.send(JSON.stringify(m));
  return c;
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (f: () => any, ms = 8000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timeout'); await wait(50); } };
const ok = (c: boolean, m: string) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const A = client('Alice'); await A.open; await until(() => A.token);
  A.send({ t: 'create', opts: { name: 'Net test', map: 'desert', mode: 'ground', objective: 'capture', isPublic: true, maxPlayers: 4, teamSize: 4, bots: true, difficulty: 'normal', tod: 'dusk' } });
  await until(() => A.code); ok(!!A.code, 'A created room ' + A.code);
  const B = client('Bob'); await B.open; await until(() => B.token);
  B.send({ t: 'list' }); await until(() => B.rooms); ok(B.rooms.some((r: any) => r.code === A.code), 'B sees room in public list');
  ok(B.rooms.find((r: any) => r.code === A.code)?.tod === 'dusk', 'room list carries the time of day');
  B.send({ t: 'join', code: A.code }); await until(() => B.code); ok(B.code === A.code, 'B joined by code, team ' + B.joined.team + ' vs A team ' + A.joined.team);
  ok(B.joined.opts?.tod === 'dusk', 'joining player gets the time of day');
  A.send({ t: 'spawn', vid: 'm1a2', loadout: 0, at: 'ground', skin: 'winter' }); B.send({ t: 'spawn', vid: 't90m', loadout: 0, at: 'ground', skin: 'not-a-skin' });
  await until(() => A.me > 0 && B.me > 0); ok(true, `spawned A=${A.me} B=${B.me}`);
  await wait(600);
  const seen = (c: any, id: number) => c.lastSnap?.e.some((e: any) => e[0] === id);
  ok(seen(A, B.me), 'A sees B entity in snapshots'); ok(seen(B, A.me), 'B sees A entity in snapshots');
  // paint schemes: A's choice reaches B; B's unknown id falls back to the factory finish; stats are unchanged
  const skA = B.lastSnap.e.find((e: any) => e[0] === A.me)[26], skB = A.lastSnap.e.find((e: any) => e[0] === B.me)[26];
  ok(skA === skinsFor(VEHICLES.m1a2).indexOf('winter') && skB === 0, `skins synced: B sees A in scheme #${skA} (winter), A sees B in #${skB} (factory after an invalid id)`);
  // A moves: send states; B must see A's position change
  const before = B.lastSnap.e.find((e: any) => e[0] === A.me);
  const sx = before[3], sz = before[5];
  for (let i = 0; i < 20; i++) { A.send({ t: 'st', d: [sx + i * 0.5, before[4], sz, 0, 0, 0, 1, 5, 0, 0, sx, 0, sz + 100, 1, 0, 0, 0, 8], trig: 0, ws: 0 }); await wait(50); }
  await wait(200);
  const after = B.lastSnap.e.find((e: any) => e[0] === A.me);
  ok(Math.abs(after[3] - (sx + 9.5)) < 0.6, `B sees A move (${sx.toFixed(1)} -> ${after[3]})`);
  A.send({ t: 'ping', c: Date.now() }); await until(() => A.pong !== undefined); ok(true, 'ping rtt ' + A.pong + 'ms');
  ok(A.snaps > 10 && B.snaps > 10, `snapshots flowing A=${A.snaps} B=${B.snaps}`);
  // the server compresses messages unless started with WS_DEFLATE_LEVEL=0
  if (process.env.WS_DEFLATE_LEVEL === '0') ok(!A.ws.extensions, 'messages not compressed (server started with WS_DEFLATE_LEVEL=0)');
  else ok(A.ws.extensions.includes('permessage-deflate'), `messages compressed (extensions: "${A.ws.extensions}")`);
  // reconnect B with token
  const tok = B.token; B.ws.terminate(); await wait(400);
  const B2 = client('Bob', tok); await B2.open; await until(() => B2.code, 5000);
  ok(B2.code === A.code && B2.joined.resumed && B2.pid === B.pid, 'B reconnected to same room with same player');
  await wait(400); ok(seen(B2, A.me) && B2.joined.ent === B.me, 'B2 still controls its tank and sees A');
  const bytes = JSON.stringify(A.lastSnap).length; console.log('snapshot size ~' + bytes + ' bytes, entities ' + A.lastSnap.e.length);
  A.ws.close(); B2.ws.close(); process.exit();
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
