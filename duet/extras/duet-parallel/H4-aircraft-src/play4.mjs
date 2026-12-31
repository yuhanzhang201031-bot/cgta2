// play4.mjs look secs shots(0/1) outdir [form json] [at]
import { duel } from './duel.mjs'; import { mkdirSync } from 'fs';
const [look, secs = '60', shots = '0', out = '/tmp/shots', form = '{}', at = 'air', lo = '0', touch = '0'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const t0 = performance.now();
const H = await duel({ repo: '/home/user/wop', form: JSON.parse(form), ...(touch === '1' ? { touch: true, width: 844, height: 390 } : {}) });
const doc = H.w.document, app = H.app, G = () => app.game;
const log = [], ev = {}; const say = (...a) => { log.push(a.join(' ')); console.log(a.join(' ')); };
const oe = G().onEvent.bind(G()); G().onEvent = (e) => { ev[e.k] = (ev[e.k] ?? 0) + 1; if (e.k === 'kill') say(G().t.toFixed(0) + 's', e.kn ?? '-', e.kv ?? '', '->', e.vn ?? '', e.vv, e.c ?? ''); if (e.k === 'gnr' && e.s === G().myEnt) H.lg = G().t; if (e.k === 'hit' && e.by === G().myEnt) { ev.mine = (ev.mine ?? 0) + 1; H.lastHit = G().t; } if (e.k === 'hit' && e.tgt === G().myEnt) ev.me = (ev.me ?? 0) + 1; oe(e); };
{ const D = await H.mod('/src/shared/duelAi.ts'), A = await H.mod('/src/shared/duelair.ts'), T = await H.mod('three'); H.pilot = D.duelPilot; H.gunBits = A.gunBits; H.V3 = T.Vector3; H.match = app.transport.room?.match ?? app.transport.match ?? app.transport.host?.match; if (!H.match) say('no match', Object.keys(app.transport).join()); }
{ const I = app.input, pl = I.poll.bind(I); I.poll = () => { pl(); if (G()?.alive && H.cmd) Object.assign(I.c, H.cmd); }; }
let ended = null; const oend = app.onEnd.bind(app); app.onEnd = (r) => { ended = r; say('END', JSON.stringify(r).slice(0, 200)); oend(r); };
const info = () => doc.querySelector('#rinfo')?.textContent.replace(/\s+/g, ' ');
let n = 0, deaths = 0;
async function deploy() {
  for (let i = 0; i < 200 && (doc.querySelector('#spawn')?.disabled ?? true); i++) await H.run(.1);
  if (!doc.querySelector('#spawn')) return false;
  if (!n) { const v = doc.querySelector(`#rlist .vitem[data-v="${look}"]`); if (!v) say('NOT IN LIST'); else H.click(v); }
  const b = [...doc.querySelectorAll('#rinfo .at')].find(e => e.dataset.at === at); if (b) H.click(b);
  const l = [...doc.querySelectorAll('#rinfo .lo')].find(e => e.dataset.i === lo); if (l) H.click(l);
  if (!n) say('info:', info(), '| list', doc.querySelectorAll('#rlist .vitem').length, [...doc.querySelectorAll('#rlist .vitem.on')].map(e => e.textContent).join());
  H.click('#spawn'); for (let i = 0; i < 60 && !G().alive; i++) await H.run(.1); n++;
  say(G().t.toFixed(0) + 's', 'spawn', n, 'alive', G().alive, G().myVid, 'ws', G().ws, G().weapons.map(w => w.name + (w.auto ? '*' : '')).join('/'));
  return G().alive;
}
await deploy();
const want = new Set(['fight', 'hit', 'hurt', 'smoke', 'bomb', 'gunner']), V = (a) => Math.hypot(a.x, a.y, a.z);
let last = 0, maxv = 0;
async function snap(name) { if (shots !== '1') return; H.draw = true; await H.run(.07); H.draw = false; const v = H.grab(), c = H.napi.createCanvas(v.width, v.height), x = c.getContext('2d'); x.drawImage(v, 0, 0); for (const e of doc.querySelectorAll('canvas')) { if (['view'].includes(e.id) || e === app.canvas) continue; if (e.id === 'overlay') x.drawImage(H.cv(e), 0, 0, v.width, v.height); } H.save(c, `${out}/${look}-${name}.png`); say('shot', name, G().t.toFixed(1)); }
for (let k = 0; k < +secs * 30 && !ended; k++) {
  const g = G(); if (!g) break;
  if (!g.alive) { if (doc.querySelector('#spawn')) { say(g.t.toFixed(0) + 's', 'down; hud wait', doc.querySelector('#rwait')?.textContent); await deploy(); } else await H.frame(); continue; }
  const s = g.local, c = (H.cmd ??= {}); if (!s) { await H.frame(); continue; }
  maxv = Math.max(maxv, Math.hypot(s.vx, s.vy, s.vz));
  // the test pilot: the game's own AI flying logic decides, but everything goes in through the player's stick, trigger and keys
  const M = H.match, me = M.ents.get(g.myEnt); let best = null, bd = 1e9, ang = 3;
  for (const r of g.remotes.values()) if (r.alive && r.team !== g.team && r.def.cls === 'jet') { const d = Math.hypot(r.pos.x - s.x, r.pos.y - s.y, r.pos.z - s.z); if (d < bd) { bd = d; best = r; } }
  if (me?.alive) {
    if (H.pid !== g.myEnt) { H.pid = g.myEnt; H.brain = { trig: 0, ws: 0, t: 0, target: -1, aimErr: new H.V3(), fireCd: new Array(16).fill(0) }; }
    const e = Object.create(me); e.inp = { ...me.inp }; H.brain.trig = 0;
    if (!H.pilot(H.mp ??= Object.create(M, { despawn: { value() { Object.defineProperty(H.mp, "strikeOn", { value: false }); } } }), e, H.brain, 1 / 30, .95)) { const w = best ? { x: best.pos.x + best.vel.x * bd / 900 - s.x, y: best.pos.y + best.vel.y * bd / 900 - s.y, z: best.pos.z + best.vel.z * bd / 900 - s.z } : { x: -s.x, y: 1500 - s.y, z: -s.z }; const gnd = Math.max(0, g.world.heightAt(s.x + s.vx * 5, s.z + s.vz * 5), g.world.heightAt(s.x + s.vx * 2.5, s.z + s.vz * 2.5)); if (s.y - gnd < 350) w.y = Math.hypot(w.x, w.z) * .6; g.camYaw = Math.atan2(w.x, w.z); g.camPitch = Math.atan2(w.y, Math.hypot(w.x, w.z)); c.pitch = c.roll = c.yaw = 0; c.throttleAxis = 1; c.ab = true; const f = { x: 2 * (s.q.x * s.q.z + s.q.w * s.q.y), y: 2 * (s.q.y * s.q.z - s.q.w * s.q.x), z: 1 - 2 * (s.q.x ** 2 + s.q.y ** 2) }; ang = Math.acos(Math.min(1, (f.x * w.x + f.y * w.y + f.z * w.z) / Math.hypot(w.x, w.y, w.z))); c.fire = bd < 1000 && ang < .04; const sel = g.weapons[g.ws]; c.fire2 = sel?.kind === 'missile' && (g.me?.lk?.[1] ?? 0) >= 1 && g.t - last > 3; if (c.fire2) last = g.t; }
    else {
      { const n = { x: 2 * (s.q.x * s.q.z + s.q.w * s.q.y), y: 2 * (s.q.y * s.q.z - s.q.w * s.q.x), z: 1 - 2 * (s.q.x ** 2 + s.q.y ** 2) }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); g.camYaw += wrap(Math.atan2(n.x, n.z) - g.camYaw) * .12; g.camPitch += (Math.asin(Math.max(-1, Math.min(1, n.y))) * .9 - g.camPitch) * .12; }
      const eps = v => Math.abs(v) < .001 ? .001 : v; c.pitch = eps(e.inp.pitch); c.roll = eps(e.inp.roll); c.yaw = eps(e.inp.yaw); c.throttleAxis = e.inp.throttle > .9 ? 1 : -1; c.ab = e.inp.ab; c.brake = e.inp.brake;
      const gb = H.gunBits(g.weapons), st = H.brain.trig & ~gb; c.fire = !!(H.brain.trig & gb); c.fire2 = false; if (st) { for (let i = 0; i < 16; i++) if (st & 1 << i && (g.me?.am?.[i] ?? 0) > 0) { g.ws = i; c.fire2 = true; break; } }
      const t = M.ents.get(H.brain.target); if (t) { const x = t.s.x - s.x, y = t.s.y - s.y, z = t.s.z - s.z; bd = Math.hypot(x, y, z); best = g.remotes.get(t.id) ?? best; const f = { x: 2 * (s.q.x * s.q.z + s.q.w * s.q.y), y: 2 * (s.q.y * s.q.z - s.q.w * s.q.x), z: 1 - 2 * (s.q.x ** 2 + s.q.y ** 2) }; ang = Math.acos(Math.min(1, (f.x * x + f.y * y + f.z * z) / bd)); }
    }
  }
  await H.frame();
  if (shots === '1') {
    if (want.has('fight') && best && bd < 420 && ang < .12 && c.fire) { want.delete('fight'); await snap('fight'); }
    if (want.has('hit') && H.lastHit && g.t - H.lastHit < .1 && bd < 260) { want.delete('hit'); await snap('hit'); }
    if (want.has('bomb') && H.match.ents.get(g.myEnt)?.wpn.some(w => w.slot.kind === 'bomb' && w.ammo < w.slot.count - 1)) { want.delete('bomb'); await snap('bomb'); }
    if (want.has('hurt') && g.remotes.get(g.myEnt)?.hp < .5 && g.alive) { want.delete('hurt'); await snap('hurt'); }
    if (want.has('smoke') && best && best.hp < .4 && bd < 300 && ang < .3) { want.delete('smoke'); await snap('smoke'); }
  }
  if (best && shots === '1' && want.has('gunner') && (ev.gnr ?? 0) > 6 && bd < 400 && G().t - (H.lg ?? 0) < .3) { want.delete('gunner'); await snap('gunner'); }
  if (k % 900 === 899) say(g.t.toFixed(0) + 's', 'v', Math.round(s.speed * 3.6), 'y', Math.round(s.y), 'hp', g.remotes.get(g.myEnt)?.hp.toFixed(2), 'near', Math.round(bd), 'hits', ev.mine ?? 0, 'took', ev.me ?? 0, 'am', JSON.stringify(g.me?.am), 'wall', ((performance.now() - t0) / 1000).toFixed(0));
}
if (ended) { await H.run(2); say('results:', doc.querySelector('#ui')?.textContent.replace(/\s+/g, ' ').slice(0, 300)); }
const p = G()?.players?.find(p => p.id === G().pid); say('done', look, 't', G()?.t.toFixed(0), 'K/D', p?.k ?? p?.kills, p?.d ?? p?.deaths, 'top', Math.round(maxv * 3.6), JSON.stringify(ev));
say('errors', H.errors.length, H.errors.slice(0, 4).join('\n')); say('warns', [...new Set(H.warns)].slice(0, 6).join(' | ').slice(0, 600));
process.exit(0);
