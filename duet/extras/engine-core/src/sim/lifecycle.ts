// Damage bookkeeping and destruction shared by every damage source. Rules (scoring, tickets, respawn) react to
// the 'kill' event this emits; nothing here knows about players' scores.
import type { Entity } from './entity.ts';
import type { SimState } from './state.ts';
import type { P3 } from './events.ts';

export const r1 = (v: number) => Math.round(v * 10) / 10;
export const r2 = (v: number) => Math.round(v * 100) / 100;
export const p3 = (x: number, y: number, z: number): P3 => [r2(x), r2(y), r2(z)];
export const ep3 = (e: Entity): P3 => p3(e.body.p.x, e.body.p.y, e.body.p.z);

/** Record damage dealt by entity `by` to `e` (enemy damage only; drives kill credit and assists). */
export function noteDamage(s: SimState, e: Entity, by: number, dmg: number) {
  if (by < 0 || dmg <= 0) return;
  const shooter = s.get(by);
  if (!shooter || shooter.team === e.team) return;
  e.lastDamager = by; e.lastDamageT = s.t;
  e.damagers.set(by, (e.damagers.get(by) ?? 0) + dmg);
}

/** Direct hit-point damage (fire, blast, laser, flak). */
export function damageRaw(s: SimState, e: Entity, dmg: number, by: number, cause: string) {
  if (!e.alive) return;
  e.hp -= dmg;
  if (e.comp.length) { const i = s.rnd('dmg').int(0, 2); e.comp[i] -= dmg; }
  noteDamage(s, e, by, dmg);
  if (e.hp <= 0) kill(s, e, by, cause);
}

/** Destroy an entity: credit the killer (or the last enemy to damage it within 25 s) and list the assists. */
export function kill(s: SimState, e: Entity, by: number, cause: string) {
  if (!e.alive) return;
  e.alive = false; e.destroyedT = s.t; e.hp = 0;
  if (e.domain !== 'air') e.body.speed = 0;
  let killer = by >= 0 ? s.get(by) : undefined;
  if ((!killer || killer.team === e.team) && e.lastDamager >= 0 && s.t - e.lastDamageT < 25) killer = s.get(e.lastDamager);
  const assists: number[] = [];
  for (const [id] of e.damagers) {
    if (killer && id === killer.id) continue;
    const a = s.get(id);
    if (a && a.team !== e.team) assists.push(id);
  }
  const valid = killer && killer.team !== e.team;
  s.emit({ k: 'kill', victim: e.id, killer: valid ? killer!.id : -1, vp: e.owner, kp: valid ? killer!.owner : -1, cause, assists, vdef: e.def.id, kdef: valid ? killer!.def.id : '', vteam: e.team, kteam: valid ? killer!.team : -1 });
  s.emit({ k: 'explode', p: ep3(e), size: e.domain === 'naval' ? 3 : 2, air: e.domain === 'air' && !e.body.onGround, dead: e.id });
}
