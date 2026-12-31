import { chromium } from 'playwright-core';
const url = process.argv[2], out = process.argv[3];
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
const errs: string[] = [];
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
p.on('pageerror', e => errs.push('pageerror: ' + e.message));
await p.goto(url);
try { await p.waitForFunction('window.done === true', null, { timeout: Number(process.argv[4] ?? 120000) }); } catch (e) { errs.push('timeout waiting for done'); }
await p.screenshot({ path: out });
console.log(errs.slice(0, 20).join('\n'));
await b.close();
