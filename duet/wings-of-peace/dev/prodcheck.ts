// Production build check: the built page loads (no blank page), the menu appears and an offline battle starts.
// Usage: npx tsx dev/prodcheck.ts <url> <shot.png> [vid]
import { chromium } from 'playwright-core';
const url = process.argv[2] ?? 'http://localhost:8080/', shot = process.argv[3] ?? '/tmp/prod.png', vid = process.argv[4] ?? 'montana';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs: string[] = [], bad: string[] = [];
p.on('pageerror', (e) => errs.push(e.message));
p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
await p.goto(url);
await p.waitForSelector('#b-offline', { timeout: 30000 });
console.log('menu visible');
await p.evaluate(() => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ gfx: { preset: 'medium' }, tutorialDone: true })));
await p.reload(); await p.waitForSelector('#b-offline');
await p.click('#b-offline'); await p.waitForTimeout(300); await p.click('#go');
await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
await p.click('.tab[data-c="battleship"]'); await p.waitForTimeout(300);
const tag = await p.evaluate((v) => document.querySelector(`.vitem[data-v="${v}"] .unbuilt`)?.textContent ?? null, vid);
console.log('unbuilt tag on', vid, JSON.stringify(tag));
await p.click(`.vitem[data-v="${vid}"]`); await p.waitForTimeout(400);
await p.screenshot({ path: shot.replace('.png', '-deploy.png') });
await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
await p.click('#spawn');
await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 20000 });
await p.waitForTimeout(3000);
await p.screenshot({ path: shot });
console.log('spawned', await p.evaluate('window.app.game.myDef.id'));
console.log(errs.length ? 'page errors: ' + errs.join(' | ') : 'no page errors', bad.length ? 'bad responses: ' + bad.join(' | ') : 'no failed requests');
await b.close();
