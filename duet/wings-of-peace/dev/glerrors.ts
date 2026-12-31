// Failing draw calls: every WebGL context the page creates has its draw calls checked with getError from page start;
// a failing one is listed with the samplers of its program and the JS stack that issued it. Opens an offline battle
// and waits 3 s on the spawn screen. usage: npx tsx dev/glerrors.ts <ground|air|naval|combined> [url]
import { chromium } from 'playwright-core';
const [mode = 'ground', url = 'http://localhost:5201/'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 480, height: 270 } });
await p.addInitScript(`window.__name = (f) => f; window.__matchSeed = 1234; window.__errs = new Map();
const gc = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
  const gl = gc.call(this, type, ...rest);
  if (gl && /webgl/.test(type) && !gl.__wrapped) {
    gl.__wrapped = true;
    for (const fn of ['drawElements', 'drawArrays', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const orig = gl[fn].bind(gl);
      gl[fn] = (...a) => {
        while (gl.getError()) {}
        orig(...a);
        const e = gl.getError(); if (!e) return;
        const st = (new Error().stack || '').split('\\n').slice(2, 12).map((s) => s.trim().replace(/^at /, '').replace(/https?:\\/\\/[^/]+\\//, '').replace(/\\?[^:)]*/, '')).join(' < ');
        const cur = gl.getParameter(gl.CURRENT_PROGRAM), n = gl.getProgramParameter(cur, gl.ACTIVE_UNIFORMS), sm = [];
        for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(cur, i); if (u.type === gl.SAMPLER_2D || u.type === gl.SAMPLER_2D_SHADOW || u.type === gl.SAMPLER_CUBE) sm.push(u.name + ':' + (u.type === gl.SAMPLER_2D_SHADOW ? 'shadow' : u.type === gl.SAMPLER_CUBE ? 'cube' : '2d') + '@' + gl.getUniform(cur, gl.getUniformLocation(cur, u.name))); }
        const k = fn + ' err=' + e + ' samplers=' + sm.join(' ') + '\\n     ' + st;
        window.__errs.set(k, (window.__errs.get(k) || 0) + 1);
      };
    }
  }
  return gl;
};`);
p.on('pageerror', (e) => console.log('pageerror: ' + e.message));
let warns = 0; p.on('console', (m) => { if (/GL_INVALID/.test(m.text())) warns++; });
await p.goto(url);
await p.evaluate(() => {
  localStorage.setItem('steelhorizon.lang', 'en');
  localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, gfx: { preset: 'high', renderScale: 0.5, antialias: false, shadows: 1024, waterReflections: 'planar', viewDistance: 11000, treeDensity: 0.85, particles: 6000, clouds: 1, terrainDetail: 1, detailNormals: true, effects: 'high' } }));
});
await p.reload(); await p.waitForTimeout(1200);
await p.click('#b-offline'); await p.waitForTimeout(400);
await p.selectOption('#mode', mode);
await p.click('#go');
await p.waitForSelector('#spawn', { timeout: 120000 });
await p.waitForTimeout(3000);
const errs: any = await p.evaluate(() => [...(window as any).__errs]);
await b.close();
console.log(`${mode}: console GL warnings ${warns}`);
for (const [k, n] of errs.sort((a: any, b: any) => b[1] - a[1]).slice(0, 12)) console.log(n, k);
