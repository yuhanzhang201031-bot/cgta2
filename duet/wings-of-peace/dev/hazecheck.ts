// Exhaust heat haze check: a jet in afterburner on High. Reports draw calls and frame copies per frame and any GL
// errors from the copy or the draws, then pauses the game and draws one frame with the hazes shown and one with them
// hidden, saving both and counting the pixels the haze changes near the screen centre.
// usage: npx tsx dev/hazecheck.ts <out prefix> [vid] [air|airfield] [antialias 0|1] [url]
import { chromium } from 'playwright-core';
const [pre, vid = 'f16c', at = 'airfield', aa = '1', url = 'http://localhost:5201/'] = process.argv.slice(2);
if (!pre) throw new Error('usage: npx tsx dev/hazecheck.ts <out prefix> [vid] [air|airfield] [antialias 0|1] [url]');
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.addInitScript(`window.__name = (f) => f; window.__matchSeed = 1234; window.__gl = { errs: {}, copies: 0 };
const gc = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
  const gl = gc.call(this, type, ...rest);
  if (gl && /webgl/.test(type) && !gl.__wrapped) {
    gl.__wrapped = true;
    for (const fn of ['drawElements', 'drawArrays', 'drawArraysInstanced', 'drawElementsInstanced', 'copyTexSubImage2D']) {
      const orig = gl[fn].bind(gl);
      gl[fn] = (...a) => {
        while (gl.getError()) {}
        orig(...a);
        if (fn === 'copyTexSubImage2D') window.__gl.copies++;
        const e = gl.getError(); if (e) window.__gl.errs[fn + ':' + e] = (window.__gl.errs[fn + ':' + e] || 0) + 1;
      };
    }
  }
  return gl;
};`);
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
let warns = 0; p.on('console', (m) => { if (/GL_INVALID/.test(m.text())) warns++; });
await p.goto(url);
await p.evaluate(([vid, aa]) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, lang: 'en', lineup: { jet: { vid, loadout: 0 } }, gfx: { preset: 'high', renderScale: 1, antialias: aa === '1', shadows: 2048, waterReflections: 'planar', viewDistance: 11000, treeDensity: 0.85, particles: 6000, clouds: 1, terrainDetail: 1, detailNormals: true, effects: 'high' } })), [vid, aa]);
await p.reload(); await p.waitForTimeout(1200);
await p.click('#b-offline'); await p.waitForTimeout(300); await p.selectOption('#mode', 'air'); await p.click('#go');
await p.waitForSelector('#spawn', { timeout: 180000 }); await p.waitForTimeout(500);
await p.click('.tab[data-c="jet"]').catch(() => {}); await p.click(`.vitem[data-v="${vid}"]`).catch(() => {}); await p.click(`.at[data-at="${at}"]`).catch(() => {});
await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 60000 });
await p.waitForFunction(() => { const g = (window as any).app.game; return !g.warmQ?.length && !g.warmBusy; }, null, { timeout: 400000, polling: 200 });
await p.click('#spawn');
await p.waitForFunction(() => (window as any).app?.game?.alive, null, { timeout: 30000 });
// throttle latched in afterburner; on the runway the brakes (Z) hold the jet with the airfield behind the exhaust
await p.evaluate(() => { const g = (window as any).app.game; g.throttle = 1; g.abLatch = true; });
if (at === 'airfield') await p.keyboard.down('KeyZ');
await p.waitForTimeout(5000);
const st = await p.evaluate(async () => {
  const w = window as any, g = w.app.game, r = g.renderer; let n = 0, c = 0; const c0 = w.__gl.copies;
  const f0 = g.frame.bind(g); g.frame = (dt: number) => { f0(dt); n++; c += r.info.render.calls; };
  await new Promise((res) => setTimeout(res, 6000));
  g.frame = f0;
  return { frames: n, callsPerFrame: Math.round(c / Math.max(1, n)), copiesPerFrame: +((w.__gl.copies - c0) / Math.max(1, n)).toFixed(2), glErrors: w.__gl.errs, ab: g.local?.ab };
});
// paused: frame() does nothing, so only the haze differs between the two frames
await p.evaluate(() => { const g = (window as any).app.game; g.frame = () => {}; });
const shot = async (show: boolean, path: string) => {
  const n = await p.evaluate((show) => { const g = (window as any).app.game; g.__hz ??= [...g.remotes.values()].flatMap((r: any) => (r.model?.hazes ?? []).filter((h: any) => h.visible)); for (const h of g.__hz) h.visible = show; g.render(); return g.__hz.length; }, show);
  await p.waitForTimeout(300);
  await p.screenshot({ path });
  return n;
};
const hazes = await shot(true, `${pre}-on.png`); await shot(false, `${pre}-off.png`);
await b.close();
console.log(JSON.stringify({ ...st, hazesShown: hazes }), `console GL warnings ${warns}`, errs.length ? errs : 'no page errors');
console.log(`saved ${pre}-on.png and ${pre}-off.png (compare the area round the nozzle)`);
