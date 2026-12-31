// usage: npx tsx dev/jetaudit-run.ts [ids]  -> prints the floating / one-sided parts of each aircraft model
import { chromium } from 'playwright-core';
const ids = process.argv[2], tol = process.env.TOL;
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`${process.env.URL ?? 'http://localhost:5201/'}dev/jetaudit.html?${ids ? 'ids=' + ids : ''}${tol ? '&tol=' + tol : ''}`);
await p.waitForFunction(() => (window as any).result, null, { timeout: 600000 });
const r = await p.evaluate(() => (window as any).result);
for (const [id, v] of Object.entries<any>(r)) {
  for (const k of ['gearDown', 'gearUp', 'model']) {
    const x = v[k]; if (!x) continue;
    console.log(`${id} ${k}: ${x.parts} parts, ${x.floating.length} floating groups, ${x.asymN} one-sided`);
    for (const fl of x.floating) console.log("   float:", (process.env.FULL ? fl : fl.slice(0, 4)).join(" | "), !process.env.FULL && fl.length > 4 ? `(+${fl.length - 4})` : "");
    if (process.env.ASYM) for (const a of x.asym) console.log('   asym:', a);
  }
}
console.log(errs.length ? errs.join('\n') : 'no page errors');
await b.close();
