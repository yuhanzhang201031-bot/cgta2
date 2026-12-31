// usage: npx tsx dev/auditshot.ts <outdir> <id1,id2,...|cls:tank> [extra query] [suffix]   (Vite dev server on 5201)
import { chromium } from 'playwright-core';
import { writeFileSync, mkdirSync } from 'fs';
const [out, idsArg, extra = '', suffix = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1800, height: 1000 } })).newPage();
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
let ids = idsArg.split(',');
if (idsArg.startsWith('cls:')) {
  await p.goto('http://localhost:5201/dev/audit.html?id=m1a2&views=front');
  await p.waitForFunction(() => (window as any).done, null, { timeout: 180000 });
  const cls = idsArg.slice(4).split('|');
  ids = await p.evaluate(async (cls) => { const m = await import('/src/shared/vehicles.ts'); return m.ALL_VEHICLES.filter((v: any) => cls.includes(v.cls)).map((v: any) => v.id); }, cls);
}
const res: any[] = [];
for (const id of ids) {
  await p.goto(`http://localhost:5201/dev/audit.html?id=${id}&${extra}`);
  await p.waitForFunction(() => (window as any).done, null, { timeout: 300000 }).catch(() => errs.push('timeout ' + id));
  const a = await p.evaluate(() => (window as any).audit);
  res.push(a); console.log(JSON.stringify(a));
  await p.screenshot({ path: `${out}/${id}${suffix}.jpg`, type: 'jpeg', quality: 85 });
}
writeFileSync(`${out}/measure${suffix}.json`, JSON.stringify(res, null, 1));
console.log(errs.length ? errs.join('\n') : 'ok');
await b.close();
