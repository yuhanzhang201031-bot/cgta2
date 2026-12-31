import { chromium } from 'playwright-core';
import { writeFileSync } from 'fs';
const [dir, ids, extra] = [process.argv[2], process.argv[3], process.argv[4] ?? ''];
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto(`http://127.0.0.1:5201/dev/plansheet.html?ids=${ids}${extra}`);
await p.waitForFunction(() => (window as any).result, null, { timeout: 590000 });
const r = await p.evaluate(() => (window as any).result);
for (const [id, u] of Object.entries<string>(r)) { const [img, code, plan] = u.split('|'); writeFileSync(`${dir}/${id}.jpg`, Buffer.from(img.split(',')[1], 'base64')); console.log(id, code, plan); }
await b.close();
