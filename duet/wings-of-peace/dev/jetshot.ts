// Screenshots of the aircraft inspection sheet (dev/jetinspect.html) for several types. Vite dev server on 5201.
// usage: npx tsx dev/jetshot.ts <ids> <outdir>
import { chromium } from 'playwright-core';
const [ids, out] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const id of ids.split(',')) {
  const p = await b.newPage({ viewport: { width: 1800, height: 1050 } });
  const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://localhost:5201/dev/jetinspect.html?id=${id}&ab=0${process.env.Q ?? ""}`);
  await p.waitForTimeout(9000);
  await p.screenshot({ path: `${out}/${id}.jpg`, type: 'jpeg', quality: 80 });
  console.log(id, errs.length ? errs : 'ok');
  await p.close();
}
await b.close();
