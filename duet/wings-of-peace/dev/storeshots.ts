// Renders dev/storesheet.html for each aircraft loadout (factory presets and mixed loadouts) and the missile sheet,
// saving screenshots and the spacing results.  usage: npx tsx dev/storeshots.ts <outdir> [url]
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'fs';
import { AIRCRAFT } from '../src/shared/vehicles';
import { itemsCode, mixedLoadout, presetItems } from '../src/shared/armory';
import { RNG } from '../src/shared/noise';
const [out, url = 'http://localhost:5201/', only = ''] = process.argv.slice(2);
const ONLY = only ? only.split(',') : null;
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1800, height: 1050 } });
const errs: string[] = [];
p.on('pageerror', (e) => errs.push(e.message));
const res: any[] = [];
async function shot(q: string, file: string) {
  await p.goto(url + 'dev/storesheet.html?' + q);
  await p.waitForFunction(() => (window as any).done, null, { timeout: 120000 });
  await p.waitForTimeout(200);
  await p.screenshot({ path: `${out}/${file}.jpg`, type: 'jpeg', quality: 82 });
  return p.evaluate(() => (window as any).out);
}
if (!ONLY) console.log('missiles', await shot('sheet=missiles', 'missile-classes'));
const rng = new RNG(11);
for (const def of AIRCRAFT) {
  if (!def.loadouts || (ONLY && !ONLY.includes(def.id))) continue;
  const codes: [string, string][] = def.loadouts.map((l, i) => [`preset${i}`, itemsCode(presetItems(def, i))]);
  const mx = mixedLoadout(def, () => rng.next()); if (mx) codes.push(['mixed', itemsCode(mx)]);
  for (const [tag, code] of codes) {
    const o = await shot(`id=${def.id}&stores=${encodeURIComponent(code)}`, `${def.id}-${tag}`);
    res.push({ id: def.id, tag, code, ...o });
    console.log(def.id, tag, code, JSON.stringify(o));
  }
}
writeFileSync(`${out}/storesheet${ONLY ? '-' + ONLY.join('_') : ''}.json`, JSON.stringify({ res, errs }, null, 1));
console.log('errors', errs);
await b.close();
