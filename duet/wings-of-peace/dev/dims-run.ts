// usage: npx tsx dev/dims-run.ts <out.json> [ids] [url]  -> measured visible dimensions of aircraft and ships
import { chromium } from 'playwright-core';
import { writeFileSync } from 'fs';
const [out, ids = '', url = 'http://localhost:5201/'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage();
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`${url}dev/dims.html?detail=${process.env.DETAIL ?? ''}${ids ? '&ids=' + ids : ''}`);
await p.waitForFunction(() => (window as any).dims, null, { timeout: 600000 });
const r = await p.evaluate(() => (window as any).dims);
for (const d of r) {
  const [x, y, z] = d.size;
  const cmp = d.cls === 'jet' ? `len ${z} / ${d.ref.len} (${((z / d.ref.len - 1) * 100).toFixed(1)}%), span ${x} / ${d.ref.span} (${((x / d.ref.span - 1) * 100).toFixed(1)}%), height ${y}${d.ref.height ? ` / ${d.ref.height} (${((y / d.ref.height - 1) * 100).toFixed(1)}%)` : ''}`
    : `length ${z} / hull L ${d.ref.L} (${((z / d.ref.L - 1) * 100).toFixed(1)}%), beam ${x} / B ${d.ref.B} (${((x / d.ref.B - 1) * 100).toFixed(1)}%), height ${y}`;
  const [fx, fy, fz] = d.fixedSize;
  const fcmp = d.cls === 'jet' ? `without nose pitot: len ${fz} (${((fz / d.ref.len - 1) * 100).toFixed(1)}%), span ${fx}` : `without gun mounts: length ${fz} (${((fz / d.ref.L - 1) * 100).toFixed(1)}%), beam ${fx} (${((fx / d.ref.B - 1) * 100).toFixed(1)}%)`;
  console.log(d.id.padEnd(10), cmp, '|', fcmp);
  if (d.detail) console.log('   front:', d.detail.front.join(' | '), '\n   rear:', d.detail.rear.join(' | '), '\n   side:', d.detail.side.join(' | '), '\n   top:', d.detail.top.join(' | '));
}
writeFileSync(out, JSON.stringify(r, null, 1));
console.log(errs.length ? errs.join('\n') : 'no page errors');
await b.close();
