// Soft kill of strike missiles that have `soft` set (missiles.ts): smoke and decoys at the target can pull them off it.
// The defender uses the button it already has (F, "Smoke"). Each cloud gets one roll against each missile, in a
// distance window: too early the missile has not looked yet, too late it cannot miss any more. A missile that takes the
// bait flies to a false target beside the ship or vehicle instead of straight on into it.
// Bots answer these missiles with the same smoke they carry. No other missile is touched, and nothing here draws a
// random number unless such a missile is in the air, so battles without them run exactly as before.
// All numbers are game balance values.
import type { Ent, Missile } from './entity';
import { isAir, isNaval } from './vehicles';

/** Distance window (m) in which smoke works: ships, and vehicles on land. */
export const SOFT_WINDOW = { ship: [900, 2800], land: [260, 1500] } as const;

interface Host {
  t: number; rnd: () => number; event(e: any): void; entAction(e: Ent, a: string, v?: any): void;
  w: { heightAt(x: number, z: number): number };
  players: Map<number, { bot: boolean; skill: number }>;
}

/** The chance that one smoke cloud pulls this missile away. */
export const softChance = (m: Missile) => 1 - m.spec.cmResist;

/** Called every step for a `soft` missile that still has its target. True when it has just been pulled off it. */
export function softKill(h: Host, m: Missile, e: Ent): boolean {
  if (isAir(e.def.cls)) return false;
  const ship = isNaval(e.def.cls), [near, far] = SOFT_WINDOW[ship ? 'ship' : 'land'];
  const dx = e.s.x - m.x, dz = e.s.z - m.z, d = Math.hypot(dx, dz);
  if (d > far || d < near) return false;
  if (e.smoke > 0 && e.smokeUntil < h.t) {
    const p = h.players.get(e.owner);
    if (!p || p.bot) {
      // a bot crew notices the missile somewhere inside the window, or not at all
      m.smkAt ??= h.rnd() < 0.35 + 0.5 * (p?.skill ?? 0.5) ? near + (far - near) * (0.25 + 0.6 * h.rnd()) : 0;
      if (d < m.smkAt) h.entAction(e, 'smoke');
    }
  }
  if (e.smokeUntil <= h.t || m.smk === e.smokeUntil) return false;
  m.smk = e.smokeUntil;
  if (h.rnd() >= softChance(m)) { h.event({ k: 'soft', mid: m.id, by: e.id, s: m.shooter, ok: 0 }); return false; }
  // the false target: well clear of the hull, on the side the missile already leans to
  const off = ship ? (e.def.shape.L as number) * 0.6 + 90 : 75;
  const side = dz * m.dx - dx * m.dz >= 0 ? 1 : -1;
  const bx = e.s.x + side * dz / d * off, bz = e.s.z - side * dx / d * off, by = Math.max(0, h.w.heightAt(bx, bz));
  m.lost = m.decoyed = true; m.sprint = false;
  m.bait = [bx, by - 2, bz];
  h.event({ k: 'soft', mid: m.id, by: e.id, s: m.shooter, ok: 1, p: [Math.round(bx), Math.round(by), Math.round(bz)] });
  return true;
}
