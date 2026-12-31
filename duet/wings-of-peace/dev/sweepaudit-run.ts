// usage: npx tsx dev/sweepaudit-run.ts [ids] -> fixed structure found inside a ship's turning directors and radars at any bearing
import { chromium } from 'playwright-core';
const ids = process.argv[2], eps = process.env.EPS, url = process.env.URL ?? 'http://localhost:5199/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`${url}dev/sweepaudit.html?${ids ? 'ids=' + ids : ''}${eps ? '&eps=' + eps : ''}`);
await p.waitForFunction(() => (window as any).result, null, { timeout: 1200000, polling: 2000 });
const r = await p.evaluate(() => (window as any).result);
let total = 0;
for (const [id, list] of Object.entries<any[]>(r)) {
  const real = list.filter((h) => h.depth >= Number(process.env.MIN ?? 0.08));
  total += real.length;
  console.log(`${id}: ${real.length} intersections${list.length > real.length ? ` (+${list.length - real.length} under ${process.env.MIN ?? 0.08} m)` : ''}`);
  for (const h of real.slice(0, Number(process.env.SHOW ?? 12))) console.log(`   ${h.group} @${h.at.join(',')}  piece ${h.piece}  vs ${h.fixed} @${h.fixedAt.join(',')}  depth ${h.depth} m  bearings ${h.bearings}`);
}
console.log(total ? `${total} intersections` : 'no turning part passes through fixed structure');
console.log(errs.length ? errs.join('\n') : 'no page errors');
await b.close();
