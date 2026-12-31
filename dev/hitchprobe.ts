// Mid-battle freezes from shader compiling: plays an offline battle and lists every shader program the renderer
// creates after the spawn click (with the pass it was drawn in and the object that needed it), the frame times of
// the game's frame() call, the frames over 150 ms, and the GL warnings the page logged.
// WAITWARM=1 waits on the spawn screen until the shader warm-up has finished before spawning; NOWARM=1 turns the
// warm-up off (the "before" measurement). The camera pans and the trigger is pulled every 3 s.
// usage: npx tsx dev/hitchprobe.ts <tank|jet|ship> [secs] [url]
import { chromium } from 'playwright-core';
const [key = 'tank', secsS = '60', url = 'http://localhost:5201/'] = process.argv.slice(2);
const SCEN: Record<string, { mode: string; cls: string; vid: string; at?: string }> = {
  tank: { mode: 'ground', cls: 'tank', vid: 'm1a2' },
  jet: { mode: 'air', cls: 'jet', vid: 'f16c', at: 'air' },
  ship: { mode: 'naval', cls: 'destroyer', vid: 'burke' },
};
const sc = SCEN[key];
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 480, height: 270 } });
await p.addInitScript('window.__name = (f) => f; window.__matchSeed = 1234;');
p.on('pageerror', (e) => console.log('pageerror: ' + e.message));
const warns = new Map<string, number>();
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { const k = m.type() + ': ' + m.text().replace(/0x[0-9a-f]+/g, '…').slice(0, 150); warns.set(k, (warns.get(k) ?? 0) + 1); } });
await p.goto(url);
await p.evaluate((sc) => {
  localStorage.setItem('steelhorizon.lang', 'en');
  localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, lineup: { [sc.cls]: { vid: sc.vid, loadout: 0 } },
    gfx: { preset: 'high', renderScale: 0.5, antialias: false, shadows: 1024, waterReflections: 'planar', viewDistance: 11000, treeDensity: 0.85, particles: 6000, clouds: 1, terrainDetail: 1, detailNormals: true, effects: 'high' } }));
}, sc);
await p.reload(); await p.waitForTimeout(1200);
if (process.env.NOWARM) {
  // the dev server serves the module with a version query: import exactly the copy the page uses
  await p.evaluate(async () => {
    const u = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/src\/client\/game\.ts/.test(n)) ?? '/src/client/game.ts';
    const G = await import(u);
    G.Game.prototype.warmStep = function (this: { warmQ: unknown[]; warmBusy: unknown }) { this.warmQ.length = 0; this.warmBusy = null; };
  });
}
// hook the renderer as soon as the battle exists, so programs made on the spawn screen are seen too
await p.evaluate(() => {
  const w = window as any; w.__progs = []; w.__t0 = performance.now();
  const iv = setInterval(() => {
    const r = w.app?.game?.renderer; if (!r || r.__hooked) return; r.__hooked = true; clearInterval(iv);
    const rb = r.renderBufferDirect.bind(r);
    r.renderBufferDirect = (camera: any, scene: any, geometry: any, material: any, object: any, group: any) => {
      const n0 = r.info.programs.length;
      rb(camera, scene, geometry, material, object, group);
      if (r.info.programs.length === n0) return;
      const own = Array.isArray(object.material) ? object.material[0] : object.material;
      const path: string[] = []; for (let o = object; o && path.length < 6; o = o.parent) path.push(o.name || o.type);
      const roles: string[] = []; for (let o = object; o; o = o.parent) if (o.userData?.role) roles.push(o.userData.role);
      w.__progs.push({
        t: (performance.now() - w.__t0) / 1000,
        pass: scene === null ? 'shadow' : r.getRenderTarget() ? 'target' : 'screen',
        mat: material.type,
        what: `${path.join(' < ')} | own ${own?.type} map=${!!own?.map} side=${own?.side} transparent=${!!own?.transparent} verts=${geometry.attributes?.position?.count}${object.isInstancedMesh ? ' instanced' : ''}${roles.length ? ' roles=' + roles.join('<') : ''}`,
      });
    };
  }, 5);
});
await p.click('#b-offline'); await p.waitForTimeout(400);
await p.selectOption('#mode', sc.mode);
await p.click('#go');
await p.waitForSelector('#spawn', { timeout: 120000 });
await p.waitForTimeout(600);
await p.click(`.tab[data-c="${sc.cls}"]`).catch(() => {}); await p.waitForTimeout(400);
await p.click(`.vitem[data-v="${sc.vid}"]`).catch(() => {}); await p.waitForTimeout(300);
if (sc.at) { await p.click(`.at[data-at="${sc.at}"]`).catch(() => {}); await p.waitForTimeout(300); }
await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 60000 });
if (process.env.WAITWARM) await p.waitForFunction(() => { const g = (window as any).app.game; return !g.warmQ?.length && !g.warmBusy; }, null, { timeout: 300000, polling: 100 });
const tSpawn = await p.evaluate(() => (performance.now() - (window as any).__t0) / 1000);
const warmed = await p.evaluate(() => (window as any).app.game.warmed?.length ?? 0);
await p.click('#spawn');
await p.waitForFunction(() => (window as any).app?.game?.alive && (window as any).app.game.local, null, { timeout: 30000 });
await p.evaluate(() => {
  const w = window as any, g = w.app.game; w.__fr = [];
  const f0 = g.frame.bind(g);
  g.frame = (dt: number) => { const t0 = performance.now(); f0(dt); w.__fr.push([(t0 - w.__t0) / 1000, performance.now() - t0]); };
  w.__pan = setInterval(() => { w.app.input.c.lookDX += 30; }, 100);
});
if (sc.cls === 'destroyer') await p.keyboard.down('KeyW');
for (let i = 0; i < Number(secsS) / 3; i++) { await p.mouse.move(240, 135); await p.mouse.down(); await p.waitForTimeout(200); await p.mouse.up(); await p.waitForTimeout(2800); }
const res: any = await p.evaluate(() => ({ progs: (window as any).__progs, fr: (window as any).__fr, total: (window as any).app.game.renderer.info.programs.length }));
await b.close();
const after = res.progs.filter((x: any) => x.t > tSpawn);
console.log(`${key}${process.env.NOWARM ? ' (warm-up off)' : ''}: spawned ${tSpawn.toFixed(1)} s after the battle opened, ${warmed} warm-up steps done by then; programs ${res.total}, of them created after the spawn click: ${after.length}`);
for (const x of after) console.log(`  +${(x.t - tSpawn).toFixed(1)}s ${x.pass.padEnd(6)} ${x.mat.padEnd(22)} ${x.what}`);
const ms = (res.fr as number[][]).map((x) => x[1]).sort((a, b) => a - b);
console.log(`frames ${ms.length}, frame() p50 ${ms[ms.length >> 1].toFixed(1)} ms, p90 ${ms[Math.floor(ms.length * 0.9)].toFixed(1)}, max ${ms[ms.length - 1].toFixed(1)}`);
console.log('frames over 150 ms: ' + ((res.fr as number[][]).filter((x) => x[1] > 150).map((x) => `+${(x[0] - tSpawn).toFixed(1)}s ${x[1].toFixed(0)} ms`).join(', ') || 'none'));
for (const [k, n] of warns) console.log(`console x${n} ${k}`);
