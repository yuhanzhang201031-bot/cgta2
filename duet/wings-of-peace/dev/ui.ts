import { chromium } from 'playwright-core';
const out = process.argv[2], url = process.argv[3] ?? 'http://localhost:8090/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs: string[] = [];
for (const [name, vp, touch] of [['desk', { width: 1366, height: 768 }, false], ['phone', { width: 844, height: 390 }, true]] as const) {
  const ctx = await b.newContext({ viewport: vp, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(name + ': ' + e.message));
  await p.goto(url); await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/${name}-menu.png` });
  await p.click('#b-hangar'); await p.waitForTimeout(1200);
  await p.click('.tab[data-c="jet"]'); await p.waitForTimeout(800);
  await p.click('.vitem[data-v="su57"]'); await p.waitForTimeout(1200);
  await p.screenshot({ path: `${out}/${name}-hangar.png` });
  if (touch) {
    await p.click('#back'); await p.click('#b-offline'); await p.waitForTimeout(200); await p.click('#go');
    await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
    await p.screenshot({ path: `${out}/${name}-respawn.png` });
    await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
    await p.tap('#spawn'); await p.waitForTimeout(3000);
    await p.screenshot({ path: `${out}/${name}-play.png` });
  }
}
console.log(errs.join('\n') || 'no page errors');
await b.close();
