// Time-of-day screenshots through the playable game: create an offline room with each sky setting, spawn a tank and
// photograph it, then look toward the sun and away from it from 80 m up.
// Usage: npx tsx dev/todshot.ts <outdir> [maps=desert,pacific] [tods=map,dawn,day,dusk] [url]
// Other vehicles: MODE=naval CLS=destroyer VID=burke OFF='[40,18,-70]' (camera offset in the vehicle's frame).
import { chromium, Page } from 'playwright-core';
const out = process.argv[2] ?? '/tmp/tod', maps = (process.argv[3] ?? 'desert,pacific').split(','), tods = (process.argv[4] ?? 'map,dawn,day,dusk').split(',');
const url = process.argv[5] ?? 'http://localhost:5201/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SET = { gfx: { preset: 'high', renderScale: 1, antialias: true, shadows: 2048, waterReflections: 'sky', viewDistance: 6000, treeDensity: 0.5, particles: 3000, clouds: 0.6, terrainDetail: 1, detailNormals: true, effects: 'high' }, tutorialDone: true };
const G = (p: Page, f: string) => p.evaluate(`(() => { const g = window.app.game; return ${f}; })()`) as Promise<any>;
const errs: string[] = [];
for (const map of maps) for (const tod of tods) {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  p.on('pageerror', (e) => errs.push(`${map}/${tod}: ${e.message}`));
  await p.goto(url);
  await p.evaluate((s) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)), SET);
  await p.reload(); await p.waitForTimeout(1200);
  await p.click('#b-offline'); await p.waitForTimeout(300);
  await p.click(`.mapcard[data-map="${map}"]`);
  await p.selectOption('#mode', process.env.MODE ?? 'ground');
  await p.selectOption('#tod', tod);
  await p.click('#go');
  await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
  await p.click(`.tab[data-c="${process.env.CLS ?? 'tank'}"]`).catch(() => {}); await p.waitForTimeout(300);
  if (process.env.VID) { await p.click(`.vitem[data-v="${process.env.VID}"]`); await p.waitForTimeout(300); }
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
  await p.click('#spawn');
  await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 20000 });
  await p.waitForTimeout(2500);
  const info = await G(p, `({ x: g.local.x, y: g.local.y, z: g.local.z, sun: [g.sky.sunDir.x, g.sky.sunDir.y, g.sky.sunDir.z], tod: g.opts.tod, exp: g.sky.env.exposure })`);
  const tag = `${map}-${tod}${process.env.VID ? '-' + process.env.VID : ''}`;
  await G(p, `(g.photo = { off: ${process.env.OFF ?? '[7, 3.2, -11]'}, look: [0, 1.2, 6], fov: 50 }, 1)`); await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/${tag}-tank.jpg`, type: 'jpeg', quality: 82 });
  const h = Math.atan2(info.sun[0], info.sun[2]);
  for (const [name, a] of [['sunward', h], ['away', h + Math.PI]] as const) {
    const eye = [info.x, info.y + 80, info.z], look = [info.x + Math.sin(a) * 1000, info.y + 20, info.z + Math.cos(a) * 1000];
    await G(p, `(g.photo = { world: true, off: ${JSON.stringify(eye)}, look: ${JSON.stringify(look)}, fov: 70 }, 1)`); await p.waitForTimeout(1500);
    await p.screenshot({ path: `${out}/${tag}-${name}.jpg`, type: 'jpeg', quality: 82 });
  }
  console.log(tag, JSON.stringify(info));
  await p.context().close();
}
console.log(errs.length ? errs.join('\n') : 'no page errors');
await b.close();
