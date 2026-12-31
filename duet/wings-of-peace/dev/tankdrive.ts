// In-game tank checks on the real client (offline practice): spawn each listed tank, drive forward, reverse,
// steer both ways, pivot, traverse and fire; record hull height above the terrain, camera-inside-hull/turret
// events, distance moved and errors, and save chase-camera screenshots.
// usage: npx tsx dev/tankdrive.ts <outdir> <id,id,...> [url]
import { chromium } from 'playwright-core';
import { appendFileSync, mkdirSync, writeFileSync } from 'fs';
const [out, ids, url = 'http://localhost:5201/'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const res: any[] = [];
async function run(vid: string) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs: string[] = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(url);
  await p.evaluate((vid) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, lineup: { tank: { vid, loadout: 0 } }, gfx: { preset: 'medium', renderScale: 0.6, antialias: false, shadows: 1024, waterReflections: 'sky', viewDistance: 5000, treeDensity: 0.3, particles: 1500, clouds: 0.35, terrainDetail: 2, detailNormals: false, effects: 'high' } })), vid);
  await p.reload();
  await p.waitForTimeout(1200);
  await p.click('#b-offline'); await p.waitForTimeout(300); await p.click('#go');
  await p.waitForSelector('#spawn', { timeout: 120000 });
  await p.waitForTimeout(800);
  await p.click('.tab[data-c="tank"]').catch(() => {});
  await p.waitForTimeout(400);
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
  await p.click('#spawn');
  await p.waitForTimeout(2500);
  // sampler: hull height above the ground under the hull centre, and whether the camera sits inside our own hitboxes
  await p.evaluate(`(() => {
    const w = window; w.samples = [];
    const tick = () => {
      const g = w.app && w.app.game; if (!g || !g.local) { requestAnimationFrame(tick); return; }
      const s = g.local, def = g.myDef, cam = g.camera.position;
      const gy = g.world.groundAt(s.x, s.z, s.y + 5);
      const inv = s.q.clone().invert();
      const c = cam.clone(); c.x -= s.x; c.y -= s.y; c.z -= s.z; c.applyQuaternion(inv);
      let inside = false;
      for (const hb of def.hitboxes) if (Math.abs(c.x - hb.c[0]) < hb.s[0] / 2 && Math.abs(c.y - hb.c[1]) < hb.s[1] / 2 && Math.abs(c.z - hb.c[2]) < hb.s[2] / 2) inside = true;
      w.samples.push({ dy: s.y - gy, inside, speed: s.speed });
      requestAnimationFrame(tick);
    };
    tick();
  })()`);
  const st = () => p.evaluate(() => { const s = (window as any).app.game.local; return { x: s.x, z: s.z, yaw: s.yaw, speed: s.speed, ty: s.ty }; });
  const s0 = await st();
  await p.screenshot({ path: `${out}/${vid}-1-spawn.jpg`, type: 'jpeg', quality: 80 });
  await p.keyboard.down('KeyW'); await p.waitForTimeout(3500); const sF = await st();
  await p.screenshot({ path: `${out}/${vid}-2-forward.jpg`, type: 'jpeg', quality: 80 });
  await p.keyboard.down('KeyA'); await p.waitForTimeout(1500); await p.keyboard.up('KeyA');
  await p.keyboard.down('KeyD'); await p.waitForTimeout(1500); await p.keyboard.up('KeyD');
  await p.keyboard.up('KeyW'); await p.waitForTimeout(1500);
  await p.keyboard.down('KeyS'); await p.waitForTimeout(2500); const sR = await st(); await p.keyboard.up('KeyS');
  await p.keyboard.down('KeyA'); await p.waitForTimeout(2000); const sP = await st(); await p.keyboard.up('KeyA');
  // traverse the turret with the mouse, then fire
  await p.mouse.move(640, 360); await p.mouse.move(1100, 340, { steps: 8 }); await p.waitForTimeout(2500);
  const sT = await st();
  await p.screenshot({ path: `${out}/${vid}-3-traversed.jpg`, type: 'jpeg', quality: 80 });
  await p.mouse.down(); await p.waitForTimeout(150); await p.mouse.up(); await p.waitForTimeout(250);
  await p.screenshot({ path: `${out}/${vid}-4-fire.jpg`, type: 'jpeg', quality: 80 });
  const samples = await p.evaluate(() => (window as any).samples);
  const dys = samples.map((q: any) => q.dy);
  const r = {
    vid, forward: Math.hypot(sF.x - s0.x, sF.z - s0.z).toFixed(1), reverseSpeed: sR.speed.toFixed(2), pivotYaw: (sP.yaw - sR.yaw).toFixed(2), turretTy: sT.ty.toFixed(2),
    hullAboveGround: { min: Math.min(...dys).toFixed(2), max: Math.max(...dys).toFixed(2) }, cameraInsideFrames: samples.filter((q: any) => q.inside).length, frames: samples.length, errors: errs.slice(0, 5),
  };
  await p.close();
  return r;
}
// each vehicle gets up to three attempts: on a slow software-GL machine the offline world occasionally takes
// longer than the timeout to come up; a retry is logged so it is visible in the evidence
for (const vid of ids.split(',')) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r: any = await run(vid); r.attempt = attempt;
      console.log(JSON.stringify(r)); res.push(r); appendFileSync(`${out}/drive.jsonl`, JSON.stringify(r) + '\n');
      break;
    } catch (e) {
      console.log(`${vid}: attempt ${attempt} failed: ${String(e).split('\n')[0]}`);
      for (const pg of b.contexts().flatMap((c) => c.pages())) await pg.close().catch(() => {});
      if (attempt === 3) { const r = { vid, failed: String(e).split('\n')[0] }; res.push(r); appendFileSync(`${out}/drive.jsonl`, JSON.stringify(r) + '\n'); }
    }
  }
}
writeFileSync(`${out}/drive-${Date.now()}.json`, JSON.stringify(res, null, 1));
await b.close();
