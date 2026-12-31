// In-game aircraft screenshots: the hangar preview, the jet parked on the runway (gear, open canopy) and in flight
// (chase view, afterburner from behind, cockpit), all through the playable game rather than the model viewer.
// Usage: npx tsx dev/airshot.ts <outdir> <vid,vid,...> [url]
import { chromium, Page } from 'playwright-core';
const out = process.argv[2] ?? '/tmp/shots', vids = (process.argv[3] ?? 'f16').split(','), url = process.argv[4] ?? 'http://localhost:5199/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const SET = { gfx: { preset: 'high', renderScale: 1, antialias: true, shadows: 2, waterReflections: 'sky', viewDistance: 6000, treeDensity: 0.3, particles: 3000, clouds: 0.35, terrainDetail: 2, detailNormals: true, effects: 'high' }, tutorialDone: true };
const G = (p: Page, f: string) => p.evaluate(`(() => { const g = window.app.game; return ${f}; })()`) as Promise<any>;
const errs: string[] = [];

async function page() {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errs.push('console: ' + m.text().slice(0, 300)); });
  await p.goto(url);
  await p.evaluate((s) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)), SET);
  await p.reload(); await p.waitForTimeout(1200);
  return p;
}
async function spawn(p: Page, vid: string, at: string) {
  await p.click('#b-offline'); await p.waitForTimeout(300); await p.click('#go');
  await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
  await p.click('.tab[data-c="jet"]'); await p.waitForTimeout(400);
  await p.click(`.vitem[data-v="${vid}"]`); await p.waitForTimeout(400);
  await p.click(`.at[data-at="${at}"]`).catch(() => {}); await p.waitForTimeout(200);
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
  await p.click('#spawn');
  await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 20000 });
  await p.waitForTimeout(1500);
}
const photo = (p: Page, off: number[], look: number[] = [0, 0, 0], fov = 40) => G(p, `(g.photo = { off: ${JSON.stringify(off)}, look: ${JSON.stringify(look)}, fov: ${fov} }, 1)`);

for (const vid of vids) {
  // hangar
  if (!process.env.SUPER_ONLY) {
    const p = await page();
    await p.click('#b-hangar'); await p.waitForTimeout(500);
    await p.click('.tab[data-c="jet"]'); await p.waitForTimeout(300);
    await p.click(`.vitem[data-v="${vid}"]`); await p.waitForTimeout(2500);
    await p.screenshot({ path: `${out}/${vid}-hangar.png` });
    await p.close();
  }
  // parked on the runway: gear down, canopy opens once the engine idles
  if (!process.env.SUPER_ONLY) {
    const p = await page();
    await spawn(p, vid, 'airfield');
    const L = await G(p, `g.myDef.size`);
    await p.waitForTimeout(3500);
    await photo(p, [L * 0.75, 1.2, L * 0.8], [0, 0, 0], 38); await p.waitForTimeout(600);
    await p.screenshot({ path: `${out}/${vid}-parked.png` });
    await photo(p, [-L * 0.35, -0.6, L * 0.12], [0, -1.1, -L * 0.05], 45); await p.waitForTimeout(400);
    await p.screenshot({ path: `${out}/${vid}-gear.png` });
    await p.close();
  }
  // in flight
  if (!process.env.SUPER_ONLY) {
    const p = await page();
    await spawn(p, vid, 'air');
    const L = await G(p, `g.myDef.size`);
    await p.waitForTimeout(4500); // gear retracts after spawn in the air
    await p.screenshot({ path: `${out}/${vid}-chase.png` });
    await photo(p, [L * 0.7, L * 0.25, L * 0.55], [0, 0, 0], 40); await p.keyboard.down('KeyD'); await p.waitForTimeout(500);
    await p.screenshot({ path: `${out}/${vid}-flight.png` });
    await p.keyboard.up('KeyD');
    await G(p, '(g.throttle = 1, 1)'); await p.keyboard.down('ShiftLeft'); await p.waitForTimeout(1500);
    await photo(p, [L * 0.35, L * 0.12, -L * 1.15], [0, 0, -L * 0.2], 40); await p.waitForTimeout(400);
    await p.screenshot({ path: `${out}/${vid}-ab.png` });
    console.log(vid, 'ab state', JSON.stringify(await G(p, `(() => { const m = g.remotes.get(g.myEnt).model; return { n: m.flames.length, vis: m.flames.map((f) => f.visible && f.parent && f.children.length), mats: m.flameMats.length, ab: m.anim.abT, thr: m.anim.thrT, u: m.flameMats[0]?.uniforms.uAB.value, flagsAB: !!(g.remotes.get(g.myEnt).flags & 4), sc: m.flames[0]?.scale.z, skin: (() => { let k = ''; m.root.traverse((o) => { const mt = o.material; if (mt?.userData?.skinSlot && !k) k = (mt.customProgramCacheKey?.() ?? '') + ' c=' + mt.color.r.toFixed(2) + ' r=' + mt.roughness + ' m=' + mt.metalness + ' env=' + mt.envMapIntensity; }); return k; })(), matOnMesh: m.flames[0]?.children[0].material === m.flameMats[0] }; })()`)));
    await photo(p, [0.8, 0.9, -L * 1.25], [0, 0, -L * 0.45], 35); await p.waitForTimeout(300);
    await p.screenshot({ path: `${out}/${vid}-ab-rear.png` });
    await photo(p, [L * 0.9, 0.5, -L * 0.6], [0, 0, -L * 0.75], 40); await p.waitForTimeout(300);
    await p.screenshot({ path: `${out}/${vid}-ab-side.png` });
    await p.keyboard.up('ShiftLeft');
    await G(p, `(g.photo = null, g.cameraMode = 1, 1)`); await p.waitForTimeout(600);
    await p.screenshot({ path: `${out}/${vid}-cockpit.png` });
    await p.close();
  }
  // supersonic: Mach readout, energy kept in level flight, a boom only when the Mach cone sweeps over the
  // listener, and transonic vapour that shows only around Mach 1
  {
    const p = await page();
    await spawn(p, vid, 'air');
    const L = await G(p, `g.myDef.size`);
    await p.waitForTimeout(3000);
    const setMach = (m: number, y: number) => G(p, `(() => { const s = g.local; s.y = ${y}; const v = Math.hypot(s.vx, s.vy, s.vz) || 1; const a = 340.3 - 0.0041 * ${y}; const k = ${m} * a / v; s.vx *= k; s.vz *= k; s.vy = 0; s.speed = ${m} * a; g.throttle = 1; g.abLatch = true; return 1; })()`);
    await setMach(1.25, 3000); await p.waitForTimeout(1500);
    await G(p, '(g.photo = null, g.cameraMode = 0, 1)'); await p.waitForTimeout(500);
    await p.screenshot({ path: `${out}/${vid}-supersonic.png` });
    const m0 = await G(p, '(window.app.game.hud, { M: +(g.local.speed / (340.3 - 0.0041 * g.local.y)).toFixed(3), y: g.local.y | 0, t: g.t })');
    await p.waitForTimeout(6000);
    const m1 = await G(p, '({ M: +(g.local.speed / (340.3 - 0.0041 * g.local.y)).toFixed(3), y: g.local.y | 0, t: g.t })');
    const hudM = await p.evaluate(`document.querySelector('.fl.mach')?.textContent`);
    console.log(vid, 'mach', JSON.stringify(m0), '->', JSON.stringify(m1), 'hud', hudM, 'sup class', await p.evaluate(`!!document.querySelector('.fl.mach.sup')`));
    // boom: listener ahead of the jet (outside the cone, silent), then behind it (cone has passed: one boom)
    await G(p, `(() => { const a = window.app.audio; window.__boom = []; const o = a.sonicBoom.bind(a); a.sonicBoom = (d, sz) => { window.__boom.push(Math.round(d)); o(d, sz); }; return 1; })()`);
    await setMach(1.25, 3000);
    await photo(p, [0, 20, L * 80], [0, 0, 0], 50); await p.waitForTimeout(1500);
    const ahead = await p.evaluate('window.__boom.length');
    await G(p, '(g.photo = null, 1)'); await p.waitForTimeout(1500);
    console.log(vid, 'boom while ahead', ahead, 'after cone passed', JSON.stringify(await p.evaluate('window.__boom')));
    // transonic vapour low down
    await setMach(0.985, 500);
    await photo(p, [L * 0.9, L * 0.2, L * 0.3], [0, 0, 0], 40); await p.waitForTimeout(250);
    await setMach(0.985, 500); await p.waitForTimeout(250);
    console.log(vid, 'vapour check', JSON.stringify(await G(p, '(() => { const r = g.remotes.get(g.myEnt); return { rs: r.speed | 0, y: r.pos.y | 0, ls: g.local.speed | 0 }; })()')));
    for (let i = 0; i < 6; i++) { await setMach(0.985, 500); await p.waitForTimeout(200); }
    console.log(vid, 'vapour', JSON.stringify(await G(p, '(() => { const r = g.remotes.get(g.myEnt); return { k: +(r.vapK ?? 0).toFixed(2), vis: !!r.vapour?.visible, op: r.vapour && +r.vapour.material.opacity.toFixed(2) }; })()')));
    await p.screenshot({ path: `${out}/${vid}-vapour.png` });
    await setMach(1.3, 500); await p.waitForTimeout(1200);
    await p.screenshot({ path: `${out}/${vid}-supersonic-low.png` });
    await p.close();
  }
  console.log('done', vid);
}
console.log(errs.length ? 'page errors:\n' + errs.slice(0, 8).join('\n') : 'no page errors');
await b.close();
