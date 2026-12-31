// Vehicle laser (V165 fireLaser): heats up, drains power, snaps to a missile or aircraft near the beam axis,
// and builds damage with dwell time. Weather and smoke weaken it.
import { clamp, vnorm, vset, type Vec3 } from '../core/math.ts';
import type { SlotOf } from '../content/schema.ts';
import type { Entity } from '../sim/entity.ts';
import type { SimState } from '../sim/state.ts';
import { damageRaw } from '../sim/lifecycle.ts';
import { segPointDist2 } from './damage.ts';
import { turretWorld } from './aiming.ts';

const _o: Vec3 = { x: 0, y: 0, z: 0 }, _dir: Vec3 = { x: 0, y: 0, z: 0 };

export function fireLaser(s: SimState, e: Entity, slot: SlotOf<'laser'>, dt: number) {
  const L = e.laser!;
  L.firing = true;
  L.heat += slot.heatRate * dt;
  L.power = Math.max(0, L.power - slot.drain * dt);
  if (L.heat >= 1) { L.heat = 1; L.overheated = true; s.emit({ k: 'overheat', e: e.id }); }
  const o = turretWorld(e, _o); o.y += 0.8;
  const dir = vnorm(_dir, vset(_dir, e.ctl.ax - o.x, e.ctl.ay - o.y, e.ctl.az - o.z));
  let best: { kind: 'ent' | 'msl'; id: number; x: number; y: number; z: number; d: number } | null = null;
  const consider = (kind: 'ent' | 'msl', id: number, x: number, y: number, z: number) => {
    const vx = x - o.x, vy = y - o.y, vz = z - o.z, d = Math.hypot(vx, vy, vz);
    if (d > slot.range * 1.15 || d < 5) return;
    const ang = Math.acos(clamp((vx * dir.x + vy * dir.y + vz * dir.z) / d, -1, 1));
    const tol = kind === 'msl' ? 0.09 : id === e.lock.target ? 0.12 : 0.035;
    if (ang < tol && (!best || d < best.d)) best = { kind, id, x, y, z, d };
  };
  for (const m of s.miss) if (m.team !== e.team) consider('msl', m.id, m.x, m.y, m.z);
  for (const t of s.list) if (t.alive && t.team !== e.team && (t.isAir || t.kind === 'drone')) consider('ent', t.id, t.body.p.x, t.body.p.y, t.body.p.z);
  let ex = o.x + dir.x * slot.range, ey = o.y + dir.y * slot.range, ez = o.z + dir.z * slot.range;
  const prevTarget = L.target;
  L.target = -1;
  const b = best as { kind: 'ent' | 'msl'; id: number; x: number; y: number; z: number; d: number } | null;
  if (b) { ex = b.x; ey = b.y; ez = b.z; }
  const t = s.terrain.raycast(o.x, o.y, o.z, ex, ey, ez, 20);
  if (t >= 0) { L.tx = o.x + (ex - o.x) * t; L.ty = o.y + (ey - o.y) * t; L.tz = o.z + (ez - o.z) * t; L.onTarget = 0; return; }
  L.tx = ex; L.ty = ey; L.tz = ez;
  if (!b) { L.onTarget = 0; return; }
  let eff = s.terrain.env.laserWeather;
  for (const sm of s.smokes) if (segPointDist2(o.x, o.y, o.z, ex, ey, ez, sm.x, sm.y, sm.z) < sm.r * sm.r) eff *= 0.15;
  const frac = b.d / slot.range;
  eff *= frac > 1 ? 0 : 1 - frac * frac * 0.65;
  if (b.id !== prevTarget) L.onTarget = 0;
  L.target = b.id;
  L.onTarget += dt;
  const dmg = slot.dps * eff * (1 + Math.min(1, L.onTarget / 2.5)) * dt;
  if (b.kind === 'msl') {
    const m = s.miss.find((mm) => mm.id === b.id);
    if (m) { m.hp -= dmg * 1.6; if (m.hp <= 0) s.emit({ k: 'intercept', m: m.id, by: e.id, how: 'laser' }); }
  } else {
    const tg = s.get(b.id);
    if (tg) {
      tg.warn.laser = Math.max(tg.warn.laser, 0.6);
      if (s.t >= tg.protectUntil) {
        damageRaw(s, tg, dmg * (tg.kind === 'drone' ? 2.5 : 1), e.id, 'laser');
        if (tg.alive && s.rnd('dmg').next() < dt * 0.15) tg.mods.control = Math.max(0, (tg.mods.control ?? 1) - 0.5);
      }
    }
  }
}
