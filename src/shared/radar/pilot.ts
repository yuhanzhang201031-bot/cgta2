// 电脑飞行员知道什么：只有自己的雷达搜到的、自己眼睛看见的、告警器听到的。看丢了只记得最后看到的地方。
// 电脑飞行员（ai.ts、duelAi.ts）要找目标时问这里，不直接读敌人的真实位置。数值集中在 PILOT。
import type { Match } from '../match';
import type { Ent } from '../entity';
import { isAir } from '../vehicles';
import type { RadarCore } from './core';
import type { Eyes } from './eyes';

export const PILOT = {
  /** 第一次看见以后多久才反应过来，秒：最差的飞行员和最好的 */
  slowS: 3, fastS: 0.3,
  /** 看丢以后记多久，秒：最差和最好 */
  forgetS: 7, keepS: 20,
  /** 看丢以后还按原来的速度往前推几秒；飞到离那里这么近还没看见就放弃 */
  pushS: 4, thereM: 800,
  /** 多久没更新就不能开火，秒 */
  freshS: 0.6,
  /** 从这个水平开始会低飞、会横着飞躲锁定（困难是 0.75） */
  skilled: 0.7,
  /** 先还手：看得见对方、有弹、在 standFarM 以内，就先转过去锁它打一枚；被锁住却还没找到人，就先朝告警的方向转过去找。最多硬顶 standS 秒（只被锁住、没有导弹来时算一半）；来袭导弹近到 standM 就不顶了 */
  standS: 7, standFarM: 7000, standM: 2400,
  /** 横着飞躲锁定：躲几秒，再过几秒才会再躲；敌机近到这么多就不躲，直接打 */
  beamS: 6, beamGapS: 10, beamNearM: 2600,
  /** 低飞接近：被雷达搜着、附近没有敌人时压到离地多高 */
  lowM: 350,
  /** 只用在大地图：锁我的、或我正要去打的敌机还在这么远以外，空空弹都够不着（最远 13 公里），就不躲也不压低，接着飞 */
  farM: 14000,
  /** 一次最多低飞多久，歇多久再来；锁定断了以后再横飞多久；然后朝告警器说的方向找多久 */
  lowS: 8, lowGapS: 20, brokeS: 1.5, seekS: 9, stayS: 6,
};
/** 记得的一个目标。ghost 是给电脑飞行员看的替身：位置和速度是记得的，不是真的 */
interface Track { since: number; at: number; eye: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; ghost: Ent; ps: any; real: Ent; moved: number }

export class Pilots {
  private mind = new Map<number, Map<number, Track>>();
  constructor(readonly m: Match, readonly core: RadarCore, readonly eyes: Eyes) {}
  reset() { this.mind.clear(); }
  drop(id: number) { this.mind.delete(id); }
  private skill(e: Ent) { return this.m.players.get(e.owner)?.skill ?? 0.6; }

  /** 每步在雷达和眼睛之后叫。只管电脑开的飞机，轮流来，每架每 4 步整理一次；替身等有人问才推到现在 */
  step(list: Iterable<Ent>) {
    const now = this.m.tick, hz = this.core.hz;
    for (const e of list) {
      if (e.kind !== 'veh' || !this.m.players.get(e.owner)?.bot) continue;
      if (!e.alive) { this.mind.delete(e.id); continue; }
      if ((now + e.id) % 4) continue;
      let k = this.mind.get(e.id); if (!k) this.mind.set(e.id, (k = new Map()));
      for (const id of this.eyes.list(e.id)) { const t = this.m.ents.get(id); if (t?.alive) this.note(k, t, t.s.x, t.s.y, t.s.z, t.s.vx, t.s.vy, t.s.vz, now, true); }
      for (const c of this.core.known(e.id)) { if (this.eyes.sees(e.id, c.id)) continue; const t = this.m.ents.get(c.id); if (t?.alive) this.note(k, t, c.x, c.y, c.z, c.vx, c.vy, c.vz, c.seen, false); }
      const keep = (PILOT.forgetS + (PILOT.keepS - PILOT.forgetS) * this.skill(e)) * hz;
      for (const [id, t] of k) { if (!this.m.ents.get(id)?.alive || now - t.at > keep) k.delete(id); }
    }
  }
  private note(k: Map<number, Track>, t: Ent, x: number, y: number, z: number, vx: number, vy: number, vz: number, at: number, eye: boolean) {
    let q = k.get(t.id);
    if (!q) { const ps = Object.create(t.s); const ghost = Object.create(t) as Ent; Object.defineProperty(ghost, 's', { value: ps }); k.set(t.id, (q = { since: this.m.tick, at, eye, x, y, z, vx, vy, vz, ghost, ps, real: t, moved: -1 })); }
    if (at < q.at) return;
    q.at = at; q.eye = eye; q.x = x; q.y = y; q.z = z; q.vx = vx; q.vy = vy; q.vz = vz;
  }
  /** 把替身推到现在：从最后看到的地方按原来的速度往前，最多推几秒 */
  private push(t: Track, now: number) {
    if (t.moved === now) return; t.moved = now;
    const age = Math.min(PILOT.pushS, (now - t.at) / this.core.hz), p = t.ps, w = this.m.w;
    set(p, 'x', t.x + t.vx * age); set(p, 'z', t.z + t.vz * age); set(p, 'y', Math.max(t.y + t.vy * age, Math.max(0, w.heightAt(p.x, p.z)) + 2));
    set(p, 'vx', t.vx); set(p, 'vy', t.vy); set(p, 'vz', t.vz); set(p, 'speed', Math.sqrt(t.vx * t.vx + t.vy * t.vy + t.vz * t.vz));
  }

  private track(e: Ent, id: number) {
    const now = this.m.tick, t = this.mind.get(e.id)?.get(id); if (!t || now - t.since < (PILOT.slowS + (PILOT.fastS - PILOT.slowS) * this.skill(e)) * this.core.hz) return undefined;
    if (t.moved !== now && t.real.alive && this.eyes.sees(e.id, id)) { const s = t.real.s; t.at = now; t.eye = true; t.x = s.x; t.y = s.y; t.z = s.z; t.vx = s.vx; t.vy = s.vy; t.vz = s.vz; } // 正看着：位置是真的
    this.push(t, now); return t;
  }
  /** 这个目标在他脑子里是什么样。不知道就是空 */
  picture(e: Ent, id: number): Ent | undefined { return this.track(e, id)?.ghost; }
  /** 看丢多久了，秒。0 是正看着 */
  stale(e: Ent, id: number) { const t = this.track(e, id); return t ? (this.m.tick - t.at) / this.core.hz : 1e9; }
  /** 可以开火吗：刚刚还看着（眼睛或雷达）。雷达两次扫描之间也算 */
  fresh(e: Ent, id: number) { const t = this.track(e, id); return !!t && (this.m.tick - t.at <= PILOT.freshS * this.core.hz || this.core.supports(e.id, id, false)); }
  /** 知道的敌人，近的在前。d 是到他以为的位置的距离 */
  enemies(e: Ent, ok: (t: Ent) => boolean, max: number): { t: Ent; d: number }[] {
    const out: { t: Ent; d: number }[] = [], k = this.mind.get(e.id); if (!k) return out;
    for (const id of k.keys()) { const t = this.track(e, id); if (!t || t.ghost.team === e.team || !ok(t.ghost)) continue; const d = Math.hypot(t.ps.x - e.s.x, t.ps.y - e.s.y, t.ps.z - e.s.z); if (d < max) out.push({ t: t.ghost, d }); }
    return out.sort((a, b) => a.d - b.d || a.t.id - b.t.id);
  }
  /** 去最后看到的地方，到了还没看见：忘掉它，去别处找 */
  arrived(e: Ent, id: number) {
    const k = this.mind.get(e.id), t = k?.get(id); if (!k || !t || (this.m.tick - t.at) / this.core.hz < 2.5) return false;
    this.push(t, this.m.tick); if (Math.hypot(t.ps.x - e.s.x, t.ps.y - e.s.y, t.ps.z - e.s.z) > PILOT.thereM) return false; k.delete(id); return true;
  }
}
const set = (o: any, k: string, v: number) => { if (Object.prototype.hasOwnProperty.call(o, k)) o[k] = v; else Object.defineProperty(o, k, { value: v, writable: true, enumerable: true, configurable: true }); };
export const airTarget = (t: Ent) => isAir(t.def.cls) || t.kind === 'drone';
