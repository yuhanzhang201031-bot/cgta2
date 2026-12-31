// usage: npx tsx dev/tankcheck-run.ts <out.json>   (Vite dev server on 5201)
import { chromium } from 'playwright-core';
import { writeFileSync } from 'fs';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://localhost:5201/dev/tankcheck.html');
await p.waitForFunction(() => (window as any).done, null, { timeout: 300000 }).catch(() => errs.push('timeout'));
const r = await p.evaluate(() => (window as any).result);
writeFileSync(process.argv[2], JSON.stringify(r, null, 1));
let fails = 0;
for (const t of r) { console.log(t.id.padEnd(9), 'muzzle', t.muzzleErr, 'clear', t.barrelClear, t.barrelClearAt, 'wheels', t.roadWheels, 'gap', t.wheelGap, 'track', t.trackBottom, 'recoil', t.recoilAlongAxis, 'dims', JSON.stringify(t.dims), t.fails.length ? 'FAIL ' + t.fails.join('; ') : 'ok'); fails += t.fails.length; }
console.log(errs.join('\n') || '', fails ? `${fails} failures` : 'all tank checks passed');
await b.close();
