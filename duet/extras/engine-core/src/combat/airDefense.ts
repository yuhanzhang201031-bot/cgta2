// Ship air defence (ported from V165 match.ts): threat list by priority, automatic and manual engagement per mount,
// CIWS guns with heat and magazines, point-defence and area SAMs with guidance channels, laser mounts.
import { clamp, vnorm, vrot, vset, wrapAngle, type Vec3 } from '../core/math.ts';
import type { AdMount, AdSystem, ShellSpec, SlotOf } from '../content/schema.ts';
import type { Entity, MountRT, WeaponRT } from '../sim/entity.ts';
import type { Missile, SimState } from '../sim/state.ts';
import { damageRaw } from '../sim/lifecycle.ts';
import { segPointDist2 } from './damage.ts';
import { blocked, losBlocked, spawnProjectile } from './weapons.ts';

const CIWS_SETTLE = 0.7;
const SAM_CHANNELS = 3;
const r1 = (v: number) => Math.round(v * 10) / 10;

interface Threat { kind: 'msl' | 'ent'; id: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; score: number; m?: Missile; e?: Entity; taken: number }

function threatsFor(s: SimState, e: Entity): Threat[] {
  const out: Threat[] = [], pri = e.adPri, P = e.body.p;
  for (const m of s.miss) {
    if (m.team === e.team || m.hp <= 0 || m.spec.guidance === 'torp') continue;
    if (m.spec.targets === 'air' && m.target !== e.id) continue;
    const dx = m.x - P.x, dy = m.y - P.y, dz = m.z - P.z, d = Math.hypot(dx, dy, dz);
    if (d > 11000) continue;
    if (d > 5000 && m.spec.guidance === 'ashm' && m.y - Math.max(0, s.terrain.heightAt(m.x, m.z)) < 45) continue;
    const closing = -(dx * m.dx + dy * m.dy + dz * m.dz) / Math.max(1, d);
    const score = 120 + (m.target === e.id ? 60 : 0) + closing * 30 - d / 120 + (pri === 1 ? 200 : pri === 2 ? -120 : 0);
    out.push({ kind: 'msl', id: m.id, x: m.x, y: m.y, z: m.z, vx: m.dx * m.speed, vy: m.dy * m.speed, vz: m.dz * m.speed, score, m, taken: 0 });
  }
  for (const t of s.list) {
    if (!t.alive || t.team === e.team || !(t.isAir || t.kind === 'drone')) continue;
    const T = t.body.p, d = Math.hypot(T.x - P.x, T.y - P.y, T.z - P.z);
    if (d > 11000) continue;
    out.push({ kind: 'ent', id: t.id, x: T.x, y: T.y, z: T.z, vx: t.body.v.x, vy: t.body.v.y, vz: t.body.v.z, score: 70 - d / 160 + (pri === 2 ? 200 : 0), e: t, taken: 0 });
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}

const _aim: Vec3 = { x: 0, y: 0, z: 0 };
export function autoDefense(s: SimState, e: Entity, dt: number) {
  e.adFire.length = 0;
  if (!e.isNaval) return;
  let inbound = 0;
  for (const m of s.miss) if (m.target === e.id && m.team !== e.team && s.content.penAids(m.spec) && Math.hypot(m.x - e.body.p.x, m.z - e.body.p.z) < 6000) inbound++;
  e.adSat = Math.max(0.7, 1 / (1 + 0.07 * Math.max(0, inbound - 1)));
  let threats: Threat[] | null = null;
  const p = s.players.get(e.owner), human = !!p && !p.bot;
  e.wpn.forEach((w, i) => {
    if (w.slot.kind !== 'ad') return;
    const slot = w.slot, sys = s.content.pack.adSystems[slot.sys];
    for (const mr of w.mt) {
      mr.firing = false;
      mr.heat = Math.max(0, mr.heat - (sys.coolRate ?? 0.1) * dt);
      if (mr.over && mr.heat < 0.35) mr.over = false;
      if (sys.type === 'laser') mr.power = Math.min(1, mr.power + (sys.recharge ?? 0.05) * dt);
      if (mr.reloadUntil && s.t >= mr.reloadUntil) { mr.reloadUntil = 0; mr.mag = Math.min(sys.mag ?? 0, Math.floor(w.ammo / Math.max(1, w.mt.length))); }
    }
    const manual = human && w.held;
    const auto = !manual && (e.adAuto || !human) && s.phase !== 'warmup';
    if (!manual && !auto) { for (const mr of w.mt) mr.tgt = -1; return; }
    threats ??= threatsFor(s, e);
    let manualTgt: Threat | null = null, aimDir: Vec3 | null = null;
    if (manual) {
      aimDir = vnorm(_aim, vset(_aim, e.ctl.ax - e.body.p.x, e.ctl.ay - (e.body.p.y + 15), e.ctl.az - e.body.p.z));
      manualTgt = manualThreat(e, threats, aimDir, sys.range);
      if (!manualTgt && sys.type === 'missile') blocked(s, e, i, 'notgt');
    }
    slot.mounts.forEach((mt, k) => runMount(s, e, w, i, sys, mt, w.mt[k], k, dt, manual ? (manualTgt ? [manualTgt] : []) : threats!, manual, aimDir));
  });
}

function manualThreat(e: Entity, threats: Threat[], dir: Vec3, range: number): Threat | null {
  const lk = threats.find((t) => t.kind === 'ent' && t.id === e.lock.target);
  if (lk) return lk;
  let best: Threat | null = null, bestA = 0.14;
  const P = e.body.p;
  for (const t of threats) {
    const dx = t.x - P.x, dy = t.y - (P.y + 15), dz = t.z - P.z, d = Math.hypot(dx, dy, dz);
    if (d > range * 1.05) continue;
    const a = Math.acos(clamp((dx * dir.x + dy * dir.y + dz * dir.z) / Math.max(1, d), -1, 1));
    if (a < bestA) { bestA = a; best = t; }
  }
  return best;
}

const _P: Vec3 = { x: 0, y: 0, z: 0 }, _dir: Vec3 = { x: 0, y: 0, z: 0 }, _o: Vec3 = { x: 0, y: 0, z: 0 };
function runMount(s: SimState, e: Entity, w: WeaponRT, si: number, sys: AdSystem, mt: AdMount, mr: MountRT, k: number, dt: number, threats: Threat[], manual: boolean, aimDir: Vec3 | null) {
  const b = e.body;
  const P = vrot(_P, vset(_P, mt.x, mt.y, mt.z), b.q); P.x += b.p.x; P.y += b.p.y; P.z += b.p.z;
  const inArc = (x: number, z: number) => Math.abs(wrapAngle(Math.atan2(x - P.x, z - P.z) - b.yaw - mt.facing)) <= mt.arc;
  let tgt: Threat | null = null;
  for (const t of threats) {
    const d = Math.hypot(t.x - P.x, t.y - P.y, t.z - P.z);
    if (d > sys.range || d < sys.minRange || !inArc(t.x, t.z)) continue;
    if (sys.type === 'missile') {
      const chasing = s.miss.filter((m) => m.shooter === e.id && (t.kind === 'msl' ? m.tm === t.id : m.target === t.id)).length;
      if (chasing >= (t.kind === 'msl' ? 1 : 2)) continue;
      if (t.kind === 'msl' && s.miss.filter((m) => m.shooter === e.id && m.tm >= 0 && m.spec === sys.missile).length >= SAM_CHANNELS * w.mt.length) break;
    }
    if (losBlocked(s, P.x, P.y, P.z, t.x, t.y, t.z, false)) continue;
    const eff = t.score - t.taken * 25 - (mr.tgt === (t.kind === 'msl' ? -1000 - t.id : t.id) ? -15 : 0);
    if (!tgt || eff > tgt.score - tgt.taken * 25) tgt = t;
  }
  let tx: number, ty: number, tz: number;
  if (tgt) {
    tgt.taken++; tx = tgt.x; ty = tgt.y; tz = tgt.z;
    const id = tgt.kind === 'msl' ? -1000 - tgt.id : tgt.id;
    if (mr.tgt !== id) mr.dwell = 0;
    mr.tgt = id;
  } else if (manual && aimDir && sys.type !== 'missile') {
    tx = P.x + aimDir.x * sys.range; ty = P.y + aimDir.y * sys.range; tz = P.z + aimDir.z * sys.range;
    if (!inArc(tx, tz)) { blocked(s, e, si, 'arc'); return; }
    mr.tgt = -1;
  } else { mr.tgt = -1; mr.dwell = 0; return; }
  const want = wrapAngle(Math.atan2(tx - P.x, tz - P.z) - b.yaw);
  const tr = sys.track * dt * ((e.mods.radar ?? 1) <= 0 ? 0.5 : 1);
  mr.yaw = wrapAngle(mr.yaw + clamp(wrapAngle(want - mr.yaw), -tr, tr));
  if (Math.abs(wrapAngle(want - mr.yaw)) > (sys.type === 'missile' ? 0.35 : 0.07)) return;
  const d = Math.hypot(tx - P.x, ty - P.y, tz - P.z);
  if (sys.type === 'gun') {
    if (mr.over) { if (manual) blocked(s, e, si, 'heat'); return; }
    if (mr.mag <= 0 || w.ammo <= 0) {
      if (!mr.reloadUntil && w.ammo > 0) mr.reloadUntil = s.t + (sys.magReload ?? 20);
      if (manual) blocked(s, e, si, w.ammo > 0 ? 'reload' : 'ammo');
      return;
    }
    const rounds = Math.min(mr.mag, (sys.rof ?? 50) * dt);
    mr.mag -= rounds; w.ammo -= rounds;
    mr.heat += (sys.heatRate ?? 0.1) * dt;
    if (mr.heat >= 1) { mr.heat = 1; mr.over = true; }
    mr.firing = true; mr.tx = tx; mr.ty = ty; mr.tz = tz;
    e.adFire.push(si, k, r1(tx), r1(ty), r1(tz));
    if (!tgt) {
      mr.nextShot -= dt;
      if (mr.nextShot <= 0) {
        mr.nextShot = 0.06;
        const dir = vnorm(_dir, vset(_dir, tx - P.x, ty - P.y, tz - P.z));
        const shell: ShellSpec = { id: 'ad' + sys.id, name: sys.name, type: 'HEI', vel: 1100, pen: 20, dmg: (sys.dmg ?? 1) * 2.2, radius: 1.5, drag: 0.001, tracer: sys.tracer };
        spawnProjectile(s, e, vset(_o, P.x + dir.x * 3, P.y + dir.y * 3, P.z + dir.z * 3), dir, shell, 0.006, null, false, (sys.rof ?? 50) * 0.06 * 0.25);
      }
      return;
    }
    const rangeF = clamp(1.15 - d / sys.range, 0.15, 1);
    const spd = Math.hypot(tgt.vx, tgt.vy, tgt.vz);
    const pHit = sys.accuracy * rangeF * (tgt.kind === 'msl' ? clamp(1.25 - spd / 1400, 0.45, 1) : clamp(1.4 - spd / 320, 0.3, 1) * sys.vsAir);
    const ta = tgt.m ? s.content.penAids(tgt.m.spec) : null;
    mr.dwell += dt;
    const settle = clamp(mr.dwell / CIWS_SETTLE, 0.25, 1);
    const dmg = rounds * (sys.dmg ?? 1) * pHit * settle * (ta ? (1 - 0.25 * (tgt.m!.ev ?? 0)) * (1 - 0.4 * ta.ecm) : 1);
    if (tgt.m) { tgt.m.hp -= dmg; if (tgt.m.hp <= 0 && tgt.m.hp + dmg > 0) s.emit({ k: 'intercept', m: tgt.m.id, by: e.id, how: 'gun', w: si }); }
    else if (tgt.e && s.t >= tgt.e.protectUntil) damageRaw(s, tgt.e, dmg * 0.55, e.id, 'flak');
  } else if (sys.type === 'missile') {
    if (!tgt || s.t < mr.nextShot) return;
    if (mr.mag <= 0 || w.ammo <= 0) { if (manual) blocked(s, e, si, 'ammo'); return; }
    const spec = sys.missile!, vls = sys.track > 50;
    const dir = vls ? vset(_dir, 0, 1, 0) : vnorm(_dir, vset(_dir, tx - P.x, ty - P.y + d * 0.15, tz - P.z));
    const m: Missile = { id: s.nextId++, spec, shooter: e.id, team: e.team, x: P.x, y: P.y + 1.5, z: P.z, dx: dir.x, dy: dir.y, dz: dir.z, speed: 80, target: tgt.kind === 'ent' ? tgt.id : -1, age: 0, hp: spec.size * 20, px: tx, py: ty, pz: tz, lost: false, decoyed: false, phase: vls ? 1 : 0, tm: tgt.kind === 'msl' ? tgt.id : -1, run: 0 };
    s.miss.push(m);
    s.emit({ k: 'launch', m: m.id, e: e.id, spec: spec.id, g: 'sam', target: m.target, ad: true });
    if (tgt.e) tgt.e.warn.mws = Math.max(tgt.e.warn.mws, 2);
    mr.mag--; w.ammo--;
    mr.nextShot = s.t + (sys.gap ?? 0.8);
    mr.firing = true;
  } else {
    if (mr.over || mr.power < 0.03) { if (manual) blocked(s, e, si, mr.over ? 'heat' : 'power'); return; }
    mr.heat += (sys.heatRate ?? 0.12) * dt; mr.power = Math.max(0, mr.power - (sys.drain ?? 0.1) * dt - (sys.recharge ?? 0.05) * dt);
    if (mr.heat >= 1) { mr.heat = 1; mr.over = true; blocked(s, e, si, 'heat'); }
    mr.firing = true; mr.tx = tx; mr.ty = ty; mr.tz = tz;
    e.adFire.push(si, k, r1(tx), r1(ty), r1(tz));
    if (!tgt) { mr.dwell = 0; return; }
    let eff = s.terrain.env.laserWeather;
    for (const sm of s.smokes) if (segPointDist2(P.x, P.y, P.z, tx, ty, tz, sm.x, sm.y, sm.z) < sm.r * sm.r) eff *= 0.15;
    const frac = d / sys.range;
    eff *= 1 - frac * frac * 0.65;
    mr.dwell += dt;
    const dmg = (sys.dps ?? 30) * eff * (1 + Math.min(1, mr.dwell / 2.5)) * dt;
    if (tgt.m) { const ld = dmg * 1.6 * (1 - 0.5 * (s.content.penAids(tgt.m.spec)?.ecm ?? 0)); tgt.m.hp -= ld; if (tgt.m.hp <= 0 && tgt.m.hp + ld > 0) s.emit({ k: 'intercept', m: tgt.m.id, by: e.id, how: 'laser', w: si }); }
    else if (tgt.e && s.t >= tgt.e.protectUntil) { tgt.e.warn.laser = Math.max(tgt.e.warn.laser, 0.6); damageRaw(s, tgt.e, dmg * (tgt.e.kind === 'drone' ? 2.5 : 1), e.id, 'laser'); }
  }
}
export type { SlotOf };
