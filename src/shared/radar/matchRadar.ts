// 把对局接到雷达核心上：每步读飞机的位置，推进雷达，再给出快照要的数据。除了给被锁定的飞机点亮告警灯，不改对局里的任何东西。
// 服务器的房间和离线的房间用的是同一个 Match，所以两边接法一样。
import type { Match } from '../match';
import type { Ent, Missile } from '../entity';
import { RadarCore } from './core';
import type { RadarMissile, RadarUnit, WeaponInfo } from './core';
import { sensorsOf } from './specs';
import { isAir } from '../vehicles';

export interface MatchRadarOpts {
  hz?: number; seed?: number;
  /** 按哪个机型查雷达表。默认用外形编号（有的话），再用飞机编号 */
  idOf?: (e: Ent) => string;
  /** 导弹要不要照射。默认都不用，和对局现在的导弹规则一致 */
  linkOf?: (m: Missile) => Pick<RadarMissile, 'link' | 'seekerM'>;
}
const SELF = { link: 'self', seekerM: 0 } as const;

export class MatchRadar {
  readonly core: RadarCore;
  private units = new Map<number, RadarUnit>();
  private flares = new Map<number, number>();
  private last = -1;
  constructor(readonly m: Match, readonly opts: MatchRadarOpts = {}) {
    const w = m.w;
    this.core = new RadarCore({
      blocked: (a, b) => {
        const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
        return w.raycast(a.x, a.y + 2, a.z, b.x, b.y + 1, b.z, Math.max(18, Math.sqrt(dx * dx + dy * dy + dz * dz) / 250)) >= 0;
      },
      ground: (x, z) => w.heightAt(x, z),
      backdropM: w.half > 20000 ? 15000 : 4000,
    }, opts.hz ?? 40, opts.seed);
  }

  /** 每个对局步叫一次，放在所有飞机走完之后、导弹走之前 */
  step() {
    const m = this.m;
    if (m.tick <= this.last) { this.core.reset(); this.units.clear(); this.flares.clear(); } // 新的一局
    this.last = m.tick;
    const list: RadarUnit[] = [];
    for (const e of m.ents.values()) {
      if (!isAir(e.def.cls)) continue;
      let u = this.units.get(e.id);
      if (!u) this.units.set(e.id, (u = { id: e.id, team: e.team } as RadarUnit));
      const s = e.s, k = this.sensors(e);
      u.alive = e.alive; u.onGround = !!s.onGround; u.x = s.x; u.y = s.y; u.z = s.z;
      u.qx = s.q.x; u.qy = s.q.y; u.qz = s.q.z; u.qw = s.q.w; u.vx = s.vx; u.vy = s.vy; u.vz = s.vz;
      u.radar = k.radar; u.stealth = k.stealth; u.jammer = k.jammer; u.rwr = k.rwr && e.kind === 'veh';
      u.want = e.lockTarget;
      // 箔条和热焰弹是同一个按键，数量变少就是刚放过
      const had = this.flares.get(e.id);
      if (had !== undefined && e.flares < had) this.core.chaff(e.id);
      this.flares.set(e.id, e.flares);
      list.push(u);
    }
    if (this.units.size > list.length) for (const id of [...this.units.keys()]) if (!m.ents.has(id)) { this.units.delete(id); this.flares.delete(id); }
    this.core.step(list);
    // 被锁定的飞机亮“雷达锁定”
    for (const u of list) if (u.rwr && this.core.warned(u.id) === 2) { const e = m.ents.get(u.id)!; e.rwr = Math.max(e.rwr, 0.3); }
  }

  private sensors(e: Ent) { return sensorsOf(this.opts.idOf?.(e) ?? (e.look || e.def.id), e.def); }
  /** 有没有雷达告警器。没有的飞机，锁定告警和导弹告警都不给 */
  hasWarner(e: Ent) { return this.sensors(e).rwr; }
  hasRadar(e: Ent) { const r = this.sensors(e).radar; return !!r && r.tracks > 0; }
  /** 雷达弹的锁定进度。目标在射程外时最多到 0.99，不算锁好，免得白打一枚 */
  lockFor(e: Ent, target: Ent, range: number): number {
    const l = this.core.lockOf(e.id);
    if (l.target !== target.id) return 0;
    const dx = target.s.x - e.s.x, dy = target.s.y - e.s.y, dz = target.s.z - e.s.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) <= range ? l.progress : Math.min(0.99, l.progress);
  }
  /** 电脑飞行员问：这架我的雷达看得见吗 */
  sees(e: Ent, target: Ent) { return this.core.contactState(e.id, target.id) > 0; }

  private missiles(): RadarMissile[] {
    return this.m.miss.filter((x) => x.spec.targets === 'air' && !x.separation).map((x) => ({
      id: x.id, spec: x.spec.id, shooter: x.shooter, target: x.target, lost: x.lost, x: x.x, y: x.y, z: x.z,
      vx: x.dx * x.speed, vy: x.dy * x.speed, vz: x.dz * x.speed, ...(this.opts.linkOf?.(x) ?? SELF),
    }));
  }
  /** 选中的空空导弹；没选中是 null */
  weapon(e: Ent, slot: number): WeaponInfo | null {
    const sl = e.wpn[slot]?.slot;
    return sl?.kind === 'missile' && sl.missile.targets === 'air' ? { spec: sl.missile.id, maxM: sl.missile.range, minM: 0 } : null;
  }
  /** 快照私有部分要的 { lk, rdr }。不是飞机返回 null。slot 是选中的武器槽 */
  me(e: Ent, slot: number) { return isAir(e.def.cls) && e.kind === 'veh' && this.units.has(e.id) ? this.core.me(e.id, this.missiles(), this.weapon(e, slot)) : null; }
  /** 屏幕额外要的几样，见 extra.ts */
  extra(e: Ent) { return isAir(e.def.cls) && e.kind === 'veh' ? this.core.extra(e.id) : undefined; }
}
