// Spotting (new). Ten times a second each team works out which enemies it can see: by eye (range by target kind,
// longer for afterburners, moving or firing vehicles, shorter at night, blocked by terrain, buildings and smoke) or
// by radar (aircraft nose radar, ship and air-defence radars; stealth shortens it; smoke does not stop it).
// What a team has seen recently decides what its players receive in snapshots (fog of war), which radar locks are
// possible, and who earns a spotting assist.
import type { Entity } from '../sim/entity.ts';
import type { SimState } from '../sim/state.ts';
import { segPointDist2 } from '../combat/damage.ts';
import { forwardOf, type Vec3 } from '../core/math.ts';

export const DETECT = {
  visual: { air: 6000, airAb: 9000, ground: 1800, groundMoving: 2200, firing: 3000, naval: 12000, drone: 3000, site: 2500 },
  night: 0.5,
  radar: { shipAir: 15000, shipSurface: 12000, adAir: 6000, noseCone: Math.PI / 3 },
  /** a contact stays on the team picture this long after the last sighting */
  memory: 4,
  /** a fresh 'spotted' event only after the enemy was unseen this long */
  freshAfter: 10,
};
const _f: Vec3 = { x: 0, y: 0, z: 0 };

function visualRange(s: SimState, t: Entity): number {
  const V = DETECT.visual;
  let r: number;
  if (t.kind === 'drone') r = V.drone;
  else if (t.kind === 'site') r = V.site;
  else if (t.isAir) r = t.drive.ab ? V.airAb : V.air;
  else if (t.isNaval) r = V.naval;
  else r = Math.abs(t.body.speed) > 3 ? V.groundMoving : V.ground;
  if (t.muzzleT > 0 && !t.isAir) r = Math.max(r, t.isNaval ? r : V.firing);
  if (s.terrain.env.night) r *= DETECT.night;
  return r;
}

function radarSees(sensor: Entity, t: Entity, d: number): boolean {
  const stealth = 1 - (t.def.stealth ?? 0);
  const tAir = t.isAir || t.kind === 'drone';
  if (sensor.isAir) {
    const R = (sensor.def.sensors?.radar ?? sensor.def.radar ?? 0) * stealth;
    if (!R || d > R || !tAir) return false;
    const f = forwardOf(sensor.body.q, _f), P = sensor.body.p, T = t.body.p;
    const c = ((T.x - P.x) * f.x + (T.y - P.y) * f.y + (T.z - P.z) * f.z) / Math.max(1, d);
    return c > Math.cos(sensor.def.sensors?.radarCone ?? DETECT.radar.noseCone);
  }
  if (sensor.isNaval && (sensor.mods.radar ?? 1) > 0) return d < (tAir ? DETECT.radar.shipAir * stealth : t.isNaval ? DETECT.radar.shipSurface : 0);
  if ((sensor.def.cls === 'laser' || sensor.kind === 'site') && tAir) return d < DETECT.radar.adAir * stealth;
  return false;
}

function smokeBetween(s: SimState, a: Vec3, b: Vec3) {
  for (const sm of s.smokes) if (segPointDist2(a.x, a.y, a.z, b.x, b.y, b.z, sm.x, sm.y, sm.z) < sm.r * sm.r * 0.7) return true;
  return false;
}

export function updateDetection(s: SimState) {
  for (let team = 0; team < 2; team++) {
    const own = s.list.filter((e) => e.alive && e.team === team);
    for (const t of s.list) {
      if (!t.alive || t.team === team) continue;
      const T = t.body.p, vr = visualRange(s, t);
      let by = -1;
      for (const o of own) {
        const P = o.body.p;
        const d = Math.hypot(T.x - P.x, T.y - P.y, T.z - P.z);
        const radar = radarSees(o, t, d);
        const eyes = d < vr * (o.def.sensors?.eyes ?? 1);
        if (!radar && !eyes) continue;
        if (s.terrain.raycast(P.x, P.y + 2, P.z, T.x, T.y + 1, T.z, 24) >= 0) continue;
        if (!radar && smokeBetween(s, P, T)) continue;
        by = o.id; break;
      }
      if (by < 0) continue;
      if (s.t - t.seenT[team] > DETECT.freshAfter) s.emit({ k: 'spotted', team, e: t.id, by });
      t.seenT[team] = s.t; t.seenBy[team] = by;
    }
  }
}

/** Is entity t on team's picture now (seen within the memory window)? */
export const known = (s: SimState, team: number, t: Entity) => t.team === team || s.t - t.seenT[team] <= DETECT.memory;
