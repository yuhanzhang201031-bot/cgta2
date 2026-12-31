// 机载雷达的规则：只有纯函数和数据，不依赖 three、DOM 或对局代码，服务器和客户端用同一份。
// 规则来自手写计划：雷达由六项决定（扫描方式、功率、有没有多普勒、天线口径、散热、雷达罩），按年代区分；
// 以机头为中心，合起来最多 180 度；200×200 千米的图上按真实距离的一半，图越小再按比例缩。
import { HISTORY_BY_ID } from './data/airHistory';
import type { AirHistory, RadarData } from './data/types';
import type { ScanKind } from './radarWire';

/** 一部雷达在游戏里的样子 */
export interface Radar {
  name: string; scan: ScanKind; doppler: boolean;
  /** 对 5 平方米目标的真实探测距离，千米 */
  km5: number;
  /** 左右、上下各能扫多少度 */
  halfAz: number; halfEl: number;
  /** 最多同时跟踪几个 */
  tracks: number;
  /** 扫一遍的秒数、锁定要的秒数 */
  frame: number; lockTime: number;
  /** 下视时目标的接近速度低于这个就看不见（米每秒），没有多普勒的不用 */
  notch: number;
  /** 距离是查到的还是估算的 */
  est: boolean;
}

const SCAN: Record<RadarData['scan'], ScanKind> = { mechanical: 0, pesa: 1, aesa: 2, ranging: 3 };
export const REF_RCS = 5;

/**
 * 没查到公开距离时，用六项估算（千米，对 5 平方米目标）。
 * 平均功率的四次方根 × 天线直径 × 体制 × 散热 × 雷达罩；系数按有公开距离的雷达（APG-68、N001、APG-82、N011M 等）凑出来的。
 */
export function estimateKm(r: RadarData): number {
  const d = r.antennaM.v ?? 0.6, peak = r.peakKW.v ?? 10;
  const pulse = !r.doppler && r.scan !== 'aesa';
  const avg = peak * (pulse ? 0.001 : r.scan === 'aesa' ? 0.2 : 0.25);
  const mode = { mechanical: pulse ? 0.85 : 1, pesa: 1.7, aesa: 2.2, ranging: 0.1 }[r.scan];
  const cooling = r.cooling === 'liquid' ? 1 : r.cooling === 'air' ? 0.93 : 0.96;
  const radome = r.radome.includes('进气锥') ? 0.85 : r.radome.includes('隐身') ? 0.95 : 0.97;
  return Math.min(400, 92 * d * Math.pow(Math.max(0.01, avg), 0.25) * mode * cooling * radome);
}

function build(h: AirHistory): Radar | null {
  const r = h.radar;
  if (!r) return null;
  const scan = SCAN[r.scan], year = h.inService ?? h.firstFlight;
  const est = r.detectKm.v === null;
  const km5 = est ? estimateKm(r) : r.detectKm.v! * Math.pow(REF_RCS / (r.detectRcsM2 ?? REF_RCS), 0.25);
  const halfAz = Math.min(90, (r.azimuthDeg.v ?? 120) / 2);
  return {
    name: r.name, scan, doppler: r.doppler, km5, est, halfAz, halfEl: Math.min(60, halfAz),
    // 老的机械雷达一次只盯一个；八十年代起的多普勒雷达能边扫边跟；相控阵多得多
    tracks: scan === 3 ? 0 : scan === 2 ? 12 : scan === 1 ? 8 : !r.doppler ? 1 : year < 1980 ? 1 : year < 1990 ? 2 : 4,
    frame: scan === 2 ? 0.6 : scan === 1 ? 1.2 : r.doppler ? 2.4 : 3.2,
    lockTime: scan === 2 ? 0.6 : scan === 1 ? 0.9 : r.doppler ? 1.4 : 2.4,
    notch: scan === 2 ? 32 : scan === 1 ? 40 : 50,
  };
}

/** 数据表里没有的飞机（虚构教练机、以后新加的）用这一部：普通的机械多普勒雷达。 */
export const DEFAULT_RADAR: Radar = { name: 'Radar', scan: 0, doppler: true, km5: 80, halfAz: 60, halfEl: 60, tracks: 2, frame: 2.4, lockTime: 1.4, notch: 50, est: true };

const cache = new Map<string, Radar | null>();
/** 这个型号的雷达，没有就是 null。table 只给自检用（数据表空着也要能玩）。 */
export function radarOf(id: string, table: Readonly<Record<string, AirHistory>> = HISTORY_BY_ID): Radar | null {
  if (table !== HISTORY_BY_ID) return table[id] ? build(table[id]) : DEFAULT_RADAR;
  let r = cache.get(id);
  if (r === undefined) cache.set(id, (r = table[id] ? build(table[id]) : DEFAULT_RADAR));
  return r;
}

// ---------------------------------------------------------------------------------------------- 距离
/**
 * 真实千米换成游戏里的米。half 是地图半边长（米）。
 * 大图按计划：200 千米宽的图乘 1/2，更窄的按宽度再缩。10 千米的小图如果也这样缩，雷达只剩几千米，
 * 还分不出年代，所以小图改用压缩曲线：25 千米的老雷达约 4.8 千米，120 千米约 8.4 千米，400 千米约 13 千米。
 */
export function gameRange(km: number, half: number): number {
  if (!(km > 0)) return 0;
  return Math.max(500 * km * Math.min(1, (half * 2) / 200000), 1500 * Math.pow(km, 0.36));
}
/** 红外弹用的换算：小图上再近一些，保持和雷达弹的差距。 */
export function irRange(km: number, half: number): number {
  if (!(km > 0)) return 0;
  return Math.max(500 * km * Math.min(1, (half * 2) / 200000), 1500 * Math.pow(km, 0.27));
}

// ---------------------------------------------------------------------------------------------- 反射面积
/** 弹舱状态。0 没有弹舱，1 关着，2 开着 */
export type BayState = 0 | 1 | 2;
/** 没有数据的飞机按 5 平方米算；def.stealth 是旧的隐身系数，换成差不多的面积 */
export function rcsOf(id: string, bay: BayState, external: number, stealth = 0, table: Readonly<Record<string, AirHistory>> = HISTORY_BY_ID): number {
  const h = table[id], clean = h?.rcs.clean.v ?? REF_RCS * Math.pow(1 - stealth, 4);
  // 外面挂一件就按“带外挂”的数算；没有弹舱的飞机本来就挂在外面，每件加一点
  let s = clean;
  if (h?.rcs.external?.v) { if (external > 0) s = Math.max(s, h.rcs.external.v * (0.7 + 0.1 * Math.min(6, external))); }
  else s += 0.12 * Math.min(8, external);
  if (bay === 2) s = Math.max(s, h?.rcs.bayOpen?.v ?? clean * 3);
  return s;
}
/** 反射面积对探测距离的影响：四次方根。再隐身也留两成，不会完全看不见。 */
export const rcsFactor = (rcs: number) => Math.max(0.2, Math.pow(Math.max(1e-6, rcs) / REF_RCS, 0.25));

/** 对这么大的目标，这部雷达在这张图上能看多远（米） */
export const detectRange = (r: Radar, half: number, rcs = REF_RCS) => (r.scan === 3 ? 0 : gameRange(r.km5, half) * rcsFactor(rcs));

// ---------------------------------------------------------------------------------------------- 看不看得见
/** 目标背后有没有地面：从雷达往目标看过去，再往后延一段会撞地，就算有。 */
export function groundBehind(dirY: number, targetAgl: number, half: number): boolean {
  return dirY < 0 && targetAgl + dirY * (half > 20000 ? 15000 : 4000) < 0;
}
export type Unseen = 'range' | 'fov' | 'clutter' | 'notch' | null;
/**
 * 一部雷达现在扫不扫得到一个目标，不算地形遮挡。
 * offNose 是目标偏离机头的角度（度）；closing 是目标自己沿视线朝雷达飞的速度（米每秒，绝对值）。
 */
export function scanTarget(r: Radar, half: number, o: { dist: number; azDeg: number; elDeg: number; rcs: number; ground: boolean; closing: number }): Unseen {
  if (r.scan === 3 || o.dist > detectRange(r, half, o.rcs)) return 'range';
  if (Math.abs(o.azDeg) > r.halfAz || Math.abs(o.elDeg) > r.halfEl) return 'fov';
  if (o.ground) {
    // 没有多普勒的往下看全是地面回波；有多普勒的能往下看，但横着飞的目标和地面分不开
    if (!r.doppler) return 'clutter';
    if (Math.abs(o.closing) < r.notch) return 'notch';
  }
  return null;
}
/** 会不会让对方的告警器响。有源相控阵功率分散、频率一直变，要近得多才听得出来。 */
export const searchHeard = (r: Radar, dist: number, half: number) => dist < detectRange(r, half) * (r.scan === 2 ? 0.35 : 1.4);
/** 这架飞机有没有雷达告警器。六十年代末以前的没有；数据表里没有的当作有。 */
export const hasRwr = (id: string) => { const h = HISTORY_BY_ID[id]; return !h || (h.inService ?? h.firstFlight) >= 1967; };
