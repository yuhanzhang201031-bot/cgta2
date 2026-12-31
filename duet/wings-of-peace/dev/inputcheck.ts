// Focused browser checks for held controls and aiming, driven through real (emulated) touch, mouse and
// keyboard input in the actual client. Usage: npx tsx dev/inputcheck.ts <outdir> [url]
// Touches go through the Chrome DevTools protocol, so the browser itself turns them into touch and pointer
// events exactly as a phone browser would (several fingers at once, cancel, finger sliding off a button).
import { chromium, Page, CDPSession } from 'playwright-core';
const out = process.argv[2] ?? '/tmp/shots', url = process.argv[3] ?? 'http://localhost:5199/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
const check = (name: string, ok: boolean, info: unknown = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' — ' + JSON.stringify(info) : ''}`); if (!ok) fails++; };
const errs: string[] = [];
const LOW = { gfx: { preset: 'low', renderScale: 0.5, antialias: false, shadows: 0, waterReflections: 'sky', viewDistance: 4000, treeDensity: 0.3, particles: 1500, clouds: 0.35, terrainDetail: 2, detailNormals: false, effects: 'low' }, tutorialDone: true };
const G = (p: Page, f: string) => p.evaluate(`(() => { const a = window.app, g = a.game, inp = a.input; return ${f}; })()`) as Promise<any>;
const wait = (p: Page, ms: number) => p.waitForTimeout(ms);
const only = process.env.ONLY ?? '';
const run = (k: string) => !only || only === k;

async function start(p: Page, tab: string, vid: string, map = 'pacific', touch = false) {
  // a touch-only session taps through the menus: in headless Chromium, emulated touches that follow
  // mouse clicks report the mouse's last position on their pointer events, which no real device does
  const click = (sel: string) => (touch ? p.tap(sel) : p.click(sel));
  await p.goto(url);
  await p.evaluate((s) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)), LOW);
  await p.reload(); await wait(p, 1200);
  await click('#b-offline'); await wait(p, 300);
  await click(`.mapcard[data-map="${map}"]`).catch(() => {});
  await click('#go');
  await p.waitForSelector('#spawn', { timeout: 120000 }); await wait(p, 800);
  await click(`.tab[data-c="${tab}"]`); await wait(p, 300);
  if (vid) { await click(`.vitem[data-v="${vid}"]`); await wait(p, 300); }
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
  await click('#spawn');
  await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 20000 });
  await wait(p, 1200);
}

/** Multi-finger touch driver: every call sends the full set of fingers still down, like a real screen. */
class Touch {
  f = new Map<number, { x: number; y: number }>();
  constructor(public cdp: CDPSession) {}
  private pts() { return [...this.f].map(([id, q]) => ({ x: q.x, y: q.y, id, radiusX: 8, radiusY: 8, force: 1 })); }
  async down(id: number, x: number, y: number) { this.f.set(id, { x, y }); await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: this.pts() }); }
  async move(id: number, x: number, y: number, steps = 6) {
    const s = this.f.get(id)!; const x0 = s.x, y0 = s.y;
    for (let k = 1; k <= steps; k++) { s.x = x0 + ((x - x0) * k) / steps; s.y = y0 + ((y - y0) * k) / steps; await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: this.pts() }); }
  }
  async up(id: number) {
    // a touchEnd listing one point lifts just that finger (Chromium); the others stay down
    const q = this.f.get(id)!; this.f.delete(id);
    await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: q.x, y: q.y, id }] });
  }
  async cancel() { this.f.clear(); await this.cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); }
}
async function center(p: Page, id: string) {
  const r = await p.evaluate((i) => { const e = document.querySelector(`#touch [data-id="${i}"]`) as HTMLElement | null; if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height }; }, id);
  if (!r) throw new Error('no touch button ' + id);
  return r;
}
const held = (p: Page) => G(p, 'inp.heldControls().sort().join(",")');
const ctl = (p: Page) => G(p, '(inp.poll(), { steer: inp.c.steer, fire: inp.c.fire, fire2: inp.c.fire2 })');

// =============================================================== touch: release, slide-off, cancel, multi-finger
if (run('touch')) {
  const ctx = await b.newContext({ viewport: { width: 915, height: 412 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push('touch: ' + e.message));
  await start(p, 'tank', 'leo2a7', 'pacific', true);
  const cdp = await ctx.newCDPSession(p);
  const T = new Touch(cdp);
  // first touch switches the HUD to touch controls
  await T.down(9, 450, 150); await T.up(9); await wait(p, 300);
  check('touch controls built', (await G(p, 'inp.touchActive && !!document.querySelector("#touch [data-id=right]")')) === true);
  const R = await center(p, 'right'), L = await center(p, 'left'), F = await center(p, 'fire'), F2 = await center(p, 'fire2');

  // 1. normal press and release
  await T.down(1, R.x, R.y); await wait(p, 250);
  const during = { held: await held(p), ...(await ctl(p)) };
  const yaw0 = await G(p, 'g.local.yaw');
  await wait(p, 400);
  const yaw1 = await G(p, 'g.local.yaw');
  await T.up(1); await wait(p, 120);
  const after = { held: await held(p), ...(await ctl(p)) };
  const y2 = await G(p, 'g.local.yaw'); await wait(p, 500); const y3 = await G(p, 'g.local.yaw');
  check('steer right held while finger is down', during.held === 'right' && during.steer === 1 && Math.abs(yaw1 - yaw0) > 0.01, { during, turned: yaw1 - yaw0 });
  check('steer stops the moment the finger lifts', after.held === '' && after.steer === 0 && Math.abs(y3 - y2) < 0.02, { after, drift: y3 - y2 });

  // 2. speed preset survives steering: pick "half", steer, release
  const S2 = await center(p, 'spd2');
  await T.down(2, S2.x, S2.y); await T.up(2); await wait(p, 200);
  const pre = await G(p, 'g.speedPresetIndex()');
  await T.down(1, L.x, L.y); await wait(p, 300); await T.up(1); await wait(p, 200);
  const post = await G(p, 'g.speedPresetIndex()');
  check('selected speed preset kept after steering is released', pre === 2 && post === 2, { pre, post });

  // 3. finger slides off the button onto empty screen: released while the finger is still down
  await T.down(1, R.x, R.y); await wait(p, 150);
  await T.move(1, R.x - 260, R.y - 180, 8); await wait(p, 150);
  const slid = { held: await held(p), ...(await ctl(p)) };
  await T.up(1); await wait(p, 100);
  check('sliding off a steer button releases it (finger still down)', slid.held === '' && slid.steer === 0, slid);

  // 4. sliding from right to left hands the finger over to the neighbour
  await T.down(1, R.x, R.y); await wait(p, 120);
  await T.move(1, L.x, L.y, 8); await wait(p, 150);
  const hand = { held: await held(p), ...(await ctl(p)) };
  await T.up(1); await wait(p, 100);
  check('sliding right → left steers left', hand.held === 'left' && hand.steer === -1, hand);
  check('…and lifting releases it', (await held(p)) === '' && (await ctl(p)).steer === 0);

  // 5. interrupted touch (system gesture / incoming call): touchcancel
  await T.down(1, F.x, F.y); await T.down(2, R.x, R.y); await wait(p, 200);
  const fh = await ctl(p);
  await T.cancel(); await wait(p, 120);
  const fc = { held: await held(p), ...(await ctl(p)) };
  check('fire + steer held, then touchcancel releases both', fh.fire && fh.steer === 1 && fc.held === '' && !fc.fire && fc.steer === 0, { fh, fc });

  // 6. a lost pointerup: the browser never sends pointerup for a finger, only touchend with no fingers left
  await p.evaluate((q) => {
    const el = document.querySelector('#touch [data-id="fire"]')!;
    el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 77, clientX: q.x, clientY: q.y, bubbles: true, pointerType: 'touch' }));
  }, F);
  await wait(p, 100);
  const lost1 = await ctl(p);
  await p.evaluate(() => { window.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [], bubbles: true })); });
  await wait(p, 100);
  const lost2 = { held: await held(p), ...(await ctl(p)) };
  check('fire held with a missing pointerup is released by the touchend reconciliation', lost1.fire && !lost2.fire && lost2.held === '', { lost1, lost2 });

  // 7. several fingers at once, released one by one; an aiming finger keeps working throughout
  const cy0 = await G(p, 'g.camYaw');
  await T.down(1, R.x, R.y); await T.down(2, F.x, F.y); await T.down(3, 470, 200); await wait(p, 120);
  await T.move(3, 560, 200, 6); await wait(p, 600);
  const m1 = { held: await held(p), ...(await ctl(p)), look: await G(p, 'g.camYaw') - cy0 };
  await T.up(2); await wait(p, 120);
  const m2 = { held: await held(p), ...(await ctl(p)) };
  await T.move(3, 620, 220, 4); await wait(p, 100);
  await T.up(1); await wait(p, 120);
  const m3 = { held: await held(p), ...(await ctl(p)), lookId: await G(p, 'inp.look.id') };
  await T.up(3); await wait(p, 120);
  const m4 = { held: await held(p), lookId: await G(p, 'inp.look.id') };
  check('three fingers: steer + fire held, third finger aims', m1.held === 'fire,right' && m1.steer === 1 && m1.fire && Math.abs(m1.look) > 0.01, m1);
  check('lifting the fire finger leaves steering held', m2.held === 'right' && !m2.fire && m2.steer === 1, m2);
  check('lifting the steering finger leaves the aiming finger active', m3.held === '' && m3.steer === 0 && m3.lookId >= 0, m3);
  check('lifting the last finger clears aiming', m4.held === '' && m4.lookId === -1, m4);

  // 8. opening the menu while holding steer and fire, releasing inside the menu, closing it again
  await T.down(1, R.x, R.y); await T.down(2, F.x, F.y); await wait(p, 150);
  const MN = await center(p, 'menu');
  await T.down(3, MN.x, MN.y); await T.up(3); await wait(p, 900);
  const inMenu = { held: await held(p), ...(await ctl(p)), menu: !!(await p.$('#resume')) };
  await T.up(1); await T.up(2); await wait(p, 100);
  await p.tap('#resume'); await wait(p, 500);
  const back = { held: await held(p), ...(await ctl(p)) };
  check('opening the menu releases held steer and fire', inMenu.menu && inMenu.held === '' && inMenu.steer === 0 && !inMenu.fire, inMenu);
  check('nothing held after closing the menu', back.held === '' && back.steer === 0 && !back.fire, back);

  // 9. orientation change while holding
  await T.down(1, R.x, R.y); await wait(p, 150);
  const before = await held(p);
  await p.setViewportSize({ width: 412, height: 915 }); await wait(p, 400);
  const rot = { held: await held(p), ...(await ctl(p)) };
  await T.cancel().catch(() => {});
  await p.setViewportSize({ width: 915, height: 412 }); await wait(p, 600);
  check('rotating the phone releases held controls', before === 'right' && rot.held === '' && rot.steer === 0, { before, rot });
  const R2 = await center(p, 'right');
  await T.down(1, R2.x, R2.y); await wait(p, 150);
  const again = await held(p); await T.up(1); await wait(p, 100);
  check('controls work again after rotating back', again === 'right' && (await held(p)) === '', { again });

  // 10. tab hidden while holding (visibilitychange) and window blur
  await T.down(1, R2.x, R2.y); await wait(p, 120);
  await p.evaluate(`Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'))`);
  const vis = await held(p);
  await p.evaluate(`delete document.hidden`);
  await T.up(1);
  check('switching tabs releases held controls', vis === '', { vis });

  // 11. scope (zoom) open: movement buttons still steer
  const Z = await center(p, 'zoom');
  await T.down(4, Z.x, Z.y); await T.up(4); await wait(p, 400);
  const zoomed = await G(p, 'g.zoomed');
  const R3 = await center(p, 'right');
  const zy0 = await G(p, 'g.local.yaw');
  await T.down(1, R3.x, R3.y); await wait(p, 500);
  const zs = await ctl(p); const zy1 = await G(p, 'g.local.yaw');
  await T.up(1); await wait(p, 100);
  check('steering works with the scope open', zoomed && zs.steer === 1 && Math.abs(zy1 - zy0) > 0.01 && (await held(p)) === '', { zoomed, steer: zs.steer, turned: zy1 - zy0 });
  await T.down(4, Z.x, Z.y); await T.up(4); await wait(p, 200);
  await p.screenshot({ path: `${out}/input-touch.png` });

  // 12. respawn / vehicle switch while holding: setKind clears everything
  await T.down(1, R3.x, R3.y); await wait(p, 120);
  await G(p, '(inp.setKind(inp.kind), 0)');
  check('vehicle switch releases held controls', (await held(p)) === '');
  await T.cancel();
  await p.close(); await ctx.close();
}

// =============================================================== desktop: keyboard and mouse
if (run('desktop')) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push('desktop: ' + e.message));
  await start(p, 'tank', 'm1a2');
  await p.mouse.move(640, 300);
  await p.keyboard.down('KeyD'); await p.mouse.down(); await wait(p, 200);
  // steering is read once per frame; on a software renderer a frame can take longer than 200 ms
  await p.waitForFunction('window.app.input.c.steer === 1', null, { timeout: 5000 }).catch(() => {});
  const h1 = await G(p, '({ keys: [...inp.keys].join(), mouseL: inp.mouseL, steer: inp.c.steer, fire: inp.c.fire })');
  await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await wait(p, 50);
  const h2 = await G(p, '({ keys: [...inp.keys].join(), mouseL: inp.mouseL, steer: inp.c.steer, fire: inp.c.fire })');
  await p.keyboard.up('KeyD'); await p.mouse.up();
  check('desktop: window blur releases held keys and mouse button', h1.keys === 'KeyD' && h1.mouseL && h1.steer === 1 && h2.keys === '' && !h2.mouseL && h2.steer === 0 && !h2.fire, { h1, h2 });
  // mouse released outside the window: the next move reports no buttons and clears the stuck button
  await p.mouse.down(); await wait(p, 80);
  await p.evaluate(() => document.dispatchEvent(new MouseEvent('mousemove', { buttons: 0, bubbles: true, clientX: 600, clientY: 300 })));
  await p.evaluate(() => window.dispatchEvent(new MouseEvent('mousemove', { buttons: 0, bubbles: true, clientX: 600, clientY: 300 })));
  const mb = await G(p, 'inp.mouseL'); await p.mouse.up();
  check('desktop: mouse button released outside the page does not stick', mb === false, { mb });
  // chat opened while W is held: W released inside the text box still stops the tank
  await p.keyboard.down('KeyW'); await wait(p, 150);
  await p.keyboard.press('Enter'); await wait(p, 300);
  const chatOpen = await p.evaluate(() => (document.activeElement as HTMLElement)?.tagName);
  await p.keyboard.up('KeyW'); await wait(p, 100);
  const k = await G(p, '[...inp.keys].join()');
  await p.keyboard.press('Escape'); await wait(p, 300);
  check('desktop: releasing W while typing in chat still releases it', k === '', { chatOpen, keys: k });
  await p.close(); await ctx.close();
}

// =============================================================== aiming while moving: predicted vs real impact
if (run('aim')) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push('aim: ' + e.message));
  await start(p, 'tank', 'leo2a7', 'desert');
  // capture every shell the local tank fires and where it ends
  await p.evaluate(`(() => {
    const a = window.app, m = a.transport.room.match, my = a.game.myEnt;
    window.shots = [];
    const track = new Map();
    const orig = m.spawnProjectile.bind(m);
    m.spawnProjectile = (...args) => {
      const len = m.proj.length; orig(...args);
      const pr = m.proj[len]; if (!pr || args[0].id !== my) return;
      const g = a.game, rec = { marker: g.gunMarker ? g.gunMarker.toArray() : null, aim: g.aimPoint.toArray(), from: [pr.x, pr.y, pr.z], state: g.aimState, last: null, done: false, speed: g.local.speed, path: [[pr.x, pr.y, pr.z]] };
      window.shots.push(rec); track.set(pr, rec);
    };
    // the shell's flight path, sampled every room tick, so the miss can be measured where the marker is
    setInterval(() => { for (const [pr, r] of track) if (!r.done) r.path.push([pr.x, pr.y, pr.z]); }, 8);
    // where each tracked shell actually ended: terrain / building impact or a hit on a vehicle
    const ex = m.explodeAt.bind(m);
    m.explodeAt = (pr, x, y, z, w) => { const r = track.get(pr); if (r && !r.done) { r.last = [x, y, z]; r.done = true; } return ex(pr, x, y, z, w); };
    const ph = m.projectileHit.bind(m);
    m.projectileHit = (pr, e, h, at, v) => { const r = track.get(pr); if (r && !r.done) { r.last = [at.x, at.y, at.z]; r.done = true; } return ph(pr, e, h, at, v); };
  })()`);
  // drive with some steering while the view tracks a fixed point on the ground (what a player does when
  // keeping the reticle on a target), wait for the sight to report the gun laid, then fire
  await p.evaluate(`(() => {
    const g = window.app.game;
    window.track = null;
    setInterval(() => { const P = window.track; if (!P) return; const c = g.camera.position; const dx = P[0] - c.x, dy = P[1] - c.y, dz = P[2] - c.z; g.camYaw = Math.atan2(dx, dz); g.camPitch = Math.atan2(dy, Math.hypot(dx, dz)); }, 16);
  })()`);
  const res: any[] = [];
  const laidLog: string[] = [];
  await p.keyboard.down('KeyW'); await wait(p, 2500);
  for (let i = 0; i < 12; i++) {
    if (i % 2) await p.keyboard.down('KeyA'); else await p.keyboard.up('KeyA');
    // a target point 250-700 m away, up to 40 degrees off the hull heading
    // pick one the gunner can actually see (the desert has ridges): line of sight from the turret roof
    const pick = await G(p, `(() => { const s = g.local; for (let k = 0; k < 40; k++) { const a = s.yaw + ${((i % 4) - 1.5) * 0.45} + (k % 8 - 3.5) * 0.12, r = ${250 + (i % 3) * 200} - Math.floor(k / 8) * 40; const x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r, y = g.world.heightAt(x, z) + 1.5; if (g.world.raycast(s.x, s.y + 3, s.z, x, y, z, 10) < 0) { window.track = [x, y, z]; return r; } } window.track = null; return -1; })()`);
    if (pick < 0) { laidLog.push('no visible point'); continue; }
    const t0 = Date.now();
    const ok = await p.waitForFunction('window.app.game.aimState === ""', null, { timeout: 6000 }).then(() => true).catch(() => false);
    laidLog.push(ok ? ((Date.now() - t0) / 1000).toFixed(1) + 's' : 'not laid (' + (await G(p, 'g.aimState')) + ')');
    if (process.env.AIMDBG) { const smp: string[] = []; for (let k = 0; k < 10; k++) { smp.push(await G(p, `g.aimState + ':' + (g.aimErr * 1000).toFixed(1)`)); await wait(p, 100); } console.log('samples', smp.join(' ')); }
    await G(p, '(inp.mouseL = true, 0)'); await wait(p, 500); await G(p, '(inp.mouseL = false, 0)');
    await wait(p, 7500); // reload
  }
  await p.evaluate('window.track = null');
  console.log('time to lay on a tracked point while moving:', laidLog.join(', '));
  await p.keyboard.up('KeyW'); await p.keyboard.up('KeyA');
  await wait(p, 1500);
  const shots = await p.evaluate('window.shots') as any[];
  const ang = (o: number[], a: number[], b: number[]) => { const u = [a[0] - o[0], a[1] - o[1], a[2] - o[2]], v = [b[0] - o[0], b[1] - o[1], b[2] - o[2]]; const d = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / Math.hypot(...u) / Math.hypot(...v); return Math.acos(Math.min(1, d)) * 1000; };
  // closest the shell's path came to the marker point, as an angle from the muzzle: a shell that skims a crest
  // the marker sits on can land kilometres beyond it while passing within a metre of it, and one that clips a
  // crest just short of the marker is measured along its final heading (the last segment is extended)
  const pass = (s: any, tgt = s.marker) => { const pts = [...s.path, s.last]; let best = 1e9; for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [tgt[0] - a[0], tgt[1] - a[1], tgt[2] - a[2]]; const L = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1; const t = Math.max(0, k === pts.length - 1 ? (w[0] * d[0] + w[1] * d[1] + w[2] * d[2]) / L : Math.min(1, (w[0] * d[0] + w[1] * d[1] + w[2] * d[2]) / L)); best = Math.min(best, Math.hypot(w[0] - d[0] * t, w[1] - d[1] * t, w[2] - d[2] * t)); } return best; };
  for (const s of shots) if (s.marker && s.done) res.push({ passM: +pass(s).toFixed(2), aimPassM: +pass(s, s.aim).toFixed(2), aimRange: +Math.hypot(s.aim[0] - s.from[0], s.aim[1] - s.from[1], s.aim[2] - s.from[2]).toFixed(0), toReticle: +ang(s.from, s.aim, s.last).toFixed(2), toMarker: +ang(s.from, s.marker, s.last).toFixed(2), err: +Math.hypot(s.last[0] - s.marker[0], s.last[1] - s.marker[1], s.last[2] - s.marker[2]).toFixed(2), range: +Math.hypot(s.marker[0] - s.from[0], s.marker[2] - s.from[2]).toFixed(0), state: s.state, speed: +s.speed.toFixed(1), from: s.from.map((v: number) => Math.round(v)), marker: s.marker.map((v: number) => Math.round(v)), hit: s.last.map((v: number) => Math.round(v)) });
  console.log('aim samples (impact vs predicted gun marker):', JSON.stringify(res));
  // measured as the angle seen from the muzzle: at shallow ground angles a fraction of a milliradian moves
  // the splash metres along the ground; the gun's own dispersion is ±0.6 mrad per axis
  // tolerance: 1.5 mrad of range (the gun's dispersion is ±0.6 mrad per axis), and at least 1 m for close shots
  // where impact detection along a grazing path dominates
  const tolM = (mrad: number, range: number, floor: number) => Math.max(floor, mrad * range / 1000);
  check('every shot fired on the move passes through the gun marker (≤ 1.5 mrad or 1 m), whatever the sight state', res.length >= 4 && res.every((r) => r.passM <= tolM(1.5, r.range, 1)), { fired: shots.length, measured: res.length, missM: res.map((r) => r.passM), rangeM: res.map((r) => r.range) });
  const skims = res.filter((r) => r.toMarker > 1.5);
  if (skims.length) console.log('note: shells that skimmed the crest the marker was on and landed beyond it:', JSON.stringify(skims.map((r) => ({ passM: r.passM, landedM: r.err }))));
  const laidN = laidLog.filter((x) => x.endsWith('s')).length;
  check('the gun lays on a tracked point while the tank drives and turns (most attempts)', laidN >= 5, { laid: laidN, of: laidLog.length });
  // only shots where the reticle was on a surface: over the skyline the gun lays on a nominal 1500 m point
  const near = res.filter((r) => r.state === '' && r.aimRange < 4900);
  check('when the sight says laid, shells pass through the point under the reticle (≤ 3 mrad or 1.5 m)', near.length >= 2 && near.every((r) => r.aimPassM <= tolM(3, r.aimRange, 1.5)), { laidShots: near.length, missM: near.map((r) => r.aimPassM), rangeM: near.map((r) => r.aimRange) });
  await p.screenshot({ path: `${out}/input-aim.png` });
  await p.close(); await ctx.close();
}

console.log(errs.length ? 'page errors:\n' + errs.slice(0, 10).join('\n') : 'no page errors');
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
await b.close();
process.exit(fails ? 1 : 0);
