// 空空导弹：把 data/airMissiles.ts 里的公开参数换成游戏里的数。换算都在这一个文件。
// 射程和雷达用同一套换算（radar.ts），伤害按战斗部重量，转弯按过载上限，抗干扰按年代。
import type { MissileRole, MissileSpec } from './missiles';
import { MISSILE_DATA } from './data/airMissiles';
import { gameRange, irRange } from './radar';

/** ir 红外；sarh 半主动，要一直照到命中；beam 驾束，还要机头对着目标；arh 主动，进了自导距离就不用管 */
export type AamKind = 'ir' | 'sarh' | 'beam' | 'arh';
export interface AamInfo {
  kind: AamKind; year: number;
  /** 红外弹只能从后面打 */
  rear: boolean;
  /** 发射前导引头能偏离机头多少（弧度） */
  look: number;
  /** 导引头自己能看多远（米）：红外弹是找热源的距离，主动雷达弹是末段自导距离，半主动弹是 0 */
  seeker: number;
  /** 最近发射距离（米）：没飞够这么远引信不响 */
  min: number;
  /** 过载上限（g）和超过上限时散架的快慢（老弹没有限制器，更容易散） */
  g: number; brittle: number;
  /** 要多快才能点火（马赫），没有限制是 0 */
  ignite: number;
  /** 发动机停了以后的减速（每秒） */
  drag: number;
}
export const SMALL_HALF = 5120;
/** 点火要速度的三种：R-37M、AIM-174B、PL-17 */
const IGNITE: Record<string, number> = { r37: 0.85, aim174: 0.8, pl17: 0.85 };
/** 头盔瞄准具能带着导引头看很大角度的弹 */
const WIDE: Record<string, number> = { r73: 0.75, r74: 0.9, python4: 0.8, aam3: 0.6, pl9: 0.5, pl8: 0.45, python3: 0.45 };

/** 射程（米） */
const rangeOf = (d: { guidance: string; rangeKm: { v: number | null } }, half: number) => (d.guidance === 'ir' ? irRange : gameRange)(d.rangeKm.v ?? 10, half);
/** 伤害：AIM-120 的 20.5 千克大约 110，和改之前一样 */
export const warheadDamage = (kg: number) => Math.round(38 + 16 * Math.sqrt(kg));
/** 引信作用距离（米） */
export const warheadRadius = (kg: number) => Math.round((6.5 + 1.5 * Math.sqrt(kg)) * 10) / 10;

/** 一种空空导弹在这张图上的数。half 是地图半边长。 */
export function aamStats(id: string, half = SMALL_HALF): Omit<MissileSpec, 'id' | 'targets'> & { role: MissileRole; aam: AamInfo } {
  const d = MISSILE_DATA[id];
  if (!d) throw new Error('unknown air-to-air missile ' + id);
  const kind: AamKind = d.guidance, ir = kind === 'ir', year = d.year, mass = d.massKg.v ?? 150;
  const role: MissileRole = mass > 400 ? 'lrAAM' : ir && mass < 180 ? 'srAAM' : 'mrAAM';
  const range = Math.round(rangeOf(d, half) / 50) * 50;
  const mach = d.maxMach.v ?? 3, g = d.gLimit.v ?? 20, kg = d.warheadKg.v ?? 20;
  // 小图上导弹放慢，留出躲的时间；大图上接近真实速度
  const big = Math.max(0, Math.min(1, (half - SMALL_HALF) / 95000));
  const small = 480 + 70 * mach, speed = Math.round(small + (Math.max(small, 290 * mach) - small) * big);
  // 发动机烧到四成射程，冲压和双脉冲烧得更久；后面靠惯性滑，到最大射程时还剩差不多一半速度
  const burn = d.motor === 'ramjet' ? 0.75 : d.motor === 'dual-pulse' ? 0.55 : 0.4;
  const boost = range * burn, motor = Math.max(1.6, boost / speed + 0.35);
  const reach = range * 1.2, coast = Math.max(500, reach - boost), drag = Math.min(0.06, (0.55 * speed) / coast);
  const life = motor + -Math.log(1 - Math.min(0.75, (coast * drag) / speed)) / drag;
  const loal = d.lockAfterLaunch && ir, modern = Math.max(0, year - 1956);
  const seekerKm = Math.min(d.rangeKm.v ?? 10, year < 1970 ? 8 : year < 1990 ? 15 : 25);
  return {
    name: d.name, role, guidance: ir ? 'ir' : 'radar', nation: d.nation,
    range, speed, motor, life, dmg: warheadDamage(kg), radius: warheadRadius(kg), pen: 100,
    turn: Math.round(((9.81 * g * 1.25) / small) * 1000) / 1000,
    lockTime: ir ? (year < 1970 ? 0.9 : 0.5) : 1.4, cone: ir ? 0.3 : 1,
    cmResist: Math.round((ir ? (loal ? 0.7 : Math.min(0.62, 0.22 + modern * 0.0125)) : Math.min(0.6, 0.22 + modern * 0.006)) * 100) / 100,
    size: Math.round((0.75 + Math.min(1, mass / 600)) * 100) / 100,
    cost: role === 'srAAM' ? 1 : role === 'lrAAM' ? (mass > 520 ? 5 : 4) : Math.max(1.5, Math.round((mass / 125) * 2) / 2),
    env: [d.lengthM.v ?? 3.5, d.diameterM.v ?? 0.18, role === 'srAAM' ? 0.45 : role === 'lrAAM' ? 0.92 : (d.diameterM.v ?? 0.18) > 0.21 ? 0.8 : 0.53],
    aam: {
      kind, year, rear: d.aspect === 'rear', look: ir ? WIDE[id] ?? (loal ? 0.95 : d.aspect === 'rear' ? 0.2 : 0.32) : 1,
      seeker: Math.round(ir ? irRange(seekerKm, half) : kind === 'arh' ? irRange(d.activeKm?.v ?? 12, half) : 0),
      min: Math.round(Math.min(range / 4, 90 + 60 * (d.minRangeKm.v ?? 1) + (half > 20000 ? 250 * (d.minRangeKm.v ?? 1) : 0))),
      g, brittle: year < 1970 ? 0.9 : year < 1985 ? 0.4 : 0.1, ignite: IGNITE[id] ?? 0, drag,
    },
  };
}

const cache = new Map<string, MissileSpec>();
/** 同一种导弹在大图上的规格；小图和不是空空导弹的原样返回。 */
export function aamFor(sp: MissileSpec, half: number): MissileSpec {
  if (!sp.aam || half <= SMALL_HALF * 1.5) return sp;
  const key = sp.id + ':' + half;
  let s = cache.get(key);
  if (!s) cache.set(key, (s = { ...sp, ...aamStats(sp.id, half) }));
  return s;
}
/** 空空导弹在这张图上的射程（米） */
export const aamRange = (sp: MissileSpec, half: number) => aamFor(sp, half).range;
