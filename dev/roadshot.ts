// Road placement screenshots: fixed world cameras on the spots where roads used to float (bridge ramps,
// tunnel approaches, road ends), on each map. Usage: npx tsx dev/roadshot.ts <outdir> <prefix> [url]
import { chromium, Page } from 'playwright-core';
const out = process.argv[2] ?? '/tmp/shots', prefix = process.argv[3] ?? 'road', url = process.argv[4] ?? 'http://localhost:5199/';
const ONLY = process.env.ONLY?.split(',');
const SET = { gfx: { preset: 'medium', renderScale: 1, antialias: true, shadows: 1, waterReflections: 'sky', viewDistance: 9000, treeDensity: 0.3, particles: 2000, clouds: 0.35, terrainDetail: 1, detailNormals: true, effects: 'medium' }, tutorialDone: true };
// [name, map, target x, z, camera offset dx, dy, dz, fov]
const VIEWS: [string, string, number, number, number, number, number, number][] = [
  ['pacific-dirt-road-end', 'pacific', -780, -2862, -90, 30, -110, 50],
  ['pacific-dirt-road', 'pacific', -1500, -2650, 90, 30, -110, 50],
  ['alpine-tunnel-east-exit', 'alpine', 2600, 300, 140, 110, -170, 50],
  ['alpine-tunnel-west-approach', 'alpine', 2008, 50, 170, 110, -200, 55],
  ['alpine-fjord-bridge-west', 'alpine', 60, -1200, -160, 60, -170, 55],
  ['metro-sea-bridge-ramp', 'metro', 2600, -1450, -140, 45, 60, 55],
  ['desert-canyon-bridge', 'desert', -1120, -1045, 120, 45, -210, 55],
  ['metro-far-roads', 'metro', -600, 300, -900, 420, -1300, 50],
  // the alpine road's worst fold crossings before pass 27 (1.79 m above, 2.99 m below the ground: scripts/roadcheck.ts)
  ['alpine-fold-road-a', 'alpine', 2020, 292, -45, 14, -40, 50],
  ['alpine-fold-road-b', 'alpine', 2020, 292, 50, 16, 35, 50],
  ['alpine-west-portal-mouth', 'alpine', 2020, 297, -30, 7, -22, 50],
];
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errs: string[] = [];
const byMap = new Map<string, typeof VIEWS>();
for (const v of VIEWS) { if (ONLY && !ONLY.includes(v[0])) continue; if (!byMap.has(v[1])) byMap.set(v[1], []); byMap.get(v[1])!.push(v); }
for (const [map, views] of byMap) {
  const p: Page = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  p.on('pageerror', (e) => errs.push(map + ': ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404') && !m.text().includes('WebSocket')) errs.push(map + ' console: ' + m.text().slice(0, 200)); });
  await p.goto(url);
  await p.evaluate((s) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)), SET);
  await p.reload(); await p.waitForTimeout(1200);
  await p.click('#b-offline'); await p.waitForTimeout(300);
  await p.click(`.mapcard[data-map="${map}"]`); await p.waitForTimeout(200);
  await p.click('#go');
  await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
  await p.click('#spawn');
  await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 20000 });
  await p.evaluate(`document.querySelectorAll('#hud, .hud, #minimap').forEach(e => e.style.visibility = 'hidden')`);
  for (const [name, , x, z, dx, dy, dz, fov] of views) {
    await p.evaluate(([x, z, dx, dy, dz, fov]) => {
      const g = (window as any).app.game, y = g.world.heightAt(x, z);
      g.photo = { world: true, off: [x + dx, Math.max(Math.max(y, 0) + dy, g.world.heightAt(x + dx, z + dz) + 14), z + dz], look: [x, Math.max(y, 0), z], fov };
    }, [x, z, dx, dy, dz, fov]);
    if (process.env.HIDE_TERRAIN) await p.evaluate(`window.app.game.terrain.group.visible = false`);
    await p.waitForTimeout(2500);
    await p.screenshot({ path: `${out}/${prefix}-${name}.jpg`, quality: 85 });
  }
  await p.close();
}
console.log(errs.length ? errs.slice(0, 8).join('\n') : 'no page errors');
await b.close();
