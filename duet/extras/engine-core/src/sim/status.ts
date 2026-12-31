// Burning, flooding and leaving the map (V165 updateEntity parts).
import { clamp } from '../core/math.ts';
import type { Entity } from './entity.ts';
import type { SimState } from './state.ts';
import { damageRaw, kill } from './lifecycle.ts';

export const OOB_SECONDS = 12;

export function updateStatus(s: SimState, e: Entity, dt: number) {
  if (e.fire > 0) {
    e.fire -= dt;
    const rate = e.isNaval ? e.maxHp * 0.004 : e.isAir ? 6 : e.maxHp * 0.012;
    damageRaw(s, e, rate * dt, e.lastDamager, 'fire');
    if (!e.alive) return;
  }
  if (e.flood.length) {
    for (let i = 0; i < 3; i++) e.flood[i] = clamp(e.flood[i] + e.breach[i] * dt, 0, 1);
    const avg = (e.flood[0] + e.flood[1] + e.flood[2]) / 3;
    if (avg > 0.72 || e.flood.some((f) => f >= 1)) { kill(s, e, e.lastDamager, 'flooding'); return; }
  }
  if (e.isAir && e.kind === 'veh') {
    if (!s.terrain.inBounds(e.body.p.x, e.body.p.z, -400)) { e.oob += dt; if (e.oob > OOB_SECONDS) { kill(s, e, -1, 'out of bounds'); return; } }
    else e.oob = 0;
  }
  if (e.hp <= 0 && e.alive) kill(s, e, e.lastDamager, 'destroyed');
}
