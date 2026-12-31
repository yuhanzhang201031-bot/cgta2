// Rendering cost in real play: offline practice with bots on the first map, one scenario per class, measuring every
// frame for a fixed time after a warm-up. Per frame: draw calls and triangles summed over all render passes of the
// frame (shadow maps, reflections and the main view), and the time the game's frame() call took on the CPU.
// Software GL (SwiftShader) does the rasterising on the CPU, so the times are only comparable between runs on this
// machine; draw calls and triangles do not depend on the GPU.
// Settings are the 'high' preset without MSAA.
// Bots are spawned from a fixed match seed; where they have driven to by the time of measuring still varies a little.
// usage: npx tsx dev/perfbench.ts <out.json> [scenarios] [url]     scenarios: tank,jet,ship (default all)
import { chromium } from 'playwright-core';
import { writeFileSync } from 'fs';
const [out = 'perfbench.json', only = 'tank,jet,ship', url = 'http://localhost:5201/'] = process.argv.slice(2);
const SCEN: Record<string, { mode: string; cls: string; vid: string; at?: string }> = {
  tank: { mode: 'ground', cls: 'tank', vid: 'm1a2' },
  jet: { mode: 'air', cls: 'jet', vid: 'f16c', at: 'air' },
  ship: { mode: 'naval', cls: 'destroyer', vid: 'burke' },
};
const WARM = 5000, MEASURE = 12000;
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const res: any[] = [];
for (const key of only.split(',')) {
  const sc = SCEN[key];
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.addInitScript('window.__name = (f) => f; window.__matchSeed = 1234;'); // tsx names inner functions with a helper the page lacks; fixed match seed so bots spawn alike
  const errs: string[] = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await p.goto(url);
  await p.evaluate((sc) => {
    localStorage.setItem('steelhorizon.lang', 'en');
    localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, lineup: { [sc.cls]: { vid: sc.vid, loadout: 0 } },
      gfx: { preset: 'high', renderScale: 1, antialias: false, shadows: 2048, waterReflections: 'planar', viewDistance: 11000, treeDensity: 0.85, particles: 6000, clouds: 1, terrainDetail: 1, detailNormals: true, effects: 'high' } }));
  }, sc);
  await p.reload(); await p.waitForTimeout(1200);
  await p.click('#b-offline'); await p.waitForTimeout(400);
  await p.selectOption('#mode', sc.mode);
  await p.click('#go');
  await p.waitForSelector('#spawn', { timeout: 120000 });
  await p.waitForTimeout(600);
  await p.click(`.tab[data-c="${sc.cls}"]`).catch(() => {}); await p.waitForTimeout(400);
  await p.click(`.vitem[data-v="${sc.vid}"]`).catch(() => {}); await p.waitForTimeout(300);
  if (sc.at) { await p.click(`.at[data-at="${sc.at}"]`).catch(() => {}); await p.waitForTimeout(300); }
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
  await p.click('#spawn');
  await p.waitForFunction(() => (window as any).app?.game?.alive && (window as any).app.game.local, null, { timeout: 30000 });
  // instrument: count every render pass of a frame, and time frame()
  await p.evaluate(() => {
    const w = window as any, g = w.app.game, r = g.renderer;
    r.info.autoReset = false;
    w.__pf = { on: false, rows: [] as number[][] };
    const f0 = g.frame.bind(g);
    g.frame = (dt: number) => {
      r.info.reset();
      const t0 = performance.now();
      f0(dt);
      const ms = performance.now() - t0;
      if (w.__pf.on) w.__pf.rows.push([ms, r.info.render.calls, r.info.render.triangles, dt * 1000]);
    };
  });
  // the ship steams ahead; the camera pans steadily so every direction is measured: a full turn round a tank or
  // ship over the measuring window, a gentle turn for the jet (the mouse steers it)
  if (sc.cls === 'destroyer') await p.keyboard.down('KeyW');
  await p.waitForTimeout(WARM);
  await p.evaluate(([step, ms]) => {
    const w = window as any; w.__pf.on = true;
    w.__pan = setInterval(() => { w.app.input.c.lookDX += step; }, ms);
  }, [sc.cls === 'jet' ? 4 : 2 * Math.PI / 0.0022 / (MEASURE / 100), 100]);
  await p.waitForTimeout(MEASURE);
  await p.evaluate(() => { const w = window as any; w.__pf.on = false; clearInterval(w.__pan); });
  const rows: number[][] = await p.evaluate(() => (window as any).__pf.rows);
  // one more frame with every render() call recorded: which target / camera, and its calls and triangles
  const passes = await p.evaluate(async () => {
    const w = window as any, g = w.app.game, r = g.renderer, out: any[] = [];
    const r0 = r.render.bind(r), sm0 = r.shadowMap.render.bind(r.shadowMap);
    r.shadowMap.render = (lights: any, scene: any, cam: any) => {
      const c0 = r.info.render.calls, t0 = r.info.render.triangles;
      sm0(lights, scene, cam);
      out.push({ target: 'shadowmap', cam: cam.type, scene: scene.name || scene.type, calls: r.info.render.calls - c0, tris: r.info.render.triangles - t0 });
    };
    r.render = (scene: any, cam: any) => {
      const c0 = r.info.render.calls, t0 = r.info.render.triangles;
      r0(scene, cam);
      out.push({ target: r.getRenderTarget()?.texture?.name || (r.getRenderTarget() ? 'rt' : 'screen'), cam: cam.type + (cam.name ? ':' + cam.name : ''), scene: scene.name || scene.type, calls: r.info.render.calls - c0, tris: r.info.render.triangles - t0 });
    };
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    r.render = r0; r.shadowMap.render = sm0;
    return out.slice(-12);
  });
  // what the main scene is made of: visible meshes and triangles under each top-level child
  const parts = await p.evaluate(() => {
    const g = (window as any).app.game, out: Record<string, { meshes: number; tris: number; inst: number; cast: number }> = {};
    const groups: [string, any][] = [['terrain', g.terrain?.group], ['env', g.env?.group], ['water', g.water?.mesh], ['wakes', g.wakes?.group], ['fx', g.fx?.group]];
    const known = new Set(groups.map(([, o]) => o).filter(Boolean));
    // label env children by what they are: near/far tree sets, rocks, other tiled meshes
    const envKind = new Map<any, string>();
    for (const tl of g.env?.tiles ?? []) envKind.set(tl.obj, tl.obj.isInstancedMesh ? 'instanced' : 'tiled');
    for (const b of g.env?.treeBuckets ?? []) { envKind.set(b.hi, 'trees-near'); if (b.cast) envKind.set(b.cast, 'trees-near-shadow'); }
    for (const f of g.env?.treeFar ?? []) envKind.set(f.mesh, 'trees-far');
    const add = (key: string, root: any) => {
      const e = out[key] ?? (out[key] = { meshes: 0, tris: 0, inst: 0, cast: 0 });
      root.traverseVisible((o: any) => {
        if (!o.isMesh) return;
        const geo = o.geometry, n = geo.index ? geo.index.count : geo.attributes.position?.count ?? 0;
        const inst = o.isInstancedMesh ? o.count : 1;
        e.meshes++; e.tris += (n / 3) * inst; if (o.isInstancedMesh) e.inst++; if (o.castShadow) e.cast += (n / 3) * inst;
      });
    };
    for (const [k, o] of groups) if (o) {
      // one level down inside terrain and env so tiles, trees, rocks and buildings show separately
      if (o.isGroup && (k === 'terrain' || k === 'env')) for (const ch of o.children) add(k + ':' + (envKind.get(ch) || ch.userData.role || ch.name || ch.type), ch);
      else add(k, o);
    }
    for (const ch of g.scene.children) if (!known.has(ch)) add(ch.userData.role ? 'other:' + ch.userData.role : ch.isGroup ? 'vehicles/models' : 'other:' + ch.type, ch);
    return Object.entries(out).filter(([, v]) => v.meshes).sort((a, b) => b[1].tris - a[1].tris).slice(0, 30).map(([k, v]) => ({ k, meshes: v.meshes, inst: v.inst, tris: Math.round(v.tris), cast: Math.round(v.cast) }));
  });
  const info = await p.evaluate(() => { const r = (window as any).app.game.renderer; return { geometries: r.info.memory.geometries, textures: r.info.memory.textures, programs: r.info.programs?.length ?? 0 }; });
  await p.screenshot({ path: out.replace(/\.json$/, '') + `-${key}.jpg`, type: 'jpeg', quality: 75 });
  const col = (i: number) => rows.map((r) => r[i]).sort((a, z) => a - z);
  const q = (a: number[], f: number) => a.length ? +a[Math.min(a.length - 1, Math.floor(a.length * f))].toFixed(1) : null;
  const mean = (a: number[]) => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length * 10) / 10 : null;
  const sum = { scenario: key, ...sc, frames: rows.length, frameMs: { mean: mean(col(0)), p50: q(col(0), 0.5), p90: q(col(0), 0.9) }, calls: { mean: mean(col(1)), p50: q(col(1), 0.5), max: q(col(1), 1) }, triangles: { mean: mean(col(2)), p50: q(col(2), 0.5), max: q(col(2), 1) }, ...info, passes, parts, errors: errs.slice(0, 5) };
  console.log(JSON.stringify(sum));
  res.push(sum);
  await p.close();
}
writeFileSync(out, JSON.stringify(res, null, 1));
await b.close();
