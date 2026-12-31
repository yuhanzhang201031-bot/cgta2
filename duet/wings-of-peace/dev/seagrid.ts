// Investigate the dark grid lines seen on open sea from altitude: screenshots with parts of the scene switched off.
import { chromium } from 'playwright-core';
const [out = '.', url = 'http://localhost:5201/'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.addInitScript('window.__name = (f) => f; window.__matchSeed = 1234;');
await p.goto(url);
await p.evaluate(() => {
  localStorage.setItem('steelhorizon.lang', 'en');
  localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, lineup: { jet: { vid: 'f16c', loadout: 0 } },
    gfx: { preset: 'high', renderScale: 1, antialias: false, shadows: 2048, waterReflections: 'planar', viewDistance: 11000, treeDensity: 0.85, particles: 6000, clouds: 1, terrainDetail: 1, detailNormals: true, effects: 'high' } }));
});
await p.reload(); await p.waitForTimeout(1200);
await p.click('#b-offline'); await p.waitForTimeout(400);
await p.selectOption('#mode', 'air'); await p.click('#go');
await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(600);
await p.click('.tab[data-c="jet"]').catch(() => {}); await p.click('.vitem[data-v="f16c"]').catch(() => {}); await p.click('.at[data-at="air"]').catch(() => {});
await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
await p.click('#spawn');
await p.waitForFunction(() => (window as any).app?.game?.alive && (window as any).app.game.local, null, { timeout: 30000 });
await p.waitForTimeout(4000);
// freeze the game loop's camera: take over rendering with a fixed camera high over the sea, looking down at an angle
const noskirt = 'for (const ch of g.terrain.chunks) for (const geo of ch.levels) if (geo) { const n = 32 / [1, 2, 4, 8, 16][ch.levels.indexOf(geo)] + 1; geo.setDrawRange(0, (n - 1) * (n - 1) * 6); }';
const redskirt = 'for (const ch of g.terrain.chunks) for (const geo of ch.levels) if (geo) { const n = 32 / [1, 2, 4, 8, 16][ch.levels.indexOf(geo)] + 1; const c = geo.attributes.color; for (let i = n * n; i < c.count; i++) c.setXYZ(i, 1, 0, 0); c.needsUpdate = true; }';
const views: [string, string][] = [['fixed-redskirt', redskirt], ['fixed-all', ''], ['nowater', 'g.water.mesh.visible = false'], ['nowater-nofog', 'g.water.mesh.visible = false; g.scene.fog.__d = g.scene.fog.density ?? g.scene.fog.far; if (g.scene.fog.density !== undefined) g.scene.fog.density = 0; else g.scene.fog.far = 1e9'], ['noskirt', noskirt], ['noskirt-nowater', noskirt + '; g.water.mesh.visible = false']];
for (const [name, code] of views) {
  await p.evaluate(([code]) => {
    const w = window as any, g = w.app.game;
    g.terrain.group.visible = true; g.water.mesh.visible = true; g.env.group.visible = true; g.water.material.uniforms.useMirror.value = 1;
    if (g.scene.fog.__d !== undefined) { if (g.scene.fog.density !== undefined) g.scene.fog.density = g.scene.fog.__d; else g.scene.fog.far = g.scene.fog.__d; delete g.scene.fog.__d; }
    new Function('g', code)(g);
  }, [code]);
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 80 });
}
console.log(JSON.stringify(await p.evaluate(() => { const g = (window as any).app.game; return { pos: g.camera.position.toArray().map((v: number) => Math.round(v)), terrainKids: g.terrain.group.children.length }; })));
await b.close();
