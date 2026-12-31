// Finds GPU resources that stay allocated after a battle ends. Plays offline practice on two maps in one page;
// before leaving each battle it records every geometry and texture in the scene with the scene branch it belongs
// to, and after leaving it counts which of them were never disposed (they still hold the renderer's dispose hook).
// Vehicle model geometry is shared with the per-type prototype cache on purpose and is reported separately.
// usage: npx tsx dev/leakcheck.ts [maps] [url]
import { chromium } from 'playwright-core';
const [maps = 'desert,metro,desert', url = 'http://localhost:5201/'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
await p.addInitScript('window.__name = (f) => f');
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(url);
await p.evaluate(() => { localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, lang: 'en', gfx: { preset: 'low', effects: 'low', shadows: 0 } })); });
await p.reload(); await p.waitForTimeout(1200);
for (const map of maps.split(',')) {
  await p.click('#b-offline'); await p.waitForTimeout(300);
  await p.click(`.mapcard[data-map="${map}"]`); await p.waitForTimeout(200);
  await p.click('#go');
  await p.waitForSelector('#spawn', { timeout: 180000 });
  await p.click('.tab[data-c="tank"]').catch(() => {}); await p.waitForTimeout(300);
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 60000 });
  await p.click('#spawn');
  await p.waitForFunction(() => (window as any).app?.game?.alive, null, { timeout: 60000 });
  await p.waitForTimeout(20000);
  const before = await p.evaluate(() => {
    const w = window as any, g = w.app.game, r = w.app.renderer;
    const reg: Map<any, string> = (w.__reg = new Map()), treg: Map<any, string> = (w.__treg = new Map());
    const label = (o: any) => {
      let top = o, path: string[] = [];
      while (top.parent && top.parent !== g.scene) { if (top.userData?.role) path.push(top.userData.role); top = top.parent; }
      const vid = [...g.remotes.values()].find((x: any) => x.model.root === top)?.def?.id;
      const head = vid ? 'vehicle:' + vid : top === g.terrain.group ? 'terrain' : top === g.env.group ? 'env' : top === g.fx.group ? 'fx' : top === g.water.mesh ? 'water' : top === g.wakes.group ? 'wakes' : [...g.missiles.values()].some((m: any) => m.mesh === top) ? 'missile' : (top.name || top.type);
      return head + (path.length ? ' / ' + path[path.length - 1] : '');
    };
    g.scene.traverse((o: any) => {
      if (o.geometry && !reg.has(o.geometry)) reg.set(o.geometry, label(o));
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) for (const k of Object.keys(m)) { const t = m[k]; if (t && t.isTexture && !treg.has(t)) treg.set(t, label(o) + ' :' + k); }
    });
    return { geometries: r.info.memory.geometries, textures: r.info.memory.textures, tracked: reg.size, trackedTex: treg.size };
  });
  await p.evaluate(() => (window as any).app.endGame());
  await p.evaluate(() => (window as any).app.ui.mainMenu());
  await p.waitForTimeout(800);
  const after = await p.evaluate(async () => {
    const w = window as any; w.gc?.(); await new Promise((r) => setTimeout(r, 300));
    const live = (x: any) => (x._listeners?.dispose?.length ?? 0) > 0;
    const count = (reg: Map<any, string>) => { const c: Record<string, number> = {}; for (const [x, l] of reg) if (live(x)) c[l] = (c[l] ?? 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 25); };
    const r = w.app.renderer;
    return { geometries: r.info.memory.geometries, textures: r.info.memory.textures, liveGeo: count(w.__reg), liveTex: count(w.__treg) };
  });
  console.log(map, 'in battle', JSON.stringify(before));
  console.log(map, 'after leaving: renderer', after.geometries, 'geometries', after.textures, 'textures');
  console.log('  undisposed geometries by branch:', JSON.stringify(after.liveGeo));
  console.log('  undisposed textures by branch:', JSON.stringify(after.liveTex));
}
console.log(errs.length ? 'page errors:\n' + errs.join('\n') : 'no page errors');
await b.close();
