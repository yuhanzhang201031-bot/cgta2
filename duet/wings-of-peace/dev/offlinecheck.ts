// Offline start check for the production build: every request that would leave this machine is blocked and
// recorded, then the page must load, show the menu, start an offline practice battle and deploy a tank.
// usage: npx tsx dev/offlinecheck.ts <url> <outdir>
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'fs';
const [url = 'http://localhost:8080/', out = '/tmp/offline'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
const local = new URL(url).host, blocked: string[] = [], served: string[] = [], errs: string[] = [];
await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host === local || u.protocol === 'data:' || u.protocol === 'blob:') { served.push(u.pathname); return r.continue(); } blocked.push(u.href); return r.abort(); });
const p = await ctx.newPage();
p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
const steps: Record<string, unknown> = {};
const t0 = Date.now();
await p.goto(url);
await p.waitForSelector('#b-offline', { timeout: 60000 });
steps.menuMs = Date.now() - t0;
await p.screenshot({ path: `${out}/1-menu.jpg`, type: 'jpeg', quality: 80 });
await p.click('#b-offline'); await p.waitForTimeout(400);
await p.click('#go');
await p.waitForSelector('#spawn', { timeout: 180000 });
steps.battleReadyMs = Date.now() - t0;
await p.click('.tab[data-c="tank"]').catch(() => {}); await p.waitForTimeout(300);
await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 60000 });
await p.click('#spawn');
await p.waitForFunction(() => (window as any).app?.game?.alive, null, { timeout: 60000 });
await p.waitForTimeout(5000);
steps.deployed = await p.evaluate(() => { const g = (window as any).app.game; return { vehicle: g.myDef?.id, alive: g.alive, map: g.opts?.map }; });
await p.screenshot({ path: `${out}/2-offline-battle.jpg`, type: 'jpeg', quality: 80 });
const res = { url, steps, requestsServedLocally: served.length, blockedExternalRequests: blocked, errors: errs };
writeFileSync(`${out}/offlinecheck.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res, null, 1));
await b.close();
