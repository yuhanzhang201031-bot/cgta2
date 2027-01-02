// 把对局接到雷达核心上：每步读飞机的位置，推进雷达，再给出快照要的数据。只改对局里两样：给被锁定的飞机点亮告警灯；雷达跟丢太久时，靠它引导的雷达弹失去目标。
// 服务器的房间和离线的房间用的是同一个 Match，所以两边接法一样。
import type { Match } from '../match';
import type { Ent, Missile } from '../entity';
import { RadarCore } from './core';
import type { RadarMissile, RadarUnit, WeaponInfo } from './core';
import { atan2Deg, cosDeg, roll } from './dmath';
import { mapRadarScale, sensorsOf } from './specs';
import type { ScanWidth } from './specs';
import { GUIDE, GUIDE_LOSS, SEEKER } from './specs';
import type { ScreenWire } from './radarScreen';
import { isAir } from '../vehicles';
import { airframe } from '../armory';
import { SightMap } from './sight';
import { Eyes } from './eyes';
import { Pilots } from './pilot';

export interface MatchRadarOpts {
  hz?: number; seed?: number;
  /** 简单雷达：一直最宽、自动对准，范围以内一定看得见 */
  simple?: boolean;
  /** 按哪个机型查雷达表。默认用外形编号（有的话），再用飞机编号 */
  idOf?: (e: Ent) => string;
  /** 导弹要不要照射。默认按 specs.ts 的 GUIDE 表，红外弹不用 */
  linkOf?: (m: Missile) => Pick<RadarMissile, 'link' | 'seekerM'>;
}
/** 发射后弹舱开多久 */
const BAY_OPEN_S = 2.5;
const SELF = { link: 'self', seekerM: 0 } as const;

export class MatchRadar {
  readonly core: RadarCore;
  private units = new Map<number, RadarUnit>();
  private flares = new Map<number, number>();
  private last = -1;
  /** 每架飞机现在用哪一档、天线高低。没设过就是宽档、自动对准 */
  private knobs = new Map<number, { width: ScanWidth; tilt: number | null }>();
  /** 山和楼挡不挡得住。换地图会重做 */
  sight: SightMap;
  /** 谁的眼睛看得见谁；电脑飞行员知道什么 */
  readonly eyes: Eyes; readonly pilots: Pilots;
  /** 弹舱里的东西打出去时，舱门开到哪一步；上一步机上还有几件 */
  private bays = new Map<number, { left: number; until: number }>();
  constructor(readonly m: Match, readonly opts: MatchRadarOpts = {}) {
    const w = m.w; this.sight = new SightMap(w);
    this.core = new RadarCore({
      blocked: (a, b) => {
        return this.sight.blocked(a.x, a.y + 2, a.z, b.x, b.y + 1, b.z);
      },
      ground: (x, z) => w.heightAt(x, z),
      backdropM: w.half > 20000 ? 15000 : 4000,
    }, opts.hz ?? 40, opts.seed);
    this.core.simple = !!opts.simple;
    this.eyes = new Eyes(m, (a, b) => this.sight.blocked(a.x, a.y + 2, a.z, b.x, b.y + 2, b.z));
    this.pilots = new Pilots(m, this.core, this.eyes);
  }

  /** 每个对局步叫一次，放在所有飞机走完之后、导弹走之前 */
  step() {
    const m = this.m;
    if (m.tick <= this.last) { this.core.reset(); this.units.clear(); this.flares.clear(); this.knobs.clear(); this.bays.clear(); this.known.clear(); this.cut.clear(); this.eyes.reset(); this.pilots.reset(); } // 新的一局
    this.last = m.tick;
    if (this.sight.w !== m.w) { this.sight = new SightMap(m.w); this.known.clear(); }
    this.sight.prepare();
    const list: RadarUnit[] = [];
    for (const e of m.ents.values()) {
      if (!isAir(e.def.cls)) continue;
      let u = this.units.get(e.id);
      if (!u) this.units.set(e.id, (u = { id: e.id, team: e.team } as RadarUnit));
      const s = e.s, k = this.sensors(e);
      u.alive = e.alive; u.onGround = !!s.onGround; u.x = s.x; u.y = s.y; u.z = s.z;
      u.qx = s.q.x; u.qy = s.q.y; u.qz = s.q.z; u.qw = s.q.w; u.vx = s.vx; u.vy = s.vy; u.vz = s.vz;
      u.radar = k.radar; u.stealth = k.stealth; u.jammer = k.jammer; u.rwr = k.rwr && e.kind === 'veh';
      u.crude = k.warner === 'old';
      u.want = e.lockTarget;
      const knob = this.opts.simple ? undefined : this.knobs.get(e.id); u.width = knob?.width ?? 2; u.tilt = knob?.tilt ?? null;
      this.load(e, u);
      // 箔条和热焰弹是同一个按键，数量变少就是刚放过
      const had = this.flares.get(e.id);
      if (had !== undefined && e.flares < had) this.core.chaff(e.id);
      this.flares.set(e.id, e.flares);
      list.push(u);
    }
    if (this.units.size > list.length) for (const id of [...this.units.keys()]) if (!m.ents.has(id)) { this.units.delete(id); this.flares.delete(id); this.knobs.delete(id); this.bays.delete(id); this.known.delete(id); this.eyes.drop(id); this.pilots.drop(id); }
    this.core.step(list);
    const planes: Ent[] = []; for (const u of list) { const e = m.ents.get(u.id)!; if (e.kind === 'veh') planes.push(e); }
    this.eyes.step(planes, m.tick); this.pilots.step(planes);
    this.guide();
    // 被锁定的飞机亮“雷达锁定”
    for (const u of list) if (u.rwr && this.core.warned(u.id) === 2) { const e = m.ents.get(u.id)!; e.rwr = Math.max(e.rwr, 0.3); }
  }

  /** 弹舱和外挂。只能装在弹舱里的飞机，打一枚就开舱两秒半；别的飞机数机外还挂着几件 */
  private load(e: Ent, u: RadarUnit) {
    let n = 0; for (const w of e.wpn) if (w.slot.kind === 'missile' || w.slot.kind === 'bomb') n += w.ammo;
    const st = this.frame(e);
    if (!st) { u.bay = 0; u.stores = n; return; }
    let b = this.bays.get(e.id); if (!b) this.bays.set(e.id, (b = { left: n, until: -1 }));
    if (n < b.left) b.until = this.m.tick + Math.round(BAY_OPEN_S * this.core.hz);
    b.left = n; u.stores = 0; u.bay = this.m.tick <= b.until ? 2 : 1;
  }
  /** 这架飞机的东西是不是全在弹舱里 */
  private frame(e: Ent): boolean {
    let v = this.inside.get(e.def); if (v === undefined) { const a = airframe(e.def), s = a.stations; this.inside.set(e.def, (v = !!a.bay && !(s.tip + s.wing + s.wingIn + s.fus + s.belly))); }
    return v;
  }
  private inside = new Map<Ent['def'], boolean>();

  /** 换档、调天线高低。v 是 { w: 0 窄 1 中 2 宽, t: 相对地平线多少度，null 是自动 }，没写的不变。数来自玩家，先查过再用 */
  control(e: Ent, v: any) {
    const k = this.knobs.get(e.id) ?? { width: 2 as ScanWidth, tilt: null };
    if (v?.w === 0 || v?.w === 1 || v?.w === 2) k.width = v.w;
    if (v?.t === null) k.tilt = null; else if (typeof v?.t === 'number' && Number.isFinite(v.t)) k.tilt = Math.max(-60, Math.min(60, Math.round(v.t)));
    this.knobs.set(e.id, k);
  }

  /** 这张地图的雷达距离是表里的几倍：小地图 1，大地图见 BIG_MAP_RADAR */
  get reach() { return mapRadarScale(this.m.w.half); }
  private sensors(e: Ent) {
    const id = this.opts.idOf?.(e) ?? (e.look || e.def.id), k = this.known.get(e.id); if (k && k.id === id && k.def === e.def) return k.s;
    const s = sensorsOf(id, e.def, this.reach); this.known.set(e.id, { id, def: e.def, s }); return s;
  }
  private known = new Map<number, { id: string; def: Ent['def']; s: ReturnType<typeof sensorsOf> }>();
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

  /** 每枚雷达弹：断了多少步；已经自己开机的记 -1 */
  private cut = new Map<number, number>();
  private linkOf(x: Missile): Pick<RadarMissile, 'link' | 'seekerM'> {
    if (this.opts.linkOf) return this.opts.linkOf(x);
    if (x.spec.guidance !== 'radar' || this.cut.get(x.id) === -1) return SELF;
    const e = this.m.ents.get(x.shooter); if (e && !isAir(e.def.cls)) return SELF; // 军舰和地面打的不归机载雷达管
    return GUIDE[x.spec.id] ?? { link: 'active', seekerM: 1600 };
  }
  /** 飞着的雷达弹还有没有人照。断太久就丢；主动弹够近时会自己开机 */
  private guide() {
    if (!this.m.miss.length) { if (this.cut.size) this.cut.clear(); return; }
    const hz = this.core.hz, live = new Set<number>();
    for (const x of this.m.miss) {
      if (x.lost || x.target < 0 || x.separation || x.spec.targets !== 'air') continue;
      live.add(x.id); const k = this.linkOf(x), on = this.cut.get(x.id) === -1; if (k.link === 'self' && !on) continue;
      const t = this.m.ents.get(x.target); if (!t?.alive) continue;
      const dx = t.s.x - x.x, dy = t.s.y - x.y, dz = t.s.z - x.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      if (on) {
        if (this.core.simple || d < 250 || (this.m.tick + x.id) % Math.round(SEEKER.everyS * hz)) continue;
        const s = t.s, v = Math.sqrt(s.vx * s.vx + s.vy * s.vy + s.vz * s.vz), low = s.y - Math.max(0, this.m.w.heightAt(s.x, s.z)) < SEEKER.lowM;
        if (Math.abs(s.vx * dx + s.vy * dy + s.vz * dz) / d < SEEKER.beam * v && roll(this.core.seed, this.m.tick, x.id, t.id, 5) < (low ? SEEKER.low : SEEKER.high)) x.lost = true;
        continue;
      }
      if (k.link === 'active' && d <= k.seekerM) { this.cut.set(x.id, -1); continue; }
      const e = this.m.ents.get(x.shooter), ok = !!e?.alive && this.core.supports(e.id, x.target, k.link === 'semi'), n = ok ? 0 : (this.cut.get(x.id) ?? 0) + 1;
      this.cut.set(x.id, n);
      if (n <= Math.round((k.link === 'semi' ? GUIDE_LOSS.semiS : GUIDE_LOSS.activeS) * hz)) continue;
      if (k.link === 'active' && d <= k.seekerM * GUIDE_LOSS.near && (dx * x.dx + dy * x.dy + dz * x.dz) / d > cosDeg(GUIDE_LOSS.cone)) this.cut.set(x.id, -1);
      else x.lost = true;
    }
    if (this.cut.size > live.size) for (const id of [...this.cut.keys()]) if (!live.has(id)) this.cut.delete(id);
  }

  /** 我打出去的雷达弹还要我照着的那个目标。没有是 -1 */
  guiding(e: Ent): number { for (const x of this.m.miss) if (x.shooter === e.id && !x.lost && !x.separation && x.spec.targets === 'air' && this.linkOf(x).link !== 'self') return x.target; return -1; }
  /** 电脑飞行员知不知道这枚导弹冲他来：有告警器就知道，没有的要自己看见 */
  hears(e: Ent, x: Missile): boolean {
    if (this.hasWarner(e)) return true;
    const q = e.s.q, dx = x.x - e.s.x, dy = x.y - e.s.y, dz = x.z - e.s.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, fx = 2 * (q.x * q.z + q.w * q.y), fy = 2 * (q.y * q.z - q.w * q.x), fz = 1 - 2 * (q.x * q.x + q.y * q.y);
    return d < 1400 && (dx * fx + dy * fy + dz * fz) / d > -0.8;
  }

  private missiles(): RadarMissile[] {
    return this.m.miss.filter((x) => x.spec.targets === 'air' && !x.separation).map((x) => ({
      id: x.id, spec: x.spec.id, shooter: x.shooter, target: x.target, lost: x.lost, x: x.x, y: x.y, z: x.z,
      vx: x.dx * x.speed, vy: x.dy * x.speed, vz: x.dz * x.speed, ...this.linkOf(x),
    }));
  }
  /** 选中的空空导弹；没选中是 null */
  weapon(e: Ent, slot: number): WeaponInfo | null {
    const sl = e.wpn[slot]?.slot;
    return sl?.kind === 'missile' && sl.missile.targets === 'air' ? { spec: sl.missile.id, maxM: sl.missile.range, minM: 0 } : null;
  }
  /** 快照私有部分要的 { lk, rdr, rds }。不是飞机返回 null。slot 是选中的武器槽 */
  me(e: Ent, slot: number) {
    if (!isAir(e.def.cls) || e.kind !== 'veh' || !this.units.has(e.id)) return null;
    const out = this.core.me(e.id, this.missiles(), this.weapon(e, slot)); if (out.rds) { this.name(e, out.rds, out.rdr); const v = [...this.eyes.list(e.id)].filter((id) => { const t = this.m.ents.get(id); return !!t && isAir(t.def.cls); }); if (v.length) out.rds.v = v; out.rds.vm = Math.round(this.eyes.rangeM()); if (this.core.simple) out.rds.q = 1; } return out;
  }
  /** 告警来源：新告警器认得出机型和弹种。军舰、地面防空在锁我时也算一条告警 */
  private name(e: Ent, w: ScreenWire, old?: { w?: [number, number, number, number][] }) {
    const kind = this.sensors(e).warner; if (kind === 'none') return;
    for (const o of this.m.ents.values()) {
      if (o.team === e.team || !o.alive || isAir(o.def.cls) || o.lockTarget !== e.id || o.lockProgress <= 0.3) continue;
      const az = bearing(e, o), v = kind === 'old' ? Math.round(az / 45) * 45 || 0 : Math.round(az * 10) / 10; w.w.push([2, o.id, v, kind === 'old' ? 45 : 0, -1]); old?.w?.push([2, o.id, v, -1]);
    }
    if (kind === 'new') for (const q of w.w) { const o = q[0] === 3 ? undefined : this.m.ents.get(q[1]); q[5] = q[0] === 3 ? this.m.miss.find((x) => x.id === q[1])?.spec.id ?? '' : o ? o.look || o.def.id : ''; }
  }
  /** 屏幕额外要的几样，见 extra.ts */
  extra(e: Ent) { return isAir(e.def.cls) && e.kind === 'veh' ? this.core.extra(e.id) : undefined; }
}
/** 从机头看过去的水平方位，右正 */
function bearing(e: Ent, o: Ent): number {
  const q = e.s.q, fx = 2 * (q.x * q.z + q.w * q.y), fz = 1 - 2 * (q.x * q.x + q.y * q.y), dx = o.s.x - e.s.x, dz = o.s.z - e.s.z;
  return atan2Deg(-dx * fz + dz * fx, dx * fx + dz * fz);
}
