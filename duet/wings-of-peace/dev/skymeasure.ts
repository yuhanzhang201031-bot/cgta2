// Measures, for each map and time of day, the light a level surface gets from the sky dome (from the baked sky) against
// what it gets from the sun, to compare how strong the ambient light is between maps.
// Usage: npx tsx dev/skymeasure.ts [maps] [tods]
import { chromium } from 'playwright-core';
const maps = (process.argv[2] ?? 'pacific,desert,alpine,metro').split(','), tods = (process.argv[3] ?? 'map,dawn,day,dusk').split(',');
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
await p.goto('http://localhost:5201/dev/skyprobe.html');
await p.waitForFunction(() => (window as any).measure, null, { timeout: 60000 });
for (const m of maps) for (const t of tods) console.log(m.padEnd(8), t.padEnd(5), JSON.stringify(await p.evaluate(([m, t]) => (window as any).measure(m, t), [m, t])));
await b.close();
