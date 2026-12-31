// In-game acceleration check: spawn a jet in the air, push the throttle to full with the W key, light the
// afterburner with B, hold the nose level with the mouse-aim view and log speed, Mach, altitude, throttle and the
// game's own clock. The maps are about 10 km across, so to measure sustained level flight the jet is moved back by
// 8 km (client and server copies together, speed, height and heading untouched) whenever it nears an edge.
// IDLE=1 then closes the throttle with the S key and times the slow-down from 250 m/s to 1.3x the stall speed. S stays
// held, so the air brake comes out once the throttle reads 0 (as a player would do it); NOBRAKE=1 lets S go at that
// point instead, for idle alone. With SHOT set, a view from behind is saved once the air brake has been out for 2 s.
// Usage: npx tsx dev/machcheck.ts <ids> [simSeconds] [url]   (ALT=metres to start at, NOAB=1 for military power)
import { chromium, Page } from 'playwright-core';
const ids = (process.argv[2] ?? 'f16c').split(','), T = Number(process.argv[3] ?? 60), url = process.argv[4] ?? 'http://localhost:5199/';
const ALT = Number(process.env.ALT ?? 0), NOAB = !!process.env.NOAB;
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const G = (p: Page, f: string) => p.evaluate(`(() => { const g = window.app.game; return ${f}; })()`) as Promise<any>;
const rows: any[] = [];
for (const vid of ids) {
  const errs: string[] = [];
  const p = await (await b.newContext({ viewport: process.env.SHOT ? { width: 1280, height: 720 } : { width: 640, height: 360 } })).newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url);
  await p.evaluate(() => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, gfx: { preset: 'low', effects: 'low', shadows: 0, renderScale: 0.5 } })));
  await p.reload(); await p.waitForTimeout(1200);
  await p.click('#b-offline'); await p.waitForTimeout(300); await p.click('#go');
  await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
  await p.click('.tab[data-c="jet"]'); await p.waitForTimeout(400);
  await p.click(`.vitem[data-v="${vid}"]`); await p.waitForTimeout(400);
  await p.click(`.at[data-at="air"]`).catch(() => {}); await p.waitForTimeout(200);
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
  await p.click('#spawn');
  await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 20000 });
  // keep alive (bots shoot), and fly level: the mouse-aim direction is held on the horizon at the current heading
  await G(p, `(window.__hp = setInterval(() => { const e = window.app.transport.room.match.ents.get(g.myEnt); if (e) { e.hp = e.def.hp; if (e.mods) for (const k in e.mods) e.mods[k] = 1; } }, 300), 1)`);
  const hold = (alt: number) => G(p, `(() => { const s = g.local, h = s.yaw, dy = Math.max(-0.25, Math.min(0.25, (${alt} - s.y) / 500 - s.vy / 250)); g.camYaw = h; g.camPitch = dy; return 1; })()`);
  await p.keyboard.down('KeyW');
  const wrap = `(() => { const s = g.local, e = window.app.transport.room.match.ents.get(g.myEnt); let m = 0;
    for (const k of ['x', 'z']) if (Math.abs(s[k]) > 4200) { const d = -Math.sign(s[k]) * 8000; s[k] += d; if (e) e.s[k] += d; m = 1; }
    if (${ALT} > 0 && !window.__altSet) { window.__altSet = 1; s.y = ${ALT}; if (e) e.s.y = ${ALT}; }
    return m; })()`;
  await G(p, wrap);
  // the Mach number exists once the first flight step has run (under a slow software renderer that can take a while)
  await p.waitForFunction(() => typeof (window as any).app.game?.local?.mach === 'number', null, { timeout: 60000 });
  const t0 = await G(p, 'g.t'); let tAB = -1;
  const target = ALT || (await G(p, 'g.local.y'));
  const log: any[] = [];
  while (true) {
    if (!(await G(p, '!!g.local && g.alive'))) { console.log('lost the aircraft', JSON.stringify(log[log.length - 1] ?? {})); break; }
    await G(p, wrap); await hold(target);
    const r = await G(p, `({ fps: g.fps ?? 0, t: g.t, v: g.local.speed, M: g.local.mach, y: g.local.y, thr: g.local.thr, ab: g.local.ab, latch: g.abLatch, th: g.throttle, gear: g.local.gear, eng: window.app.transport.room?.match?.ents.get(g.myEnt)?.mods?.engine })`);
    // light the afterburner with B once the throttle is up (again if a press was missed)
    if (!NOAB && r.th > 0.95 && !r.latch && (tAB < 0 || r.t - tAB > 1.5)) { await p.keyboard.press('KeyB'); tAB = r.t; }
    if (log.length && log[log.length - 1].ab !== r.ab) console.log('  ab change', JSON.stringify(r), await G(p, '({ latch: g.abLatch, th: g.throttle, alive: g.alive, ent: g.myEnt })'));
    log.push(r);
    if (r.t - t0 > T) break;
    await p.waitForTimeout(250);
  }
  if (process.env.SHOT) {
    // in-game evidence at the end of the run: chase view with the HUD, then the afterburner from behind
    await G(p, '(g.photo = null, g.cameraMode = 0, 1)'); await G(p, wrap); await hold(target); await p.waitForTimeout(600);
    await p.screenshot({ path: `${process.env.SHOT}/${vid}-mach-hud.png` });
    const L = await G(p, 'g.myDef.size');
    await G(p, `(g.photo = { off: [${L} * 0.45, ${L} * 0.16, -${L} * 1.3], look: [0, 0, -${L} * 0.3], fov: 40 }, 1)`); await p.waitForTimeout(500);
    await p.screenshot({ path: `${process.env.SHOT}/${vid}-mach-ab.png` });
    await G(p, '(g.photo = null, 1)');
  }
  let idle: any = null;
  if (process.env.IDLE) {
    // close the throttle (hold S) and time the slow-down, still holding the altitude
    await p.keyboard.up('KeyW'); await p.keyboard.down('KeyS');
    const st = await G(p, 'g.myDef.stall ?? 50'), i0 = await G(p, '({ t: g.t, v: g.local.speed })');
    let t250 = -1, tEnd = -1, last: any = null, released = false, tBrk = -1, shot = false;
    while (await G(p, '!!g.local && g.alive')) {
      await G(p, wrap); await hold(target);
      last = await G(p, '({ t: g.t, v: g.local.speed, th: g.throttle, thr: g.local.thr, y: g.local.y, brk: !!g.local.brk, hud: document.querySelector(".h-flight")?.textContent ?? "" })');
      if (process.env.NOBRAKE && !released && last.th === 0) { released = true; await p.keyboard.up('KeyS'); }
      if (last.brk && tBrk < 0) tBrk = last.t;
      if (process.env.SHOT && !shot && tBrk >= 0 && last.t - tBrk > 2) {
        shot = true;
        await p.screenshot({ path: `${process.env.SHOT}/${vid}-airbrake-hud.png` });
        const L = await G(p, 'g.myDef.size');
        await G(p, `(g.photo = { off: [${L} * 0.35, ${L} * 0.3, -${L} * 1.1], look: [0, 0, -${L} * 0.2], fov: 40 }, 1)`); await p.waitForTimeout(700);
        await p.screenshot({ path: `${process.env.SHOT}/${vid}-airbrake.png` });
        await G(p, '(g.photo = null, 1)');
      }
      if (t250 < 0 && last.v <= 250) t250 = last.t;
      if (last.v <= st * 1.3) { tEnd = last.t; break; }
      if (last.t - i0.t > 240) break;
      await p.waitForTimeout(250);
    }
    await p.keyboard.up('KeyS');
    idle = { brake: tBrk >= 0, brakeHud: last?.hud?.includes('AIR BRAKE') ?? false, from: +i0.v.toFixed(0), to: +(st * 1.3).toFixed(0), s250: t250 >= 0 && tEnd >= 0 ? +(tEnd - t250).toFixed(1) : null, total: tEnd >= 0 ? +(tEnd - i0.t).toFixed(1) : null, thr: last ? +last.thr.toFixed(2) : null, alt: last ? +last.y.toFixed(0) : null };
  }
  await p.keyboard.up('KeyW');
  if (!log.length) continue;
  const last = log[log.length - 1], m1 = log.find((r) => r.M >= 1);
  const row = { vid, simT: +(last.t - t0).toFixed(1), speed: +last.v.toFixed(0), kmh: +(last.v * 3.6).toFixed(0), mach: +last.M.toFixed(2), alt: +last.y.toFixed(0), thr: +last.thr.toFixed(2), ab: last.ab, tMach1: m1 ? +(m1.t - t0).toFixed(1) : null, startMach: +log[0].M.toFixed(2), ...(idle ? { idle } : {}), errs: errs.length };
  rows.push(row); console.log(JSON.stringify(row));
  if (errs.length) console.log('  page errors:', errs.slice(0, 5).join(' | '));
  if (process.env.TRACE) for (const r of log.filter((_, i) => i % 8 === 0)) console.log('  ', JSON.stringify({ t: +(r.t - t0).toFixed(1), v: +r.v.toFixed(0), M: +r.M.toFixed(2), y: +r.y.toFixed(0), thr: +r.thr.toFixed(2), ab: r.ab }));
  await p.close();
}
await b.close();
