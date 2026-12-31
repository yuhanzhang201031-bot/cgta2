// 雷达、隐身和干扰机的数值表。全部是游戏数值，为了好玩和分得出差别而定，不代表任何真实装备。
import type { ScanKind } from './radarWire';

export interface RadarSpec {
  /** 屏幕上显示的代号（游戏自编） */
  name: string; scan: ScanKind;
  /** 能不能往下看 */
  doppler: boolean;
  /** 对普通大小目标的探测距离，游戏里的米 */
  rangeM: number;
  /** 左右、上下各能扫多少度。这里是这一档的默认值，每架飞机自己的角度在下面的 SCAN 表 */
  halfAz: number; halfEl: number;
  /** 固定的电子扫描天线：偏到 60 度时距离剩几成。没写就是不缩短 */
  edge?: number;
  /** 最多同时跟踪几个。1 的雷达锁定后会停止搜索，只盯一个 */
  tracks: number;
  /** 扫一遍、锁定要几秒 */
  frameS: number; lockS: number;
  /** 照不到以后，锁定还能靠记忆撑几秒；目标还能在屏幕上留几秒 */
  coastS: number; memoryS: number;
  /** 抗干扰，0 到 1 */
  eccm: number;
  /** 下视时，目标沿视线的速度低于这个（米每秒）就和地面分不开；只对能下视的有用 */
  notch: number;
  /** 不能下视的雷达往下看时，距离剩几成 */
  lookDown: number;
  /** 被它扫到时，对方多远能听见（乘 rangeM） */
  heard: number;
}
/** 自卫干扰机：强度 0 到 1，能连续开几秒，用光后几秒充满 */
export interface JammerSpec { power: number; onS: number; coolS: number }

export type RadarTier = 'none' | 'gunsight' | 'pulse' | 'doppler' | 'doppler2' | 'pesa' | 'aesa';
type TierSpec = Omit<RadarSpec, 'rangeM'>;
export const TIERS: Record<Exclude<RadarTier, 'none'>, TierSpec> = {
  // 早期喷气机的测距瞄准具：不能搜索，也不能锁定
  gunsight: { name: 'GS-1', scan: 3, doppler: false, halfAz: 5, halfEl: 5, tracks: 0, frameS: 1, lockS: 1, coastS: 0, memoryS: 0, eccm: 0, notch: 0, lookDown: 0, heard: 0 },
  pulse: { name: 'PR-2', scan: 0, doppler: false, halfAz: 45, halfEl: 25, tracks: 1, frameS: 3.2, lockS: 2.2, coastS: 0.6, memoryS: 2, eccm: 0.15, notch: 0, lookDown: 0.35, heard: 1.4 },
  doppler: { name: 'PD-3', scan: 0, doppler: true, halfAz: 60, halfEl: 35, tracks: 2, frameS: 2.4, lockS: 1.4, coastS: 1, memoryS: 3, eccm: 0.35, notch: 45, lookDown: 1, heard: 1.4 },
  doppler2: { name: 'PD-4', scan: 0, doppler: true, halfAz: 60, halfEl: 40, tracks: 4, frameS: 2, lockS: 1.2, coastS: 1.2, memoryS: 3, eccm: 0.5, notch: 40, lookDown: 1, heard: 1.3 },
  pesa: { name: 'PA-5', scan: 1, doppler: true, halfAz: 65, halfEl: 45, tracks: 8, frameS: 1.2, lockS: 0.9, coastS: 1.4, memoryS: 3, eccm: 0.55, notch: 36, lookDown: 1, heard: 1.2 },
  aesa: { name: 'AA-6', scan: 2, doppler: true, halfAz: 60, halfEl: 50, tracks: 12, frameS: 0.6, lockS: 0.7, coastS: 1.6, memoryS: 3, eccm: 0.75, notch: 30, lookDown: 1, heard: 0.45 },
};
export const JAMMERS = {
  light: { power: 0.35, onS: 6, coolS: 16 }, medium: { power: 0.5, onS: 7, coolS: 15 }, heavy: { power: 0.65, onS: 9, coolS: 14 },
} satisfies Record<string, JammerSpec>;

/** 一架飞机的雷达设置。rangeM、stealth 不写就用飞机定义里原有的 radar、stealth。 */
export interface AirSensors {
  tier: RadarTier; rangeM?: number;
  /** 隐身，0 到 1：0.4 表示别人的雷达看它的距离少四成；负数更显眼 */
  stealth?: number;
  jammer?: keyof typeof JAMMERS;
  /** 有没有雷达告警器 */
  rwr?: boolean;
}
const S = (tier: RadarTier, jammer?: AirSensors['jammer'], rangeM?: number, stealth?: number, rwr = true): AirSensors => ({ tier, jammer, rangeM, stealth, rwr });
const NO_RADAR = S('none', undefined, 0, 0, false);
/** 按机型编号查。编号和离线空战选机列表（formalAirLooks.ts）一致。 */
export const AIR_SENSORS: Record<string, AirSensors> = {
  // 正式机：距离和隐身沿用 vehicles.ts
  f22: S('aesa', 'medium'), f35a: S('aesa', 'heavy'), f15ex: S('aesa', 'heavy'), f16c: S('doppler2', 'medium'), fa18e: S('aesa', 'medium'), f14d: S('doppler2', 'light'),
  typhoon: S('doppler2', 'heavy'), rafale: S('aesa', 'heavy'), gripen: S('doppler2', 'medium'), m2000: S('doppler2', 'medium'), f4e: S('pulse', 'light'),
  su57: S('aesa', 'medium'), su35: S('pesa', 'heavy'), mig31: S('pesa', 'light'), su34: S('pesa', 'heavy'), j20: S('aesa', 'medium'), j16: S('aesa', 'heavy'), j10c: S('aesa', 'medium'),
  // 离线空战里另外能选的飞机
  j10a: S('doppler2', 'light', 7500), tejas: S('doppler2', 'medium', 7500), f35c: S('aesa', 'heavy', 9500, 0.4), b52h: S('doppler', 'heavy', 7000, -0.3), xb70: S('doppler', 'heavy', 9000, -0.25),
  j35: S('aesa', 'medium', 9000, 0.45), f16a: S('doppler', 'light', 7000), f16b: S('doppler', 'light', 7000), f16d: S('doppler2', 'medium', 8000),
  f15a: S('doppler', 'light', 9500), f15c: S('doppler2', 'medium', 10000), f15e: S('doppler2', 'medium', 10000), f20: S('doppler2', 'light', 7500),
  su27: S('doppler', 'light', 9000), su27ub: S('doppler', 'light', 9000), su30sm: S('pesa', 'medium', 9500), su33: S('doppler', 'light', 9000), su47: S('doppler2', 'light', 9000),
  mig29: S('doppler', 'light', 8000), mig144: S('pesa', 'medium', 9500, 0.15), j11b: S('doppler2', 'medium', 9500), j15: S('doppler2', 'medium', 9500),
  kf21: S('aesa', 'medium', 9000, 0.25), yf23: S('aesa', 'medium', 9000, 0.5), tornado: S('doppler', 'medium', 7000), av8b: S('doppler', 'light', 7000), mitsuf1: S('doppler', 'light', 6000),
  t4: S('pulse', 'light', 6500, -0.15), h6k: S('doppler2', 'heavy', 8000, -0.25), tu22m: S('doppler', 'heavy', 8000, -0.2), b1b: S('pesa', 'heavy', 8500),
  b2: S('aesa', 'medium', 8500, 0.65), b21: S('aesa', 'medium', 9000, 0.7), h6n: S('doppler2', 'heavy', 8000, -0.25), f117: S('none', undefined, 0, 0.6),
  ...group(S('doppler', 'light', 8500), ['mig25', 'mig25p', 'yf12']),
  ...group(S('doppler', 'light', 7000), ['mig23', 'mig23ml', 'viggen', 'superetendard', 'miragef1c']),
  ...group(S('pulse', 'light', 6500), ['f106', 'f106a', 'f111', 'su15', 'su15tm', 'tu128', 'su24', 'a6', 'tu22b']),
  ...group(S('pulse', undefined, 5500), ['f101', 'f102', 'f102a', 'f104', 'f104c', 'f105', 'f105d', 'f8', 'f8e', 'f5e', 'mig21', 'su9', 'su9fishpot', 'su11c', 'j35f', 'lightningf6', 'f3h2', 'f4d1', 'f89d', 'f94c', 'f86d', 'f3d2', 'ye152a', 'f107a', 'a7', 'a7e', 'tu16', 'il28']),
  mirage3c: S('pulse', undefined, 5000, 0, false),
  // 只有测距瞄准具
  ...group(S('gunsight', undefined, 0, 0, false), ['meteorf8', 'f86', 'f86f30', 'f86f40', 'mig15', 'mig15bis', 'mig17', 'mig17f', 'mig19', 'mig19s', 'f100', 'f100d', 'f84f', 'f84g', 'hunterf6', 'swiftfr5', 'smb2', 'mystere4a', 'f9f8', 'f11f1', 'j29f', 'a32a', 'su7', 'su7b']),
  // 对地飞机：没有对空雷达，有告警器
  ...group(S('none', 'light', 0), ['a10', 'su25', 'su17', 'su17m4', 'mig27', 'a4', 'a4e', 'yak38', 'jaguargr1', 'amxa1a', 'alphajeta', 'hawkt1']),
  // 早期喷气机、教练机和试验机，以及全部二战螺旋桨飞机：没有雷达，也没有告警器
  ...group(NO_RADAR, ['me262a', 'rf86f40', 'mig15uti', 'he162a2', 'e2839', 'e2839late', 'f80c', 'yak15', 'mig9', 'canberrab2', 'md450', 'g91r3', 't38a', 'yak23', 'l39c', 'f9f2', 'f2h2', 'la15', 'yak17', 'mb326', 't33a', 'yak30', 'la176', 'gnatt1', 'l29', 'strike88', 'p59a', 'bellx5', 'fj1', 'yak19', 'yak25p47', 'la168', 'i350', 'kikka', 'ar234b2']),
  ...group(NO_RADAR, ['spitfire', 'hurricane', 'defiant', 'blenheim', 'bf109', 'bf110', 'ju87', 'he111', 'p51d', 'f4u1d', 'f6f5', 'tbm3', 'a6m5', 'd4y2', 'b6n2', 'g4m2']),
};
/**
 * 每架飞机自己的扫描角：[左右各多少度, 上下各多少度]。游戏数值，调手感改这里。
 * 左右角按公开资料：现役多普勒和单块固定阵面约 60（F-14 65，米格-29 / 苏-27 65，台风机械扫描型和苏-30 70），苏-35 120，苏-57 三面阵约 135，米格-21 / 23 30。
 * 其余机型和全部上下角是估计。
 * 同一档雷达里，机头大的、能转动天线的扫得宽，机头小的、对地为主的扫得窄。左右最多 90 度。
 * 表里没有的飞机用所在档的默认角度。
 */
export const SCAN: Record<string, [az: number, el: number]> = {
  // 有源相控阵
  f22: [60, 52], f35a: [60, 55], f35c: [60, 55], f15ex: [60, 50], fa18e: [60, 46], rafale: [60, 50], su57: [135, 50], j20: [60, 52], j16: [60, 46], j10c: [60, 46],
  j35: [60, 50], kf21: [60, 46], yf23: [60, 50], b2: [50, 34], b21: [54, 38],
  // 无源相控阵
  su35: [120, 50], mig31: [70, 46], su34: [60, 40], su30sm: [70, 46], mig144: [65, 45], b1b: [60, 34],
  // 新一点的多普勒
  f16c: [60, 42], f16d: [60, 40], f14d: [65, 46], typhoon: [70, 48], gripen: [60, 44], m2000: [60, 40], f15c: [60, 44], f15e: [60, 42], f20: [60, 34], j10a: [60, 40],
  tejas: [60, 38], su47: [60, 42], j11b: [60, 42], j15: [60, 42], h6k: [44, 28], h6n: [46, 28],
  // 早一点的多普勒
  f16a: [60, 36], f16b: [60, 36], f15a: [60, 40], su27: [65, 40], su27ub: [65, 40], su33: [65, 38], mig29: [65, 36], b52h: [42, 24], xb70: [46, 26], tornado: [48, 30],
  av8b: [46, 34], mitsuf1: [42, 28], tu22m: [44, 24], mig25: [52, 32], mig25p: [50, 32], yf12: [56, 32], mig23: [30, 28], mig23ml: [30, 30], viggen: [46, 30],
  superetendard: [40, 26], miragef1c: [44, 30],
  // 老式脉冲雷达
  f4e: [60, 30], t4: [38, 20], f106: [46, 26], f106a: [46, 26], f111: [40, 22], su15: [36, 20], su15tm: [40, 22], tu128: [42, 22], su24: [34, 18], a6: [44, 24], tu22b: [38, 18],
  f101: [42, 24], f102: [40, 24], f102a: [40, 24], f104: [32, 20], f104c: [32, 20], f105: [34, 20], f105d: [36, 20], f8: [36, 22], f8e: [38, 24], f5e: [38, 24],
  mig21: [30, 20], su9: [28, 16], su9fishpot: [28, 16], su11c: [32, 18], j35f: [40, 24], lightningf6: [36, 22], f3h2: [40, 24], f4d1: [40, 26], f89d: [44, 24], f94c: [34, 20],
  f86d: [35, 20], f3d2: [46, 26], ye152a: [32, 18], f107a: [36, 20], a7: [34, 20], a7e: [36, 20], tu16: [40, 18], il28: [34, 16], mirage3c: [38, 22],
};
function group(a: AirSensors, ids: string[]): Record<string, AirSensors> { return Object.fromEntries(ids.map((id) => [id, a])); }
export interface Sensors { radar: RadarSpec | null; stealth: number; jammer: JammerSpec | null; rwr: boolean }
/** 天线会机械转动、往边上看也不缩短的电子扫描雷达（雪豹-E，苏-57 的机头阵加两侧阵） */
const TURNS = new Set(['su35', 'su57']);
/** 固定的电子扫描天线，波束偏到 60 度时距离只剩这几成 */
const EDGE = 0.72;
/** 这架飞机的扫描角。测距瞄准具不扫描，保持默认 */
function scanOf(id: string, tier: RadarTier): Partial<RadarSpec> {
  const v = tier !== 'gunsight' && Object.hasOwn(SCAN, id) ? SCAN[id]! : null;
  const edge = (tier === 'aesa' || tier.startsWith('pesa')) && !TURNS.has(id) ? { edge: EDGE } : {};
  return v ? { halfAz: v[0], halfEl: v[1], ...edge } : edge;
}
const cache = new Map<string, Sensors>();
/** 一架飞机的雷达、隐身、干扰机和告警器。表里没有的，按飞机定义猜：没有雷达距离的就是没雷达，隐身机用最好的一档，其余用普通一档。 */
export function sensorsOf(id: string, def: { radar?: number; stealth?: number }): Sensors {
  const key = id + '|' + (def.radar ?? 0) + '|' + (def.stealth ?? 0);
  let s = cache.get(key);
  if (!s) {
    const own = AIR_SENSORS[id] as AirSensors | undefined;
    const a: AirSensors = own ?? { tier: !def.radar ? 'none' : (def.stealth ?? 0) > 0 ? 'aesa' : 'doppler', rwr: !!def.radar };
    const rangeM = a.rangeM ?? def.radar ?? 0;
    const radar = a.tier === 'none' || (rangeM <= 0 && a.tier !== 'gunsight') ? null : { ...TIERS[a.tier], rangeM, ...scanOf(id, a.tier) };
    cache.set(key, (s = { radar, stealth: a.stealth ?? def.stealth ?? 0, jammer: a.jammer ? JAMMERS[a.jammer] : null, rwr: a.rwr ?? true }));
  }
  return s;
}
/**
 * 反射面积，平方米，只给界面显示。它和隐身系数是同一件事的两种写法：普通飞机 5，
 * 看见它的距离正比于面积的四次方根，所以是 5 ×（1 - 隐身）的四次方。
 */
export function rcsM2(stealth: number): number { const k = 1 - stealth, q = k * k; return 5 * q * q; }
