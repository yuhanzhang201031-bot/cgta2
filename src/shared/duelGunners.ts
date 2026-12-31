// Gunners of the offline-only bombers and two-seaters: each mount looks for the nearest enemy aircraft inside its own
// arc, leads it and fires in bursts. They work the same for the player's aircraft and for AI ones.
import { Vector3 } from 'three';
import type { Ent, WeaponRT } from './entity';
import type { Match } from './match';
import { clamp, wrapAngle } from './noise';
import { isAir, type Slot } from './vehicles';

type Mount = Extract<Slot, { kind: 'gun' }>;
interface Crew { look: number; tgt: number; burst: number; rest: number; ex: number; ey: number; n: number; f: Vector3 | null; rate: number }
const crews = new WeakMap<WeaponRT, Crew>();
const _o = new Vector3(), _d = new Vector3(), _b = new Vector3();

/** Can this mount bear on a direction (body axes, unit length)? */
export function bears(t: NonNullable<Mount['turret']>, d: Vector3) {
  const el = Math.asin(clamp(d.y, -1, 1));
  return el >= t.lo && el <= t.hi && Math.abs(wrapAngle(Math.atan2(d.x, d.z) - t.yaw)) <= t.arc;
}
export function runGunners(m: Match, e: Ent, dt: number) {
  if (m.t < e.protectUntil || e.s.onGround) return;
  for (const w of e.wpn) {
    const g = w.slot; if (g.kind !== 'gun' || !g.turret || !g.mounts || w.ammo <= 0) continue;
    let c = crews.get(w); if (!c) crews.set(w, (c = { look: m.rnd() * .4, tgt: -1, burst: 0, rest: 0, ex: 0, ey: 0, n: 0, f: null, rate: 0 }));
    const p = m.players.get(e.owner), skill = p?.bot ? p.skill : .6, iq = e.s.q.clone().invert();
    // nobody aims well while the pilot throws the aircraft about: the error grows with how fast the nose is moving, and
    // in a hard turn the gunner just holds on
    const nose = new Vector3(0, 0, 1).applyQuaternion(e.s.q); if (c.f) c.rate += (Math.acos(clamp(nose.dot(c.f), -1, 1)) / dt - c.rate) * Math.min(1, dt * 4); c.f = nose;
    _o.set(...g.mounts[0]!).applyQuaternion(e.s.q).add(e.pos());
    const aim = (t: Ent) => { // straight-line lead: the round also carries this aircraft's own speed
      const v = g.shell.vel * .92; let tt = 0;
      for (let k = 0; k < 3; k++) { _d.set(t.s.x - _o.x + (t.s.vx - e.s.vx) * tt, t.s.y - _o.y + (t.s.vy - e.s.vy) * tt + 4.9 * tt * tt, t.s.z - _o.z + (t.s.vz - e.s.vz) * tt); tt = _d.length() / v; }
      return _d.normalize();
    };
    c.look -= dt; c.rest -= dt;
    if (c.look <= 0) {
      c.look = .3; let best = g.range ?? 500; c.tgt = -1;
      for (const t of m.ents.values()) {
        if (!t.alive || t.team === e.team || !(isAir(t.def.cls) || t.kind === 'drone') || m.t < t.protectUntil) continue;
        const d = Math.hypot(t.s.x - _o.x, t.s.y - _o.y, t.s.z - _o.z);
        if (d >= best || !bears(g.turret, _b.copy(aim(t)).applyQuaternion(iq)) || m.losBlocked(_o.x, _o.y, _o.z, t.s.x, t.s.y, t.s.z)) continue;
        best = d; c.tgt = t.id;
      }
      const wide = .022 + (1 - skill) * .04 + c.rate * .2; c.ex = (m.rnd() - .5) * 2 * wide; c.ey = (m.rnd() - .5) * 2 * wide;
    }
    const t = m.ents.get(c.tgt); if (!t?.alive || c.rest > 0 || c.rate > .32) { w.acc = 0; continue; }
    const d = aim(t); if (!bears(g.turret, _b.copy(d).applyQuaternion(iq))) continue;
    d.x += c.ex; d.y += c.ey; d.z -= c.ex; d.normalize();
    c.burst += dt; if (c.burst > 1.1 + skill * .5) { c.burst = 0; c.rest = 1.5 - skill * .8 + m.rnd() * .5; }
    w.acc += g.rof * dt;
    while (w.acc >= 1 && w.ammo > 0) {
      w.acc--; w.ammo--;
      m.spawnProjectile(e, _o, d, g.shell, g.spread, e.s, false, .42);
      // every third round is a tracer on screen
      if (c.n++ % 3 === 0) { const q = m.proj[m.proj.length - 1]!; m.event({ k: 'gnr', s: e.id, p: [r2(_o.x), r2(_o.y), r2(_o.z)], v: [r2(q.vx), r2(q.vy), r2(q.vz)], sh: g.shell.id }); }
    }
  }
}
const r2 = (v: number) => Math.round(v * 100) / 100;
