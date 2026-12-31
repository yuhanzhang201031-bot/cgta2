// Hit testing and damage resolution, ported from V165 combat.ts (same rules and numbers): aircraft modules and
// fire, tank armour zones with ricochets, ERA, crew and ammunition, ship compartments with flooding and fire.
// New: structures (buildings) take damage from explosive rounds and collapse.
import { clamp, qcopy, vrotInv, vset, type Quat, type Vec3 } from '../core/math.ts';
import { isNaval, type ShellType, type VehicleDef } from '../content/schema.ts';
import type { Entity } from '../sim/entity.ts';
import { hullForm, segHull, type HullForm } from './hull.ts';

const forms = new WeakMap<VehicleDef, HullForm>();
const formOf = (def: VehicleDef) => { let f = forms.get(def); if (!f) { f = hullForm(def); forms.set(def, f); } return f; };
const HULL_PARTS = new Set(['bow', 'mid', 'stern']);
const _iq: Quat = { x: 0, y: 0, z: 0, w: 1 }, _a: Vec3 = { x: 0, y: 0, z: 0 }, _b: Vec3 = { x: 0, y: 0, z: 0 };

export interface HitInfo { t: number; part: string; nx: number; ny: number; nz: number; lx: number; ly: number; lz: number; dx: number; dy: number; dz: number }

export function segPointDist2(ax: number, ay: number, az: number, bx: number, by: number, bz: number, px: number, py: number, pz: number) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const l2 = dx * dx + dy * dy + dz * dz || 1e-9;
  const t = clamp(((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l2, 0, 1);
  const cx = ax + dx * t - px, cy = ay + dy * t - py, cz = az + dz * t - pz;
  return cx * cx + cy * cy + cz * cz;
}

function slab(a: Vec3, b: Vec3, c: number[], s: number[], pad: number): [number, number, number] | null {
  let tmin = 0, tmax = 1, axis = 0, sign = 1;
  const A = [a.x, a.y, a.z], B = [b.x, b.y, b.z];
  for (let i = 0; i < 3; i++) {
    const o = A[i] - c[i], d = B[i] - A[i], h = s[i] / 2 + pad;
    if (Math.abs(d) < 1e-9) { if (o < -h || o > h) return null; continue; }
    let t1 = (-h - o) / d, t2 = (h - o) / d, sg = -1;
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; sg = 1; }
    if (t1 > tmin) { tmin = t1; axis = i; sign = sg; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  return [tmin, axis, sign];
}

/** Segment vs an entity's oriented hitboxes (ships: the real hull form). First hit or null. */
export function segHitEnt(e: Entity, ax: number, ay: number, az: number, bx: number, by: number, bz: number, pad = 0): HitInfo | null {
  const R = e.def.size * 0.62 + pad + 3, p = e.body.p;
  if (segPointDist2(ax, ay, az, bx, by, bz, p.x, p.y, p.z) > R * R) return null;
  qcopy(_iq, e.body.q);
  const a = vrotInv(_a, vset(_a, ax - p.x, ay - p.y, az - p.z), _iq);
  const b = vrotInv(_b, vset(_b, bx - p.x, by - p.y, bz - p.z), _iq);
  let best: HitInfo | null = null;
  const tp = e.def.turretPos;
  const naval = isNaval(e.def.cls) && typeof e.def.shape.L === 'number';
  if (naval) {
    const h = segHull(formOf(e.def), a.x, a.y, a.z, b.x, b.y, b.z);
    if (h) {
      const dlx = b.x - a.x, dly = b.y - a.y, dlz = b.z - a.z, dl = 1 / (Math.sqrt(dlx * dlx + dly * dly + dlz * dlz) || 1);
      const lx = a.x + (b.x - a.x) * h.t, ly = a.y + (b.y - a.y) * h.t, lz = a.z + (b.z - a.z) * h.t;
      const L = e.def.shape.L as number;
      best = { t: h.t, part: lz > L * 0.16 ? 'bow' : lz < -L * 0.16 ? 'stern' : 'mid', nx: h.deck ? 0 : h.side, ny: h.deck ? 1 : 0, nz: 0, lx, ly, lz, dx: dlx * dl, dy: dly * dl, dz: dlz * dl };
    }
  }
  const ty = e.aim.ty;
  for (const hb of e.def.hitboxes) {
    if (naval && HULL_PARTS.has(hb.part)) continue;
    let oa = a, ob = b;
    if (hb.part === 'turret' && tp && ty) {
      const ca = Math.cos(-ty), sa = Math.sin(-ty);
      const rot = (v: Vec3): Vec3 => { const x = v.x - tp[0], z = v.z - tp[2]; return { x: x * ca + z * sa + tp[0], y: v.y, z: -x * sa + z * ca + tp[2] }; };
      oa = rot(a); ob = rot(b);
    }
    const r = slab(oa, ob, hb.c, hb.s, pad);
    if (r && (!best || r[0] < best.t)) {
      const [t, axis, sign] = r;
      const n = [0, 0, 0]; n[axis] = sign;
      const dlx = ob.x - oa.x, dly = ob.y - oa.y, dlz = ob.z - oa.z, dl = 1 / (Math.sqrt(dlx * dlx + dly * dly + dlz * dlz) || 1);
      best = { t, part: hb.part, nx: n[0], ny: n[1], nz: n[2], lx: oa.x + (ob.x - oa.x) * t, ly: oa.y + (ob.y - oa.y) * t, lz: oa.z + (ob.z - oa.z) * t, dx: dlx * dl, dy: dly * dl, dz: dlz * dl };
    }
  }
  return best;
}

export type HitResult = 'kill' | 'pen' | 'nopen' | 'ricochet' | 'hit' | 'protected' | 'none';
export type DamageType = ShellType | 'missile' | 'torpedo' | 'blast';
export interface DamageOut { result: HitResult; dmg: number; modules: string[]; ammoRack?: boolean }

/** Resolve an impact on an entity. Mutates its health, modules, crew, fire and flooding. */
export function resolveImpact(e: Entity, hit: HitInfo, pen: number, dmg: number, type: DamageType, rnd: () => number, mul = 1): DamageOut {
  const out: DamageOut = { result: 'none', dmg: 0, modules: [] };
  const c = e.def.cls;
  const cosA = Math.abs(hit.nx * hit.dx + hit.ny * hit.dy + hit.nz * hit.dz);
  const angle = Math.acos(clamp(cosA, 0, 1));
  if (c === 'jet') {
    const d = dmg * mul;
    out.result = 'hit';
    if (hit.part === 'wing' && rnd() < 0.25 + d / 200) { e.mods.wing = Math.max(0, (e.mods.wing ?? 1) - 0.5); out.modules.push('wing'); }
    if (hit.part === 'tail' && rnd() < 0.3 + d / 200) { e.mods.control = Math.max(0, (e.mods.control ?? 1) - 0.5); out.modules.push('controls'); }
    if (hit.part === 'fuselage' && hit.lz < -e.def.size * 0.15 && rnd() < 0.25 + d / 150) { e.mods.engine = Math.max(0, (e.mods.engine ?? 1) - 0.5); out.modules.push('engine'); }
    if (hit.part === 'fuselage' && rnd() < 0.05 + d / 400) e.fire = Math.max(e.fire, 8);
    e.hp -= d; out.dmg = d;
    return out;
  }
  if (isNaval(c)) return shipImpact(e, hit, pen, dmg * mul, type, angle, rnd, out);
  const ar = e.def.armor!;
  let base: number, zone: string;
  if (hit.part === 'turret') {
    if (hit.ny > 0.5) { base = ar.top; zone = 'turret-top'; }
    else if (hit.nz > 0.5) { base = ar.turretFront; zone = 'turret-front'; }
    else if (hit.nz < -0.5) { base = ar.turretSide * 0.75; zone = 'turret-rear'; }
    else { base = ar.turretSide; zone = 'turret-side'; }
  } else {
    if (hit.ny > 0.5 || hit.ny < -0.5) { base = ar.top; zone = 'top'; }
    else if (hit.nz > 0.5) { base = ar.front; zone = 'front'; }
    else if (hit.nz < -0.5) { base = ar.rear; zone = 'rear'; }
    else { base = ar.side; zone = 'side'; }
  }
  if (zone === 'front') base *= hit.ly < 0.9 ? 0.5 : 0.8;
  else if (zone === 'turret-front') base *= Math.abs(hit.lx) < 0.45 ? 0.6 : 0.85;
  const eff = base / Math.max(0.3, cosA);
  const ricoAngle = type === 'APFSDS' ? 1.3 : type === 'HEAT' || type === 'missile' ? 1.4 : type === 'AP' ? 1.1 : 1.25;
  if (angle > ricoAngle && type !== 'blast' && rnd() < 0.8) { out.result = 'ricochet'; return out; }
  let p = pen * (0.92 + rnd() * 0.16);
  if ((type === 'HEAT' || type === 'missile') && e.def.shape.era && (zone === 'front' || zone === 'turret-front' || zone === 'side')) p *= 0.75;
  if (p < eff) {
    out.result = 'nopen';
    if (zone === 'side' && hit.ly < 1.0 && dmg > 120 && rnd() < 0.5) { e.mods.tracks = 0; out.modules.push('tracks'); }
    if (type === 'HE' || type === 'HESH' || type === 'blast') {
      const chip = Math.max(0, dmg * 0.12 * (1 - eff / 400)) * mul;
      if (chip > 0) { e.hp -= chip; out.dmg = chip; }
      if (rnd() < 0.2) { e.mods.gun = Math.max(0, (e.mods.gun ?? 1) - 0.5); out.modules.push('gun'); }
    }
    return out;
  }
  out.result = 'pen';
  const over = clamp((p - eff) / Math.max(eff, 30), 0, 0.6);
  let d = dmg * (1 + over) * mul;
  const hit2 = (name: string, chance: number) => { if (rnd() < chance) { e.mods[name] = 0; out.modules.push(name); return true; } return false; };
  let crewLoss = 0;
  const frontEngine = !!e.def.frontEngine;
  switch (zone) {
    case 'front':
      if (frontEngine) { hit2('engine', 0.75); crewLoss = rnd() < 0.25 ? 1 : 0; d *= 0.7; }
      else { crewLoss = rnd() < 0.55 ? 1 : 0; hit2('tracks', hit.ly < 1.0 ? 0.4 : 0.05); hit2('ammo', 0.12); }
      break;
    case 'side':
      if (hit.ly < 1.0) hit2('tracks', 0.6);
      if (hit.lz < -e.def.size * 0.15) hit2('engine', 0.7); else { crewLoss = rnd() < 0.6 ? 1 : 0; hit2('ammo', 0.3); }
      break;
    case 'rear': hit2('engine', 0.85); if (frontEngine) crewLoss = rnd() < 0.4 ? 1 : 0; break;
    case 'top': crewLoss = rnd() < 0.5 ? 1 : 0; hit2('engine', 0.3); hit2('ammo', 0.15); break;
    default:
      crewLoss = rnd() < 0.65 ? 1 : 0; hit2('gun', 0.35); hit2('turret', 0.35); hit2('ammo', zone === 'turret-rear' ? 0.5 : 0.18);
      if (e.def.cls === 'atgm') hit2('launcher', 0.5);
  }
  if (d > 280 && rnd() < 0.4) crewLoss++;
  if (type === 'HE' || type === 'HESH') crewLoss += rnd() < 0.5 ? 1 : 0;
  e.crew = Math.max(0, e.crew - crewLoss);
  if (crewLoss) out.modules.push('crew');
  if (out.modules.includes('ammo')) {
    const det = (1 - (e.def.ammoSafety ?? 0.5)) * 0.65;
    if (rnd() < det) { out.ammoRack = true; e.hp = 0; }
  }
  if (out.modules.includes('engine') && rnd() < 0.3) e.fire = Math.max(e.fire, 12);
  e.hp -= d; out.dmg = d;
  if (e.crew <= Math.max(1, Math.floor(e.maxCrew / 3))) e.hp = Math.min(e.hp, 0);
  return out;
}

function shipImpact(e: Entity, hit: HitInfo, pen: number, dmg: number, type: string, angle: number, rnd: () => number, out: DamageOut): DamageOut {
  const ar = e.def.armor!;
  const L = typeof e.def.shape.L === 'number' ? e.def.shape.L : e.def.size;
  const above = hit.part === 'superstructure' || hit.part === 'gunhouse';
  const comp = hit.part === 'bow' ? 0 : hit.part === 'stern' ? 2 : above ? (hit.lz > L * 0.16 ? 0 : hit.lz < -L * 0.16 ? 2 : 1) : 1;
  const deck = hit.ny > 0.5;
  const base = deck ? ar.top : ar.side;
  const eff = base / Math.max(0.25, Math.cos(angle));
  if (type === 'torpedo') {
    const d = dmg * (1 - Math.min(0.45, ar.side / 900));
    out.result = 'pen';
    e.breach[comp] = Math.min(0.08, e.breach[comp] + 0.012 + d / 40000);
    out.modules.push('flooding');
    if (rnd() < 0.25) { e.mods.engine = 0; out.modules.push('engine'); }
    e.comp[comp] -= d; e.hp -= d; out.dmg = d;
    if (e.comp[comp] < 0) e.hp = Math.min(e.hp, e.maxHp * 0.15 * (e.comp.filter((c) => c > 0).length - 1));
    return out;
  }
  if (type === 'AP' && angle > 1.15 && rnd() < 0.7) { out.result = 'ricochet'; return out; }
  let d: number;
  if (pen >= eff) { out.result = 'pen'; d = dmg; }
  else { out.result = 'nopen'; d = dmg * (type === 'HE' ? 0.45 : type === 'missile' ? 0.6 : 0.15); }
  if (type === 'HE' && rnd() < 0.25) { e.fire = Math.max(e.fire, 25); out.modules.push('fire'); }
  if (type === 'missile' && rnd() < 0.5) { e.fire = Math.max(e.fire, 30); out.modules.push('fire'); }
  if (hit.ly < 0.5 && !above && (out.result === 'pen' || type === 'missile')) {
    e.breach[comp] = Math.min(0.05, e.breach[comp] + 0.006 + d / 60000);
    out.modules.push('flooding');
  }
  if (out.result === 'pen' && rnd() < (hit.part === 'gunhouse' ? 0.15 : 0.08)) { e.mods.turret = 0; out.modules.push('turret'); }
  if (out.result === 'pen' && hit.part === 'superstructure' && rnd() < 0.2) { e.mods.radar = 0; out.modules.push('radar'); }
  if (out.result === 'pen' && comp === 2 && rnd() < 0.08) { e.mods.engine = 0; out.modules.push('engine'); }
  if (out.result === 'pen' && comp === 1 && pen > 600 && dmg > 2000 && rnd() < 0.025) { out.ammoRack = true; e.hp = 0; }
  e.comp[comp] -= d;
  e.hp -= d; out.dmg = d;
  if (e.comp[comp] < 0) e.hp = Math.min(e.hp, e.maxHp * 0.15 * (e.comp.filter((c) => c > 0).length - 1));
  return out;
}

export function blastFactor(dist: number, radius: number) {
  if (dist >= radius) return 0;
  const t = 1 - dist / radius;
  return t * t;
}

// ------------------------------------------------------------------ structures (new)
/** Integrity of a structure from its size and kind (game units; a 10 m house ~ 600, a hangar ~ 2500). */
export function structureIntegrity(w: number, d: number, h: number, type: string): number {
  const vol = Math.max(30, w * d * h);
  const k = type === 'bunker' ? 3 : type === 'tower' || type === 'skyscraper' ? 0.6 : type === 'container' || type === 'shed' || type === 'tank' ? 0.8 : type === 'crane' ? 0.4 : 1;
  return Math.round(Math.min(9000, 120 + Math.pow(vol, 0.62) * 9) * k);
}
/** How much of a round's damage a structure takes: explosives full, kinetic rounds little. */
export function structureDamage(type: DamageType, dmg: number, pen: number): number {
  switch (type) {
    case 'HE': case 'HESH': case 'missile': case 'blast': case 'torpedo': return dmg;
    case 'HEAT': return dmg * 0.6;
    case 'AP': return dmg * 0.5 + pen * 0.1;
    case 'SAP': return dmg * 0.7;
    case 'HEI': return dmg * 0.25;
    default: return dmg * 0.06; // APFSDS, APDS, bullets
  }
}
