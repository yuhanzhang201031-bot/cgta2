// Two real browser clients against the real server: create a room, join by code, both deploy,
// and check that each one sees the other's vehicle moving.
import { chromium, Page } from 'playwright-core';
const out = process.argv[2] ?? '/tmp/shots';
const url = process.argv[3] ?? 'http://localhost:5199/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const LOW = JSON.stringify({ gfx: { preset: 'low', renderScale: 0.5, antialias: false, shadows: 0, waterReflections: 'sky', viewDistance: 4000, treeDensity: 0.2, particles: 1000, clouds: 0.3, terrainDetail: 2, detailNormals: false } });
const errs: string[] = [];
async function open(name: string): Promise<Page> {
  const ctx = await b.newContext({ viewport: { width: 960, height: 540 } });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(name + ' pageerror: ' + e.message + '\n' + (e.stack ?? '').split('\n').slice(0, 4).join('\n')));
  p.on('console', m => { if (m.type() === 'error') errs.push(name + ' console: ' + m.text().slice(0, 300)); });
  await p.goto(url);
  await p.evaluate((s) => localStorage.setItem('steelhorizon.settings.v1', s), LOW);
  await p.reload();
  await p.waitForSelector('#name');
  await p.fill('#name', name);
  return p;
}
const state = (p: Page) => p.evaluate(() => { const g = (window as any).app.game; if (!g) return null; const others = [...g.remotes.values()].filter((r: any) => r.owner > 0 && r.owner !== g.pid).map((r: any) => ({ id: r.id, owner: r.owner, x: Math.round(r.pos.x), z: Math.round(r.pos.z), vid: r.vid })); return { pid: g.pid, code: g.code, team: g.team, alive: g.alive, myEnt: g.myEnt, players: g.players.filter((p: any) => !p.bot).map((p: any) => p.name + '#' + p.id + ' ent' + p.ent), others, net: g.transport.status, ping: g.transport.ping, local: g.local && [Math.round(g.local.x), Math.round(g.local.z)] }; });
const A = await open('Alpha');
await A.click('#b-online');
await A.waitForFunction(() => document.querySelector('#conn')?.classList.contains('online'), null, { timeout: 15000 });
await A.click('#create');
await A.selectOption('#mode', 'ground');
await A.selectOption('#ts', '2');
await A.click('#go');
await A.waitForSelector('#spawn', { timeout: 180000 });
const code = await A.evaluate(() => (window as any).app.game.code);
console.log('room code', code);
const B = await open('Bravo');
await B.click('#b-online');
await B.waitForFunction(() => document.querySelector('#conn')?.classList.contains('online'), null, { timeout: 15000 });
await B.waitForTimeout(800);
const listed = await B.evaluate(() => [...document.querySelectorAll('#rooms button[data-code]')].map(e => (e as HTMLElement).dataset.code));
console.log('public list on B:', listed);
await B.fill('#code', code);
await B.click('#join');
await B.waitForSelector('#spawn', { timeout: 180000 });
for (const p of [A, B]) { await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 }); await p.click('#spawn'); }
await A.waitForTimeout(3000);
// A drives forward; B watches A's position change
const fr = (p: Page) => p.evaluate(`new Promise(res => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(n / 2); }; requestAnimationFrame(f); })`);
console.log('fps A', await fr(A), 'fps B', await fr(B));
const before = await state(B);
await A.bringToFront(); await A.keyboard.down('KeyW'); await A.waitForTimeout(8000); console.log('A speed', await A.evaluate(() => (window as any).app.game.local.speed), 'input enabled', await A.evaluate(() => (window as any).app.input.enabled)); await A.keyboard.up('KeyW');
await A.waitForTimeout(500);
const after = await state(B);
const sa = await state(A);
console.log('A:', JSON.stringify(sa));
console.log('B before:', JSON.stringify(before));
console.log('B after :', JSON.stringify(after));
await A.screenshot({ path: `${out}/mp-A.png` });
await B.screenshot({ path: `${out}/mp-B.png` });
// reconnect: drop B's socket, it should resume the same player and vehicle
const bEnt = after?.myEnt;
await B.evaluate(() => (window as any).app.transport.ws.close());
await B.waitForTimeout(5000);
const re = await state(B);
console.log('B after reconnect:', JSON.stringify(re), 'same ent:', re?.myEnt === bEnt);
console.log(errs.slice(0, 10).join('\n'));
await b.close();
