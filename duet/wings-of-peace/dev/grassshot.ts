// Ground-cover check: on each map, find open grass, forest-floor, bare-earth and sand ground near the player's spawn
// and photograph it from 2.5 m and from 12 m up, with the grass tufts on and off.
// Usage: npx tsx dev/grassshot.ts <outdir> [maps=pacific,alpine,desert,metro] [url]
import { chromium, Page } from 'playwright-core';
const out = process.argv[2] ?? '/tmp/grass', maps = (process.argv[3] ?? 'pacific,alpine,desert,metro').split(','), url = process.argv[4] ?? 'http://localhost:5201/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SET = { gfx: { preset: 'high', renderScale: 1, antialias: true, shadows: 2048, waterReflections: 'sky', viewDistance: 6000, treeDensity: 0.85, particles: 3000, clouds: 0.6, terrainDetail: 1, detailNormals: true, effects: 'high' }, tutorialDone: true };
const G = (p: Page, f: string) => p.evaluate(`(() => { const g = window.app.game; return ${f}; })()`) as Promise<any>;
const errs: string[] = [];
for (const map of maps) {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  p.on('pageerror', (e) => errs.push(`${map}: ${e.message}`));
  await p.goto(url);
  await p.evaluate((s) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)), SET);
  await p.reload(); await p.waitForTimeout(1200);
  await p.click('#b-offline'); await p.waitForTimeout(300);
  await p.click(`.mapcard[data-map="${map}"]`); await p.selectOption('#mode', 'ground');
  await p.click('#go');
  await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
  await p.click('#spawn');
  await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 20000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const h = document.querySelector('#hud') as HTMLElement | null; if (h) h.style.visibility = 'hidden'; });
  // nearest spot of each surface (0 grass, 7 forest, 8 dirt, 1 sand) on fairly level ground, searched on a spiral
  const spots = await G(p, `(() => { const w = g.world, s = g.local, res = {};
    for (const want of [0, 7, 8, 1]) {
      for (let r = 40; r < 2500 && !res[want]; r += 20) for (let a = 0; a < 6.28 && !res[want]; a += 0.25) {
        const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
        let ok = w.heightAt(x, z) > 2 && w.normalAt(x, z)[1] > 0.95;
        for (const [dx, dz] of [[0, 0], [25, 0], [-25, 0], [0, 25], [0, -25]]) ok = ok && w.surfAt(x + dx, z + dz) === want;
        if (ok) res[want] = [x, z];
      }
    }
    return res; })()`);
  console.log(map, JSON.stringify(spots));
  for (const [surf, xz] of Object.entries(spots) as [string, [number, number]][]) {
    const name = ({ 0: 'grass', 7: 'forest', 8: 'dirt', 1: 'sand' } as any)[surf];
    for (const [hn, hh, dist] of [['low', 2.5, 30], ['high', 12, 60]] as const) {
      const [x, z] = xz;
      await G(p, `(() => { const w = g.world, y = w.heightAt(${x}, ${z}); g.photo = { world: true, off: [${x}, y + ${hh}, ${z}], look: [${x} + ${dist}, w.heightAt(${x} + ${dist}, ${z}) + 0.5, ${z} + ${dist * 0.3}], fov: 60 }; return 1; })()`);
      for (const on of [true, false]) {
        await G(p, `(g.grass.mesh && (g.grass.mesh.material.visible = ${on}), 1)`); await p.waitForTimeout(1800);
        await p.screenshot({ path: `${out}/${map}-${name}-${hn}-${on ? 'on' : 'off'}.jpg`, type: 'jpeg', quality: 85 });
      }
    }
  }
  console.log(map, 'tufts drawn', await G(p, 'g.grass.mesh ? g.grass.mesh.count : -1'));
  await p.context().close();
}
console.log(errs.length ? errs.join('\n') : 'no page errors');
await b.close();
