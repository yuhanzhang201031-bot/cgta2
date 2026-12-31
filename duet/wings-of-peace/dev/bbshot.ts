// In-game battleship checks and screenshots through the playable game: model close-ups at sea, a main-battery
// salvo (barrel recoil, muzzle flash and cordite smoke, shell streaks), the fall-of-shot marker against the camera
// reticle, and the shells arriving on a target ship moved into range. Logs every impact the server reports.
// Usage: npx tsx dev/bbshot.ts <outdir> <vid> [url]
import { chromium, Page } from 'playwright-core';
const out = process.argv[2] ?? '/tmp/shots', vid = process.argv[3] ?? 'iowa', url = process.argv[4] ?? 'http://localhost:5199/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SET = { gfx: { preset: 'high', renderScale: 1, antialias: true, shadows: 2, waterReflections: 'sky', viewDistance: 9000, treeDensity: 0.3, particles: 3000, clouds: 0.35, terrainDetail: 2, detailNormals: true, effects: 'high' }, tutorialDone: true };
const G = (p: Page, f: string) => p.evaluate(`(() => { const g = window.app.game; return ${f}; })()`) as Promise<any>;
const errs: string[] = [];
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
p.on('pageerror', (e) => errs.push(e.message));
p.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errs.push('console: ' + m.text().slice(0, 300)); });
await p.goto(url);
await p.evaluate((s) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)), SET);
await p.reload(); await p.waitForTimeout(1200);
await p.click('#b-offline'); await p.waitForTimeout(300); await p.click('#go');
await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
await p.click(`.tab[data-c="${process.env.TAB ?? 'battleship'}"]`); await p.waitForTimeout(400);
await p.click(`.vitem[data-v="${vid}"]`); await p.waitForTimeout(400);
await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
await p.click('#spawn');
await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 20000 });
await p.waitForTimeout(2500);
const L = await G(p, 'g.myDef.shape.L');
// record what the server reports: shots (with barrel id), hits (verdict, surface) and impacts
await G(p, `(() => { window.__ev = []; const o = g.onEvent.bind(g); g.onEvent = (ev) => { if ((ev.k === 'shot' && ev.s === g.myEnt) || (ev.k === 'hit' && ev.by === g.myEnt) || (ev.k === 'imp' && ev.sh && g.__armed)) window.__ev.push({ p: ev.p && ev.p.map((v) => v | 0), v: ev.v && ev.v.map((v) => v | 0), sax: [g.local?.ax | 0, g.local?.az | 0], k: ev.k, g: ev.g, r: ev.r, su: ev.su, w: ev.w, s: ev.s, sh: ev.sh, by: ev.by, src: ev.s, t: g.t }); o(ev); }; return 1; })()`);

// model close-ups at sea
// VIEWS (JSON [[name, off, look, fov], ...], offsets in metres from the ship) replaces the default close-ups
const shots: [string, number[], number[], number][] = process.env.VIEWS ? JSON.parse(process.env.VIEWS) : [
  ['bow34', [L * 0.42, L * 0.1, L * 0.5], [0, 14, L * 0.12], 40],
  ['bridge', [L * 0.16, 30, L * 0.27], [0, 22, L * 0.08], 45],
  ['amidships', [L * 0.2, 22, -L * 0.02], [0, 18, -L * 0.04], 50],
  ['stern', [-L * 0.25, L * 0.07, -L * 0.62], [0, 10, -L * 0.25], 40],
];
for (const [n, off, look, fov] of shots) {
  await G(p, `(g.photo = { off: ${JSON.stringify(off)}, look: ${JSON.stringify(look)}, fov: ${fov} }, 1)`); await p.waitForTimeout(700);
  await p.screenshot({ path: `${out}/${vid}-${n}.png` });
}
await G(p, '(g.photo = null, 1)');
if (process.env.CLOSEUPS_ONLY) { console.log(errs.length ? 'page errors:\n' + errs.join('\n') : 'no page errors'); await b.close(); process.exit(0); }

// bring an enemy ship into gun range, broadside on, 9 km off the bow
const tgt = await p.evaluate(`(() => {
  const g = window.app.game, m = window.app.transport.room.match, me = m.ents.get(g.myEnt);
  let best = null;
  const nav = (c) => c === 'battleship' || c === 'cruiser' || c === 'destroyer' || c === 'frigate';
  for (const e of m.ents.values()) {
    if (!e.alive || e.team === me.team || !nav(e.def.cls)) continue;
    if (!best || (e.def.cls === 'battleship' && best.def.cls !== 'battleship')) best = e;
  }
  if (!best) return null;
  // a bearing with open water all the way out, so the line of fire is clear
  // a bearing 35-70 degrees off our bow with open water all the way out: the forward turrets bear after a short
  // traverse and the line of fire is clear (our own heading is left alone, the client predicts it)
  const R = 9000; let h = me.s.yaw + 0.87, bestClear = -1;
  for (const side of [1, -1]) for (let o = 0.6; o <= 1.25; o += 0.08) {
    const a = me.s.yaw + side * o;
    let clear = 0;
    for (let d = 300; d <= R + 600; d += 150) { if (m.w.heightAt(me.s.x + Math.sin(a) * d, me.s.z + Math.cos(a) * d) > -2) break; clear = d; }
    if (clear > bestClear) { bestClear = clear; h = a; }
  }
  best.s.x = me.s.x + Math.sin(h) * R; best.s.z = me.s.z + Math.cos(h) * R; best.s.yaw = h + Math.PI / 2; best.s.q.setFromAxisAngle({ x: 0, y: 1, z: 0, isVector3: true }, best.s.yaw);
  best.s.vx = 0; best.s.vz = 0; best.s.speed = 0;
  // test harness: keep our ship afloat and hold the target still on its mark while the salvo is in the air
  const tx = best.s.x, tz = best.s.z, ty = best.s.yaw;
  setInterval(() => { if (me.alive) { me.hp = me.maxHp; } if (best.alive) { best.hp = Math.max(best.hp, best.maxHp * 0.5); best.s.x = tx; best.s.z = tz; best.s.yaw = ty; best.s.q.setFromAxisAngle({ x: 0, y: 1, z: 0, isVector3: true }, ty); best.s.speed = 0; } }, 50);
  return { id: best.id, vid: best.def.id };
})()`);
console.log('target', JSON.stringify(tgt));
await p.waitForTimeout(1500);
// aim the camera at the target's waterline and wait for the guns to come to bear
for (let i = 0; i < 100; i++) {
  await G(p, `(() => { const t = g.remotes.get(${tgt?.id ?? -1}); if (!t) return 0; const c = g.aimOrigin, dx = t.pos.x - c.x, dy = t.pos.y + 8 - c.y, dz = t.pos.z - c.z; g.camYaw = Math.atan2(dx, dz); g.camPitch = Math.atan2(dy, Math.hypot(dx, dz)); return 1; })()`);
  await p.waitForTimeout(250);
  const st = await G(p, '({ b: g.mountsBearing, r: g.mountsReady, st: g.aimState })');
  if (i > 12 && st.b > 0 && st.r >= st.b && st.st === '') break;
}
await p.screenshot({ path: `${out}/${vid}-aim.png` });
console.log('aim', JSON.stringify(await G(p, '({ b: g.mountsBearing, r: g.mountsReady, st: g.aimState, tof: g.shellTof, gm: g.gunMarker && [g.gunMarker.x|0, g.gunMarker.z|0], aim: [g.aimPoint.x|0, g.aimPoint.z|0], marks: g.mountMarks.length })')));
// fire the main battery and photograph the discharge from beside the forward turrets
await p.mouse.move(640, 360);
await G(p, '(g.__armed = 1)');
// the server lays and fires the guns on its own clock; under software rendering the client's frame-capped
// prediction of the turrets lags, so hold the trigger until the server reports the salvo
const AIM = `(() => { const t = g.remotes.get(${tgt?.id ?? -1}); if (!t) return 0; const c = g.aimOrigin, dx = t.pos.x - c.x, dy = t.pos.y + 8 - c.y, dz = t.pos.z - c.z; g.camYaw = Math.atan2(dx, dz); g.camPitch = Math.atan2(dy, Math.hypot(dx, dz)); return [g.local.ax | 0, g.local.az | 0]; })()`;
for (let i = 0; i < 12; i++) { await G(p, AIM); await p.waitForTimeout(150); }
await p.evaluate('window.app.input.mouseL = true');
for (let i = 0; i < 400 && !(await p.evaluate('window.__ev.some((e) => e.k === "shot")')); i++) { const a = await G(p, AIM); if (i % 20 === 0) console.log('hold aim', JSON.stringify(a)); await p.waitForTimeout(150); }
await p.screenshot({ path: `${out}/${vid}-fire0.png` });
// keep the trigger and the reticle on the target while the other turrets come to bear
for (let i = 0; i < 25; i++) { await G(p, AIM); await p.waitForTimeout(150); }
console.log('aim after salvo', JSON.stringify(await G(p, AIM)));
await p.evaluate('window.app.input.mouseL = false');
if (!process.env.IMPACT_ONLY) {
await G(p, `(g.photo = { off: [${L * 0.3}, 16, ${L * 0.42}], look: [0, 16, ${L * 0.3}], fov: 50 }, 1)`);
await p.waitForTimeout(300);
await p.screenshot({ path: `${out}/${vid}-fire1.png` });
await G(p, `(g.photo = { off: [${-L * 0.35}, 40, ${L * 0.1}], look: [0, 10, ${L * 1.2}], fov: 45 }, 1)`);
await p.waitForTimeout(1800);
await p.screenshot({ path: `${out}/${vid}-smoke.png` });
}
// watch the target: shells arriving, splashes, hits
const tof = await G(p, 'g.shellTof');
await G(p, `(g.photo = { ent: ${tgt?.id ?? -1}, off: [-170, 32, 280], look: [0, 8, 0], fov: 40 }, 1)`);
const t0 = Date.now();
let k = 0, seen = 0;
// our shells: hits on the target, or impacts within 1.5 km of it (other ships firing the same shell land elsewhere)
const near = `(() => { const t = window.app.transport.room.match.ents.get(${tgt?.id ?? -1}); const m = new Set(window.__ev.filter((e) => e.k === "shot").map((e) => e.sh));
  return window.__ev.filter((e) => (e.k === "hit" && e.su) || (e.k === "imp" && m.has(e.sh) && e.p && t && Math.hypot(e.p[0] - t.s.x, e.p[2] - t.s.z) < 1500)).length; })()`;
while (Date.now() - t0 < 120000 && k < 6) {
  await p.waitForTimeout(100);
  const c = await p.evaluate(near) as number;
  if (c > seen) { seen = c; await p.screenshot({ path: `${out}/${vid}-impact${k}.png` }); k++; }
}
const evs = await p.evaluate('window.__ev') as any[];
const sh = evs.filter((e) => e.k === 'shot');
const mine = new Set(sh.map((e) => e.sh));
console.log('shots', sh.length, 'barrel ids', [...new Set(sh.map((e) => e.g))].join(','));
console.log('shot detail', JSON.stringify(sh.slice(0, 3).map((e) => [e.p, e.v, e.sax, e.t])));
console.log('all imp', JSON.stringify(evs.filter((e) => e.k === 'imp').map((e) => [e.p, e.sh, e.t | 0])));
console.log('hits', JSON.stringify(evs.filter((e) => e.k === 'hit').map((e) => [e.r, e.su])));
console.log('impacts', JSON.stringify(evs.filter((e) => e.k === 'imp' && mine.has(e.sh)).map((e) => [e.w, e.sh])));
const tgtPos = await G(p, `(() => { const t = g.remotes.get(${tgt?.id ?? -1}); return t && [t.pos.x | 0, t.pos.z | 0]; })()`);
console.log('impact points', JSON.stringify(evs.filter((e) => e.k === 'imp' && mine.has(e.sh)).map((e) => e.p).filter((q) => tgtPos && Math.hypot(q[0] - tgtPos[0], q[2] - tgtPos[1]) < 1500)), 'target at', JSON.stringify(await G(p, `(() => { const t = g.remotes.get(${tgt?.id ?? -1}); return t && [t.pos.x | 0, t.pos.z | 0]; })()`)), 'me', JSON.stringify(await G(p, '[g.local.x|0, g.local.z|0]')));
console.log('recoil', JSON.stringify(await G(p, '(() => { const m = g.remotes.get(g.myEnt).model; return { barrels: m.barrels.size, dirs: m.dirs.length, screws: m.screws.length, recoiling: m.recoil.length }; })()')));
console.log(errs.length ? 'page errors:\n' + errs.slice(0, 8).join('\n') : 'no page errors');
await b.close();
