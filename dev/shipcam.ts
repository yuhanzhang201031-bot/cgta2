// In-game ship camera check: for each ship, the chase, elevated and sight views at several bearings, while turning
// and while firing. Measures, by casting rays against the player's own ship model (ignoring the fade):
//  - aim: share of rays round the screen centre (radius 10% of screen height) that hit our own ship
//  - cover: share of the whole screen our own ship covers, and the highest screen row it reaches
//  - inside: whether the camera is inside the hull/superstructure box
// and checks that turning the camera alone does not change the ship's heading.
// Usage: npx tsx dev/shipcam.ts <outdir> <ids,...> [WxH] [url]
import { chromium, Page } from 'playwright-core';
const out = process.argv[2] ?? '/tmp/shots', ids = (process.argv[3] ?? 'iowa').split(','), [VW, VH] = (process.argv[4] ?? '1280x720').split('x').map(Number);
const url = process.argv[5] ?? 'http://localhost:5199/';
const SHOTS = (process.env.SHOTS ?? 'rear,elev,side,aim,turn,fire').split(',');
// SAVE: which tags also get a screenshot (default all); measurements are always taken
const SAVE = process.env.SAVE?.split(',');
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SET = { gfx: { preset: 'medium', renderScale: 1, antialias: true, shadows: 1, waterReflections: 'sky', viewDistance: 9000, treeDensity: 0.3, particles: 2000, clouds: 0.35, terrainDetail: 2, detailNormals: true, effects: 'medium' }, tutorialDone: true };
const G = (p: Page, f: string) => p.evaluate(`(() => { const g = window.app.game; return ${f}; })()`) as Promise<any>;
const errs: string[] = [];
const p = await (await b.newContext({ viewport: { width: VW, height: VH } })).newPage();
p.on('pageerror', (e) => errs.push(e.message));
p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errs.push('console: ' + m.text().slice(0, 300)); });
await p.goto(url);
await p.evaluate((s) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)), SET);
await p.reload(); await p.waitForTimeout(1200);
await p.click('#b-offline'); await p.waitForTimeout(300); await p.click('#go');
await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);

const MEASURE = `(() => {
  const g = window.app.game, T = window.THREE, r = g.remotes.get(g.myEnt), cam = g.camera, rc = new T.Raycaster();
  const vis = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
  const hit = (x, y) => { rc.setFromCamera(new T.Vector2(x, y), cam); return rc.intersectObject(r.model.root, true).some((h) => vis(h.object)); };
  cam.updateMatrixWorld(); r.model.root.updateMatrixWorld(true);
  let aim = 0, an = 0; const rad = 0.2;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const x = (i / 2) * rad / cam.aspect, y = (j / 2) * rad; if (Math.hypot(i, j) > 2.01) continue; an++; if (hit(x, y)) aim++; }
  let cov = 0, cn = 0, top = -1;
  for (let i = 0; i < 32; i++) for (let j = 0; j < 20; j++) { const x = -1 + (i + 0.5) / 16, y = -1 + (j + 0.5) / 10; cn++; if (hit(x, y)) { cov++; top = Math.max(top, y); } }
  const inv = r.model.root.matrixWorld.clone().invert(), lc = cam.position.clone().applyMatrix4(inv);
  const f = g.camFrame || { L: 0, B: 0, top: 0 };
  const lb = { min: { x: -f.B / 2, z: -f.L / 2 }, max: { x: f.B / 2, z: f.L / 2, y: f.top } };
  const inside = lc.x > lb.min.x && lc.x < lb.max.x && lc.z > lb.min.z && lc.z < lb.max.z && lc.y < lb.max.y;
  return { aim: +(aim / an).toFixed(2), cover: +(cov / cn).toFixed(3), top: +((top + 1) / 2).toFixed(2), inside, camH: +cam.position.y.toFixed(1), dist: +Math.hypot(cam.position.x - g.local.x, cam.position.z - g.local.z).toFixed(0), fov: +cam.fov.toFixed(1), frame: [f.L | 0, f.B | 0, f.top | 0, (f.mast | 0)] };
})()`;

const rows: any[] = [];
for (const vid of ids) {
  // back to the vehicle list (after the first ship, die to the menu)
  if (vid !== ids[0]) {
    await G(p, `(window.app.transport.room.match.ents.get(g.myEnt).hp = 0, 1)`).catch(() => 0);
    await p.waitForSelector('#spawn', { timeout: 60000 }); await p.waitForTimeout(800);
  }
  let found = false;
  for (const c of ['battleship', 'cruiser', 'destroyer', 'frigate']) {
    const tab = await p.$(`.tab[data-c="${c}"]`); if (!tab) continue;
    await tab.click(); await p.waitForTimeout(300);
    if (await p.$(`.vitem[data-v="${vid}"]`)) { await p.click(`.vitem[data-v="${vid}"]`); found = true; break; }
  }
  if (!found) { errs.push('no vehicle ' + vid); continue; }
  await p.waitForTimeout(300);
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 60000 });
  await p.click('#spawn');
  await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 30000 });
  await p.waitForTimeout(2000);
  // keep our ship alive and topped up while we look around
  await G(p, `(window.__hp && clearInterval(window.__hp), window.__hp = setInterval(() => { const e = window.app.transport.room.match.ents.get(g.myEnt); if (e) e.hp = e.def.hp; }, 300), 1)`);
  const look = async (rel: number, pitch: number, mode: number, zoom: boolean) => {
    await G(p, `(g.cameraMode = ${mode}, g.zoomLatch = ${zoom}, g.camYaw = g.local.yaw + ${rel}, g.camPitch = ${pitch}, 1)`);
    await p.waitForTimeout(zoom ? 2200 : 2600);
    await G(p, `(g.camYaw = g.local.yaw + ${rel}, g.camPitch = ${pitch}, 1)`); await p.waitForTimeout(500);
  };
  const shot = async (tag: string) => { const m = await G(p, MEASURE); const row = { vid, tag, ...m }; rows.push(row); console.log(JSON.stringify(row)); if (!SAVE || SAVE.includes(tag)) await p.screenshot({ path: `${out}/cam-${vid}-${tag}-${VW}x${VH}.png` }); };
  // heading must not follow the camera: swing the view right round with no steering input
  const h0 = await G(p, 'g.local.yaw');
  for (const rel of [0.8, 1.6, 2.4, 3.1]) { await G(p, `(g.camYaw = g.local.yaw + ${rel}, 1)`); await p.waitForTimeout(250); }
  const h1 = await G(p, 'g.local.yaw');
  rows.push({ vid, tag: 'steer-check', headingChange: +(h1 - h0).toFixed(4) }); console.log(JSON.stringify(rows[rows.length - 1]));
  for (const [tag, rel, pitch, mode, zoom] of [
    ['rear', 0, -0.03, 0, false], ['rear-down', 0, -0.12, 0, false], ['quarter', 2.5, -0.03, 0, false], ['side', 1.57, -0.03, 0, false], ['elev', 0, -0.05, 1, false], ['aim', 0.9, 0.0, 0, true], ['aim-aft', 2.6, 0.0, 0, true],
  ] as const) {
    if (!SHOTS.includes(tag.split('-')[0])) continue;
    await look(rel, pitch, mode, zoom); await shot(tag);
  }
  if (SHOTS.includes('turn')) {
    await look(0.35, -0.03, 0, false);
    await G(p, '(g.telegraph = 5, 1)'); await p.keyboard.down('KeyD'); await p.waitForTimeout(6000);
    await shot('turning'); await p.keyboard.up('KeyD');
  }
  if (SHOTS.includes('fire')) {
    await look(0.9, 0.02, 0, false);
    await G(p, '(window.app.input.mouseL = true, 1)'); await p.waitForTimeout(3500); await shot('firing');
    await G(p, '(window.app.input.mouseL = false, g.zoomLatch = false, 1)');
  }
}
console.log(errs.length ? 'page errors:\n' + errs.join('\n') : 'no page errors');
await b.close();
