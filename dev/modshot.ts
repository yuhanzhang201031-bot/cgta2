// usage: npx tsx dev/modshot.ts <outdir> id1,id2,... [extra query]   (Vite on port 5201)
import { chromium } from 'playwright-core';
const [out, ids, extra] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1800, height: 1100 } })).newPage();
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
for (const id of ids.split(',')) {
  await p.goto(`http://localhost:5201/dev/modinspect.html?id=${id}&${extra ?? ''}`);
  await p.waitForFunction(() => (window as any).done, null, { timeout: 180000 }).catch(() => errs.push('timeout ' + id));
  console.log(id, JSON.stringify(await p.evaluate(() => [(window as any).tris, (window as any).muzzle])));
  await p.screenshot({ path: `${out}/${(extra ?? '').includes('gun=1') ? 'gun' : (extra ?? '').includes('close=1') ? 'cl' : 'mi'}-${id}.png` });
}
console.log(errs.length ? errs.join('\n') : 'ok');
await b.close();
