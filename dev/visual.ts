// Focused browser checks for stage 5 visuals and audio: ship detail LOD, gun recoil, aircraft control
// surfaces, effects quality and sound running without errors. Usage: npx tsx dev/visual.ts <outdir> [url]
import { chromium, Page } from 'playwright-core';
const out = process.argv[2] ?? '/tmp/shots', url = process.argv[3] ?? 'http://localhost:5199/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0;
const check = (name: string, ok: boolean, info: unknown = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' — ' + JSON.stringify(info) : ''}`); if (!ok) fails++; };
const errs: string[] = [];
const LOW = { gfx: { preset: 'low', renderScale: 0.5, antialias: false, shadows: 0, waterReflections: 'sky', viewDistance: 5000, treeDensity: 0.3, particles: 1500, clouds: 0.35, terrainDetail: 2, detailNormals: false, effects: 'high' }, tutorialDone: true };
const G = (p: Page, f: string) => p.evaluate(`(() => { const g = window.app.game; return ${f}; })()`) as Promise<any>;

async function start(p: Page, tab: string, vid: string) {
  await p.goto(url);
  await p.evaluate((s) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)), LOW);
  await p.reload(); await p.waitForTimeout(1200);
  await p.click('#b-offline'); await p.waitForTimeout(300); await p.click('#go');
  await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
  await p.click(`.tab[data-c="${tab}"]`); await p.waitForTimeout(400);
  if (vid) { await p.click(`.vitem[data-v="${vid}"]`); await p.waitForTimeout(400); }
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
  await p.click('#spawn');
  await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 20000 });
  await p.waitForTimeout(1500);
}

// ---------------------------------------------------------------- ship: detail LOD, recoil, effects level, audio
{
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  p.on('pageerror', (e) => errs.push('ship: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('ship console: ' + m.text()); });
  await start(p, 'battleship', 'bismarck');
  const lod = await G(p, `(() => { const m = g.remotes.get(g.myEnt).model; return { n: m.lod.length, kids: m.lod[0]?.children.length ?? 0, vis: m.lod[0]?.visible }; })()`);
  check('ship model has a detail group, visible up close', lod.n === 1 && lod.kids > 0 && lod.vis === true, lod);
  // recoil: a shot from the first main turret kicks that turret's barrels back, then they return
  const before = await G(p, `(() => { const m = g.remotes.get(g.myEnt).model; const o = m.mounts[0][0].pitch; const v = o.getWorldPosition(new o.position.constructor()); g.onEvent({ k: 'shot', s: g.myEnt, p: [v.x, v.y, v.z], v: [0, 0, 800], sh: g.myDef.weapons[0].shells[0].id }); return { z0: o.position.z }; })()`);
  await p.waitForTimeout(120);
  const kicked = await G(p, `(() => { const m = g.remotes.get(g.myEnt).model; return { z: m.mounts[0][0].pitch.position.z, n: m.recoil.length, k: m.recoil[0]?.k }; })()`);
  check('main turret recoils when it fires', kicked.n === 1 && kicked.z < before.z0 - 0.1, { before, kicked });
  await p.waitForTimeout(2500);
  const back = await G(p, `g.remotes.get(g.myEnt).model.mounts[0][0].pitch.position.z`);
  check('barrels return to battery', Math.abs(back - before.z0) < 0.05, { back, z0: before.z0 });
  // real fire through the game's own trigger
  await p.mouse.move(640, 300); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up();
  // effects quality: switching to low thins particles and hides far detail
  await p.evaluate(`window.app.settings.gfx.effects = 'low'`);
  await p.waitForTimeout(800);
  const low = await G(p, `(() => { const far = [...g.remotes.values()].filter((r) => r.alive && r.model.lod.length && g.camera.position.distanceTo(r.pos) > 1300); return { dens: g.fx.blend.density, lvl: g.fx.level, far: far.length, farHidden: far.every((r) => !r.model.lod[0].visible), mine: g.remotes.get(g.myEnt).model.lod[0].visible }; })()`);
  check('low effects: fewer particles, far ship detail hidden, own ship detail kept', low.lvl === 'low' && low.dens < 0.5 && low.farHidden && low.mine, low);
  await p.evaluate(`window.app.settings.gfx.effects = 'high'`);
  await p.waitForTimeout(500);
  check('high effects restore full density', (await G(p, 'g.fx.blend.density')) === 1);
  // let the battle run with sound so positional audio, engines and ambience all execute
  await p.mouse.click(640, 360);
  await p.waitForTimeout(12000);
  const au = await p.evaluate(`({ state: window.app.audio.ctx?.state ?? 'none' })`) as any;
  check('audio context running after a gesture', au.state === 'running', au);
  await p.screenshot({ path: `${out}/visual-ship.png` });
  await p.close();
}

// ---------------------------------------------------------------- aircraft: ailerons and rudders move with input
{
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  p.on('pageerror', (e) => errs.push('air: ' + e.message));
  await start(p, 'jet', '');
  const parts = await G(p, `(() => { const m = g.remotes.get(g.myEnt).model; return { id: g.myDef.id, ail: m.cs.filter((c) => c.kind === 'ail' || c.kind === 'elevon').length >= 2, rud: m.cs.filter((c) => c.kind === 'rud' || c.kind === 'fin').length }; })()`);
  check('aircraft model has ailerons and rudders', parts.ail && parts.rud > 0, parts);
  await p.keyboard.down('KeyD'); await p.waitForTimeout(700);
  const rolled = await G(p, `(() => { const m = g.remotes.get(g.myEnt).model, r = g.remotes.get(g.myEnt); const a = m.cs.filter((c) => c.kind === 'ail' || c.kind === 'elevon'); return { cr: r.cr, l: a.find((c) => c.side < 0)?.o.rotation.x, r: a.find((c) => c.side > 0)?.o.rotation.x }; })()`);
  await p.keyboard.up('KeyD');
  check('ailerons deflect in opposite directions when rolling', Math.abs(rolled.l) > 0.05 && Math.sign(rolled.l) === -Math.sign(rolled.r), rolled);
  await p.keyboard.down('KeyE'); await p.waitForTimeout(700);
  const yawed = await G(p, `(() => { const m = g.remotes.get(g.myEnt).model, r = g.remotes.get(g.myEnt); return { cy: r.cy, rud: m.cs.filter((c) => c.kind === 'rud' || c.kind === 'fin').map((c) => c.o.rotation.x) }; })()`);
  await p.keyboard.up('KeyE');
  check('rudders deflect with yaw input', yawed.rud.some((v: number) => Math.abs(v) > 0.05), yawed);
  await p.close();
}

check('no page errors', errs.length === 0, errs.slice(0, 5));
console.log(fails ? `\n${fails} check(s) failed` : '\nall checks passed');
await b.close();
process.exit(fails ? 1 : 0);
