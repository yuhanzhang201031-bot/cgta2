// Renders dev/themesheet.html for every special theme on every vehicle it supports, saving the screenshots and the
// marking checks.  usage: npx tsx dev/themeshots.ts <outdir> [url] [theme,theme]
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'fs';
import { THEMES, THEME_IDS } from '../src/shared/skins';
const [out, url = 'http://localhost:5201/', only = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1800, height: 1050 } });
const errs: string[] = [];
p.on('pageerror', (e) => errs.push(e.message));
const res: any[] = [];
for (const th of THEME_IDS) {
  if (only && !only.split(',').includes(th)) continue;
  for (const vid of THEMES[th].vehicles) {
    await p.goto(url + `dev/themesheet.html?id=${vid}&skin=${th}`);
    await p.waitForFunction(() => (window as any).done, null, { timeout: 180000 });
    await p.waitForTimeout(150);
    await p.screenshot({ path: `${out}/${th}-${vid}.jpg`, type: 'jpeg', quality: 82 });
    const r = await p.evaluate(() => (window as any).result);
    res.push(r);
    const bad = r.byArt.filter((e: any) => !e.readsLeftToRight || !e.upright);
    console.log(th, vid, r.byArt.map((e: any) => `${e.art}:${e.side[0]}${e.readsLeftToRight && e.upright ? '' : '!MIRROR'} s${e.stretchMean}/${e.stretchP95}`).join(' '), bad.length ? 'BAD' : '');
  }
}
writeFileSync(`${out}/themesheet${only ? "-" + only.replace(/,/g, "-") : ""}.json`, JSON.stringify({ errors: errs, results: res }, null, 1));
console.log('errors', errs);
await b.close();
