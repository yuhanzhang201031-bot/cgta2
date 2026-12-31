// Cloud check: from 3 m above the player's spawn and from 1,500 m up, look at the clouds toward and away from the sun.
// STEPS (JSON [[name, js], ...]) changes things between shots; each shot is saved as <map>-<step>-<view>.jpg.
// Usage: npx tsx dev/cloudshot.ts <outdir> [map=pacific] [tod=map] [url]
import { chromium, Page } from 'playwright-core';
const out = process.argv[2] ?? '/tmp', map = process.argv[3] ?? 'pacific', tod = process.argv[4] ?? 'map', url = process.argv[5] ?? 'http://localhost:5201/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SET = { gfx: { preset: 'high', renderScale: 1, antialias: true, shadows: 2048, waterReflections: 'sky', viewDistance: 11000, treeDensity: 0.85, particles: 3000, clouds: 1, terrainDetail: 1, detailNormals: true, effects: 'high' }, tutorialDone: true };
const G = (p: Page, f: string) => p.evaluate(`(() => { const g = window.app.game; return ${f}; })()`) as Promise<any>;
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(url);
await p.evaluate((s) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)), SET);
await p.reload(); await p.waitForTimeout(1200);
await p.click('#b-offline'); await p.waitForTimeout(300);
await p.click(`.mapcard[data-map="${map}"]`); await p.selectOption('#mode', 'ground'); await p.selectOption('#tod', tod);
await p.click('#go');
await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
await p.click('#spawn');
await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 20000 });
await p.waitForTimeout(1500);
await p.evaluate(() => { const h = document.querySelector('#hud') as HTMLElement | null; if (h) h.style.visibility = 'hidden'; });
const steps: [string, string][] = process.env.STEPS ? JSON.parse(process.env.STEPS) : [['now', '1']];
const s = await G(p, `({ x: g.local.x, y: g.local.y, z: g.local.z, h: Math.atan2(g.sky.sunDir.x, g.sky.sunDir.z) })`);
for (const [name, js] of steps) {
  await G(p, js);
  for (const [vn, alt, a, up] of [['ground-sun', 3, s.h, 0.32], ['ground-away', 3, s.h + Math.PI, 0.32], ['air-away', 1500, s.h + Math.PI, -0.05]] as const) {
    const eye = [s.x, s.y + alt, s.z], look = [s.x + Math.sin(a) * 1000, s.y + alt + up * 1000, s.z + Math.cos(a) * 1000];
    await G(p, `(g.photo = { world: true, off: ${JSON.stringify(eye)}, look: ${JSON.stringify(look)}, fov: 70 }, 1)`); await p.waitForTimeout(1600);
    await p.screenshot({ path: `${out}/${map}-${tod}-${name}-${vn}.jpg`, type: 'jpeg', quality: 84 });
  }
}
if (process.env.INFO) console.log(JSON.stringify(await G(p, process.env.INFO)));
console.log(errs.length ? errs.join('\n') : 'no page errors');
await b.close();
