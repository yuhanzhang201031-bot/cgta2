import { boot } from './harness.mjs';
import { writeFileSync, mkdirSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const repo = process.env.REPO ?? '/home/user/w/wings-of-peace';
const [, , ID = 'yj62', VID = 'j16', OUT = '/home/user/shots', SEED = '7', WANT = 'ship'] = process.argv;
mkdirSync(OUT, { recursive: true });
const log = (...a) => { const s = a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' '); console.log(s); };
const gfx = { preset: 'low', renderScale: 1, antialias: true, shadows: 0, waterReflections: 'sky', viewDistance: 12000, treeDensity: 0.3, particles: 2500, clouds: 0.3, terrainDetail: 3, detailNormals: false, effects: 'medium' };
const H = await boot({ repo, width: 1280, height: 720, hash: '#offline-missions/air-duel', settings: { gfx, lang: 'zh-CN', adaptiveScale: false, airControl: 'mouse' }, seed: +SEED });
const doc = H.w.document, $ = (s) => doc.querySelector(s);
await H.mod('/src/client/main.ts');
for (let i = 0; i < 40 && !$('#duel-go'); i++) { await H.settle(300); const b = [...doc.querySelectorAll('button')].find((b) => /skip|跳过|进入|开始/i.test(b.id + b.className + b.textContent)); if (b && !$('#duel-go')) H.click(b); await H.run(0.5); }
for (let i = 0; i < 4 && !$('#b-offline'); i++) { const bk = $('#duel-back') ?? $('#back'); if (bk) H.click(bk); await H.run(0.3); }
if (!$('#b-offline')) throw new Error('no menu ' + doc.body.innerHTML.slice(0, 800));
H.app = globalThis.app;
const R = H.app.renderer, render = R.render.bind(R); R.render = (...a) => { if (H.draw) render(...a); }; H.draw = false;
const click = async (s) => { H.click(s); await H.run(0.2); };
const setv = (s, v) => { const e = $(s); e.value = v; e.dispatchEvent(new H.w.Event('change', { bubbles: true })); };
await click('#b-offline');
await click('.mapcard[data-map="' + (process.env.MAP ?? 'pacific') + '"]');
setv('#mode', 'combined'); setv('#diff', process.env.DIFF ?? 'normal'); setv('#ts', process.env.TS ?? '6'); if ($('#opening')) setv('#opening', '0'); setv('#tod', 'map');
await click('#go');
for (let i = 0; i < 600 && !$('#spawn'); i++) { await H.run(0.2); await new Promise((r) => H.realST(r, 2)); }
log('spawn screen', !!$('#spawn'));
await click('.tab[data-c="jet"]');
await click(`.vitem[data-v="${VID}"]`);
await click('.ar-edit');
log('armory open', !!$('#arcat'), $('h2')?.textContent);
await click('#clear');
// hang the missile on every station group that takes it, through the page's own buttons
const heads = doc.querySelectorAll('.arst-head').length; let hung = 0;
const PAIRS = +(process.env.PAIRS ?? 9);
for (let g = heads - 1; g >= 0; g--) {
  await click(`.arst-head[data-g="${g}"]`);
  let b = $(`.arpick[data-g="${g}"][data-id="${ID}"]`);
  if (b && hung < PAIRS) { await click(b); hung++; }
  if ($(`.arst-head[data-g="${g}"]`).getAttribute('aria-expanded') === 'true') await click(`.arst-head[data-g="${g}"]`);
}
const armoryText = $('#arsum').textContent.replace(/\s+/g, ' ').trim(), info = $('#arinfo').textContent.replace(/\s+/g, ' ').trim();
log('armory:', armoryText.slice(0, 220)); log('info:', info.slice(0, 500));
await H.settle(3000);
// ---- composite: the drawn frame, the canvas HUD, and the page's text panels written out below
const text = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
function shot(name, caption) {
  const v = H.grab(), c = H.napi.createCanvas(v.width, v.height + 54), x = c.getContext('2d');
  x.drawImage(v, 0, 0); const ov = $('#overlay'); if (ov?.width) x.drawImage(H.cv(ov), 0, 0, v.width, v.height);
  x.fillStyle = '#0d1420'; x.fillRect(0, v.height, v.width, 54); x.fillStyle = '#e8eef6'; x.font = '22px "Noto Sans CJK SC","WenQuanYi Zen Hei",sans-serif'; x.fillText(caption, 16, v.height + 35);
  H.save(c, `${OUT}/${name}.png`); log('shot', name, caption);
}
await click('#back');
await H.run(1);
for (let i = 0; i < 60 && $('#spawn')?.disabled; i++) await H.run(0.5);
await click('#spawn');
for (let i = 0; i < 100 && !H.app.game?.alive; i++) await H.run(0.1);
const g = H.app.game; log('flying', g.alive, 'weapons', g.weapons.map((w) => w.name + 'x' + (w.count ?? w.ammo)).join(', '));
const key = (code) => { for (const t of ['keydown', 'keyup']) H.w.dispatchEvent(new H.w.KeyboardEvent(t, { code, key: code, bubbles: true })); };
const view = $('#view'), mouse = (t, b) => view.dispatchEvent(new H.w.MouseEvent(t, { button: b, bubbles: true }));
// ---- events, seen by the client the way the game sees them
const seen = []; const tr = g.transport, on = tr.onMessage; tr.onMessage = (m) => { if (m.t === 'snap') for (const e of m.ev ?? []) if (['msl', 'hit', 'soft', 'ciwskill', 'laserkill', 'boom', 'kill', 'smoke', 'nolock', 'spawn'].includes(e.k)) seen.push({ T: +tr.room.match.t.toFixed(1), ...e }); on(m); };
const M = tr.room.match, me = () => M.ents.get(g.myEnt);
const NEED = process.env.NEED; const good = (r) => (!NEED || M.ents.get(r.id)?.smoke > 0) && r.alive && r.team !== g.team && (WANT === 'ship' ? /battleship|cruiser|destroyer|frigate/.test(r.def.cls) : WANT === 'land' ? /tank|atgm/.test(r.def.cls) && M.ents.get(r.id)?.kind === 'veh' : false);
const wi = g.weapons.findIndex((w) => w.missile?.id === ID);
log('slot', wi); key('Digit' + (wi + 1)); await H.run(0.2);
let tgt = null, fired = 0, t0 = M.t, mine = new Set(), stage = 0, hitN = 0, softN = 0, downN = 0, shotAt = 0, saw = new Map(), hist = [];
const ang = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const MAXF = +(process.env.MAXF ?? 1), LIMIT = +(process.env.LIMIT ?? 240);
async function cam(fn) { // look from a chosen place for one frame
  const c = g.camera, keep = [c.position.clone(), c.quaternion.clone(), c.fov]; const up = g.updateCamera; g.updateCamera = () => { fn(c); c.updateProjectionMatrix(); c.updateMatrixWorld(); };
  H.draw = true; await H.frame(1); H.draw = false; g.updateCamera = up; c.fov = keep[2]; c.updateProjectionMatrix();
}
const done = {}; const { td } = await H.mod('/src/client/i18n.ts'); const nm = (r) => td(r.def.name);
await H.run(1.2); { const r = g.remotes.get(g.myEnt), n = r.pos.clone(); await cam((c) => { c.fov = 38; const f = new c.position.constructor(0, 0, 1).applyQuaternion(r.q), sd = new c.position.constructor(1, 0, 0).applyQuaternion(r.q); c.position.copy(r.pos).addScaledVector(f, 13).addScaledVector(sd, 17); c.position.y -= 8; c.lookAt(r.pos.x, r.pos.y - 0.6, r.pos.z); }); shot(`${ID}${process.env.TAG ?? ''}-1-hung`, `在军械库挂好后出击：${td(VID === 'j16' ? 'J-16' : g.myDef?.name ?? VID)} 挂 ${me().wpn[wi].slot.stores} 枚 ${td(me().wpn[wi].slot.name)}`); }
for (let i = 0; i < LIMIT * 30; i++) {
  if (!g.alive && !done.dead) { done.dead = 1; log('own aircraft shot down at', M.t.toFixed(1)); if (!fired) break; }
  const s = g.local ?? { x: 0, y: 1000, z: 0 };
  if (g.alive && (!tgt || !tgt.alive) && !fired) { tgt = [...g.remotes.values()].filter(good).sort((a, b) => Math.hypot(a.pos.x - s.x, a.pos.z - s.z) - Math.hypot(b.pos.x - s.x, b.pos.z - s.z))[0]; if (tgt) log('target', tgt.vid, Math.round(Math.hypot(tgt.pos.x - s.x, tgt.pos.z - s.z)), 'm'); }
  if (tgt && g.alive) {
    if ((me()?.mws ?? 0) > 0 && i % 45 === 0) key('KeyF');
    const dx = tgt.pos.x - s.x, dy = tgt.pos.y + 3 - s.y, dz = tgt.pos.z - s.z, d = Math.hypot(dx, dy, dz), ground = Math.max(0, M.w.heightAt(s.x, s.z));
    const away = fired >= MAXF || (fired > 0 && d < (WANT === 'land' ? 900 : 3000));
    let yaw = Math.atan2(dx, dz), pit = Math.atan2(dy, Math.hypot(dx, dz));
    if (fired && away) { yaw += 2.2; pit = 0.05; }
    if (!fired && s.y - ground < (WANT === 'land' ? 1700 : 900) && d > (WANT === 'land' ? 3500 : 5200)) pit = 0.22; if (s.y - ground < 350) pit = 0.35;
    const sens = 0.0022 * 1; const ddx = ang(yaw, g.camYaw), ddy = pit - g.camPitch;
    g.input.c.lookDX += -Math.max(-0.12, Math.min(0.12, ddx)) / sens / (H.settingsSens ?? 1); g.input.c.lookDY += -Math.max(-0.12, Math.min(0.12, ddy)) / sens;
    const lp = me()?.lockProgress ?? 0;
    if (g.lockTarget !== tgt.id && i % 12 === 0 && d < 9000) key('KeyT');
    if (lp >= 1 && g.lockTarget === tgt.id && fired < MAXF && d < (WANT === 'land' ? 7500 : 7000) && M.t - shotAt > 1.2) {
      if (!done.lock) { done.lock = 1; H.draw = true; await H.frame(); H.draw = false; shot(`${ID}${process.env.TAG ?? ''}-2-lock`, `锁定${nm(tgt)}，距离 ${(d / 1000).toFixed(1)} 公里，按右键发射`); }
      mouse('mousedown', 2); await H.frame(); H.w.dispatchEvent(new H.w.MouseEvent('mouseup', { button: 2 })); fired++; shotAt = M.t;
      const ammo = me().wpn[wi].ammo; log('fire at', M.t.toFixed(1), 'd', Math.round(d), 'ammo left', ammo);
    }
  }
  await H.frame();
  for (const m of M.miss) if (mine.has(m.id)) (globalThis.LAST ??= {})[m.id] = [M.t.toFixed(2), m.age.toFixed(2), Math.round(m.x), Math.round(m.y), Math.round(m.z), 'hp', Math.round(m.hp), 'v', Math.round(m.speed), 'lost', m.lost].join(' ');
  for (const e of seen.splice(0)) {
    if (e.k === 'msl' && e.s === g.myEnt && e.sp === ID) mine.add(e.id);
    if (e.k === 'soft' && mine.has(e.mid)) { log('soft', e); if (e.ok) softN++; }
    if ((e.k === 'ciwskill' || e.k === 'laserkill') && mine.has(e.mid)) { downN++; log(e.k, e.mid); }
    if (e.k === 'hit' && e.by === g.myEnt && e.d > 0) { hitN++; log('hit', e); if (!done.hit && e.s === 1 && e.tgt === tgt?.id) done.hit = 1; }
    if (e.k === 'boom' && mine.has(e.mid)) log(e.s === 2 ? 'impact' : 'burst in the air', e.p, M.t.toFixed(1), 'from target', tgt ? Math.round(Math.hypot(e.p[0] - tgt.pos.x, e.p[2] - tgt.pos.z)) : '');
    if (e.k === 'smoke') log('smoke', e.p, 'r', e.r); if (e.k === 'kill' && e.kp === g.pid) log('kill', e.vv, e.c);
  }
  for (const mv of g.missiles.values()) if (mine.has(mv.id)) {
    saw.set(mv.id, mv);
    const age = M.t - shotAt;
    if (!done.fly && mv.age > 1.6) { done.fly = 1; const V = mv.pos.clone(); await cam((c) => { const n = mv.dir.clone(); c.fov = 45; const side = n.clone().cross({ x: 0, y: 1, z: 0 }).normalize(); c.position.copy(mv.pos).addScaledVector(side, 9 * (mv.scale ?? 1)).addScaledVector(n, 5); c.position.y += 2.2; c.lookAt(mv.pos); }); shot(`${ID}${process.env.TAG ?? ''}-3-flight`, `离机飞行中，速度 ${Math.round(mv.speed * 3.6)} 公里每小时`); }
    const q = tgt ? Math.hypot(mv.pos.x - tgt.pos.x, mv.pos.z - tgt.pos.z) : 1e9;
    if (q < 700 && !done.near) { done.near = 1; await cam((c) => { const n = mv.dir.clone(); c.fov = 55; c.position.copy(mv.pos).addScaledVector(n, -34); c.position.y += 11; c.lookAt(tgt.pos.x, tgt.pos.y + 8, tgt.pos.z); }); shot(`${ID}${process.env.TAG ?? ''}-4-near`, `末段接近目标，距离 ${Math.round(q)} 米`); }
  }
  if (done.hit === 1) { done.hit = 2; for (let k = 0; k < 4; k++) await H.frame(); await cam((c) => { c.fov = 55; const L = tgt.def.cls.match(/tank|atgm|laser/) ? 60 : 260; const a = Math.atan2(s.x - tgt.pos.x, s.z - tgt.pos.z) + 0.6; c.position.set(tgt.pos.x + Math.sin(a) * L, tgt.pos.y + L * 0.28, tgt.pos.z + Math.cos(a) * L); c.lookAt(tgt.pos.x, tgt.pos.y + 6, tgt.pos.z); }); shot(`${ID}${process.env.TAG ?? ''}-5-hit`, `命中${nm(tgt)}`); }
  if (softN && !done.soft) { done.soft = 1; for (let k = 0; k < 25; k++) await H.frame(); const mv = [...g.missiles.values()].find((m) => mine.has(m.id)); await cam((c) => { const L6 = /tank|atgm|laser/.test(tgt.def.cls) ? 170 : 620; c.fov = 60; const a = Math.atan2((mv?.pos.x ?? tgt.pos.x + 1) - tgt.pos.x, (mv?.pos.z ?? tgt.pos.z) - tgt.pos.z) + 0.35; c.position.set(tgt.pos.x + Math.sin(a) * L6, tgt.pos.y + L6 * 0.26, tgt.pos.z + Math.cos(a) * L6); c.lookAt(tgt.pos.x, tgt.pos.y + 6, tgt.pos.z); }); shot(`${ID}${process.env.TAG ?? ''}-6-decoyed`, `目标放烟幕，导弹被诱偏`); }
  if (fired >= MAXF && M.t - shotAt > 8 && ![...M.miss].some((m) => mine.has(m.id)) && (globalThis.TAIL = (globalThis.TAIL ?? 0) + 1) > 20) break;
}
log('last', globalThis.LAST); log('RESULT', { id: ID, vid: VID, target: tgt?.vid, launched: mine.size, hits: hitN, decoyed: softN, shotDown: downN, state: M.state, time: +(M.t - t0).toFixed(0) });
log('errors', H.errors.length, H.errors.slice(0, 4).join('\n').slice(0, 1500)); log('warns', H.warns.length, [...new Set(H.warns)].slice(0, 5).join(' | ').slice(0, 600));

process.exit(0);
