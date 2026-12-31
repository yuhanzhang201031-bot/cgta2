// usage: npx tsx mshot.ts out.png "ids=iowa&cams=..."
import { chromium } from 'playwright-core';
const [out, q] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto('http://localhost:5199/dev/models.html?' + q);
await p.waitForFunction(() => (window as any).done, null, { timeout: 120000 }).catch(() => errs.push('timeout'));
await p.screenshot({ path: out });
console.log(errs.length ? errs.join('\n') : 'ok');
await b.close();
