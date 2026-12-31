// Guided munitions in flight (ported from V165 stepMissiles / stepTorpedo): motor and glide speed, guidance laws by
// seeker type, anti-ship terrain following, terminal sprint and weave, interceptor proximity fuses, impacts.
// New: missiles and bombs that strike a building damage it (structures.ts).
import { clamp, wrapAngle } from '../core/math.ts';
import type { Entity } from '../sim/entity.ts';
import type { Missile, SimState } from '../sim/state.ts';
import { kill, noteDamage, p3 } from '../sim/lifecycle.ts';
import { resolveImpact, segHitEnt } from './damage.ts';
import { splash } from './weapons.ts';
import { turretWorld } from './aiming.ts';
import { blastStructures } from '../world/structures.ts';

const _cand: Entity[] = [];
const _o = { x: 0, y: 0, z: 0 };

export function stepMissiles(s: SimState, dt: number) {
  const keep: Missile[] = [];
  const W = s.terrain;
  for (const m of s.miss) {
    m.age += dt;
    const sp = m.spec;
    if (sp.guidance === 'torp') { if (stepTorpedo(s, m, dt)) keep.push(m); continue; }
    if (m.hp <= 0) { s.emit({ k: 'explode', p: p3(m.x, m.y, m.z), size: 0, air: true, m: m.id }); continue; }
    const shooter = s.get(m.shooter);
    let tgt = m.lost ? undefined : s.get(m.target);
    if (tgt && !tgt.alive) tgt = undefined;
    let tmm: Missile | undefined;
    if (m.tm >= 0) { tmm = s.miss.find((x) => x.id === m.tm && x.hp > 0); if (!tmm) { m.tm = -1; m.lost = true; } }
    const aids = s.content.penAids(sp);
    const tdist = tgt && !tmm ? Math.hypot(tgt.body.p.x - m.x, tgt.body.p.y - m.y, tgt.body.p.z - m.z) : 1e9;
    if (aids && tgt && tdist < aids.sprintAt) m.sprint = true;
    if (m.sprint && aids) { const top = clamp(sp.speed * aids.sprint, sp.speed, 950); m.speed = Math.min(top, m.speed + 220 * dt); }
    else if (sp.guidance === 'gbu') m.speed = Math.max(60, m.speed + (-m.dy * 9.81 - m.speed * m.speed * 0.00002) * dt);
    else if (m.age < sp.motor) { if (m.speed < sp.speed) m.speed = Math.min(sp.speed, m.speed + sp.speed * 1.4 * dt); }
    else m.speed = Math.max(0, m.speed - (m.speed * 0.05 + m.dy * 9.81) * dt);
    let gx: number | null = null, gy = 0, gz = 0;
    if (sp.guidance === 'saclos') {
      if (shooter && shooter.alive && (shooter.mods.launcher ?? 1) > 0) {
        const o = turretWorld(shooter, _o);
        let dx = shooter.ctl.ax - o.x, dy = shooter.ctl.ay - o.y, dz = shooter.ctl.az - o.z;
        const l = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1); dx *= l; dy *= l; dz *= l;
        const along = Math.hypot(m.x - o.x, m.y - o.y, m.z - o.z) + 60;
        gx = o.x + dx * along; gy = o.y + dy * along; gz = o.z + dz * along;
      }
    } else if (tmm) {
      const dist = Math.hypot(tmm.x - m.x, tmm.y - m.y, tmm.z - m.z);
      const tgo = clamp(dist / Math.max(150, m.speed + tmm.speed), 0, 4);
      gx = tmm.x + tmm.dx * tmm.speed * tgo; gy = tmm.y + tmm.dy * tmm.speed * tgo; gz = tmm.z + tmm.dz * tmm.speed * tgo;
      if (m.phase === 1 && m.age < 0.8) { gx = m.x; gy = m.y + 200; gz = m.z; }
      const moved = tmm.upd === s.tick;
      const t0x = moved ? tmm.ox! : tmm.x, t0y = moved ? tmm.oy! : tmm.y, t0z = moved ? tmm.oz! : tmm.z;
      const tvx = moved ? (tmm.x - t0x) / dt : tmm.dx * tmm.speed, tvy = moved ? (tmm.y - t0y) / dt : tmm.dy * tmm.speed, tvz = moved ? (tmm.z - t0z) / dt : tmm.dz * tmm.speed;
      const rx = t0x - m.x, ry = t0y - m.y, rz = t0z - m.z;
      const vx = tvx - m.dx * m.speed, vy = tvy - m.dy * m.speed, vz = tvz - m.dz * m.speed;
      const vv = vx * vx + vy * vy + vz * vz;
      const tca = vv > 1e-6 ? clamp(-(rx * vx + ry * vy + rz * vz) / vv, 0, dt) : 0;
      if (Math.hypot(rx + vx * tca, ry + vy * tca, rz + vz * tca) < sp.radius * 1.1) {
        const ta = s.content.penAids(tmm.spec);
        const pk = ta ? 0.9 * (1 - 0.5 * (tmm.ev ?? 0)) * (1 - ta.ecm) * (shooter?.adSat ?? 1) : 1;
        if (s.rnd('ad').next() < pk) { tmm.hp = 0; s.emit({ k: 'intercept', m: tmm.id, by: m.shooter, how: 'missile' }); }
        else s.emit({ k: 'intercept', m: tmm.id, by: m.shooter, how: 'missile', miss: true });
        s.emit({ k: 'explode', p: p3(m.x, m.y, m.z), size: 0, air: true, m: m.id });
        continue;
      }
    } else if (tgt) {
      const tv = tgt.body.v, T = tgt.body.p;
      const dist = Math.hypot(T.x - m.x, T.y - m.y, T.z - m.z);
      const tgo = clamp(dist / Math.max(100, m.speed), 0, 6);
      gx = T.x + tv.x * tgo; gy = T.y + tv.y * tgo + (tgt.isAir ? 0 : 1.5); gz = T.z + tv.z * tgo;
      if (sp.guidance === 'ashm' && dist > 1500) {
        const la = m.speed, gh = Math.max(W.heightAt(m.x, m.z), W.heightAt(m.x + m.dx * la, m.z + m.dz * la), W.heightAt(m.x + m.dx * la * 2, m.z + m.dz * la * 2));
        const cruise = Math.max(aids?.skim ?? 10, gh + (aids?.skim ?? 10) + 4);
        const alt = m.y - cruise;
        if (alt > 30) { const hd = Math.hypot(gx - m.x, gz - m.z) || 1, ahead = Math.max(300, alt * 1.5); gx = m.x + ((gx - m.x) / hd) * ahead; gz = m.z + ((gz - m.z) / hd) * ahead; }
        gy = cruise;
      }
      if (sp.guidance === 'lockon' && dist > 250) gy = Math.max(gy + Math.min(160, dist * 0.18), W.heightAt(m.x, m.z) + 60);
      if (sp.guidance === 'sam' && m.phase === 1 && m.age < 1.2) { gx = m.x; gy = m.y + 200; gz = m.z; }
    } else if (sp.guidance === 'gbu') { gx = m.px; gy = m.py; gz = m.pz; }
    if (gx !== null) {
      let wx = gx - m.x, wy = gy - m.y, wz = gz - m.z;
      const wl = 1 / (Math.sqrt(wx * wx + wy * wy + wz * wz) || 1); wx *= wl; wy *= wl; wz *= wl;
      const ang = Math.acos(clamp(m.dx * wx + m.dy * wy + m.dz * wz, -1, 1));
      const settle = sp.guidance === 'ashm' && !m.sprint && m.y - Math.max(0, W.heightAt(m.x, m.z)) > 20 ? 3 : 1;
      const turn = sp.turn * settle * clamp(m.speed / Math.max(200, sp.speed * 0.6), 0.25, 1.2) * dt;
      if (ang > 1e-4) {
        const f = Math.min(1, turn / ang);
        let cx = m.dx + (wx - m.dx) * f, cy = m.dy + (wy - m.dy) * f, cz = m.dz + (wz - m.dz) * f;
        const cl = 1 / (Math.sqrt(cx * cx + cy * cy + cz * cz) || 1); cx *= cl; cy *= cl; cz *= cl;
        m.dx = cx; m.dy = cy; m.dz = cz;
      }
      if ((tgt || tmm) && ang > 1.4 && m.age > 1.5 && sp.guidance !== 'sam') m.lost = true;
    }
    if (sp.guidance === 'gbu' && gx === null) { m.dy -= (9.81 * dt) / Math.max(60, m.speed); const l = Math.hypot(m.dx, m.dy, m.dz); m.dx /= l; m.dy /= l; m.dz /= l; }
    let nx = m.x + m.dx * m.speed * dt, ny = m.y + m.dy * m.speed * dt, nz = m.z + m.dz * m.speed * dt;
    m.ev = 0;
    if (aids && m.sprint && aids.weave > 0 && tgt) {
      const fade = clamp((tdist - 150) / 450, 0, 1);
      m.ev = fade * clamp(aids.weave / 26, 0, 1);
      const w = 2.4, ph = m.age * w + m.id * 1.7;
      const lat = aids.weave * w * Math.cos(ph) * fade * dt;
      const hl = Math.hypot(m.dx, m.dz) || 1;
      nx += (m.dz / hl) * lat; nz += (-m.dx / hl) * lat;
      if (sp.guidance === 'ashm') ny = Math.max(ny + aids.weave * 0.15 * w * Math.cos(ph * 1.3) * fade * dt, W.heightAt(nx, nz) + 2.5, 2.5);
    }
    let boom = false;
    for (const e of s.grid.seg(m.x, m.z, nx, nz, sp.radius, _cand)) {
      if (!e.alive || e.team === m.team) continue;
      const airT = e.isAir || e.kind === 'drone';
      if (airT && sp.targets !== 'air' && sp.targets !== 'any') continue;
      const prox = airT && sp.targets === 'air' ? sp.radius * 0.7 : 0.5;
      const hit = segHitEnt(e, m.x, m.y, m.z, nx, ny, nz, prox);
      if (!hit) continue;
      const ax = m.x + (nx - m.x) * hit.t, ay = m.y + (ny - m.y) * hit.t, az = m.z + (nz - m.z) * hit.t;
      if (s.t >= e.protectUntil) {
        const top = sp.guidance === 'lockon' ? { ...hit, nx: 0, ny: 1, nz: 0, dx: 0, dy: -1, dz: 0 } : hit;
        const r = s.rnd('dmg');
        const res = resolveImpact(e, top, sp.pen, sp.dmg, 'missile', () => r.next());
        noteDamage(s, e, m.shooter, res.dmg);
        s.emit({ k: 'hit', tgt: e.id, by: m.shooter, p: p3(ax, ay, az), r: res.result, dmg: Math.round(res.dmg), mods: res.modules.length ? res.modules : undefined, part: hit.part, size: 1 });
        if (res.ammoRack || e.hp <= 0) kill(s, e, m.shooter, sp.name);
      }
      s.emit({ k: 'explode', p: p3(ax, ay, az), size: sp.dmg > 500 ? 2 : 1, air: airT, m: m.id });
      splash(s, ax, ay, az, sp.radius, sp.dmg * 0.35, sp.pen * 0.1, m.shooter, m.team, e.id);
      boom = true; break;
    }
    if (!boom) {
      const gh = W.heightAt(nx, nz);
      const sid = W.structureAt(nx, ny, nz);
      if (ny < Math.max(gh, sp.guidance === 'ashm' ? -1 : 0) || (ny < 0 && gh < 0) || sid >= 0) {
        const y = Math.max(ny, gh, 0);
        s.emit({ k: 'explode', p: p3(nx, y, nz), size: sp.dmg > 500 ? 2 : 1, air: false, water: gh < 0 && ny <= 0.5, m: m.id });
        splash(s, nx, Math.max(ny, gh), nz, sp.radius, sp.dmg * 0.7, sp.pen * 0.2, m.shooter, m.team, -1);
        if (!(gh < 0 && ny <= 0.5)) blastStructures(s, nx, y, nz, sp.radius, sp.dmg, 'missile', sp.pen, m.shooter, sid, m.dx, m.dy, m.dz);
        boom = true;
      }
    }
    if (!boom && (m.age > sp.life || (m.speed < 90 && m.age > sp.motor && sp.guidance !== 'gbu') || m.hp <= 0 || (sp.guidance === 'sam' && m.lost && m.tm < 0 && m.target < 0))) {
      s.emit({ k: 'explode', p: p3(nx, ny, nz), size: 0, air: true, m: m.id });
      boom = true;
    }
    if (boom) continue;
    m.upd = s.tick; m.ox = m.x; m.oy = m.y; m.oz = m.z;
    m.x = nx; m.y = ny; m.z = nz;
    if (tgt && sp.guidance !== 'gbu' && sp.guidance !== 'saclos') tgt.warn.mws = Math.max(tgt.warn.mws, 0.4);
    keep.push(m);
  }
  s.miss = keep;
}

/** Torpedoes run just under the surface; after arming, the acoustic seeker turns them toward the nearest enemy ship in its cone. */
function stepTorpedo(s: SimState, m: Missile, dt: number): boolean {
  const sp = m.spec;
  m.speed = Math.min(sp.speed, m.speed + sp.speed * 0.5 * dt);
  const step = m.speed * dt;
  m.run += step;
  if (m.run > 450) {
    let tgt = s.get(m.target);
    const inCone = (t: Entity) => { const dx = t.body.p.x - m.x, dz = t.body.p.z - m.z, d = Math.hypot(dx, dz); return d < 2600 && (dx * m.dx + dz * m.dz) / Math.max(1, d) > Math.cos(sp.cone); };
    if (!tgt || !tgt.alive || !inCone(tgt)) {
      tgt = undefined;
      let bd = 1e9;
      for (const t of s.list) {
        if (!t.alive || t.team === m.team || !t.isNaval || !inCone(t)) continue;
        const d = Math.hypot(t.body.p.x - m.x, t.body.p.z - m.z);
        if (d < bd) { bd = d; tgt = t; }
      }
    }
    if (tgt) {
      const d = Math.hypot(tgt.body.p.x - m.x, tgt.body.p.z - m.z), tgo = d / Math.max(10, m.speed);
      const gx = tgt.body.p.x + tgt.body.v.x * tgo, gz = tgt.body.p.z + tgt.body.v.z * tgo;
      const want = Math.atan2(gx - m.x, gz - m.z), cur = Math.atan2(m.dx, m.dz);
      const a = cur + clamp(wrapAngle(want - cur), -sp.turn * dt, sp.turn * dt);
      m.dx = Math.sin(a); m.dz = Math.cos(a);
      m.target = tgt.id;
      tgt.warn.torp = Math.max(tgt.warn.torp, 1);
    }
  }
  const nx = m.x + m.dx * step, nz = m.z + m.dz * step, ny = -2.5;
  for (const e of s.list) {
    if (!e.alive || e.team === m.team || !e.isNaval) continue;
    const hit = segHitEnt(e, m.x, ny, m.z, nx, ny, nz, 1.5);
    if (!hit) continue;
    const ax = m.x + (nx - m.x) * hit.t, az = m.z + (nz - m.z) * hit.t;
    if (s.t >= e.protectUntil) {
      const r = s.rnd('dmg');
      const res = resolveImpact(e, hit, sp.pen, sp.dmg, 'torpedo', () => r.next());
      noteDamage(s, e, m.shooter, res.dmg);
      s.emit({ k: 'hit', tgt: e.id, by: m.shooter, p: p3(ax, 0, az), r: res.result, dmg: Math.round(res.dmg), mods: res.modules.length ? res.modules : undefined, size: 2, torp: true });
      if (res.ammoRack || e.hp <= 0) kill(s, e, m.shooter, sp.name);
    }
    s.emit({ k: 'explode', p: p3(ax, 0, az), size: 2, air: false, water: true, m: m.id, torp: true });
    return false;
  }
  if (s.terrain.heightAt(nx, nz) > -4 || m.run > sp.range || !s.terrain.inBounds(nx, nz, 0)) {
    s.emit({ k: 'explode', p: p3(nx, 0, nz), size: 1, air: false, water: true, m: m.id, torp: true });
    return false;
  }
  m.x = nx; m.y = ny; m.z = nz;
  return true;
}
