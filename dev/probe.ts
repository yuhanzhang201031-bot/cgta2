// Probe: start an offline room (map, time of day; MODE, CLS, VID, REFL, NOHUD from the environment), then run each
// step's script in the page, print what it returns and screenshot (steps named _x are not photographed).
// Usage: STEPS='[["name","js",waitMs],...]' npx tsx dev/probe.ts <outdir> [map] [tod] [url]
import { chromium, Page } from 'playwright-core';
const out = process.argv[2], map = process.argv[3] ?? 'pacific', tod = process.argv[4] ?? 'night', url = process.argv[5] ?? 'http://localhost:5201/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SET = { gfx: { preset: 'high', renderScale: 1, antialias: true, shadows: 2048, waterReflections: process.env.REFL ?? 'sky', viewDistance: 6000, treeDensity: 0.5, particles: 3000, clouds: 0.6, terrainDetail: 1, detailNormals: true, effects: 'high' }, tutorialDone: true };
const G = (p: Page, f: string) => p.evaluate(`(() => { const g = window.app.game; return ${f}; })()`) as Promise<any>;
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await p.goto(url);
await p.evaluate((s) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)), SET);
await p.reload(); await p.waitForTimeout(1200);
await p.click('#b-offline'); await p.waitForTimeout(300);
await p.click(`.mapcard[data-map="${map}"]`); await p.selectOption('#mode', process.env.MODE ?? 'ground'); await p.selectOption('#tod', tod);
if (process.env.NOBOTS) await p.uncheck('#bots').catch(() => {});
await p.click('#go');
await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
await p.click(`.tab[data-c="${process.env.CLS ?? 'tank'}"]`).catch(() => {}); await p.waitForTimeout(300);
if (process.env.VID) { await p.click(`.vitem[data-v="${process.env.VID}"]`); await p.waitForTimeout(300); }
await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
await p.click('#spawn');
await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 20000 });
await p.waitForTimeout(2000);
if (process.env.NOHUD) await p.evaluate(() => { const h = document.querySelector('#hud') as HTMLElement | null; if (h) h.style.display = 'none'; });
const steps: [string, string, number?][] = JSON.parse(process.env.STEPS ?? '[]');
for (const [name, js, wait] of steps) {
  const r = await G(p, js); await p.waitForTimeout(wait ?? 1500);
  if (r !== undefined && r !== 1) console.log(name, JSON.stringify(r));
  if (!name.startsWith('_')) await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 85 });
}
await b.close();
