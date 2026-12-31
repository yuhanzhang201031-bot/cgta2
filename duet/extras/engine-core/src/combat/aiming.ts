// Turret and gun laying (ported from V165 physics.ts): tank turrets with the two-axis stabiliser, ship gun mounts
// with arcs, firing cut-outs and ballistic elevation. The aim point is the entity's control aim (ctl.ax/ay/az).
import { approach, approachAngle, clamp, smoothstep, vrot, vrotInv, vset, wrapAngle, type Vec3 } from '../core/math.ts';
import type { ShellSpec, SlotOf, VehicleDef } from '../content/schema.ts';
import type { MobilityMods } from '../movement/port.ts';
import type { Entity } from '../sim/entity.ts';
import { shellPitchFast } from './ballistics.ts';

const _v: Vec3 = { x: 0, y: 0, z: 0 }, _v2: Vec3 = { x: 0, y: 0, z: 0 }, _v3: Vec3 = { x: 0, y: 0, z: 0 };

/** Turret pivot in world space. */
export function turretWorld(e: Entity, out: Vec3 = { x: 0, y: 0, z: 0 }): Vec3 {
  const tp = e.def.turretPos ?? [0, 2, 0], b = e.body;
  vrot(out, vset(_v3, tp[0], tp[1], tp[2]), b.q);
  out.x += b.p.x; out.y += b.p.y; out.z += b.p.z;
  return out;
}
export function elevLimits(def: VehicleDef, relYaw: number): [number, number] {
  const lo = def.minElev ?? -0.15, hi = def.maxElev ?? 0.35;
  const rear = smoothstep(1.9, 2.5, Math.abs(wrapAngle(relYaw)));
  return [lo + (Math.max(lo, def.rearMinElev ?? -0.03) - lo) * rear, hi];
}
/** Direction the gun barrel points (world). */
export function gunDir(e: Entity, out: Vec3 = { x: 0, y: 0, z: 0 }): Vec3 {
  const a = e.aim;
  vset(out, Math.sin(a.ty) * Math.cos(a.tp), Math.sin(a.tp), Math.cos(a.ty) * Math.cos(a.tp));
  return vrot(out, out, e.body.q);
}
/** Gun trunnion in world space. */
export function gunOrigin(e: Entity, out: Vec3 = { x: 0, y: 0, z: 0 }): Vec3 {
  const def = e.def, tp = def.turretPos ?? [0, 2, 0], gp = def.gunPivot;
  if (!gp) return turretWorld(e, out);
  const c = Math.cos(e.aim.ty), sn = Math.sin(e.aim.ty), b = e.body;
  vrot(out, vset(out, tp[0] + gp[0] * c + gp[2] * sn, tp[1] + gp[1], tp[2] - gp[0] * sn + gp[2] * c), b.q);
  out.x += b.p.x; out.y += b.p.y; out.z += b.p.z;
  return out;
}
export function muzzlePos(e: Entity, out: Vec3 = { x: 0, y: 0, z: 0 }): Vec3 {
  gunOrigin(e, out);
  const d = gunDir(e, _v2), L = e.def.gunLen ?? 4;
  out.x += d.x * L; out.y += d.y * L; out.z += d.z * L;
  return out;
}

/** Remember the gun's world direction before the hull moves (stabiliser input). Call before the movement step. */
export function captureGun(e: Entity) { if (e.domain === 'ground') gunDir(e, e.aim.gw); }

function stabilise(e: Entity, dt: number, mods: MobilityMods) {
  if (mods.turret <= 0) return;
  const gl = vrotInv(_v, e.aim.gw, e.body.q);
  const ty = Math.atan2(gl.x, gl.z), tp = Math.atan2(gl.y, Math.hypot(gl.x, gl.z));
  const rate = 2.5 * dt * mods.turret;
  e.aim.ty = approachAngle(e.aim.ty, ty, rate);
  const [lo, hi] = elevLimits(e.def, e.aim.ty);
  e.aim.tp = clamp(approach(e.aim.tp, tp, rate), lo, hi);
}

export function aimTurret(e: Entity, dt: number, mods: MobilityMods) {
  const def = e.def, c = e.ctl;
  const piv = turretWorld(e, _v);
  const tru = gunOrigin(e, _v3);
  const d = vrotInv(_v2, vset(_v2, c.ax - piv.x, c.ay - piv.y, c.az - piv.z), e.body.q);
  const wantYaw = Math.atan2(d.x, d.z);
  e.aim.ty = approachAngle(e.aim.ty, wantYaw, (def.traverse ?? 0.7) * dt * mods.turret);
  const [lo, hi] = elevLimits(def, e.aim.ty);
  const tl = vrotInv(tru, vset(tru, c.ax - tru.x, c.ay - tru.y, c.az - tru.z), e.body.q);
  const wantPitch = clamp(Math.atan2(tl.y, Math.hypot(tl.x, tl.z)), lo, hi);
  e.aim.tp = approach(e.aim.tp, wantPitch, (def.elevate ?? 0.3) * dt * Math.max(0.3, mods.turret));
  e.aim.tp = clamp(e.aim.tp, lo, hi);
}

/** After the movement step: stabilise and lay the turret (ground), or lay the ship mounts (naval). */
export function layWeapons(e: Entity, dt: number, mods: MobilityMods) {
  if (e.domain === 'ground') {
    if (e.def.maxSpeed > 0) stabilise(e, dt, mods);
    aimTurret(e, dt, mods);
  } else if (e.domain === 'naval') aimMounts(e, dt, mods);
}

// ------------------------------------------------------------------ ship mounts
export interface MountGeom { up: number; fwd: number; len: number; gap: number; pair: number; lo: number; hi: number; rate: number; recoil: number; th: number; cal: number }
export function mountGeom(def: VehicleDef, slot: SlotOf<'battery'>, m: { scale: number }): MountGeom {
  const main = def.cls === 'battleship' && !slot.secondary;
  const lo = slot.elev?.[0] ?? (main ? -0.05 : -0.15);
  const hi = slot.elev?.[1] ?? (main ? 0.785 : 1.2);
  const rate = slot.elevRate ?? (main ? 0.14 : 0.3);
  const gs = slot.gun;
  if (gs) {
    const cal = gs.cal / 1000, bl = cal * gs.calib;
    return { up: main ? 0 : -0.6 + gs.th, fwd: gs.tr, len: bl * 0.84, gap: gs.gap, pair: gs.pair ?? 0, lo, hi, rate, recoil: Math.max(0.25, cal * 3), th: gs.th, cal };
  }
  const s = def.cls === 'battleship' && slot.secondary ? m.scale * 1.7 : m.scale;
  if (main) return { up: 0, fwd: 4.5 * s, len: 17 * s, gap: 2.3 * s, pair: 0, lo, hi, rate, recoil: 1.25 * s, th: 1.8 * s, cal: 0.4 * s };
  return { up: -0.6 + 1.3 * s, fwd: 2 * s, len: 6.5 * s, gap: 1.6 * s, pair: 0, lo, hi, rate, recoil: 0.55 * s, th: 1.3 * s, cal: 0.12 * s };
}
export function barrelLat(g: MountGeom, n: number, b: number) {
  if (n === 4 && g.pair > 0) return ((b < 2 ? -1 : 1) * g.pair) / 2 + ((b % 2 === 0 ? -1 : 1) * g.gap) / 2;
  return (b - (n - 1) / 2) * g.gap;
}
/** World muzzle of barrel b and its unit direction. */
export function barrelMuzzle(e: Entity, wi: number, mi: number, b: number, out: Vec3, dir: Vec3): Vec3 {
  const slot = e.slots[wi] as SlotOf<'battery'>, m = slot.turrets[mi], g = mountGeom(e.def, slot, m), body = e.body;
  const yawRel = e.aim.mounts[wi]?.[mi] ?? m.facing, el = e.aim.mountsP[wi]?.[mi] ?? 0;
  const lat = barrelLat(g, m.barrels, b);
  const sy = Math.sin(yawRel), cy = Math.cos(yawRel);
  const t = vrot(_v, vset(_v, m.x + sy * g.fwd + cy * lat, m.y + g.up, m.z + cy * g.fwd - sy * lat), body.q);
  const wy = body.yaw + yawRel;
  vset(dir, Math.sin(wy) * Math.cos(el), Math.sin(el), Math.cos(wy) * Math.cos(el));
  return vset(out, t.x + body.p.x + dir.x * g.len, t.y + body.p.y + dir.y * g.len, t.z + body.p.z + dir.z * g.len);
}
export function mountLoAt(lo: number, m: { cuts?: [number, number, number][] }, rel: number) {
  if (m.cuts) for (const [a, b, el] of m.cuts) if (rel >= a && rel <= b && el > lo) lo = el;
  return lo;
}
export function mountWantYaw(e: Entity, mx: number, my: number, mz: number) {
  const p = vrot(_v, vset(_v, mx, my, mz), e.body.q);
  return wrapAngle(Math.atan2(e.ctl.ax - (e.body.p.x + p.x), e.ctl.az - (e.body.p.z + p.z)) - e.body.yaw);
}
export function mountWantElev(e: Entity, wi: number, mi: number, shell: ShellSpec) {
  const w = e.slots[wi] as SlotOf<'battery'>, m = w.turrets[mi], g = mountGeom(e.def, w, m);
  const p = vrot(_v, vset(_v, m.x, m.y + g.up, m.z), e.body.q);
  const px = e.body.p.x + p.x, py = e.body.p.y + p.y, pz = e.body.p.z + p.z;
  const dist = Math.hypot(e.ctl.ax - px, e.ctl.az - pz), dy = e.ctl.ay - py;
  let el = shellPitchFast(shell, dist, dy, g.hi);
  if (el !== null) { const e2 = shellPitchFast(shell, Math.max(1, dist - g.len * Math.cos(el)), dy - g.len * Math.sin(el), g.hi); if (e2 !== null) el = e2; }
  return el === null ? null : clamp(el, g.lo, g.hi);
}
export function aimMounts(e: Entity, dt: number, mods: MobilityMods) {
  e.slots.forEach((w, wi) => {
    if (w.kind !== 'battery') return;
    const arr = e.aim.mounts[wi] || (e.aim.mounts[wi] = w.turrets.map((m) => m.facing));
    const pa = e.aim.mountsP[wi] || (e.aim.mountsP[wi] = w.turrets.map(() => 0));
    const shell = w.shells[e.aim.shellSel[wi] ?? 0] ?? w.shells[0];
    w.turrets.forEach((m, mi) => {
      const want = mountWantYaw(e, m.x, m.y, m.z);
      const lim = clamp(wrapAngle(want - m.facing), -m.arc, m.arc);
      arr[mi] = approachAngle(arr[mi] ?? 0, wrapAngle(m.facing + lim), w.traverse * dt * mods.turret);
      const g = mountGeom(e.def, w, m);
      const el = mountWantElev(e, wi, mi, shell);
      const lo = mountLoAt(g.lo, m, wrapAngle(arr[mi] - m.facing));
      pa[mi] = clamp(approach(pa[mi] ?? 0, el ?? g.hi, g.rate * dt * Math.max(0.3, mods.turret)), lo, g.hi);
    });
  });
}
/** Bearing within 2 mrad and elevation within 1.5 mrad of the solution: the mount may fire. */
export function mountCanFire(e: Entity, wi: number, mi: number) {
  const w = e.slots[wi];
  if (w.kind !== 'battery') return false;
  const m = w.turrets[mi];
  const want = mountWantYaw(e, m.x, m.y, m.z);
  const rel = wrapAngle(want - m.facing);
  if (Math.abs(rel) > m.arc) return false;
  if (Math.abs(wrapAngle(want - (e.aim.mounts[wi]?.[mi] ?? 0))) >= 0.002) return false;
  const shell = w.shells[e.aim.shellSel[wi] ?? 0] ?? w.shells[0];
  const el = mountWantElev(e, wi, mi, shell);
  if (el === null) return false;
  if (el < mountLoAt(mountGeom(e.def, w, m).lo, m, rel) - 0.0005) return false;
  return Math.abs(el - (e.aim.mountsP[wi]?.[mi] ?? 0)) < 0.0015;
}
