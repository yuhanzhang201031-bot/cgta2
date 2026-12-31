// Maps in the real client (offline practice with bots, the real match running in the page):
//  1. every map at the medium preset: loading time, then a tank, a ship and a jet deployed in turn, each with a
//     screenshot, camera height above ground/water, the vehicle's height against the ground and a frame-time sample
//  2. the low, medium and high presets on one map at 1920x1080: frame times and draw load
//  3. repeated map changes (every map twice in one page): heap, geometries, textures and shader programs after
//     each load, with garbage collection forced first, to spot resources that are not released
// The renderer here is SwiftShader (software WebGL on the container's CPU): frame rates are recorded as measured
// and are not a stand-in for the target GPU.   usage: npx tsx dev/mapclient.ts <outdir> [url] [parts]
import { chromium, Page } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'fs';
import os from 'os';
const [out, url = 'http://localhost:5201/', parts = '1,2,3'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
const MAPS = ['pacific', 'desert', 'alpine', 'metro'];
const PRESETS: Record<string, any> = {
  low: { effects: 'low', renderScale: 0.7, antialias: false, shadows: 0, waterReflections: 'sky', viewDistance: 5000, treeDensity: 0.3, particles: 1500, clouds: 0.35, terrainDetail: 2, detailNormals: false },
  medium: { effects: 'medium', renderScale: 0.85, antialias: true, shadows: 1024, waterReflections: 'sky', viewDistance: 8000, treeDensity: 0.6, particles: 3500, clouds: 0.7, terrainDetail: 1, detailNormals: true },
  high: { effects: 'high', renderScale: 1, antialias: true, shadows: 2048, waterReflections: 'planar', viewDistance: 11000, treeDensity: 0.85, particles: 6000, clouds: 1, terrainDetail: 1, detailNormals: true },
};
const report: any = { machine: { cpu: os.cpus()[0]?.model, cores: os.cpus().length, memGB: +(os.totalmem() / 2 ** 30).toFixed(1), renderer: 'SwiftShader (software WebGL via ANGLE), headless Chromium' }, maps: [], presets: [], transitions: [] };
const errs: string[] = [];

async function page(w = 1280, h = 720) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  // tsx keeps function names with a __name helper that does not exist inside the page
  await p.addInitScript('window.__name = (f) => f');
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push(m.text()); });
  return p;
}
async function setup(p: Page, preset: string, lineup: any = {}) {
  await p.goto(url);
  await p.evaluate(({ preset, gfx, lineup }) => { localStorage.setItem('steelhorizon.lang', 'en'); localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, lang: 'en', lineup, gfx: { preset, ...gfx } })); }, { preset, gfx: PRESETS[preset], lineup });
  await p.reload(); await p.waitForTimeout(1500);
}
/** Start offline practice on a map with bots; returns the time from pressing Start to the deploy screen. */
async function startMap(p: Page, map: string) {
  await p.click('#b-offline'); await p.waitForTimeout(400);
  await p.click(`.mapcard[data-map="${map}"]`); await p.waitForTimeout(200);
  const t0 = Date.now();
  await p.click('#go');
  await p.waitForSelector('#spawn', { timeout: 180000 });
  return Date.now() - t0;
}
async function deploy(p: Page, tab: string, vid: string, at?: string) {
  await p.click(`.tab[data-c="${tab}"]`).catch(() => {}); await p.waitForTimeout(400);
  await p.click(`.vitem[data-v="${vid}"]`).catch(() => {}); await p.waitForTimeout(400);
  if (at) { await p.click(`.at[data-at="${at}"]`).catch(() => {}); await p.waitForTimeout(300); }
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 60000 });
  await p.click('#spawn');
  await p.waitForFunction(() => (window as any).app?.game?.alive && (window as any).app.game.local, null, { timeout: 60000 });
  await p.waitForTimeout(4000);
}
/** Frame times over `secs` plus scene load, unit counts and camera/vehicle placement. */
async function measure(p: Page, secs: number) {
  return p.evaluate(async (secs) => {
    const w = window as any, g = w.app.game, r = w.app.renderer;
    const dts: number[] = []; let last = performance.now();
    await new Promise<void>((res) => { const t0 = last; const f = (t: number) => { dts.push(t - last); last = t; if (t - t0 < secs * 1000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    dts.shift();
    const s = [...dts].sort((a, b) => a - b), avg = dts.reduce((a, b) => a + b, 0) / dts.length;
    const M = w.app.transport.room.match; const ents = [...M.ents.values()].filter((e: any) => e.alive);
    const cls = (e: any) => (e.kind === 'drone' ? 'drone' : ['jet', 'fighter', 'strike', 'stealth', 'air'].some((k) => String(e.def.cls).includes(k)) ? 'air' : e.def.shape?.L ? 'ship' : 'ground');
    const units: Record<string, number> = {}; for (const e of ents) units[cls(e)] = (units[cls(e)] ?? 0) + 1;
    const cam = g.camera.position, s0 = g.local, W = g.world;
    const gy = W.groundAt(s0.x, s0.z, s0.y + 5);
    return {
      frames: dts.length, fps: +(1000 / avg).toFixed(1), avgMs: +avg.toFixed(1), p95Ms: +s[Math.floor(s.length * 0.95)].toFixed(1), maxMs: +s[s.length - 1].toFixed(1), spikesOver100ms: dts.filter((d) => d > 100).length,
      drawCalls: r.info.render.calls, triangles: r.info.render.triangles, geometries: r.info.memory.geometries, textures: r.info.memory.textures, programs: r.info.programs?.length ?? null,
      heapMB: +((performance as any).memory.usedJSHeapSize / 2 ** 20).toFixed(0), units, missilesInFlight: g.missiles.size,
      camAboveGround: +(cam.y - Math.max(W.heightAt(cam.x, cam.z), 0)).toFixed(1), vehicleAboveGround: +(s0.y - gy).toFixed(2), vehicleY: +s0.y.toFixed(1),
      drawSize: [r.domElement.width, r.domElement.height],
    };
  }, secs);
}

if (parts.includes('1')) for (const map of MAPS) {
  const row: any = { map, views: {} };
  for (const [kind, tab, vid, at] of [['ground', 'tank', 'chally2'], ['naval', 'destroyer', 'burke'], ['air', 'jet', 'f16c', 'air']] as const) {
    const p = await page();
    await setup(p, 'medium');
    const loadMs = await startMap(p, map);
    if (kind === 'ground') row.loadMs = loadMs;
    await deploy(p, tab, vid, at);
    await p.screenshot({ path: `${out}/${map}-${kind}.jpg`, type: 'jpeg', quality: 82 });
    const m = await measure(p, 6);
    row.views[kind] = { vid, loadMs, ...m };
    console.log(map, kind, JSON.stringify(row.views[kind]));
    // a second look: the chase camera turned round (ground and sea) or a high pass (air)
    if (kind !== 'air') { await p.evaluate(() => { (window as any).app.game.camYaw += Math.PI; }); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/${map}-${kind}-back.jpg`, type: 'jpeg', quality: 82 }); }
    await p.close();
  }
  report.maps.push(row);
}
if (parts.includes('2')) for (const preset of ['low', 'medium', 'high']) {
  const p = await page(1920, 1080);
  await setup(p, preset);
  const loadMs = await startMap(p, 'metro');
  await deploy(p, 'tank', 'm1a2');
  const m = await measure(p, 8);
  await p.screenshot({ path: `${out}/preset-${preset}-1080p.jpg`, type: 'jpeg', quality: 82 });
  report.presets.push({ preset, map: 'metro', resolution: '1920x1080', settings: PRESETS[preset], loadMs, ...m });
  console.log('preset', preset, JSON.stringify(m));
  await p.close();
}
if (parts.includes('3')) {
  const p = await page();
  await setup(p, 'low');
  for (let round = 1; round <= 2; round++) for (const map of MAPS) {
    const loadMs = await startMap(p, map);
    await deploy(p, 'tank', 'm1a2');
    const snap = await p.evaluate(async () => {
      const w = window as any; w.gc?.(); await new Promise((r) => setTimeout(r, 300)); w.gc?.();
      const r = w.app.renderer;
      return { heapMB: +((performance as any).memory.usedJSHeapSize / 2 ** 20).toFixed(1), geometries: r.info.memory.geometries, textures: r.info.memory.textures, programs: r.info.programs?.length ?? null, sceneObjects: (() => { let n = 0; w.app.game.scene.traverse(() => n++); return n; })() };
    });
    report.transitions.push({ round, map, loadMs, ...snap });
    console.log('transition', round, map, loadMs, JSON.stringify(snap));
    await p.evaluate(() => (window as any).app.endGame());
    await p.evaluate(() => (window as any).app.ui.mainMenu());
    await p.waitForTimeout(800);
  }
  // after leaving the last battle
  const idle = await p.evaluate(async () => { const w = window as any; w.gc?.(); await new Promise((r) => setTimeout(r, 300)); w.gc?.(); const r = w.app.renderer; return { heapMB: +((performance as any).memory.usedJSHeapSize / 2 ** 20).toFixed(1), geometries: r.info.memory.geometries, textures: r.info.memory.textures, programs: r.info.programs?.length ?? null }; });
  report.transitions.push({ round: 'menu after 8 battles', ...idle });
  console.log('menu', JSON.stringify(idle));
  await p.close();
}
report.errors = errs;
writeFileSync(`${out}/mapclient-${parts.replace(/,/g, '')}.json`, JSON.stringify(report, null, 1));
console.log('errors', errs);
await b.close();
