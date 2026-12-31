// usage: npx tsx dev/jishot.ts <outdir> id1,id2,... [extra query]  -> ji-<id>.png (dev/jetinspect.html); URL=... for another server
import { chromium } from 'playwright-core';
const [out, ids, extra] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1800, height: 1050 } })).newPage();
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
for (const id of ids.split(',')) {
  await p.goto(`${process.env.URL ?? 'http://localhost:5199/'}dev/jetinspect.html?id=${id}&${extra ?? ''}`);
  await p.waitForFunction(() => (window as any).done, null, { timeout: 180000 }).catch(() => errs.push('timeout ' + id));
  await p.screenshot({ path: `${out}/ji-${id}.png` });
}
console.log(errs.length ? errs.join('\n') : 'ok');
await b.close();
