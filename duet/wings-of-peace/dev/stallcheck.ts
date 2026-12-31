// Does a stalled page lose its online connection? One browser joins an online room (dev server with the game server on
// :8080, or the production build), spawns, and then the page's main thread is blocked for a few seconds at a time (a
// busy loop, standing in for a long frame or shader compile). After each stall it reports the connection status
// changes and how many WebSockets the page opened. With SERVER_PID set it then pauses that server process for 15 s
// (the connection stays open but nothing comes back) and reports when the client noticed and whether it got back in.
// usage: [SERVER_PID=n] npx tsx dev/stallcheck.ts [stalls in s, comma separated] [url]
import { chromium } from 'playwright-core';
const [stallsS = '3,6,9,12', url = 'http://localhost:5201/'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 640, height: 360 } });
await p.addInitScript(`window.__name = (f) => f; window.__ws = 0; window.__st = [];
const W = window.WebSocket; window.WebSocket = class extends W { constructor(...a) { super(...a); window.__ws++; } };`);
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(url);
await p.evaluate(() => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, lang: 'en', gfx: { preset: 'low', renderScale: 0.5, antialias: false, shadows: 0, waterReflections: 'sky', viewDistance: 4000, treeDensity: 0.2, particles: 1000, clouds: 0.3, terrainDetail: 2, detailNormals: false, effects: 'low' } })));
await p.reload(); await p.waitForSelector('#name'); await p.fill('#name', 'Stall');
await p.click('#b-online');
await p.waitForFunction(() => document.querySelector('#conn')?.classList.contains('online'), null, { timeout: 15000 });
await p.click('#create'); await p.selectOption('#mode', 'ground'); await p.click('#go');
await p.waitForSelector('#spawn', { timeout: 180000 });
await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 60000 });
await p.click('#spawn');
await p.waitForFunction(() => (window as any).app?.game?.alive, null, { timeout: 30000 });
await p.evaluate(() => { const w = window as any, tr = w.app.game.transport, f = tr.onStatus.bind(tr); tr.onStatus = (s: string, d?: string) => { w.__st.push(Math.round(performance.now()) + ':' + s); f(s, d); }; });
await p.waitForTimeout(3000);
for (const s of stallsS.split(',').map(Number)) {
  const ws0 = await p.evaluate(() => (window as any).__ws);
  await p.evaluate((s) => { const t = performance.now(); while (performance.now() - t < s * 1000) { /* blocked */ } }, s);
  await p.waitForTimeout(4000);
  const r = await p.evaluate(() => { const w = window as any, tr = w.app.game.transport; const st = w.__st.splice(0); return { status: tr.status, ping: tr.ping, sockets: w.__ws, changes: st }; });
  console.log(`stall ${s} s: new sockets ${r.sockets - ws0}, status now ${r.status}, ping ${r.ping} ms, status changes ${JSON.stringify(r.changes)}`);
  await p.waitForTimeout(3000);
}
// a server that really stops answering (process paused: the connection stays open, nothing comes back) must still be
// noticed, and the client must get back in once the server answers again. SERVER_PID names the server process.
if (process.env.SERVER_PID) {
  const { execSync } = await import('child_process');
  const pid = process.env.SERVER_PID;
  const ws0 = await p.evaluate(() => (window as any).__ws);
  execSync(`kill -STOP ${pid}`);
  const t0 = await p.evaluate(() => performance.now());
  await p.waitForTimeout(15000);
  const mid = await p.evaluate(() => { const w = window as any; return { status: w.app.game.transport.status, changes: w.__st.splice(0) }; });
  execSync(`kill -CONT ${pid}`);
  await p.waitForFunction(() => (window as any).app.game.transport.status === 'online', null, { timeout: 60000 }).catch(() => {});
  const end = await p.evaluate(() => { const w = window as any; return { status: w.app.game.transport.status, changes: w.__st.splice(0), sockets: w.__ws }; });
  const firstDrop = mid.changes.length ? Number(String(mid.changes[0]).split(':')[0]) - t0 : -1;
  console.log(`server paused 15 s: status after ${mid.status} (first change ${Math.round(firstDrop)} ms after the pause, ${JSON.stringify(mid.changes)}); resumed: status ${end.status}, new sockets ${end.sockets - ws0}, changes ${JSON.stringify(end.changes)}`);
}
console.log(errs.length ? errs : 'no page errors');
await b.close();
