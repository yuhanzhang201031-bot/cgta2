// Game clock against wall time on this (slow, software-rendered) browser: the share of real time the client's clock
// advanced over 12 s in a tank and in a jet, and the frame rate.
// Usage: npx tsx dev/clockcheck.ts [url]   (PRESET=high for the high preset; default low at 960x540)
import { chromium, Page } from 'playwright-core';
const url = process.argv[2] ?? 'http://localhost:5201/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const LOW = { preset: 'low', renderScale: 0.7, antialias: false, shadows: 0, waterReflections: 'sky', viewDistance: 5000, treeDensity: 0.3, particles: 1500, clouds: 0.35, terrainDetail: 2, detailNormals: false, effects: 'low' };
const HIGH = { preset: 'high', renderScale: 1, antialias: true, shadows: 2048, waterReflections: 'planar', viewDistance: 11000, treeDensity: 0.85, particles: 6000, clouds: 1, terrainDetail: 1, detailNormals: true, effects: 'high' };
const SET = { gfx: process.env.PRESET === 'high' ? HIGH : LOW, tutorialDone: true };
for (const [mode, cls] of [['ground', 'tank'], ['air', 'jet']]) {
  const p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  await p.goto(url);
  await p.evaluate((s) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)), SET);
  await p.reload(); await p.waitForTimeout(1200);
  await p.click('#b-offline'); await p.waitForTimeout(300);
  await p.selectOption('#mode', mode); await p.click('#go');
  await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
  await p.click(`.tab[data-c="${cls}"]`).catch(() => {});
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
  await p.click('#spawn');
  await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 20000 });
  await p.waitForTimeout(3000);
  const r: any = await p.evaluate(`(async () => {
    const g = window.app.game; let frames = 0; let on = true;
    const tick = () => { frames++; if (on) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
    const t0 = g.t, w0 = performance.now();
    await new Promise((res) => setTimeout(res, 12000));
    on = false;
    const wall = (performance.now() - w0) / 1000;
    return { wall, game: g.t - t0, fps: frames / wall };
  })()`);
  console.log(`${mode.padEnd(6)} fps ${r.fps.toFixed(1)}  game clock ${(r.game / r.wall * 100).toFixed(0)}% of wall time`);
  await p.context().close();
}
await b.close();
