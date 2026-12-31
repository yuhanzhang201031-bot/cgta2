// Light probe: start an offline room on one map, put the camera 80 m above the player looking along the ground, and
// screenshot with parts of the lighting switched off, to see which term makes the ground look the way it does.
// Usage: npx tsx dev/lightprobe.ts <outdir> [map=desert] [tod=map]   (STEPS='[["name","js"],...]' replaces the steps)
import { chromium, Page } from 'playwright-core';
const out = process.argv[2] ?? '/tmp', map = process.argv[3] ?? 'desert', tod = process.argv[4] ?? 'map';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SET = { gfx: { preset: 'high', renderScale: 1, antialias: true, shadows: 2048, waterReflections: 'sky', viewDistance: 6000, treeDensity: 0.5, particles: 3000, clouds: 0.6, terrainDetail: 2, detailNormals: true, effects: 'high' }, tutorialDone: true };
const G = (p: Page, f: string) => p.evaluate(`(() => { const g = window.app.game; return ${f}; })()`) as Promise<any>;
const p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
await p.goto('http://localhost:5201/');
await p.evaluate((s) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)), SET);
await p.reload(); await p.waitForTimeout(1200);
await p.click('#b-offline'); await p.waitForTimeout(300);
await p.click(`.mapcard[data-map="${map}"]`); await p.selectOption('#mode', 'ground'); await p.selectOption('#tod', tod);
await p.click('#go');
await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
await p.click('#spawn');
await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 20000 });
await p.waitForTimeout(2000);
await p.evaluate(() => { const h = document.querySelector('#hud') as HTMLElement | null; if (h) h.style.display = 'none'; });
await G(p, `(() => { const s = g.local, a = Math.atan2(g.sky.sunDir.x, g.sky.sunDir.z) + Math.PI * 0.5; g.photo = { world: true, off: [s.x, s.y + 80, s.z], look: [s.x + Math.sin(a) * 1000, s.y + 20, s.z + Math.cos(a) * 1000], fov: 70 }; return 1; })()`);
const steps: [string, string][] = process.env.STEPS ? JSON.parse(process.env.STEPS) : [
  ['base', '1'],
  ['noenv', 'g.scene.environmentIntensity = 0'],
  ['nohemi', 'g.sky.hemi.intensity = 0'],
  ['nosun', 'g.sky.sun.intensity = 0'],
  ['albedo', '(g.scene.environmentIntensity = 0.85, g.sky.hemi.intensity = 0.35, g.sky.sun.intensity = 3.6, g.terrain.material.roughness = 1, g.terrain.material.envMapIntensity = 0, 1)'],
];
for (const [name, js] of steps) {
  await G(p, js); await p.waitForTimeout(2500);
  await p.screenshot({ path: `${out}/probe-${map}-${tod}-${name}.png` });
}
console.log(JSON.stringify(await G(p, `({ sun: g.sky.sun.intensity, sunCol: g.sky.sun.color.getHexString(), hemi: g.sky.hemi.intensity, envI: g.scene.environmentIntensity, exp: g.renderer.toneMappingExposure, col: g.terrain.material.color.r })`)));
await b.close();
