// usage: npx tsx dev/nozzleshot.ts <outdir> [url] [prefix]  -> four nozzle states + clay + a vectoring frame sequence
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'fs';
const [out, url = 'http://localhost:5201/', pre = '', extra = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
const info: any[] = [];
const shot = async (q: string, name: string) => {
  await p.goto(`${url}dev/nozzle.html?${q}${extra ? '&' + extra : ''}`);
  await p.waitForFunction(() => (window as any).done, null, { timeout: 120000 });
  info.push({ name, ...(await p.evaluate(() => (window as any).info)) });
  await p.screenshot({ path: `${out}/${pre}${name}.jpg`, type: 'jpeg', quality: 86 });
};
await shot('state=off&grey=1', '0-clay-no-exhaust');
await shot('state=off', '1-no-exhaust');
await shot('state=dry', '2-normal-thrust');
await shot('state=ab', '3-afterburner');
await shot('state=vec&cp=1', '4-vector-nose-up');
await shot('state=vec&cp=-1', '5-vector-nose-down');
// vectoring animation frames: command swept -1 -> 1 -> -1, rendered from the side/rear-quarter
if (process.env.FRAMES !== '0') for (let i = 0; i < 24; i++) { const cmd = Math.sin((i / 24) * Math.PI * 2); await shot(`state=vec&cp=${cmd.toFixed(3)}&views=side,rq&steps=200`, `anim-${String(i).padStart(2, '0')}`); }
writeFileSync(`${out}/${pre}nozzle-info.json`, JSON.stringify(info, null, 1));
console.log(errs.join('\n') || 'ok');
await b.close();
