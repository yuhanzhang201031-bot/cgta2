// Online supersonic check: two real browser clients in one room on the real server (the production build on :8080 or
// the dev server). Alpha flies a jet in level flight at full throttle and afterburner; Bravo joins the same room and
// reads Alpha's jet from its own snapshots (speed, height, afterburner flag), which is what drives that jet's model,
// sound and sonic effects on Bravo's screen. The server rejects position jumps, so unlike dev/machcheck.ts the jet is
// not moved back at the map edge: the run lasts one crossing, flown toward the far corner, and ends 500 m from the edge.
// The room is created without bots so nothing shoots the jet down.
// Usage: npx tsx dev/mpjet.ts [vid] [url] [shotDir] [simSeconds]   (ALT=metres to fly at, default 4000)
import { chromium, Page } from 'playwright-core';
const vid = process.argv[2] ?? 'f22', url = process.argv[3] ?? 'http://localhost:8080/', out = process.argv[4] ?? '', T = Number(process.argv[5] ?? 60);
const ALT = Number(process.env.ALT ?? 4000);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs: string[] = [];
const ISA = (v: number, h: number) => v / Math.sqrt(1.4 * 287.05 * (288.15 - 0.0065 * Math.min(Math.max(h, 0), 11000)));
async function open(name: string, w: number, h: number): Promise<Page> {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
  p.on('pageerror', (e) => errs.push(name + ' pageerror: ' + e.message));
  await p.goto(url, { timeout: 120000 });
  await p.evaluate(() => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, gfx: { preset: 'low', effects: 'low', shadows: 0, renderScale: 0.5 } })));
  await p.reload({ timeout: 120000 });
  await p.waitForSelector('#name', { timeout: 120000 }); await p.fill('#name', name);
  await p.click('#b-online');
  await p.waitForFunction(() => document.querySelector('#conn')?.classList.contains('online'), null, { timeout: 15000 });
  return p;
}
const G = (p: Page, f: string) => p.evaluate(`(() => { const g = window.app.game; return ${f}; })()`) as Promise<any>;
const A = await open('Alpha', out ? 1280 : 640, out ? 720 : 360);
await A.click('#create');
await A.selectOption('#mode', 'air'); await A.selectOption('#ts', '2');
await A.evaluate(() => { const c = document.querySelector('#bots') as HTMLInputElement; if (c.checked) c.click(); });
await A.click('#go');
await A.waitForSelector('#spawn', { timeout: 180000 });
const code = await G(A, 'g.code');
const B = await open('Bravo', 480, 270);
await B.fill('#code', code); await B.click('#join');
await B.waitForSelector('#spawn', { timeout: 180000 });
await A.bringToFront();
await A.click('.tab[data-c="jet"]').catch(() => {}); await A.waitForTimeout(300);
await A.click(`.vitem[data-v="${vid}"]`); await A.waitForTimeout(300);
await A.click('.at[data-at="air"]').catch(() => {}); await A.waitForTimeout(200);
await A.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
await A.click('#spawn');
await A.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 20000 });
// head for the far corner (the longest straight line inside the map) and hold ALT with the mouse-aim view
const s0 = await G(A, '({ x: g.local.x, z: g.local.z })');
const tx = -Math.sign(s0.x || 1) * 4400, tz = -Math.sign(s0.z || 1) * 4400, hdg = Math.atan2(tx - s0.x, tz - s0.z);
await G(A, `(g.local.y = ${ALT}, 1)`);
const hold = () => G(A, `(() => { const s = g.local, dy = Math.max(-0.25, Math.min(0.25, (${ALT} - s.y) / 500 - s.vy / 250)); g.camYaw = ${hdg}; g.camPitch = dy; return 1; })()`);
await A.keyboard.down('KeyW');
const t0 = await G(A, 'g.t'); let tAB = -1;
const log: any[] = [];
while (true) {
  if (!(await G(A, '!!g.local && g.alive'))) { console.log('lost the aircraft', JSON.stringify(log[log.length - 1] ?? {})); break; }
  await hold();
  const a = await G(A, `({ t: g.t, v: g.local.speed, M: g.local.mach, y: g.local.y, x: g.local.x, z: g.local.z, vx: g.local.vx, vz: g.local.vz, thr: g.local.thr, ab: g.local.ab, latch: g.abLatch, th: g.throttle, ent: g.myEnt, net: g.transport.status })`);
  const r = await B.evaluate((id) => { const r = (window as any).app.game.remotes.get(id); return r ? { v: r.speed, y: r.pos.y, x: r.pos.x, z: r.pos.z, ab: !!(r.flags & 4) } : null; }, a.ent);
  // light the afterburner with B once the throttle is up (again if a press was missed)
  if (a.th > 0.95 && !a.latch && (tAB < 0 || a.t - tAB > 1.5)) { await A.keyboard.press('KeyB'); tAB = a.t; }
  log.push({ ...a, b: r, bM: r ? ISA(r.v, r.y) : null });
  // stop 500 m short of an edge the jet is flying toward (an air spawn can start outside that line, flying inward)
  const edge = (p: number, v: number) => Math.abs(p) > 4620 && Math.sign(v) === Math.sign(p);
  if (a.t - t0 > T || edge(a.x, a.vx) || edge(a.z, a.vz)) break;
  await A.waitForTimeout(250);
}
if (out && log.length) {
  await hold(); await A.waitForTimeout(300);
  await A.screenshot({ path: `${out}/${vid}-online-hud.png` });
}
await A.keyboard.up('KeyW');
const last = log[log.length - 1], m1 = log.find((r) => r.M >= 1), mb1 = log.find((r) => r.bM >= 1);
const both = log.filter((r) => r.b);
const dv = both.map((r) => Math.abs(r.b.v - r.v)), dM = both.map((r) => Math.abs(r.bM - r.M));
console.log(JSON.stringify({
  vid, room: code, simT: +(last.t - t0).toFixed(1), speed: +last.v.toFixed(0), kmh: +(last.v * 3.6).toFixed(0), mach: +last.M.toFixed(2), alt: +last.y.toFixed(0), thr: +last.thr.toFixed(2), ab: last.ab,
  tMach1: m1 ? +(m1.t - t0).toFixed(1) : null,
  bravoSees: last.b ? { speed: +last.b.v.toFixed(0), mach: +last.bM.toFixed(2), alt: +last.b.y.toFixed(0), ab: last.b.ab } : null,
  bravoMach1: mb1 ? +(mb1.t - t0).toFixed(1) : null,
  // Bravo's copy trails by the snapshot interval and interpolation delay, so compare like with like: the median gap
  medianSpeedGap: dv.length ? +dv.sort((p, q) => p - q)[dv.length >> 1].toFixed(1) : null, p95SpeedGap: dv.length ? +dv[Math.floor(dv.length * 0.95)].toFixed(1) : null, maxMachGap: dM.length ? +Math.max(...dM).toFixed(3) : null, samples: both.length,
  net: last.net, errs: errs.length,
}));
// the samples where Bravo's copy differs most, to tell a reconnect or a stale snapshot from a steady offset
for (const r of both.filter((r) => Math.abs(r.bM - r.M) > 0.03)) console.log(`  gap t=${(r.t - t0).toFixed(1)} A ${r.v.toFixed(0)} m/s ${r.y.toFixed(0)} m M${r.M.toFixed(2)} | B ${r.b.v.toFixed(0)} m/s ${r.b.y.toFixed(0)} m M${r.bM.toFixed(2)}`);
if (out) (await import('node:fs')).writeFileSync(`${out}/${vid}-online.json`, JSON.stringify(log.map((r) => ({ t: +(r.t - t0).toFixed(2), v: +r.v.toFixed(1), M: +r.M.toFixed(3), y: +r.y.toFixed(0), ab: r.ab, net: r.net, b: r.b && { v: +r.b.v.toFixed(1), y: +r.b.y.toFixed(0), ab: r.b.ab }, bM: r.bM && +r.bM.toFixed(3) }))));
for (const r of log.filter((_, i) => i % 8 === 0)) console.log(`  t=${(r.t - t0).toFixed(1)} A ${r.v.toFixed(0)} m/s M${r.M.toFixed(2)} ${r.y.toFixed(0)} m ab=${r.ab} | B sees ${r.b ? r.b.v.toFixed(0) + ' m/s M' + r.bM.toFixed(2) + ' ' + r.b.y.toFixed(0) + ' m ab=' + r.b.ab : '-'}`);
if (errs.length) console.log(errs.slice(0, 8).join('\n'));
await b.close();
