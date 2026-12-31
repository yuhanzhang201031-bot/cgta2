// Reference ground-vehicle model: V165 stepGround, groundContact, collideStatic and separateVehicle ported onto
// the movement port. Turret laying and the gun stabiliser live in combat/aiming.ts (they ran inside stepGround
// in V165; the aiming system calls them around the movement step in the same order).
import { approach, clamp, qfromEulerYXZ, vrot, vset, wrapAngle, type Vec3 } from '../core/math.ts';
import type { VehicleDef } from '../content/schema.ts';
import type { Surface, TerrainPort } from '../world/terrain.ts';
import type { Body, Controls, Drive, Envelope, MoveCtx, MovementModel } from './port.ts';

const SURF_SPEED: Record<Surface, number> = { grass: 0.95, sand: 0.8, rock: 0.82, snow: 0.72, road: 1.12, urban: 1.08, runway: 1.12, forest: 0.88, dirt: 0.9, seabed: 0.5 };

export function hullCapsule(def: VehicleDef) {
  const L = def.hitboxes[0].s[2], W = def.hitboxes[0].s[0];
  const r = W * 0.5 + 0.05;
  return { half: Math.max(0, L / 2 - r), r };
}

function contactPoints(L: number, W: number): [number, number][] {
  const hx = W * 0.44, hz = L * 0.46;
  return [[-hx, hz], [hx, hz], [-hx, -hz], [hx, -hz], [-hx, 0], [hx, 0], [0, hz], [0, -hz], [0, 0], [-hx, hz * 0.5], [hx, hz * 0.5], [-hx, -hz * 0.5], [hx, -hz * 0.5]];
}
const _gh: number[] = [], _go: number[] = [], _v: Vec3 = { x: 0, y: 0, z: 0 }, _p: Vec3 = { x: 0, y: 0, z: 0 };

/** Pitch and roll follow the ground under the footprint; height keeps every contact point on or above it. */
function groundContact(b: Body, def: VehicleDef, world: TerrainPort, dt: number) {
  const L = def.hitboxes[0].s[2], W = def.hitboxes[0].s[0];
  const pts = contactPoints(L, W), h = _gh, off = _go;
  const sample = () => {
    qfromEulerYXZ(b.q, -b.pitch, b.yaw, b.roll);
    for (let i = 0; i < pts.length; i++) {
      const p = vrot(_v, vset(_p, pts[i][0], 0, pts[i][1]), b.q);
      off[i] = p.y;
      h[i] = world.vehicleGroundAt(b.p.x + p.x, b.p.z + p.z, b.p.y + 1.5);
    }
  };
  sample();
  let sxx = 0, szz = 0, sz = 0, sx = 0, mean = 0;
  for (let i = 0; i < pts.length; i++) mean += h[i];
  mean /= pts.length;
  for (let i = 0; i < pts.length; i++) { const [lx, lz] = pts[i], dd = h[i] - mean; sz += lz * dd; szz += lz * lz; sx += lx * dd; sxx += lx * lx; }
  const cp = Math.cos(b.pitch) || 1, cr = Math.cos(b.roll) || 1;
  const tp = Math.atan(sz / szz / cp), tr = Math.atan(-sx / sxx / cr);
  if (dt <= 0) { b.pitch = tp; b.roll = tr; }
  else { const k = 1 - Math.exp(-dt * 7); b.pitch += (tp - b.pitch) * k; b.roll += (tr - b.roll) * k; }
  sample();
  let need = -Infinity;
  for (let i = 0; i < pts.length; i++) need = Math.max(need, h[i] - off[i]);
  if (dt <= 0 || b.p.y <= need + 0.02) { b.v.y = 0; b.p.y = need; }
  else { b.v.y -= 9.81 * dt; b.p.y += b.v.y * dt; if (b.p.y < need) { b.p.y = need; b.v.y = 0; } }
}

/** Push the hull capsule out of structures and solid boulders. */
function collideStatic(b: Body, def: VehicleDef, world: TerrainPort): boolean {
  const { half, r } = hullCapsule(def);
  const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
  let hit = false;
  for (let iter = 0; iter < 2; iter++) {
    let any = false;
    for (const k of [-1, -0.5, 0, 0.5, 1]) {
      const cx = b.p.x + fx * half * k, cz = b.p.z + fz * half * k;
      const p = vset(_p, cx, b.p.y + 0.3, cz);
      if (world.collideCircle(p, r)) { b.p.x += p.x - cx; b.p.z += p.z - cz; any = true; }
    }
    if (!any) break;
    hit = true;
  }
  return hit;
}

/** after an external push: clear of static obstacles and back on the ground */
export function refitGround(b: Body, def: VehicleDef, world: TerrainPort) { collideStatic(b, def, world); groundContact(b, def, world, 1e-3); }
/** at rest on the terrain at its position and heading */
export function settleGround(b: Body, def: VehicleDef, world: TerrainPort) {
  b.p.y = world.groundAt(b.p.x, b.p.z, b.p.y + 1.5) + 0.5;
  groundContact(b, def, world, 0);
}

/** A vehicle another one can bump into. */
export interface CapsuleBody { x: number; y: number; z: number; yaw: number; half: number; r: number }
function segSeg(p1x: number, p1z: number, d1x: number, d1z: number, p2x: number, p2z: number, d2x: number, d2z: number) {
  const rx = p1x - p2x, rz = p1z - p2z;
  const a = d1x * d1x + d1z * d1z, e = d2x * d2x + d2z * d2z, f = d2x * rx + d2z * rz;
  let sp = 0, tp = 0;
  if (a <= 1e-9 && e <= 1e-9) { sp = tp = 0; }
  else if (a <= 1e-9) { sp = 0; tp = clamp(f / e, 0, 1); }
  else {
    const c = d1x * rx + d1z * rz;
    if (e <= 1e-9) { tp = 0; sp = clamp(-c / a, 0, 1); }
    else {
      const bb = d1x * d2x + d1z * d2z, den = a * e - bb * bb;
      sp = den > 1e-9 ? clamp((bb * f - c * e) / den, 0, 1) : 0;
      tp = (bb * sp + f) / e;
      if (tp < 0) { tp = 0; sp = clamp(-c / a, 0, 1); } else if (tp > 1) { tp = 1; sp = clamp((bb - c) / a, 0, 1); }
    }
  }
  return { ax: p1x + d1x * sp, az: p1z + d1z * sp, bx: p2x + d2x * tp, bz: p2z + d2z * tp };
}
/** Separate a ground vehicle from another (capsule vs capsule); `share` of the overlap is taken by this one. */
export function separateVehicle(b: Body, def: VehicleDef, o: CapsuleBody, share = 1): boolean {
  const { half, r } = hullCapsule(def);
  const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
  if (Math.abs(o.y - b.p.y) > 3.5) return false;
  const dx0 = o.x - b.p.x, dz0 = o.z - b.p.z;
  if (dx0 * dx0 + dz0 * dz0 > (half + r + o.half + o.r) ** 2) return false;
  const ofx = Math.sin(o.yaw), ofz = Math.cos(o.yaw);
  const c = segSeg(b.p.x - fx * half, b.p.z - fz * half, fx * half * 2, fz * half * 2, o.x - ofx * o.half, o.z - ofz * o.half, ofx * o.half * 2, ofz * o.half * 2);
  let nx = c.ax - c.bx, nz = c.az - c.bz, d = Math.hypot(nx, nz);
  const min = r + o.r;
  if (d >= min) return false;
  if (d < 1e-4) { nx = b.p.x - o.x || 1; nz = b.p.z - o.z; d = Math.hypot(nx, nz); }
  nx /= d || 1; nz /= d || 1;
  const push = (min - Math.max(0, Math.min(d, min))) * share;
  b.p.x += nx * push; b.p.z += nz * push;
  const into = -(fx * nx + fz * nz) * Math.sign(b.speed || 1);
  if (into > 0.2) b.speed *= 1 - Math.min(0.9, into);
  return true;
}

export const legacyGround: MovementModel<Record<string, never>> = {
  id: 'ground.legacy',
  create: () => ({}),
  clone: () => ({}),
  envelope: (def): Envelope => ({ maxSpeed: def.maxSpeed * 1.2 + 3, maxAccel: def.accel * 2.4 * 2 + 10, maxTurnRate: def.turn * 1.2 + 0.2, maxClimb: 30 }),
  settle(b, _s, def, t) { settleGround(b, def, t); b.onGround = true; },
  step(b: Body, _s, inp: Controls, d: Drive, def: VehicleDef, ctx: MoveCtx) {
    const world = ctx.terrain, dt = ctx.dt, mods = ctx.mods;
    if (def.maxSpeed <= 0) return;
    const wheeled = !!def.shape.wheeled;
    const L = def.hitboxes[0].s[2];
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    const surf = world.surfAt(b.p.x, b.p.z);
    let sf = SURF_SPEED[surf] ?? 0.9;
    if (wheeled) sf = surf === 'road' || surf === 'urban' || surf === 'runway' ? 1.15 : sf * 0.85;
    const hA = world.vehicleGroundAt(b.p.x + fx * L * 0.5, b.p.z + fz * L * 0.5, b.p.y + 1.5), hB = world.vehicleGroundAt(b.p.x - fx * L * 0.5, b.p.z - fz * L * 0.5, b.p.y + 1.5);
    const grade = (hA - hB) / L;
    const mob = mods.engine * (mods.tracks > 0 ? 1 : 0);
    const thr = clamp(inp.throttle, -1, 1);
    let target = thr >= 0 ? thr * def.maxSpeed : thr * (def.reverse ?? 5);
    target *= sf * mob;
    target *= clamp(1 - Math.sign(b.speed || thr) * grade * 1.8, 0.1, 1.15);
    const acc = (Math.sign(target - b.speed) !== Math.sign(b.speed) && Math.abs(b.speed) > 0.5 ? 2.4 : 1) * def.accel * (inp.brake ? 2 : 1);
    b.speed = approach(b.speed, inp.brake ? 0 : target, acc * dt * (mob > 0 ? 1 : 2));
    d.thr = thr; d.brk = inp.brake;
    let yr: number;
    if (wheeled) yr = inp.steer * def.turn * clamp(Math.abs(b.speed) / 5, 0, 1) * Math.sign(b.speed || 1);
    else yr = inp.steer * def.turn * (1 - (0.35 * Math.abs(b.speed)) / def.maxSpeed) * (b.speed < -0.5 ? -1 : 1) * (mods.tracks > 0 ? 1 : 0);
    b.yaw = wrapAngle(b.yaw - yr * dt);
    b.w.y = yr;
    const nfx = Math.sin(b.yaw), nfz = Math.cos(b.yaw);
    const ox = b.p.x, oz = b.p.z;
    b.p.x += nfx * b.speed * dt; b.p.z += nfz * b.speed * dt;
    const lead = Math.sign(b.speed || 1) * L * 0.5;
    const g0 = world.vehicleGroundAt(ox + nfx * lead, oz + nfz * lead, b.p.y + 1.5), g1 = world.vehicleGroundAt(b.p.x + nfx * lead, b.p.z + nfz * lead, b.p.y + 1.5);
    const steep = (g1 - g0) / Math.max(0.01, Math.hypot(b.p.x - ox, b.p.z - oz));
    const ng = world.vehicleGroundAt(b.p.x, b.p.z, b.p.y + 1.5);
    if (ng < -1.6 || g1 < -1.6 || !world.inBounds(b.p.x, b.p.z, 30) || (steep > 1.1 && Math.abs(b.speed) > 0.1)) {
      b.p.x = ox; b.p.z = oz; b.speed *= -0.1;
    }
    if (collideStatic(b, def, world)) b.speed *= 0.6;
    groundContact(b, def, world, dt);
    b.v.x = nfx * b.speed; b.v.z = nfz * b.speed;
    b.onGround = true;
  },
};
