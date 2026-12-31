// 电脑飞机受伤以后怎么飞：还能飞就轻点拉杆往自家机场方向撤，飞不住了就弃机，功劳算给打伤它的人。
import type { Ent } from './entity';
import type { Match } from './match';
import { Vector3 } from 'three';
import { airAutopilot, forwardOf, pitchForLoad } from './physics';
import { autoLimiter, bit, partFrac, safeG } from './airparts';

const WINGS = bit('wingL') | bit('wingR'), TAIL = bit('tail'), ENGS = bit('engL') | bit('engR');
/** 掉了这些就没法再打了：一侧机翼、机尾，或者发动机全没 */
export function crippled(e: Ent): boolean {
  const p = e.parts;
  if (!p?.lost) return false;
  return !!(p.lost & (WINGS | TAIL)) || (p.hp[11] <= 0 && (p.max[12] <= 0 || p.hp[12] <= 0)) && !!(p.lost & ENGS);
}
/** 撤退多少秒以后弃机（电脑不会降落） */
const BAIL_S = 25;

/** 受了重伤的电脑飞机这一步怎么飞。返回 true 表示已经处理完，不用再走平时的空战逻辑。 */
export function limpHome(m: Match, e: Ent, dt: number): boolean {
  const p = e.parts;
  if (!p || !crippled(e) || e.s.onGround) { if (p) p.limp = 0; return false; }
  const s = e.s, inp = e.inp;
  p.limp = (p.limp ?? 0) + dt;
  const agl = s.y - Math.max(0, m.w.heightAt(s.x, s.z));
  // 掉了机翼翻滚起来、又低又救不回来，或者已经撤了一阵子：弃机
  if (p.limp > BAIL_S || (p.limp > 4 && agl < 350 && s.vy < -25)) { m.kill(e, -1, 'bail'); return true; }
  const af = m.w.airfields[m.w.spawns[e.team].airfield], home = af ? [af.x, af.z] : [m.w.spawns[e.team].air[0].x, m.w.spawns[e.team].air[0].z];
  const f = forwardOf(s.q, new Vector3()), d = new Vector3(home[0] - s.x, 0, home[1] - s.z).normalize();
  // 慢慢转，不急拉
  const h = Math.hypot(f.x, f.z) || 1, dir = new Vector3(f.x / h * 1.6 + d.x, 0, f.z / h * 1.6 + d.z).normalize();
  dir.y = agl < 900 ? 0.18 : 0.02;
  const c = airAutopilot(s, dir.normalize());
  inp.throttle = 1; inp.ab = s.speed < e.def.maxSpeed * .8; inp.brake = false; inp.steer = 0;
  inp.pitch = Math.max(-.4, Math.min(.35, c.pitch)); inp.roll = c.roll; inp.yaw = c.yaw * .5;
  inp.ax = s.x + f.x * 2000; inp.ay = s.y + f.y * 2000; inp.az = s.z + f.z * 2000;
  if (e.flight) e.flight.pst = false;
  if (m.miss.some((x) => x.target === e.id && x.warn) && m.rnd() < dt * .8) m.entAction(e, 'flare');
  if (e.brain) e.brain.trig = 0;
  return true;
}

/** 没有电传限制器的飞机：机翼伤了以后，电脑飞行员自己收着点拉，不把自己的翅膀拉断 */
export function easePull(e: Ent, control: number) {
  const p = e.parts;
  if (!p || autoLimiter(e.def)) return;
  const g = safeG(e.def, partFrac(p));
  if (g < (e.def.gmax ?? 9)) e.inp.pitch = Math.min(e.inp.pitch, pitchForLoad(e.def, e.s, g, control));
}
