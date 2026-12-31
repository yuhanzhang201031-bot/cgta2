import { chromium } from 'playwright-core';
import { writeFileSync } from 'fs';
const [dir, ids, extra] = [process.argv[2], process.argv[3] ?? '', process.argv[4] ?? ''];
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
await p.goto(`http://127.0.0.1:5201/dev/airsheet2.html?${ids ? 'ids=' + ids : ''}${extra}`);
await p.waitForFunction(() => (window as any).result, null, { timeout: 590000 });
const r = await p.evaluate(() => (window as any).result);
for (const [id, u] of Object.entries<string>(r)) { if (u.startsWith('ERR')) { console.log(id, u); continue; } writeFileSync(`${dir}/${id}.jpg`, Buffer.from(u.split(',')[1], 'base64')); }
console.log(Object.keys(r).length, 'done', errs.slice(0, 5).join('\n'));
await b.close();
