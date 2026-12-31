// Landing repair for aircraft (钢铁前线 · 飞机降落维修).
//
// Once a damaged jet has landed and come to a stop, a ground crew repairs it:
//   minor  (小修)  no waiting at all: repaired the moment it stops; the crew still runs in briefly
//   medium (中修)  5 seconds
//   major  (大修)  10 seconds
// Only on the aircraft's own team's airfield (runway or apron, see onOwnAirfield): a jet can still land on a
// road, grass, dirt, sand or snow, as the flight model allows (stepAir in physics.ts, not touched here), but
// it is not repaired there.
// Throttling up, rolling faster than a walk or lifting off cancels a running repair; stopping again
// starts it over. Rearming stays with the airfield service circle in match.ts.
//
// Pure logic with no three.js: it runs in the simulation (server and offline in-browser server).

/** Grades from no repair to the biggest job. */
export type RepairGrade = 'none' | 'minor' | 'medium' | 'major';
export const GRADE_CODE: Record<RepairGrade, number> = { none: 0, minor: 1, medium: 2, major: 3 };
export const CODE_GRADE: RepairGrade[] = ['none', 'minor', 'medium', 'major'];

/** Seconds of work per grade (the owner's numbers). */
export const REPAIR_SECONDS: Record<RepairGrade, number> = { none: 0, minor: 0, medium: 5, major: 10 };
/** How long the crew stays around a minor repair (looks only: the aircraft is already free to go). */
export const MINOR_CREW_SECONDS = 2.5;

export const REPAIR_RULES = {
  /** hp share below which the job is at least medium / major */
  mediumHp: 0.8,
  majorHp: 0.4,
  /** hp share at or above which scratches are ignored */
  ignoreHp: 0.995,
  /** "stopped": on the ground, not crashed, slower than this (m/s) with the throttle at or below idleThrottle */
  stopSpeed: 1.0,
  idleThrottle: 0.1,
  /** a running repair is cancelled above this throttle or this speed, or when airborne */
  cancelThrottle: 0.15,
  cancelSpeed: 2.0,
};
export type RepairRules = typeof REPAIR_RULES;

/** Entity flag bits (snapshot `flags`). `repair` is the game's own F.repair; the two grade bits are new and
 *  were unused in V165 (2048 is smoke, 32768 is the client state's crash bit). */
export const RF = { repair: 4096, medium: 131072, major: 262144 } as const;

/** The damage fields of a jet entity (Ent in entity.ts). */
export interface Damageable { hp: number; maxHp: number; mods: Record<string, number>; fire: number }

const JET_MODS = ['engine', 'control', 'wing'];

/**
 * major : a module broken (0), two or more modules hit (.5), or hp below 40 %
 * medium: one module hit, on fire, or hp below 80 %
 * minor : any other damage (hp below 99.5 %)
 * A hit lowers a jet module by .5 (hitJet in damage code), so each module reads 1, .5 or 0.
 */
export function gradeDamage(d: Damageable, R: RepairRules = REPAIR_RULES): RepairGrade {
  if (!d || !(d.maxHp > 0)) return 'none';
  const share = Math.max(0, d.hp) / d.maxHp;
  let broken = 0, hit = 0;
  for (const k of JET_MODS) {
    const v = d.mods?.[k];
    if (v === undefined) continue;
    if (v <= 0) broken++;
    else if (v < 1) hit++;
  }
  if (broken > 0 || hit >= 2 || share < R.majorHp) return 'major';
  if (hit === 1 || (d.fire || 0) > 0 || share < R.mediumHp) return 'medium';
  if (share < R.ignoreHp) return 'minor';
  return 'none';
}

/** Everything a repair fixes. Weapons are not reloaded (the service circle does that). */
export function applyRepair(d: Damageable) {
  d.hp = d.maxHp;
  for (const k of Object.keys(d.mods)) d.mods[k] = 1;
  d.fire = 0;
}

export type RepairEvent =
  | { type: 'start'; grade: RepairGrade; total: number }
  | { type: 'minor'; grade: 'minor' }
  | { type: 'upgrade'; grade: RepairGrade; total: number }
  | { type: 'done'; grade: RepairGrade }
  | { type: 'cancel'; grade: RepairGrade; elapsed: number; total: number }
  | { type: 'crewEnd' }
  /** stopped damaged away from an own airfield: no repair (sent once per stop, for a hint) */
  | { type: 'noField'; grade: RepairGrade };

export interface RepairInput { damage: Damageable; onGround: boolean; crashed?: boolean; alive?: boolean; speed: number; throttle: number; dt: number;
  /** stopped on an own airfield (onOwnAirfield); left out = true, the simulation always passes it */
  atAirfield?: boolean }

export class LandRepair {
  phase: 'idle' | 'repairing' | 'minorShow' = 'idle';
  grade: RepairGrade = 'none';
  elapsed = 0;
  total = 0;
  crewLeft = 0;
  private hinted = false;
  constructor(public rules: RepairRules = REPAIR_RULES) {}

  reset() { this.phase = 'idle'; this.grade = 'none'; this.elapsed = 0; this.total = 0; this.crewLeft = 0; }
  get remaining() { return this.phase === 'repairing' ? Math.max(0, this.total - this.elapsed) : 0; }
  get active() { return this.phase !== 'idle'; }

  update(a: RepairInput): RepairEvent | null {
    const R = this.rules;
    const sp = Math.abs(a.speed || 0), thr = a.throttle || 0, dt = Math.max(0, a.dt || 0);
    const dead = !!a.crashed || a.alive === false;
    const leaving = !a.onGround || thr > R.cancelThrottle || sp > R.cancelSpeed;
    const stopped = a.onGround && !dead && sp < R.stopSpeed && thr <= R.idleThrottle;
    if (leaving) this.hinted = false;

    if (dead) {
      const ev: RepairEvent | null = this.phase === 'repairing' ? { type: 'cancel', grade: this.grade, elapsed: this.elapsed, total: this.total } : null;
      this.reset();
      return ev;
    }
    if (this.phase === 'repairing') {
      if (leaving) {
        const ev: RepairEvent = { type: 'cancel', grade: this.grade, elapsed: this.elapsed, total: this.total };
        this.reset();
        return ev;
      }
      let ev: RepairEvent | null = null;
      const g = gradeDamage(a.damage, R);
      if (GRADE_CODE[g] > GRADE_CODE[this.grade]) {
        // hit again on the ground: the job grows, the time already worked still counts
        this.grade = g; this.total = REPAIR_SECONDS[g];
        ev = { type: 'upgrade', grade: g, total: this.total };
      }
      this.elapsed += dt;
      if (this.elapsed + 1e-9 >= this.total) {
        applyRepair(a.damage);
        const done: RepairEvent = { type: 'done', grade: this.grade };
        this.reset();
        return done;
      }
      return ev;
    }
    if (this.phase === 'minorShow') {
      this.crewLeft -= dt;
      if (leaving || this.crewLeft <= 0) { this.reset(); return { type: 'crewEnd' }; }
      if (gradeDamage(a.damage, R) === 'none') return null;
    }
    if (!stopped) return null;
    const g = gradeDamage(a.damage, R);
    if (g === 'none') return null;
    if (a.atAirfield === false) {
      if (this.hinted) return null;
      this.hinted = true;
      return { type: 'noField', grade: g };
    }
    if (g === 'minor') {
      applyRepair(a.damage);
      this.phase = 'minorShow'; this.grade = 'minor'; this.crewLeft = MINOR_CREW_SECONDS;
      return { type: 'minor', grade: 'minor' };
    }
    this.phase = 'repairing'; this.grade = g; this.elapsed = 0; this.total = REPAIR_SECONDS[g];
    return { type: 'start', grade: g, total: this.total };
  }

  /** Bits to OR into the entity snapshot flags so every player sees the crew. */
  flags() {
    if (this.phase === 'idle') return 0;
    return RF.repair | (this.phase === 'repairing' ? (this.grade === 'major' ? RF.major : RF.medium) : 0);
  }

  /** Owner's HUD: [grade code, seconds left, total seconds, phase 1 repairing / 2 minor crew]. */
  hud(): [number, number, number, number] | 0 {
    if (this.phase === 'idle') return 0;
    return [GRADE_CODE[this.grade], Math.round(this.remaining * 10) / 10, this.total, this.phase === 'repairing' ? 1 : 2];
  }
}

/** Grade other players draw, read from snapshot flags (rearming in the service circle reads as minor). */
export function crewGradeFromFlags(flags: number): RepairGrade {
  if (!(flags & RF.repair)) return 'none';
  if (flags & RF.major) return 'major';
  if (flags & RF.medium) return 'medium';
  return 'minor';
}

/** An airfield as built by WorldBuilder.airfield (world.ts): runway centre, heading, length, width. */
export interface AirfieldArea { team: number; x: number; z: number; heading: number; length: number; width: number }

/**
 * Inside one of this team's airfields: the flattened runway strip (width + 40 by length + 120) or the apron
 * beside it (160 by 0.55 length, 140 m to the right of the runway centre line), the same rectangles the
 * world builder paves.
 */
export function onOwnAirfield(fields: AirfieldArea[], team: number, x: number, z: number) {
  for (const f of fields) {
    if (f.team !== team) continue;
    const dx = Math.sin(f.heading), dz = Math.cos(f.heading), px = Math.cos(f.heading), pz = -Math.sin(f.heading);
    const inRect = (cx: number, cz: number, w: number, l: number) => {
      const rx = x - cx, rz = z - cz;
      return Math.abs(rx * px + rz * pz) <= w / 2 && Math.abs(rx * dx + rz * dz) <= l / 2;
    };
    if (inRect(f.x, f.z, f.width + 40, f.length + 120)) return true;
    if (inRect(f.x + px * 140, f.z + pz * 140, 160, f.length * 0.55)) return true;
  }
  return false;
}
