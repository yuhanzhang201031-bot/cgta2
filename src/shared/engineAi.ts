// 电脑飞行员在发动机停车以后怎么飞：先压机头保住速度，能重启就重启；彻底坏了就滑翔回自己的机场，
// 赶不到就近迫降。只要还有一台在转，就照常打仗，顺手把停掉的那台启动回来。
import { Vector3 } from 'three';
import type { Ent } from './entity';
import type { Match } from './match';
import { ENGINE, pressStart } from './engineOut';
import { onOwnAirfield } from './landRepair';
import { clamp } from './noise';
import { airAutopilot, forwardOf } from './physics';

interface Brain { trig: number; flareCd: number; downAt?: number }

/** 返回真表示这一步由这里飞 */
export function glidePilot(m: Match, e: Ent, brain: unknown, dt: number, skill: number): boolean {
  const g = e.eng; if (!g || g.running === g.n) return false;
  const b = brain as Brain, s = e.s, inp = e.inp;
  if (g.stopped && !g.starting) {
    const [quick, slow] = ENGINE.botDelayS;
    if (g.botAt < 0) g.botAt = m.t + slow + (quick - slow) * skill + m.rnd();
    if (m.t >= g.botAt && g.why(e, m.t) === 'ok') pressStart(m, e);
  }
  if (!g.out) return false;
  const fwd = forwardOf(s.q, new Vector3());
  inp.throttle = 0; inp.ab = false; inp.brake = false; inp.yaw = inp.steer = 0;
  inp.ax = s.x + fwd.x * 2000; inp.ay = s.y + fwd.y * 2000; inp.az = s.z + fwd.z * 2000;
  e.lockTarget = -1;
  if (s.onGround) {
    // stop on the wheels. The own airfield's ground crew mends it; anywhere else the pilot leaves the aircraft
    inp.pitch = inp.roll = 0; inp.brake = true;
    if (s.speed > 1 || g.stopped || onOwnAirfield(m.w.airfields, e.team, s.x, s.z)) b.downAt = undefined;
    else if (m.t - (b.downAt ??= m.t) > 5) m.kill(e, e.lastDamager, 'crash');
    return true;
  }
  b.flareCd -= dt;
  if (b.flareCd <= 0 && m.miss.some((x) => x.target === e.id && !x.lost && Math.hypot(x.x - s.x, x.y - s.y, x.z - s.z) < 2500) && m.rnd() < 0.4 + skill * 0.6) { m.entAction(e, 'flare'); b.flareCd = 1.1 - skill * 0.5; }
  const ground = (x: number, z: number) => Math.max(0, m.w.heightAt(x, z), m.w.buildingTopNear(x, z, 30)), agl = s.y - ground(s.x, s.z);
  // home, or straight on when there is height to lose for a start
  const af = m.w.airfields.find((a) => a.team === e.team), fh = Math.hypot(fwd.x, fwd.z) || 1;
  const dir = new Vector3(fwd.x / fh, 0, fwd.z / fh);
  if (af && !g.stopped && agl > 60) {
    // toward the near end of the runway, then along it
    const ux = Math.sin(af.heading), uz = Math.cos(af.heading), along = (s.x - af.x) * ux + (s.z - af.z) * uz, k = along < 0 ? -1 : 1;
    const ex = af.x + ux * k * af.length * 0.45, ez = af.z + uz * k * af.length * 0.45, near = Math.hypot(ex - s.x, ez - s.z) < 500;
    dir.set(near ? -ux * k : ex - s.x, 0, near ? -uz * k : ez - s.z).normalize();
  }
  // turn no harder than the speed left allows
  const side = dir.x * (fwd.z / fh) - dir.z * (fwd.x / fh), front = (dir.x * fwd.x + dir.z * fwd.z) / fh;
  if (front < 0.8) { const t = (Math.sign(side) || 1) * 0.6; dir.set((fwd.x + fwd.z * t) / fh, 0, (fwd.z - fwd.x * t) / fh).normalize(); }
  // nose down until the speed is right: the start speed when a start is possible, else the best glide
  const want = Math.max(g.glideSpeed, g.stopped ? g.startSpeed * 1.15 : 0);
  dir.y = clamp((s.speed - want) * 0.012 - 0.12, -0.7, 0.12);
  if (g.starting) dir.y = Math.min(dir.y, -0.1);
  // the last metres: wheels down, hold it off
  if (!g.stopped && agl < 220) s.gear = true;
  if (agl < 90) dir.y = Math.max(dir.y, agl < 14 ? -0.02 : -0.07 - agl * 0.0012);
  // a hill ahead
  for (let k = 1; k <= 3; k++) if (ground(clamp(s.x + s.vx * k, -m.w.half, m.w.half), clamp(s.z + s.vz * k, -m.w.half, m.w.half)) > s.y + s.vy * k && s.speed > want * 0.8) dir.y = Math.max(dir.y, 0.15);
  const c = airAutopilot(s, dir.normalize());
  inp.pitch = c.pitch; inp.roll = c.roll; inp.yaw = c.yaw;
  if (s.speed < want * 0.6) inp.pitch = Math.min(inp.pitch, 0.1);
  return true;
}
