// Reference ship model: V165 stepShip ported onto the movement port. Gun mounts are laid by combat/aiming.ts.
import { approach, clamp, qfromEulerYXZ, wrapAngle } from '../core/math.ts';
import type { VehicleDef } from '../content/schema.ts';
import type { Body, Controls, Drive, Envelope, MoveCtx, MovementModel } from './port.ts';

export const legacyNaval: MovementModel<Record<string, never>> = {
  id: 'naval.legacy',
  create: () => ({}),
  clone: () => ({}),
  envelope: (def): Envelope => ({ maxSpeed: def.maxSpeed * 1.2 + 2, maxAccel: def.accel * 2 + 2, maxTurnRate: def.turn * 1.2 + 0.05, maxClimb: 2 }),
  settle(b) { b.p.y = 0; b.onGround = false; },
  step(b: Body, _s, inp: Controls, d: Drive, def: VehicleDef, ctx: MoveCtx) {
    const world = ctx.terrain, dt = ctx.dt, mods = ctx.mods, t = ctx.t;
    const L = def.shape.L as number, draft = def.shape.draft as number, B = def.shape.B as number;
    const thr = clamp(inp.throttle, -0.4, 1);
    d.thr = thr;
    const target = (thr >= 0 ? thr * def.maxSpeed : thr * 2.5 * (def.reverse ?? 5)) * (1 - mods.flood * 0.55) * mods.engine;
    b.speed = approach(b.speed, target, def.accel * dt);
    const yr = inp.steer * def.turn * clamp(Math.abs(b.speed) / (def.maxSpeed * 0.35), 0.12, 1) * (b.speed < -0.3 ? -1 : 1);
    b.yaw = wrapAngle(b.yaw - yr * dt);
    b.w.y = yr;
    const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    const ox = b.p.x, oz = b.p.z;
    b.p.x += fx * b.speed * dt; b.p.z += fz * b.speed * dt;
    const minDepth = -(draft * 0.7);
    const pts: [number, number][] = [[0, L * 0.48], [0, -L * 0.46], [B * 0.5, 0], [-B * 0.5, 0], [B * 0.35, L * 0.3], [-B * 0.35, L * 0.3]];
    const HALF = world.size / 2;
    const out = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) - (HALF - 60);
    let blocked = out(b.p.x, b.p.z) > 0 && out(b.p.x, b.p.z) >= out(ox, oz);
    const rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw);
    for (const [lx, lz] of pts) {
      if (blocked) break;
      const px = b.p.x + rx * lx + fx * lz, pz = b.p.z + rz * lx + fz * lz;
      if (world.heightAt(px, pz) > minDepth || world.pierAt(px, pz, 2)) blocked = true;
    }
    if (blocked) { b.p.x = ox; b.p.z = oz; b.speed *= -0.25; }
    b.p.y = -mods.flood * draft * 0.65 + Math.sin(t * 0.6 + b.p.x * 0.01) * 0.35;
    b.pitch = Math.sin(t * 0.45 + b.p.z * 0.01) * 0.006 + mods.flood * 0.02;
    b.roll = Math.sin(t * 0.37) * 0.012 + yr * 0.6 * Math.sign(b.speed);
    qfromEulerYXZ(b.q, -b.pitch, b.yaw, b.roll);
    b.v.x = fx * b.speed; b.v.z = fz * b.speed; b.v.y = 0;
  },
};
