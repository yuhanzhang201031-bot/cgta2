// AI pilots for the offline-only aircraft that do not fight like a missile jet: propeller fighters (gun attacks with a
// proper lead, breaks into an attacker), attack aircraft and bombers (a bombing run at the other airfield, then home).
// The J-10A, Tejas and F-35C use the ordinary jet pilot in ai.ts.
import { Vector3 } from 'three';
import type { Ent } from './entity';
import type { Match } from './match';
import { duelInfo, gunBits, type DuelInfo } from './duelair';
import { airfieldAim, onAirfieldBox, predictFall } from './bombfall';
import { clamp } from './noise';
import { airAutopilot, forwardOf, pitchForLoad, sustainedLoad, upOf } from './physics';
import { isAir, type Slot } from './vehicles';

interface Mind { mode: 'hunt' | 'break'; t: number; cd: number; side: number; off: [number, number] | null; run: boolean; home: number; warned: boolean; look: number; foe: number; phase: number; up: boolean }
interface Brain { trig: number; ws: number; t: number; target: number; aimErr: Vector3; fireCd: number[]; duel?: Mind }
const V = () => new Vector3();
const vmaxOf = (e: Ent) => e.def.maxSpeed, def = (e: Ent) => e.def;

/** True when this pilot flew the aircraft this tick. */
export function duelPilot(m: Match, e: Ent, brain: unknown, dt: number, skill: number): boolean {
  const i = duelInfo(e.def.id); if (!i || (!i.prop && i.role === 'fighter')) return false;
  const b = brain as Brain, d = (b.duel ??= { mode: 'hunt', t: 0, cd: 0, side: e.id % 2 ? 1 : -1, off: null, run: false, home: 0, warned: false, look: 0, foe: -1, phase: m.rnd() * 6.28, up: false });
  const s = e.s, inp = e.inp, st = e.def.stall ?? 35, fwd = forwardOf(s.q, V());
  inp.throttle = 1; inp.ab = s.speed < vmaxOf(e) * .92; inp.brake = false; inp.yaw = inp.steer = 0;
  inp.ax = s.x + fwd.x * 1500; inp.ay = s.y + fwd.y * 1500; inp.az = s.z + fwd.z * 1500;
  const agl = s.y - Math.max(0, m.w.heightAt(s.x, s.z));
  if (s.onGround) { inp.pitch = s.speed > Math.min(st * 1.4, 88) ? .45 : 0; inp.roll = 0; inp.ab = true; d.up = true; return true; }
  if (s.gear && agl > 12) s.gear = false;
  if (d.up) {
    // after take-off: gather speed close to the ground and take the lowest way out (a propeller fighter cannot climb
    // over a ridge at the end of the runway the way a jet does)
    const rise = (a: number) => {
      const x = Math.sin(a), z = Math.cos(a); let w = -1;
      for (let k = 250; k <= 3000; k += 250) { const px = s.x + x * k, pz = s.z + z * k; w = Math.max(w, m.w.inBounds(px, pz, 250) ? (Math.max(0, m.w.heightAt(px, pz), m.w.buildingTopNear(px, pz, 30)) + 70 - s.y) / k : .5); }
      return w;
    };
    if (d.look <= 0) { d.look = .6; const now = Math.atan2(fwd.x, fwd.z); let best = 9; for (let k = -10; k <= 10; k++) { const a = now + k * .28, c = Math.max(.02, rise(a)) + Math.abs(k) * .006; if (c < best) { best = c; d.phase = a; } } }
    const hill = rise(d.phase), dir = new Vector3(Math.sin(d.phase), 0, Math.cos(d.phase));
    dir.y = clamp(Math.min(.02 + (s.speed / st - 1.3) * .24, Math.max(.07, hill * 1.25)), agl < 25 ? .05 : .02, .26);
    if (agl < 20) dir.set(fwd.x, dir.y, fwd.z);
    { const n = Math.max(1.2, Math.min(def(e).gmax ?? 7, (s.speed / st) ** 2 * .85)), lat = Math.abs(dir.x * -fwd.z + dir.z * fwd.x); if (lat > .5) { dir.x += fwd.x * .9; dir.z += fwd.z * .9; } dir.y += Math.min(.6, 1 / Math.sqrt(n * n - 1)) * Math.min(lat, .5); }
    const c = airAutopilot(s, dir.normalize()); inp.pitch = c.pitch; inp.roll = c.roll; inp.yaw = c.yaw; inp.ab = true;
    if (agl > 160 && s.speed > st * 1.9 && hill < .08 || agl > 700) d.up = false;
    return true;
  }
  d.t += dt; d.cd -= dt; d.look -= dt;
  const bombs = e.wpn.some(w => w.slot.kind === 'bomb' && w.ammo > 0);
  if (i.role !== 'fighter' && (bombs || d.run || d.home > 0) && m.strikeOn) raid(m, e, b, d, i, dt, skill, fwd);
  else if (i.role === 'bomber') fly(m, e, orbit(m, e, d, 1700), { gentle: true });
  else hunt(m, e, b, d, i, skill, fwd);
  return true;
}

// ---------------------------------------------------------------- bombing
function raid(m: Match, e: Ent, b: Brain, d: Mind, i: DuelInfo, dt: number, skill: number, fwd: Vector3) {
  const s = e.s, af = m.w.airfields.find(a => a.team !== e.team), own = m.w.airfields.find(a => a.team === e.team);
  if (!af) { fly(m, e, orbit(m, e, d, i.raidAlt), { gentle: true }); return; }
  if (d.home > 0 || !e.wpn.some(w => w.slot.kind === 'bomb' && w.ammo > 0)) {
    // bombs gone: straight home (a fast jet bomber simply leaves the map), then the pilot takes another aircraft
    if (!d.home) { d.home = m.t + (i.prop ? 75 : 40); if (e.striker) { e.striker = false; m.strikeNext[e.team] = m.t + 90 + m.rnd() * 50; } }
    const hx = own ? own.x : 0, hz = own ? own.z : 0, near = Math.hypot(hx - s.x, hz - s.z) < 1600;
    if ((near && m.t > d.home - 60) || m.t > d.home || (!i.prop && !m.w.inBounds(s.x, s.z, 300))) { const p = m.players.get(e.owner); m.despawn(e); if (p) p.respawnAt = m.t + 3 + m.rnd() * 4; return; }
    const dir = i.prop ? new Vector3(hx - s.x, 0, hz - s.z).normalize() : new Vector3(fwd.x, 0, fwd.z).normalize();
    dir.y = clamp((i.raidAlt - s.y) / 1500, -.15, .15); fly(m, e, dir, { gentle: true, leave: !i.prop }); return;
  }
  const [ax, az] = airfieldAim(af), gy = Math.max(0, m.w.heightAt(ax, az)), dh = Math.hypot(ax - s.x, az - s.z);
  if (!d.off) { const k = (1 - skill) * (i.prop ? 260 : 420); d.off = [(m.rnd() - .5) * 2 * k, (m.rnd() - .5) * 2 * k]; }
  const [ox, oz] = d.off, dir = new Vector3(ax + ox - s.x, 0, az + oz - s.z).normalize();
  dir.y = clamp((gy + i.raidAlt - s.y) / 1400, -.25, .3);
  // over the target the run is flown level and straight
  if (d.run) dir.set(fwd.x, 0, fwd.z).normalize();
  const bays = e.wpn.reduce((a, w, k) => (w.slot.kind === 'bomb' && w.ammo > 0 ? [...a, k] : a), [] as number[]);
  b.ws = bays[0]!; e.inp.ax = ax; e.inp.ay = gy; e.inp.az = az;
  if (dh < 9000 && Math.abs(s.vy) < s.speed * .3) {
    const f = predictFall((x, z) => m.w.heightAt(x, z), s.x, s.y, s.z, s.vx, s.vy, s.vz);
    const hit = f.hit && onAirfieldBox(af, f.x - ox, f.z - oz, d.run ? 60 : -20);
    if (hit) { d.run = true; for (const k of bays) b.trig |= 1 << k; }
    else if (d.run) { d.home = m.t + (i.prop ? 75 : 40); d.run = false; if (e.striker) { e.striker = false; m.strikeNext[e.team] = m.t + 90 + m.rnd() * 50; } }
  }
  if (!d.warned && dh < (i.prop ? 6000 : 10000)) { d.warned = true; m.event({ k: 'raid', team: af.team, e: e.id }); }
  if (!i.prop) { e.inp.throttle = 1; e.inp.ab = false; }
  fly(m, e, dir, { gentle: true });
}

// ---------------------------------------------------------------- fighting
function hunt(m: Match, e: Ent, b: Brain, d: Mind, i: DuelInfo, skill: number, fwd: Vector3) {
  const s = e.s, st = e.def.stall ?? 35, pos = e.pos(), vmax = vmaxOf(e), R = m.radar;
  if (R && b.target >= 0 && R.pilots.arrived(e, b.target)) b.target = -1;
  if (d.look <= 0) {
    d.look = .8; let best = 1e9, id = -1; d.foe = -1; let near = 650;
    // with the radar rules on, only what this crew has seen
    for (const t of R ? R.pilots.enemies(e, () => true, 9000).map((q) => q.t) : m.ents.values()) {
      if (!t.alive || t.team === e.team || !(isAir(t.def.cls) || t.kind === 'drone')) continue;
      const r = t.pos().sub(pos), dist = r.length(); if (dist > 9000) continue;
      const off = Math.acos(clamp(r.dot(fwd) / Math.max(1, dist), -1, 1)), bomber = t.striker || (duelInfo(t.def.id)?.role ?? 'fighter') === 'bomber';
      const score = dist * (1 + off * .35) - (bomber ? 1400 : 0) - (t.id === b.target ? 500 : 0) + (m.t < t.protectUntil ? 800 : 0);
      if (score < best) { best = score; id = t.id; }
      // someone behind me with the nose on me
      if (dist < near && off > 1.5 && !bomber) { const tf = forwardOf(t.s.q, V()); if (-tf.dot(r) / dist > .93) { near = dist; d.foe = t.id; } }
    }
    b.target = id;
  }
  const at = (id: number) => (R ? R.pilots.picture(e, id) : m.ents.get(id)), tgt = at(b.target), foe = at(d.foe);
  // which zone to fly for in a capture battle, else a patrol round the middle
  if (!tgt?.alive) { e.lockTarget = -1; d.mode = 'hunt'; fly(m, e, patrol(m, e, d), {}); return; }
  const g = e.wpn.find(w => w.slot.kind === 'gun' && !w.slot.auto)?.slot as Extract<Slot, { kind: 'gun' }> | undefined;
  const rel = tgt.pos().sub(pos), dist = rel.length(), off = Math.acos(clamp(rel.dot(fwd) / Math.max(1, dist), -1, 1));
  const rv = tgt.vel(V()).sub(e.vel(V())), closing = -rv.dot(rel) / Math.max(1, dist);
  // where the nose has to point: target motion relative to mine over the round's flight, plus its drop
  const lead = V(); { const v = (g?.shell.vel ?? 750) * .93; let tt = dist / v; for (let k = 0; k < 3; k++) { lead.copy(rel).addScaledVector(rv, tt); lead.y += 4.9 * tt * tt; tt = lead.length() / v; } }
  const agl = s.y - Math.max(0, m.w.heightAt(s.x, s.z));
  if (d.mode === 'break' && d.t > 2.6) { d.mode = 'hunt'; d.t = 0; d.cd = 2.5; }
  if (d.mode === 'hunt' && d.cd <= 0) {
    if (foe?.alive && off > .25 && m.rnd() < .25 + skill * .7) { d.mode = 'break'; d.t = 0; d.side = -d.side; }
  }
  let dir: Vector3, hard = false;
  if (d.mode === 'break' && foe?.alive) {
    // turn hard into the attacker, a little nose-low when there is height to spend
    dir = foe.pos().sub(pos).normalize(); dir.y = agl > 900 ? -.18 : .1; hard = true;
    if (Math.hypot(dir.x, dir.z) < .2) dir.set(-fwd.z * d.side, dir.y, fwd.x * d.side);
  } else {
    const wob = (1 - skill) * .055;
    dir = lead.clone().normalize().addScaledVector(b.aimErr, wob);
    if (dist > 1200) { dir.copy(rel).addScaledVector(rv, clamp(dist / Math.max(60, closing + s.speed * .5), 0, 4)).normalize(); if (i.style === 'energy' && s.y < tgt.s.y + 250) dir.y += .1; }
    hard = off < 1 && dist < 700;
    if (dist < 420 && closing > 32 && off < .5) { e.inp.throttle = .35; e.inp.ab = false; e.inp.brake = closing > 75; }
    // about to run into it: pull up past
    if (dist < 70 + closing * .5 && off < .5) { const up = upOf(s.q, V()); dir.addScaledVector(up, .7).normalize(); hard = true; }
  }
  // guns: all of them together, only when the rounds would pass close by
  e.lockTarget = tgt.id; const range = 320 + skill * 380, tol = Math.max(.014, (tgt.def.size * .42) / Math.max(60, dist)) * (1.45 - skill * .4);
  const miss = Math.acos(clamp(lead.clone().normalize().dot(fwd), -1, 1));
  if (g && dist < range && miss < tol && m.t >= tgt.protectUntil && (!R || R.pilots.fresh(e, tgt.id))) b.trig |= gunBits(e.wpn.map(w => w.slot));
  // rockets at close range at anything big
  const rk = e.wpn.findIndex(w => w.slot.kind === 'missile' && w.ammo > 0);
  if (rk > 0 && (!R || R.pilots.fresh(e, tgt.id)) && tgt.def.size > 14 && dist < 450 && miss < .03 && b.fireCd[rk]! <= 0) { b.ws = rk; b.trig |= 1 << rk; b.fireCd[rk] = 2; }
  fly(m, e, dir, { hard });
}

function patrol(m: Match, e: Ent, d: Mind): Vector3 {
  const s = e.s, open = m.caps.filter(c => c.kind === 'land' && (c.owner !== e.team || c.contested));
  if (open.length) {
    const c = open.reduce((a, x) => (Math.hypot(x.x - s.x, x.z - s.z) * (1 + ((e.id + x.id.charCodeAt(0)) % 3) * .2) < Math.hypot(a.x - s.x, a.z - s.z) ? x : a));
    const dir = new Vector3(c.x - s.x, 0, c.z - s.z).normalize(); dir.y = clamp((Math.max(0, m.w.heightAt(c.x, c.z)) + 320 - s.y) / 900, -.3, .3); return dir;
  }
  return orbit(m, e, d, 1500);
}
/** A wide circle round the middle of the map at this height. */
function orbit(m: Match, e: Ent, d: Mind, alt: number): Vector3 {
  const s = e.s, R = Math.min(1800, m.w.half * .35), a = Math.atan2(s.x, s.z) + .7 * d.side, x = Math.sin(a) * R, z = Math.cos(a) * R;
  const dir = new Vector3(x - s.x, 0, z - s.z).normalize(); dir.y = clamp((Math.max(0, m.w.heightAt(s.x, s.z)) * .5 + alt - s.y) / 1200, -.25, .2); return dir;
}

// ---------------------------------------------------------------- flying
/** Fly toward a direction without hitting the ground, leaving the map or running out of speed. */
function fly(m: Match, e: Ent, want: Vector3, o: { hard?: boolean; gentle?: boolean; leave?: boolean }) {
  const s = e.s, def = e.def, st = def.stall ?? 35, inp = e.inp, fwd = forwardOf(s.q, V()), dir = want.clone().normalize();
  const ground = (x: number, z: number) => Math.max(0, m.w.heightAt(x, z), m.w.buildingTopNear(x, z, 40)), here = ground(s.x, s.z), agl = s.y - here;
  const g = def.gmax ?? 7, nAv = Math.min(g, Math.max(1.05, (s.speed / st) ** 2 * .85)), rTurn = Math.max(s.speed ** 2 / (9.81 * Math.sqrt(Math.max(.1, nAv * nAv - 1))), s.speed / (def.pitchRate ?? .5));
  const fh = Math.hypot(fwd.x, fwd.z) || 1, fx = fwd.x / fh, fz = fwd.z / fh;
  // map edge: turn back with room for this aircraft's own circle
  let edge = false;
  if (!o.leave) { const k = rTurn * 1.25 + 250; edge = !m.w.inBounds(s.x, s.z, 500) || !m.w.inBounds(s.x + fx * k, s.z + fz * k, 0); if (edge) dir.set(-s.x, 0, -s.z).normalize(); }
  // a goal behind becomes a level turn toward it, unless there is height for a loop
  const dh = Math.hypot(dir.x, dir.z);
  if ((agl < 1500 || o.gentle || edge) && dh > .05 && (dir.x * fx + dir.z * fz) / dh < .2) {
    let side = Math.sign(dir.x * fz - dir.z * fx) || (e.id % 2 ? 1 : -1);
    const reach = (k: number) => Math.max(Math.abs(s.x + fz * k * rTurn), Math.abs(s.z - fx * k * rTurn)) + rTurn;
    if (!o.leave && reach(side) > m.w.half - 200 && reach(-side) < reach(side)) side = -side;
    const y = dir.y; dir.set(fz * side + fx * .15, agl > 900 ? clamp(y, -.25, .4) : clamp(y, .03, .4), -fx * side + fz * .15);
  }
  // too slow to climb: lower the nose
  if (s.speed < st * 1.7 && fwd.y > .12 && agl > 120) dir.set(fwd.x, -.12, fwd.z);
  // ground and buildings along the next seconds of flight
  let ahead = here; const look = clamp(3 + s.speed / (nAv * 9.81) * .8, 3.5, 9);
  for (let k = .5; k <= look; k += .5) ahead = Math.max(ahead, ground(clamp(s.x + s.vx * k, -m.w.half, m.w.half), clamp(s.z + s.vz * k, -m.w.half, m.w.half)));
  const pull = s.y + s.vy * (look * .55) < ahead + 90 + s.speed * .35;
  if (pull) dir.y = Math.max(dir.y, 1.1); else if (agl < 110) dir.y = Math.max(dir.y, .25);
  // lift a banked wing no longer gives
  if (Math.hypot(fwd.x, fwd.z) > .5) { const L = dir.length() || 1, lat = Math.abs((dir.x * -fz + dir.z * fx)) / L; dir.y += Math.min(1.4, 1 / Math.sqrt(Math.max(.2, nAv * nAv - 1))) * lat * L; }
  dir.normalize();
  const c = airAutopilot(s, dir), up = upOf(s.q, V());
  inp.pitch = c.pitch; inp.roll = c.roll; inp.yaw = c.yaw;
  // do not haul the speed off in a turn unless a shot, the ground or an attacker calls for it
  if (!o.hard && !pull && !edge && up.y > -.3 && Math.abs(fwd.y) < .4 && s.speed < st * Math.sqrt(g + 1)) {
    const mods = e.physMods(), n = sustainedLoad(def, s, mods.engine);
    inp.pitch = Math.min(inp.pitch, Math.max(.14, pitchForLoad(def, s, s.speed < st * 2 ? 1 + (n - 1) * .7 : n * 1.1, mods.control)));
  }
  if (s.speed < st * 1.25) { inp.pitch = Math.min(inp.pitch, agl > 200 ? (s.speed / st - 1.12) * 3 : .15); inp.throttle = 1; inp.ab = true; inp.brake = false; }
  // upside down or on a wing tip near the ground: wings level first
  if ((up.y < 0 ? fwd.y < .1 : up.y < .3 && fwd.y < -.3) && agl < 500 + Math.max(0, -s.vy) * 5) {
    const bank = Math.atan2(-new Vector3(-1, 0, 0).applyQuaternion(s.q).y, up.y);
    inp.roll = clamp(-bank * 2.2, -1, 1); inp.yaw = 0; inp.pitch = up.y > 0 ? .5 : 0;
  }
}
