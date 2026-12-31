// Unified repair and service (new structure, V165 numbers). One repair job at a time per vehicle:
//   land          aircraft stopped on its own airfield: minor 0 s (crew shows up briefly), medium 5 s, major 10 s
//                 (V165 landRepair.ts, the owner's rule; landing elsewhere is allowed but repairs nothing)
//   field         ground vehicle crew repair on request: 10 s (14 s short of crew), cooldown 20 s
//   damageControl ship damage control on request: 10 s, cooldown 45 s, slows flooding while it runs
// Service circles (airfield, depot, port) repair fully and rearm: air 10 s, ground 8 s, naval 20 s.
import type { Entity } from '../sim/entity.ts';
import type { SimState } from '../sim/state.ts';
import type { Grade } from '../sim/events.ts';
import type { Airfield } from '../world/terrain.ts';
import { rearm } from '../combat/weapons.ts';

export const REPAIR_SECONDS = { none: 0, minor: 0, medium: 5, major: 10 } as const;
export const MINOR_CREW_SECONDS = 2.5;
export const LAND_RULES = { mediumHp: 0.8, majorHp: 0.4, ignoreHp: 0.995, stopSpeed: 1.0, idleThrottle: 0.1, cancelThrottle: 0.15, cancelSpeed: 2.0 };
export const FIELD = { seconds: 10, shortCrew: 14, cooldown: 20, moveCancel: 3 };
export const DAMAGE_CONTROL = { seconds: 10, cooldown: 45, floodRelief: 0.01 };
export const SERVICE_SECONDS = { air: 10, ground: 8, naval: 20 };
const GRADE_ORDER: Grade[] = ['none', 'minor', 'medium', 'major'];

/** Damage grade of a vehicle (V165 gradeDamage for jets; the same thresholds for every class). */
export function gradeDamage(e: Entity): Grade {
  if (!(e.maxHp > 0)) return 'none';
  const share = Math.max(0, e.hp) / e.maxHp;
  let broken = 0, hit = 0;
  for (const k of Object.keys(e.mods)) { const v = e.mods[k]; if (v <= 0) broken++; else if (v < 1) hit++; }
  if (broken > 0 || hit >= 2 || share < LAND_RULES.majorHp) return 'major';
  if (hit === 1 || e.fire > 0 || share < LAND_RULES.mediumHp || e.flood.some((f) => f > 0.02)) return 'medium';
  if (share < LAND_RULES.ignoreHp || e.crew < e.maxCrew) return 'minor';
  return 'none';
}

/** Inside this team's airfield: runway strip or apron (V165 onOwnAirfield). */
export function onOwnAirfield(fields: readonly Airfield[], team: number, x: number, z: number) {
  for (const f of fields) {
    if (f.team !== team) continue;
    const dx = Math.sin(f.heading), dz = Math.cos(f.heading), px = Math.cos(f.heading), pz = -Math.sin(f.heading);
    const inRect = (cx: number, cz: number, w: number, l: number) => { const rx = x - cx, rz = z - cz; return Math.abs(rx * px + rz * pz) <= w / 2 && Math.abs(rx * dx + rz * dz) <= l / 2; };
    if (inRect(f.x, f.z, f.width + 40, f.length + 120)) return true;
    if (inRect(f.x + px * 140, f.z + pz * 140, 160, f.length * 0.55)) return true;
  }
  return false;
}

function applyLandRepair(e: Entity) { e.hp = e.maxHp; for (const k of Object.keys(e.mods)) e.mods[k] = 1; e.fire = 0; }

/** The 'repair' action (ground crew repair, ship damage control). Aircraft repair by landing instead. */
export function requestRepair(s: SimState, e: Entity) {
  const R = e.rep;
  if (s.t < R.cooldown || R.job) return;
  if (e.isNaval) {
    R.job = { kind: 'damageControl', grade: gradeOr(e, 'minor'), start: s.t, total: DAMAGE_CONTROL.seconds };
    R.cooldown = s.t + DAMAGE_CONTROL.cooldown;
  } else if (e.isGround) {
    const broken = Object.values(e.mods).some((v) => v <= 0) || e.hp < e.maxHp * 0.95;
    if (!broken) return;
    R.job = { kind: 'field', grade: gradeOr(e, 'minor'), start: s.t, total: e.crew < e.maxCrew ? FIELD.shortCrew : FIELD.seconds };
    R.cooldown = s.t + FIELD.cooldown;
  } else return;
  s.emit({ k: 'repair', e: e.id, job: R.job.kind, stage: 'start', grade: R.job.grade, seconds: R.job.total });
}
const gradeOr = (e: Entity, d: 'minor' | 'medium' | 'major') => { const g = gradeDamage(e); return g === 'none' ? d : g; };

/** Per tick: running repair jobs, the landing repair, service circles. */
export function updateRepair(s: SimState, e: Entity, dt: number) {
  const R = e.rep, b = e.body;
  if (e.isNaval && e.flood.length && R.job?.kind === 'damageControl') for (let i = 0; i < 3; i++) e.flood[i] = Math.max(0, e.flood[i] - DAMAGE_CONTROL.floodRelief * dt);
  if (R.job && R.job.kind !== 'land') {
    if (R.job.kind === 'field' && Math.abs(b.speed) > FIELD.moveCancel) { s.emit({ k: 'repair', e: e.id, job: 'field', stage: 'cancel', grade: R.job.grade }); R.job = null; }
    else if (s.t >= R.job.start + R.job.total) {
      if (R.job.kind === 'damageControl') {
        e.fire = 0; e.breach = [0, 0, 0]; e.flood = e.flood.map((f) => f * 0.4); e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.08);
        for (const k in e.mods) if (e.mods[k] <= 0) e.mods[k] = 0.5;
      } else {
        for (const k in e.mods) if (e.mods[k] <= 0) e.mods[k] = 0.6;
        e.fire = 0; e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.12);
        if (e.crew < e.maxCrew && e.crew > 1) e.crew++;
      }
      s.emit({ k: 'repair', e: e.id, job: R.job.kind, stage: 'done', grade: R.job.grade });
      R.job = null;
    }
  }
  if (e.isAir && e.kind === 'veh') landRepair(s, e, dt);
  serviceCircles(s, e, dt);
}

function landRepair(s: SimState, e: Entity, dt: number) {
  const R = e.rep, b = e.body, L = LAND_RULES;
  const sp = Math.abs(b.speed), thr = e.drive.thr;
  const leaving = !b.onGround || thr > L.cancelThrottle || sp > L.cancelSpeed;
  const stopped = b.onGround && !b.crashed && sp < L.stopSpeed && thr <= L.idleThrottle;
  if (leaving) R.hinted = false;
  const job = R.job?.kind === 'land' ? R.job : null;
  if (job) {
    if (leaving) { s.emit({ k: 'repair', e: e.id, job: 'land', stage: 'cancel', grade: job.grade }); R.job = null; return; }
    const g = gradeDamage(e);
    if (GRADE_ORDER.indexOf(g) > GRADE_ORDER.indexOf(job.grade) && g !== 'none' && g !== 'minor') {
      job.grade = g; job.total = REPAIR_SECONDS[g];
      s.emit({ k: 'repair', e: e.id, job: 'land', stage: 'upgrade', grade: g, seconds: job.total });
    }
    if (s.t - job.start + 1e-9 >= job.total) { applyLandRepair(e); s.emit({ k: 'repair', e: e.id, job: 'land', stage: 'done', grade: job.grade }); R.job = null; }
    void dt;
    return;
  }
  if (R.crewUntil > s.t) { if (leaving) R.crewUntil = 0; else if (gradeDamage(e) === 'none') return; }
  if (!stopped || R.job) return;
  const g = gradeDamage(e);
  if (g === 'none') return;
  if (!onOwnAirfield(s.terrain.airfields(), e.team, b.p.x, b.p.z)) {
    if (!R.hinted) { R.hinted = true; s.emit({ k: 'repair', e: e.id, job: 'land', stage: 'unavailable', grade: g }); }
    return;
  }
  if (g === 'minor') {
    applyLandRepair(e);
    R.crewUntil = s.t + MINOR_CREW_SECONDS;
    s.emit({ k: 'repair', e: e.id, job: 'land', stage: 'done', grade: 'minor', seconds: 0 });
    return;
  }
  R.job = { kind: 'land', grade: g, start: s.t, total: REPAIR_SECONDS[g] };
  s.emit({ k: 'repair', e: e.id, job: 'land', stage: 'start', grade: g, seconds: R.job.total });
}

function serviceCircles(s: SimState, e: Entity, dt: number) {
  const b = e.body;
  let inService = false;
  for (const sv of s.terrain.service()) {
    if (sv.team !== e.team || Math.hypot(b.p.x - sv.x, b.p.z - sv.z) > sv.r) continue;
    if (sv.kind === 'air' && e.isAir && b.onGround && b.speed < 14) inService = true;
    if (sv.kind === 'ground' && e.isGround && Math.abs(b.speed) < 2.5) inService = true;
    if (sv.kind === 'naval' && e.isNaval && Math.abs(b.speed) < 5) inService = true;
  }
  const R = e.rep;
  if (inService) {
    R.service += dt / SERVICE_SECONDS[e.domain];
    if (R.service >= 1) {
      R.service = 0;
      e.hp = e.maxHp; e.resetModules(); rearm(s, e, true);
      s.emit({ k: 'repair', e: e.id, job: 'service', stage: 'done' });
      s.emit({ k: 'rearm', e: e.id });
    }
  } else R.service = Math.max(0, R.service - dt * 0.5);
}

/** Snapshot flag bits for repair crews (V165 F.repair, repMed, repMaj). */
export function repairFlags(e: Entity, t: number): number {
  const R = e.rep;
  let f = 0;
  if (R.job || R.service > 0 || R.crewUntil > t) f |= 4096;
  if (R.job?.grade === 'medium') f |= 131072;
  if (R.job?.grade === 'major') f |= 262144;
  return f;
}
