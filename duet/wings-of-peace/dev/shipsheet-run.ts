// usage: npx tsx dev/shipsheet-run.ts <outdir> <ids,...> [suffix] [query]   (Vite dev server on 5201)
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'fs';
const [out, idsArg, suffix = '', extra = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1800, height: 1100 } })).newPage();
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
const res: any[] = [];
for (const id of idsArg.split(',')) {
  await p.goto(`http://localhost:5201/dev/shipsheet.html?id=${id}${extra ? '&' + extra : ''}`);
  await p.waitForFunction(() => (window as any).done, null, { timeout: 240000 });
  await p.screenshot({ path: `${out}/${id}${suffix}.jpg`, type: 'jpeg', quality: 88 });
  const s = await p.evaluate(() => (window as any).sheet);
  res.push(s); console.log(JSON.stringify(s));
}
writeFileSync(`${out}/sheet${suffix}.json`, JSON.stringify(res, null, 1));
if (errs.length) console.log('page errors', errs);
await b.close();
