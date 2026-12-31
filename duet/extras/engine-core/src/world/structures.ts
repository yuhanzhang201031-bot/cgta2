// Destructible structures in the simulation (new). Each building of the map has integrity; explosive damage wears it
// down and at zero it collapses: the terrain stops counting it as an obstacle above rubble height, and a 'collapse'
// event carries the impulse the client uses for its physical collapse (ground/ street/collapse in V165 terms).
// With strategic rules on, airfield buildings of each team are objectives worth tickets.
import { clamp } from '../core/math.ts';
import type { SimState, StructureRT } from '../sim/state.ts';
import { structureDamage, structureIntegrity, type DamageType } from '../combat/damage.ts';
import { p3, r2 } from '../sim/lifecycle.ts';

/** strategic kind of a building type near a team's airfield or base */
const STRATEGIC_TYPE: Record<string, string> = { control: 'radar', hangar: 'hangar', tank: 'depot', bunker: 'hq' };
export const BASE_RADIUS = 1500;

export function initStructures(s: SimState) {
  const t = s.terrain;
  s.structures = t.structures().map((b): StructureRT => {
    const max = structureIntegrity(b.w, b.d, b.h, b.type);
    const rt: StructureRT = { id: b.id, integrity: max, max, collapsed: false, team: -1, damagers: new Map() };
    const kind = STRATEGIC_TYPE[b.type];
    if (s.rules.strategic && kind && s.rules.strategicTickets[kind]) {
      for (const team of [0, 1]) {
        const af = t.airfields().find((a) => a.team === team);
        const spots = [...(af ? [{ x: af.x, z: af.z }] : []), ...t.spawns(team).ground];
        if (spots.some((p) => Math.hypot(b.x - p.x, b.z - p.z) < BASE_RADIUS)) { rt.team = team; rt.strategic = { kind, tickets: s.rules.strategicTickets[kind] }; break; }
      }
    }
    t.setCollapsed(b.id, false);
    return rt;
  });
}

/** Damage one structure. Direction (dx, dz) is the travel of the round, for the collapse impulse. */
export function damageStructure(s: SimState, id: number, raw: number, type: DamageType, pen: number, by: number, x: number, y: number, z: number, dx = 0, dy = -1, dz = 0) {
  const st = s.structures[id];
  if (!st || st.collapsed) return;
  const d = structureDamage(type, raw, pen);
  if (d <= 0.5) return;
  st.integrity = Math.max(0, st.integrity - d);
  const shooter = s.get(by);
  if (shooter && shooter.team !== st.team) st.damagers.set(by, (st.damagers.get(by) ?? 0) + d);
  s.emit({ k: 'structure', s: id, integrity: r2(st.integrity / st.max), p: p3(x, y, z), by });
  if (st.integrity <= 0) {
    st.collapsed = true;
    s.terrain.setCollapsed(id, true);
    const l = Math.hypot(dx, dy, dz) || 1;
    s.emit({ k: 'collapse', s: id, p: p3(x, y, z), dir: [r2(dx / l), r2(dy / l), r2(dz / l)], energy: Math.round(clamp(raw, 50, 5000)), by, strategic: st.strategic?.kind });
  }
}

/** Blast damage to structures around a point (the struck one takes full damage, others by blast falloff). */
export function blastStructures(s: SimState, x: number, y: number, z: number, radius: number, dmg: number, type: DamageType, pen: number, by: number, direct: number, dx = 0, dy = -1, dz = 0) {
  if (direct >= 0) damageStructure(s, direct, dmg, type, pen, by, x, y, z, dx, dy, dz);
  if (radius < 4) return;
  const list = s.terrain.structures();
  for (const b of list) {
    if (b.id === direct || s.structures[b.id]?.collapsed) continue;
    const ddx = Math.abs(x - b.x) - Math.max(b.w, b.d) / 2, ddz = Math.abs(z - b.z) - Math.max(b.w, b.d) / 2;
    const dist = Math.hypot(Math.max(0, ddx), Math.max(0, ddz), Math.max(0, b.y - y, y - (b.y + b.h)));
    if (dist >= radius) continue;
    const f = (1 - dist / radius) ** 2;
    damageStructure(s, b.id, dmg * f * 0.5, type, pen, by, x, y, z, dx, dy, dz);
  }
}
