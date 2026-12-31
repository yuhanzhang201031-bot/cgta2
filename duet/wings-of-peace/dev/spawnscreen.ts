// What the shader warm-up costs on the spawn screen: frame() times from the moment an offline battle opens until the
// warm-up has finished, or for a fixed time with NOWARM=1 (warm-up off, for comparison).
// usage: npx tsx dev/spawnscreen.ts <ground|air|naval|combined> [secs with NOWARM] [url]
import { chromium } from 'playwright-core';
const [mode = 'ground', secsS = '40', url = 'http://localhost:5201/'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 480, height: 270 } });
await p.addInitScript('window.__name = (f) => f; window.__matchSeed = 1234;');
p.on('pageerror', (e) => console.log('pageerror: ' + e.message));
await p.goto(url);
await p.evaluate(() => {
  localStorage.setItem('steelhorizon.lang', 'en');
  localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, gfx: { preset: 'high', renderScale: 0.5, antialias: false, shadows: 1024, waterReflections: 'planar', viewDistance: 11000, treeDensity: 0.85, particles: 6000, clouds: 1, terrainDetail: 1, detailNormals: true, effects: 'high' } }));
});
await p.reload(); await p.waitForTimeout(1200);
if (process.env.NOWARM) await p.evaluate(async () => { const u = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/src\/client\/game\.ts/.test(n)) ?? '/src/client/game.ts'; const G: any = await import(u); G.Game.prototype.warmStep = function () { this.warmQ.length = 0; this.warmBusy = null; }; });
await p.evaluate(() => {
  const w = window as any; w.__fr = [];
  const iv = setInterval(() => {
    const g = w.app?.game; if (!g || g.__w) return; g.__w = true; clearInterval(iv); w.__g0 = performance.now(); w.__q0 = g.warmQ?.length;
    const f0 = g.frame.bind(g);
    g.frame = (dt: number) => { const t0 = performance.now(); f0(dt); w.__fr.push(performance.now() - t0); };
  }, 5);
});
await p.click('#b-offline'); await p.waitForTimeout(400);
await p.selectOption('#mode', mode);
await p.click('#go');
await p.waitForFunction(() => (window as any).__g0, null, { timeout: 120000 });
if (process.env.NOWARM) await p.waitForTimeout(Number(secsS) * 1000);
else await p.waitForFunction(() => { const g = (window as any).app.game; return !g.warmQ.length && !g.warmBusy; }, null, { timeout: 300000, polling: 200 });
const r: any = await p.evaluate(() => { const w = window as any, g = w.app.game; return { secs: (performance.now() - w.__g0) / 1000, fr: w.__fr, q0: w.__q0, warmed: g.warmed?.length, progs: g.renderer.info.programs.length }; });
await b.close();
const fr = (r.fr as number[]).slice().sort((a, b) => a - b), sum = fr.reduce((a, b) => a + b, 0);
console.log(`${mode}${process.env.NOWARM ? ' (no warm-up)' : ''}: ${r.secs.toFixed(1)} s on the spawn screen, ${r.q0 ?? '-'} warm-up steps, ${r.warmed ?? 0} done; programs ${r.progs}; frames ${fr.length}, p50 ${fr[fr.length >> 1].toFixed(0)} ms, p90 ${fr[Math.floor(fr.length * 0.9)].toFixed(0)}, max ${fr[fr.length - 1].toFixed(0)}, frames over 250 ms: ${fr.filter((x) => x > 250).length} (${(fr.filter((x) => x > 250).reduce((a, b) => a + b, 0) / 1000).toFixed(1)} s), busy ${(sum / 1000).toFixed(1)} s`);
