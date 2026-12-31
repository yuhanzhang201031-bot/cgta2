// Ship reflections at the waterline: own ship from the chase camera and a close look along the hull, for comparing
// reflection settings between builds.   usage: npx tsx dev/waterline.ts <outdir> <url> [tag]
import { chromium } from 'playwright-core';
const [out = '.', url = 'http://localhost:5201/', tag = 'x'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.addInitScript('window.__name = (f) => f; window.__matchSeed = 1234;');
await p.goto(url);
await p.evaluate(() => {
  localStorage.setItem('steelhorizon.lang', 'en');
  localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, lineup: { destroyer: { vid: 'burke', loadout: 0 } },
    gfx: { preset: 'high', renderScale: 1, antialias: false, shadows: 2048, waterReflections: 'planar', viewDistance: 11000, treeDensity: 0.85, particles: 6000, clouds: 1, terrainDetail: 1, detailNormals: true, effects: 'high' } }));
});
await p.reload(); await p.waitForTimeout(1200);
await p.click('#b-offline'); await p.waitForTimeout(400);
await p.selectOption('#mode', 'naval'); await p.click('#go');
await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(600);
await p.click('.tab[data-c="destroyer"]').catch(() => {}); await p.click('.vitem[data-v="burke"]').catch(() => {});
await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
await p.click('#spawn');
await p.waitForFunction(() => (window as any).app?.game?.alive && (window as any).app.game.local, null, { timeout: 30000 });
await p.waitForTimeout(5000);
await p.screenshot({ path: `${out}/${tag}-chase.jpg`, type: 'jpeg', quality: 85 });
// turn the camera to look at the bow quarter from low down
await p.evaluate(() => { const w = window as any; w.app.input.c.lookDX += 2 * Math.PI / 0.0022 * 0.38; w.app.input.c.lookDY += 120; });
await p.waitForTimeout(3000);
await p.screenshot({ path: `${out}/${tag}-quarter.jpg`, type: 'jpeg', quality: 85 });
await b.close();
