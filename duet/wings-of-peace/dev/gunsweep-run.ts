// usage: npx tsx dev/gunsweep-run.ts [ids] [out.json]   (Vite dev server on 5201)
import { chromium } from 'playwright-core';
import { writeFileSync } from 'fs';
const [ids, outFile] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message)); 
await p.goto(`http://localhost:5201/dev/gunsweep.html${ids ? '?ids=' + ids : ''}`);
await Promise.race([p.waitForFunction(() => (window as any).done, null, { timeout: 1800000, polling: 2000 }), new Promise((_, rej) => p.on('pageerror', (e) => rej(e)))]);
const r = await p.evaluate(() => (window as any).result);
for (const [id, rows] of Object.entries<any[]>(r)) {
  const bad = rows.filter((x) => x.blockedBearings);
  console.log(`${id}: ${rows.length} mounts, ${bad.length} with a barrel through structure`);
  for (const x of bad) console.log(`  ${x.weapon} #${x.mi} (facing ${x.facing}, arc ±${x.arcDeg}°): ${x.ranges.join(', ')}  e.g. ${JSON.stringify(x.samples[0])}\n     suggested cuts ${JSON.stringify(x.suggestedCuts)}`);
  const fit = rows.filter((x) => x.fittingBearings.length);
  if (fit.length) console.log(`  (only thin fittings such as rails in the way: ${fit.map((x) => x.weapon.split(' ')[0] + ' #' + x.mi + ' ' + x.fittingBearings.join(',')).join('; ')})`);
}
if (outFile) writeFileSync(outFile, JSON.stringify(r, null, 1));
console.log(errs.length ? 'page errors: ' + errs.join(' | ') : 'no page errors');
await b.close();
