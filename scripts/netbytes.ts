// Snapshot traffic per player in a full room: one headless player in a 12 v 12 bot battle, counting the bytes of the
// messages it receives (as the game reads them) and the bytes that crossed the socket (after any compression).
// usage: npx tsx scripts/netbytes.ts [ws url] [seconds] [mode] [map]   (server running; SRV_PID=<pid> adds its CPU time;
// CLIENTS=n puts n players in the room, the rest of the 24 slots are bots; the figures are per player, averaged)
import WebSocket from 'ws';
import { readFileSync } from 'node:fs';
const [url = 'ws://127.0.0.1:8080/ws', secs = '30', mode = 'combined', map = 'pacific'] = process.argv.slice(2);
const V = 3;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (f: () => any, ms = 10000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timeout'); await wait(50); } };
const rss = () => { const pid = process.env.SRV_PID; if (!pid) return null; const m = /VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8')); return m ? Math.round(+m[1] / 1024) : null; };
const cpu = () => { const pid = process.env.SRV_PID; if (!pid) return NaN; const f = readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' '); return (+f[11] + +f[12]) / 100; };

const N = Math.max(1, Math.min(12, Number(process.env.CLIENTS ?? 1)));
function client(i: number) {
  const ws = new WebSocket(url);
  const c = { ws, token: '', code: '', me: -1, msgs: 0, snaps: 0, bytes: 0, snapBytes: 0, ents: 0, miss: 0, ev: 0, maxSnap: 0, gaps: [] as number[], lastAt: 0, counting: false, r0: 0,
    send: (m: any) => ws.send(JSON.stringify(m)), open: new Promise((r) => ws.on('open', r)) };
  ws.on('message', (d: Buffer) => {
    const s = d.toString(), m = JSON.parse(s);
    if (m.t === 'welcome') c.token = m.token;
    if (m.t === 'joined') c.code = m.code;
    if (m.t === 'spawned') c.me = m.e;
    if (!c.counting) return;
    c.msgs++; c.bytes += Buffer.byteLength(s);
    if (m.t === 'snap') {
      const now = performance.now();
      if (c.lastAt) c.gaps.push(now - c.lastAt);
      c.lastAt = now; c.snaps++; c.snapBytes += Buffer.byteLength(s); c.maxSnap = Math.max(c.maxSnap, Buffer.byteLength(s));
      c.ents += m.e.length; c.miss += m.m.length; c.ev += m.ev.length;
    }
  });
  return c;
}
(async () => {
  const cs = Array.from({ length: N }, (_, i) => client(i));
  for (const [i, c] of cs.entries()) { await c.open; c.send({ t: 'hello', v: V, name: 'Meter' + i }); await until(() => c.token); }
  cs[0].send({ t: 'create', opts: { name: 'Net bytes', map, mode, objective: 'capture', isPublic: false, maxPlayers: 12, teamSize: 12, bots: true, difficulty: 'normal' } });
  await until(() => cs[0].code);
  for (const c of cs.slice(1)) { c.send({ t: 'join', code: cs[0].code }); await until(() => c.code); }
  for (const c of cs) c.send({ t: 'spawn', vid: mode === 'air' ? 'f16c' : mode === 'naval' ? 'iowa' : 'm1a2', loadout: 0, at: mode === 'air' ? 'air' : mode === 'naval' ? 'naval' : 'ground' });
  await until(() => cs.every((c) => c.me > 0));
  const ping = setInterval(() => cs.forEach((c) => c.send({ t: 'ping', c: Date.now() })), 1000);
  await wait(8000); // bots spawn and get going
  const cpu0 = cpu(), t0 = performance.now();
  for (const c of cs) { c.r0 = (c.ws as any)._socket.bytesRead; c.counting = true; }
  await wait(+secs * 1000);
  for (const c of cs) c.counting = false;
  const dt = (performance.now() - t0) / 1000, used = cpu() - cpu0;
  clearInterval(ping);
  const sum = (f: (c: (typeof cs)[0]) => number) => cs.reduce((a, c) => a + f(c), 0);
  const snaps = sum((c) => c.snaps), bytes = sum((c) => c.bytes), wire = sum((c) => (c.ws as any)._socket.bytesRead - c.r0);
  const g = cs.flatMap((c) => c.gaps).sort((a, b) => a - b), q = (p: number) => g[Math.min(g.length - 1, Math.floor(p * g.length))];
  const out = {
    mode, map, players: N, seconds: +dt.toFixed(1), deflate: cs[0].ws.extensions || 'none',
    snapsPerSec: +(snaps / N / dt).toFixed(1), entsPerSnap: +(sum((c) => c.ents) / snaps).toFixed(1), missilesPerSnap: +(sum((c) => c.miss) / snaps).toFixed(2), eventsPerSnap: +(sum((c) => c.ev) / snaps).toFixed(2),
    snapBytesAvg: Math.round(sum((c) => c.snapBytes) / snaps), snapBytesMax: Math.max(...cs.map((c) => c.maxSnap)),
    messageKBps: +(bytes / N / dt / 1024).toFixed(1), wireKBps: +(wire / N / dt / 1024).toFixed(1), ratio: +(wire / bytes).toFixed(3),
    snapGapMs: { p50: +q(0.5).toFixed(1), p95: +q(0.95).toFixed(1), max: +g[g.length - 1].toFixed(1) },
    serverCpuPct: Number.isNaN(used) ? null : +(used / dt * 100).toFixed(1), serverRssMB: rss(),
  };
  console.log(JSON.stringify(out));
  for (const c of cs) c.ws.close();
  process.exit(0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
