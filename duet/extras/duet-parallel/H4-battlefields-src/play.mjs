// A whole battle flown by a scripted player through the game's own mouse and trigger input, from the menu to the result page.
import { front } from './front.mjs';
import { studio } from './shot.mjs';
const [, , name, army = '0', plane = '', outDir = 'out', team = '6', time = '10', seed = '7', repo = '/home/user/w/wop'] = process.argv;
import { mkdirSync } from 'node:fs'; mkdirSync(outDir, { recursive: true });
const H = await front(name, { repo, seed: +seed, width: 1280, height: 720, form: { '#front-army': army, '#front-team': team, '#front-time': time, '#front-diff': 'normal' } });
const doc = H.w.document, app = H.app, tag = `${name}-${army}`;
const say = (...a) => console.log(...a);
say('roster', H.roster.join(' ')); say('menu', H.brief.slice(0, 160));
const T = H.napi; T.GlobalFonts?.loadFontsFromDir?.('/usr/share/fonts');
const text = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const S = studio(H, { repo, width: 1280, height: 720, touch: false });
const shoot = async (label) => { const f = `${outDir}/${tag}-${label}.png`; await S.shot(f); const st = doc.querySelector('.strike-hud'), g = app.game;
  // the mission line hangs on the page body, outside the HUD the layout tool draws
  if (st && st.style.display !== 'none' && g.alive) { const im = await H.napi.loadImage(f), c = H.napi.createCanvas(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); x.font = '14px "WenQuanYi Zen Hei"'; x.textAlign = 'center'; [...st.childNodes].map((n) => text(n)).filter(Boolean).forEach((s, i) => { const w = x.measureText(s).width + 20; x.fillStyle = 'rgba(8,14,20,.55)'; x.fillRect(640 - w / 2, 62 + i * 26, w, 24); x.fillStyle = '#ffe08a'; x.fillText(s, 640, 79 + i * 26); }); H.save(c, f); }
  say('shot', f); };
let done = null; const res = app.onGameEnd?.bind(app);
const spawnNow = async () => { const b = [...doc.querySelectorAll('#rlist .vitem')]; if (plane) { const e = b.find((q) => q.dataset.v === plane); if (e) H.click(e); } const s = doc.querySelector('#spawn'); if (s && !s.disabled) H.click(s); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const log = { spawns: 0, deaths: 0, shots: 0, bombs: 0, mode: {} }; let was = false, want = [], taken = new Set(), stuck = 0;
function pilot() {
  const g = app.game, s = g.local, c = g.input.c; g.input.mouseL = false; g.input.mouseR = false; if (!g.alive || !s) return;
  g.throttle = 1; const V = (r) => [r.pos.x - s.x, r.pos.y - s.y, r.pos.z - s.z];
  const foes = [...g.remotes.values()].filter((r) => r.alive && r.team !== g.team && r.def.cls === 'jet').map((r) => ({ r, d: Math.hypot(...V(r)) })).sort((a, b) => a.d - b.d);
  const bi = g.weapons.findIndex((w, i) => w.kind === 'bomb' && (g.me?.am?.[i] ?? 0) > 0), af = g.world.airfields.find((a) => a.team !== g.team);
  let dir; const ground = Math.max(0, g.world.heightAt(s.x + s.vx * 3, s.z + s.vz * 3), g.world.heightAt(s.x + s.vx * 6, s.z + s.vz * 6)), agl = s.y - ground;
  if (bi >= 0) { // bomber: level run over the airfield, release inside the drop box
    log.mode.bomb = (log.mode.bomb ?? 0) + 1; if (g.ws !== bi) g.ws = bi; const ax = af.x + Math.cos(af.heading) * 110, az = af.z - Math.sin(af.heading) * 110;
    dir = [ax - s.x, clamp((af.y + 900 - s.y) * .8, -900, 900), az - s.z]; const L = Math.hypot(dir[0], dir[2]); if (L < 700) dir = [s.vx * 9, 0, s.vz * 9]; else dir[1] = clamp((af.y + 900 - s.y), -L * .25, L * .25);
    if (/对准|target/.test(text(doc.querySelector('.strike-hud')).split('·').pop()) && /投弹框/.test(text(doc.querySelector('.strike-hud'))) && g.t - (pilot.b ?? -9) > .35) { g.input.mouseR = true; pilot.b = g.t; log.bombs++; taken.has('bomb') || want.push('bomb'); }
  } else if (foes.length) {
    const { r, d } = foes[0], v = V(r), tv = r.vel ?? { x: 0, y: 0, z: 0 }, tof = d / 850; const p = g.leadPoint && d < 1500 ? [g.leadPoint.x - s.x, g.leadPoint.y - s.y, g.leadPoint.z - s.z] : [v[0] + tv.x * tof, v[1] + tv.y * tof, v[2] + tv.z * tof]; dir = p;
    const q = s.q, f = [2 * (q.x * q.z + q.w * q.y), 2 * (q.y * q.z - q.w * q.x), 1 - 2 * (q.x * q.x + q.y * q.y)], l = Math.hypot(...p), off = Math.acos(clamp((p[0] * f[0] + p[1] * f[1] + p[2] * f[2]) / l, -1, 1));
    if (d < 800 && off < .05) { g.input.mouseL = true; log.shots++; taken.has('guns') || (d < 420 && want.push('guns')); } else if (d < 1300 && off < .35) taken.has('chase') || want.push('chase');
  } else dir = [-s.x, 1500 - s.y, -s.z];
  if (agl < 260 || s.y + s.vy * 4 < ground + 160) dir = [s.vx, Math.abs(s.speed) * .8, s.vz]; if (Math.max(Math.abs(s.x), Math.abs(s.z)) > 4900) dir = [-s.x, 0, -s.z]; if (s.speed < (g.myDef.stall ?? 40) * 1.35) dir = [s.vx, -s.speed * .25, s.vz];
  const y = Math.atan2(dir[0], dir[2]), pt = Math.atan2(dir[1], Math.hypot(dir[0], dir[2])), k = .0022 * (globalThis.__sens ?? 1);
  c.lookDX += clamp(-wrap(y - g.camYaw) / k, -90, 90); c.lookDY += clamp(-(pt - g.camPitch) / k, -90, 90) * 1;
}
let t0 = H.realNow(), ended = null; const seenTypes = new Set(), g0 = app.game; const hook = g0.hooks.onEnd ?? null;
const raw = app.onMessage.bind(app); app.onMessage = (t, m) => { if (m.t === 'end') ended = m; return raw(t, m); };
app.transport.onMessage = (m) => app.onMessage(app.transport, m);
await H.run(1);
let next = 20;
for (let i = 0; i < 30 * (+time * 60 + 40) && !ended; i++) {
  const g = app.game; if (!g) { say('no game!'); break; }
  if (!g.alive) { if (was) { log.deaths++; was = false; } if (i % 15 === 0) await spawnNow(); } else { if (!was) { was = true; log.spawns++; log.plane = g.myDef.id; } }
  try { pilot(); } catch (e) { H.errors.push('pilot ' + e.stack); }
  await H.frame();
  for (const r of g.remotes.values()) if (r.def.cls === 'jet') seenTypes.add(r.def.id + '/' + r.team);
  if (want.length) { const w = want.shift(); if (!taken.has(w)) { taken.add(w); await shoot('' + w); } want = []; }
  if (g.alive && g.t > next) { next += 100; await shoot('t' + Math.round(g.t)); }
  if (H.errors.length > 12) break;
}
await H.run(1.2); const g = app.game;
say('result', ended ? { winner: ended.winner, team: g?.team, rc: ended.rc, tickets: ended.tickets, mine: ended.players?.find((p) => !p.bot) } : 'NOT ENDED');
say('page', text(doc.querySelector('.results')).slice(0, 300)); say('log', JSON.stringify(log), 'types', [...seenTypes].sort().join(' ')); say('errors', H.errors.length, H.errors.slice(0, 4), 'warns', H.warns.slice(0, 3)); say('real s', Math.round((H.realNow() - t0) / 1000));
process.exit(0);
