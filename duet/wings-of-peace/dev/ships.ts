// Screenshots of every ship in the hangar preview (model check). Usage: npx tsx dev/ships.ts <outdir> [url]
import { chromium } from 'playwright-core';
const out = process.argv[2] ?? '/tmp/shots', url = process.argv[3] ?? 'http://localhost:5199/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(url); await p.evaluate(() => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true })));
await p.reload(); await p.waitForTimeout(1000);
await p.click('#b-hangar'); await p.waitForTimeout(400);
const ids = (process.env.SHIPS ?? 'bismarck,richelieu,kgv,sodak,kirov,atago,fremm').split(',');
for (const id of ids) {
  const cls = await p.evaluate(`(() => { const b = [...document.querySelectorAll('.tab')]; return null; })()`);
  void cls;
  for (const c of ['battleship', 'cruiser', 'destroyer', 'frigate']) {
    await p.click(`.tab[data-c="${c}"]`); await p.waitForTimeout(150);
    if (await p.$(`.vitem[data-v="${id}"]`)) { await p.click(`.vitem[data-v="${id}"]`); break; }
  }
  await p.waitForTimeout(1500);
  const box = await p.$eval('.preview', (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
  for (const [k, t] of [['a', 0.5], ['b', 13]] as const) {
    await p.evaluate(`window.app.preview.t = ${t}`); await p.waitForTimeout(250);
    await p.screenshot({ path: `${out}/ship-${id}-${k}.png`, clip: box });
  }
}
console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no page errors');
await b.close();
