// Focused browser checks for ship controls: weapon groups, zoom while moving, touch buttons.
// Usage: npx tsx dev/naval.ts <outdir> [url]
import { chromium, Page } from 'playwright-core';
const out = process.argv[2] ?? '/tmp/shots', url = process.argv[3] ?? 'http://localhost:5199/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
const check = (name: string, ok: boolean, info: unknown = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' — ' + JSON.stringify(info) : ''}`); if (!ok) fails++; };
const errs: string[] = [];
const LOW = { gfx: { preset: 'low', renderScale: 0.5, antialias: false, shadows: 0, waterReflections: 'sky', viewDistance: 5000, treeDensity: 0.3, particles: 1500, clouds: 0.35, terrainDetail: 2, detailNormals: false }, tutorialDone: true };
/** Let the game run a few frames (input is sampled once per frame; SwiftShader frames are slow). */
const frames = (p: Page, n = 3) => p.evaluate(`new Promise((r) => { let k = 0; function f() { if (++k >= ${n}) r(); else requestAnimationFrame(f); } requestAnimationFrame(f); })`);
const G = (p: Page, f: string) => p.evaluate(`(() => { const g = window.app.game; return ${f}; })()`) as Promise<any>;

async function start(p: Page, tab: string, vid: string, touch: boolean) {
  await p.goto(url);
  await p.evaluate((s) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)), LOW);
  await p.reload(); await p.waitForTimeout(1200);
  const click = (sel: string) => (touch ? p.tap(sel) : p.click(sel));
  await click('#b-offline'); await p.waitForTimeout(300); await click('#go');
  await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
  await click(`.tab[data-c="${tab}"]`); await p.waitForTimeout(400);
  if (vid) { await click(`.vitem[data-v="${vid}"]`); await p.waitForTimeout(400); }
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
  await click('#spawn');
  await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 20000 });
  await p.waitForTimeout(1500);
}

// ---------------------------------------------------------------- air-defence editor, then deploy with it
const ONLY = process.env.ONLY ?? '';
if (!ONLY || ONLY === 'editor') {
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push('editor: ' + e.message));
  await p.goto(url);
  await p.evaluate((s) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)), LOW);
  await p.reload(); await p.waitForTimeout(1200);
  await p.click('#b-hangar'); await p.waitForTimeout(500);
  await p.click('.tab[data-c="destroyer"]'); await p.click('.vitem[data-v="burke"]'); await p.waitForTimeout(300);
  await p.click('.ad-edit'); await p.waitForTimeout(500);
  const slots = await p.$$eval('.adslot', (l) => l.length);
  check('editor lists every AD slot', slots === 4, slots);
  const sizeBlocked = await p.$$eval('.adslot:nth-child(3) .adopt', (l) => l.map((e) => (e as HTMLElement).dataset.sys));
  check('VLS slot offers only launcher systems', sizeBlocked.every((x) => x === 'none' || x === 'msam'), sizeBlocked);
  await p.click('.adslot:nth-child(1) .adopt[data-sys="laser"]'); await p.waitForTimeout(200);
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('steelhorizon.settings.v1')!).adLoadouts?.burke);
  check('choosing a laser saves the ship loadout', saved?.[0] === 'laser', saved);
  const why = await p.$eval('.adslot:nth-child(2) .adopt[data-sys="laser"]', (e) => ({ dis: (e as HTMLButtonElement).disabled, txt: e.textContent }));
  check('second laser is refused with a reason', why.dis && /laser/i.test(why.txt ?? ''), why);
  const vis = await p.evaluate(() => { const vm = (window as any).app.preview.vm; let shown = ''; vm.root.traverse((o: any) => { if (o.userData.role?.startsWith('adv:0:') && o.visible) shown = o.userData.role; }); return shown; });
  check('3D preview shows the laser in slot 1', vis === 'adv:0:laser', vis);
  await p.screenshot({ path: `${out}/ad-editor.png` });
  await p.click('#back'); await p.click('#back');
  await p.click('#b-offline'); await p.waitForTimeout(300); await p.click('#go');
  await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
  await p.click('.tab[data-c="destroyer"]'); await p.waitForTimeout(300);
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
  await p.click('#spawn');
  await p.waitForFunction(() => (window as any).app.game?.alive, null, { timeout: 20000 }); await p.waitForTimeout(1500);
  const srv = await G(p, '({ adl: g.me.adl, groups: g.weapons.filter((w) => w.kind === "ad").map((w) => w.sys), code: g.remotes.get(g.myEnt).adCode })');
  check('server accepted the edited loadout and the ship has a laser group', srv.adl?.[0] === 'laser' && srv.groups.includes('laser') && srv.code[0] === 'f', srv);
  // incoming anti-ship missiles: the ship's air defence engages and the client draws it
  await p.evaluate(`(() => {
    const g = window.app.game, m = window.app.transport.room.match, me = m.ents.get(g.myEnt);
    let foe = [...m.ents.values()].find((e) => e.alive && e.team !== me.team && e.kind === 'veh');
    const spec = { id: 'testashm', name: 'test', guidance: 'ashm', speed: 300, turn: 0.4, range: 20000, dmg: 1500, radius: 18, pen: 200, lockTime: 1, cone: 3, life: 60, targets: 'sea', cmResist: 0.7, motor: 60, size: 2 };
    window.__seenAd = 0; window.__seenSys = new Set(); window.__int = 0; window.__kill = 0;
    const orig = g.onEvent.bind(g);
    g.onEvent = (ev) => { if (ev.k === 'msl' && ev.ad && ev.s === g.myEnt) window.__int++; if ((ev.k === 'ciwskill' || ev.k === 'laserkill') && ev.by === g.myEnt) window.__kill++; orig(ev); };
    // an approach bearing over open water
    let best = 0;
    for (let a = 0; a < 6.28; a += 0.2) { let ok = true; for (let r = 300; r <= 6000; r += 300) if (m.w.heightAt(me.s.x + Math.sin(a) * r, me.s.z + Math.cos(a) * r) > -3) ok = false; if (ok) { best = a; break; } }
    for (let k = 0; k < 6; k++) setTimeout(() => {
      const R = k < 3 ? 5500 : 1600, x = me.s.x + Math.sin(best + k * 0.03) * R, z = me.s.z + Math.cos(best + k * 0.03) * R, dx = me.s.x - x, dz = me.s.z - z, l = Math.hypot(dx, dz);
      m.miss.push({ id: m.nextId++, spec, shooter: foe.id, team: foe.team, x, y: 25, z, dx: dx / l, dy: 0, dz: dz / l, speed: 300, target: me.id, age: 0, hp: 40, px: me.s.x, py: 0, pz: me.s.z, lost: false, decoyed: false, phase: 0, tm: -1, run: 0 });
    }, k * 700);
    const iv = setInterval(() => { const r = g.remotes.get(g.myEnt); if (r && r.adFire.length) { window.__seenAd++; for (let i = 0; i < r.adFire.length; i += 5) window.__seenSys.add(r.adW[r.adFire[i]].sys); } }, 50);
    setTimeout(() => clearInterval(iv), 30000);
  })()`);
  let shot = false;
  for (let i = 0; i < 60; i++) { await p.waitForTimeout(500); if (!shot && (await p.evaluate('window.__seenAd')) > 3) { await p.screenshot({ path: `${out}/ad-fire.png` }); shot = true; } }
  const seen = await p.evaluate('({ n: window.__seenAd, sys: [...window.__seenSys], interceptors: window.__int, kills: window.__kill })') as any;
  check('own ship air defence engages incoming missiles (guns/laser drawn, interceptors launched)', seen.n > 0 && seen.interceptors > 0 && seen.kills > 0, seen);
  await ctx.close();
}

// ---------------------------------------------------------------- desktop
if (!ONLY || ONLY === 'desk') {
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push('desk: ' + e.message));
  await start(p, 'destroyer', 'burke', false);
  const groups = await G(p, 'g.weapons.map((w) => w.kind + (w.sys ? ":" + w.sys : ""))');
  const btns = await p.$$eval('.h-wbar .wb', (l) => l.map((e) => e.textContent));
  check('weapon bar shows one button per group', btns.length === groups.length && btns.length >= 5, { groups, btns: btns.length });
  check('main battery selected at spawn', (await G(p, 'g.ws')) === 0);
  await p.keyboard.press('KeyW'); await p.keyboard.press('KeyW'); await frames(p);
  check('telegraph set to 1/2 with two presses', (await G(p, 'g.telegraph')) === 3);
  await p.waitForTimeout(3000);
  const sp0 = await G(p, 'g.local.speed');
  // binoculars with the right mouse button while turning
  await p.mouse.move(683, 384);
  await p.mouse.down({ button: 'right' });
  await p.keyboard.down('KeyD');
  await p.waitForTimeout(300);
  const yaw0 = await G(p, 'g.local.yaw'), cam0 = await G(p, 'g.camYaw');
  await p.waitForTimeout(3500);
  const st = await G(p, '({ z: g.zoomed, sp: g.local.speed, yaw: g.local.yaw, cam: g.camYaw, tg: g.telegraph, fov: g.camera.fov })');
  check('zoomed in', st.z, st.fov);
  check('ship keeps accelerating while zoomed', st.sp > sp0 && st.tg === 3, { sp0, sp: st.sp });
  check('rudder works while zoomed', Math.abs(st.yaw - yaw0) > 0.02, { yaw0, yaw: st.yaw });
  check('turning the ship does not move the aim', Math.abs(st.cam - cam0) < 1e-3, { cam0, cam: st.cam });
  await p.mouse.wheel(0, -300); await p.waitForTimeout(200);
  const mag = await G(p, 'g.zoomMag');
  check('wheel changes magnification while zoomed', mag > 6, mag);
  await p.screenshot({ path: `${out}/naval-zoom.png` });
  await p.keyboard.up('KeyD');
  await p.mouse.up({ button: 'right' });
  await p.waitForTimeout(300);
  check('zoom released, telegraph still 1/2', !(await G(p, 'g.zoomed')) && (await G(p, 'g.telegraph')) === 3);
  // weapon group selection
  const tIdx = groups.findIndex((x: string) => x === 'torpedo');
  await p.keyboard.press('Digit' + (tIdx + 1)); await p.waitForTimeout(200);
  check('number key selects torpedoes', (await G(p, 'g.ws')) === tIdx);
  check('selected button highlighted', await p.$eval(`.h-wbar .wb:nth-child(${tIdx + 1})`, (e) => e.classList.contains('sel')));
  await p.keyboard.press('KeyR'); await p.waitForTimeout(100);
  check('R cycles to next group', (await G(p, 'g.ws')) === (tIdx + 1) % groups.length);
  // automatic air defence toggle reaches the server
  await p.keyboard.press('KeyQ'); await p.waitForTimeout(600);
  check('Q turns automatic defence off (server state)', (await G(p, 'g.me.aa[0]')) === 0);
  await p.keyboard.press('KeyE'); await p.waitForTimeout(600);
  check('E changes AD priority (server state)', (await G(p, 'g.me.aa[1]')) === 1);
  await p.keyboard.press('KeyQ');
  // fire main battery: out-of-range or arc feedback, or a shot
  await p.keyboard.press('Digit1');
  await p.mouse.move(683, 200);
  await p.mouse.down(); await p.waitForTimeout(600); await p.mouse.up();
  await p.waitForTimeout(800);
  const fired = await G(p, '({ cd: g.me.mn[0], blk: [...g.blk.entries()] })');
  check('main battery fires or explains why not', (fired.cd as number[]).some((x) => x > 0) || fired.blk.length > 0, fired);
  await p.screenshot({ path: `${out}/naval-desk.png` });
  await ctx.close();
}

// ---------------------------------------------------------------- phone (touch)
for (const [tab, vid] of (!ONLY || ONLY === 'phone' ? [['destroyer', 'burke'], ['tank', ''], ['jet', '']] : []) as [string, string][]) {
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push('phone: ' + e.message));
  await start(p, tab, vid, true);
  await p.waitForTimeout(500);
  const kind = await G(p, 'g.kindKey');
  check(`${kind}: no joystick`, (await p.$$('.stick-base, .stickpad, .tthrottle')).length === 0);
  // every visible control must be fully on screen and not overlap another control
  const rects = await p.$$eval('#touch .tbtn, #hud .h-wbar .wb, #hud .h-wbar .wbc', (l) => l.filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => { const r = e.getBoundingClientRect(); return { id: (e as HTMLElement).dataset.id ?? (e as HTMLElement).dataset.i ?? (e as HTMLElement).dataset.act ?? e.className, x: r.x, y: r.y, w: r.width, h: r.height }; }));
  const over: string[] = [];
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], c = rects[j];
    if (a.x < c.x + c.w - 1 && c.x < a.x + a.w - 1 && a.y < c.y + c.h - 1 && c.y < a.y + a.h - 1) over.push(`${a.id}×${c.id}`);
  }
  const off = rects.filter((r) => r.x < 0 || r.y < 0 || r.x + r.w > 844 || r.y + r.h > 390).map((r) => r.id);
  check(`${kind}: controls do not overlap`, over.length === 0, over);
  check(`${kind}: controls on screen`, off.length === 0, off);
  const small = rects.filter((r) => Math.min(r.w, r.h) < 40).map((r) => `${r.id}:${Math.round(r.w)}x${Math.round(r.h)}`);
  check(`${kind}: touch targets at least 40px`, small.length === 0, small);
  // speed preset persists and is highlighted
  await p.tap('.tbtn[data-id="spd3"]'); await p.waitForTimeout(1500);
  const selCls = await p.$eval('.tbtn[data-id="spd3"]', (e) => e.classList.contains('sel'));
  const s1 = await G(p, '({ sp: g.local.speed, thr: g.throttle, tg: g.telegraph, gp: g.groundPreset })');
  check(`${kind}: FULL preset selected and highlighted`, selCls, s1);
  // hold steering with one finger while another aims: synthetic pointers with distinct ids
  const hold = (sel: string, type: string, id: number) => p.$eval(sel, (e, [type, id]) => { const r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent(type as string, { pointerId: id as number, bubbles: true, cancelable: true, pointerType: 'touch', clientX: r.x + 5, clientY: r.y + 5, isPrimary: false })); }, [type, id]);
  const steerSel = kind === 'air' ? '.tbtn[data-id="rr"]' : '.tbtn[data-id="right"]';
  await hold(steerSel, 'pointerdown', 11);
  // second finger drags the aim surface at the same time
  const cam0 = await G(p, 'g.camYaw');
  await p.$eval('.lookpad', (e) => { e.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 12, bubbles: true, pointerType: 'touch', clientX: 500, clientY: 200 })); e.dispatchEvent(new PointerEvent('pointermove', { pointerId: 12, bubbles: true, pointerType: 'touch', clientX: 560, clientY: 200 })); });
  await hold('.tbtn[data-id="fire"]', 'pointerdown', 13);
  await p.waitForTimeout(400); await frames(p);
  const mid = await G(p, '({ steer: g.input.c.steer, roll: g.input.c.roll, fire: g.input.c.fire, cam: g.camYaw })');
  check(`${kind}: steering, aiming and firing at once`, (kind === 'air' ? mid.roll === 1 : mid.steer === 1) && mid.fire && Math.abs(mid.cam - cam0) > 0.01, mid);
  await hold('.tbtn[data-id="fire"]', 'pointerup', 13);
  await hold(steerSel, 'pointercancel', 11);
  await frames(p);
  const rel = await G(p, '({ steer: g.input.c.steer, roll: g.input.c.roll })');
  check(`${kind}: touch cancel releases steering`, rel.steer === 0 && rel.roll === 0, rel);
  await hold(steerSel, 'pointerdown', 14);
  await p.waitForTimeout(100);
  await p.evaluate(() => window.dispatchEvent(new Event('blur')));
  await frames(p);
  const rel2 = await G(p, '({ steer: g.input.c.steer, roll: g.input.c.roll, on: document.querySelector(".tbtn.on") !== null })');
  check(`${kind}: losing focus releases steering`, rel2.steer === 0 && rel2.roll === 0 && !rel2.on, rel2);
  const s2 = await G(p, '({ tg: g.telegraph, gp: g.groundPreset, thr: g.throttle })');
  check(`${kind}: speed setting kept after steering`, kind === 'ship' ? s2.tg === 5 : kind === 'ground' ? s2.gp === 1 : s2.thr > 0.97, s2);
  if (kind !== 'air') {
    await p.tap('.tbtn[data-id="zoom"]'); await frames(p, 4);
    const z = await G(p, '({ z: g.zoomed, sp: g.local.speed })');
    await p.tap('.tbtn[data-id="zin"]'); await frames(p);
    check(`${kind}: ZOOM toggles the sight and + appears`, z.z && (await G(p, 'g.zoomMag')) > (kind === 'ship' ? 6 : 4.5));
    await p.screenshot({ path: `${out}/phone-${kind}-zoom.png` });
    await p.tap('.tbtn[data-id="zoom"]'); await p.waitForTimeout(300);
  }
  if (kind === 'ship') {
    const n = await p.$$eval('.h-wbar .wb', (l) => l.length);
    await p.tap('.h-wbar .wb:nth-child(3)'); await p.waitForTimeout(200);
    check('ship: tapping a weapon group selects it', (await G(p, 'g.ws')) === 2, n);
    await p.tap('.h-wbar .wbc[data-act="auto"]'); await p.waitForTimeout(500);
    check('ship: auto-defence button toggles', (await G(p, 'g.adAuto')) === false);
  }
  await p.screenshot({ path: `${out}/phone-${kind}.png` });
  await ctx.close();
}
console.log(errs.length ? errs.join('\n') : 'no page errors');
console.log(fails ? `${fails} check(s) failed` : 'all checks passed');
await b.close();
process.exit(fails ? 1 : 0);
