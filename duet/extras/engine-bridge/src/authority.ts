// Movement authority. V165 clients simulate their own vehicle and report its state ('st'); the server only rejects
// teleports (match.ts applyState). The new core is server-authoritative by default (PLAN.md 5.5, section 10 item 3).
// While V165 clients are still in use, the bridge can accept their reports: same checks as V165, plus the movement
// model's envelope when it gives a higher top speed. Under server authority the core ignores reports (core-port.ts).
import type { Entity } from '../../engine-core/src/sim/entity.ts';
import type { SimState } from '../../engine-core/src/sim/state.ts';
import { clamp, forwardOf, qnorm, v3 } from '../../engine-core/src/core/math.ts';
import { stopAtSea } from '../../engine-core/src/movement/legacyAir.ts';
import { kill } from '../../engine-core/src/sim/lifecycle.ts';
import type { BodyReport, CommandResult } from './commands.ts';

const lastReport = new WeakMap<Entity, number>();
const _f = v3();

/** Highest believable speed for a report (V165: (abSpeed or maxSpeed) x 1.5 + 40). */
export function reportSpeedLimit(e: Entity): number {
  const top = Math.max(e.def.abSpeed ?? e.def.maxSpeed, e.model.envelope(e.def).maxSpeed || 0);
  return top * 1.5 + 40;
}

/** Check and apply a client-reported body. Returns why it was refused ('teleport' -> the room sends V165 'corr'). */
export function applyStateReport(s: SimState, e: Entity, r: BodyReport): CommandResult {
  const nums = [...r.p, ...r.q, r.speed, r.ty, r.tp, ...r.aim, r.thr, r.cp, r.cr, r.cy];
  if (nums.some((v) => typeof v !== 'number' || !Number.isFinite(v))) return { ok: false, why: 'bad' };
  const b = e.body;
  const dtSince = Math.max(0.02, s.t - (lastReport.get(e) ?? s.t - 0.05));
  const moved = Math.hypot(r.p[0] - b.p.x, r.p[2] - b.p.z);
  const maxV = reportSpeedLimit(e);
  if (moved > maxV * dtSince + 60 && s.t - e.spawnT > 1) return { ok: false, why: 'teleport' };
  if (!s.terrain.inBounds(r.p[0], r.p[2], -1500)) return { ok: false, why: 'bounds' };
  lastReport.set(e, s.t);
  b.p.x = r.p[0]; b.p.y = r.p[1]; b.p.z = r.p[2];
  b.q.x = r.q[0]; b.q.y = r.q[1]; b.q.z = r.q[2]; b.q.w = r.q[3]; qnorm(b.q);
  b.speed = clamp(r.speed, -50, maxV);
  e.aim.ty = r.ty; e.aim.tp = clamp(r.tp, -0.5, 1.6);
  e.ctl.ax = r.aim[0]; e.ctl.ay = r.aim[1]; e.ctl.az = r.aim[2];
  const d = e.drive;
  d.thr = r.thr; d.cp = r.cp; d.cr = r.cr; d.cy = r.cy; d.gear = r.gear; d.ab = r.ab; d.brk = r.brake;
  e.ctl.gear = r.gear;
  b.onGround = r.onGround;
  const f = forwardOf(b.q, _f);
  b.v.x = f.x * b.speed; b.v.z = f.z * b.speed; b.v.y = e.isAir ? f.y * b.speed : 0;
  b.yaw = Math.atan2(f.x, f.z);
  if (e.isAir && (stopAtSea(s.terrain, b, e.def) || r.crashed)) kill(s, e, -1, 'crash');
  return { ok: true };
}
