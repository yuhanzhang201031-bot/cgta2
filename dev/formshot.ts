// Screenshot of the create-room form (offline and online variants) at desktop and phone width.
// Usage: npx tsx dev/formshot.ts <outdir> [url]
import { chromium } from 'playwright-core';
const out = process.argv[2] ?? '/tmp', url = process.argv[3] ?? 'http://localhost:5201/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [w, h] of [[1280, 800], [390, 844]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
  await p.goto(url); await p.waitForTimeout(1500);
  await p.click('#b-offline'); await p.waitForTimeout(500);
  await p.selectOption('#tod', 'dusk');
  await p.evaluate(() => document.querySelector('#tod')?.scrollIntoView());
  await p.screenshot({ path: `${out}/form-${w}.jpg`, type: 'jpeg', quality: 80, fullPage: false });
  await p.context().close();
}
await b.close();
