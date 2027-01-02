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
  /** 天线每秒扫多少度；宽档分几层，一层多高（度）；扫到边换层要几秒。扫一遍要多久由它们算出来，见 scanPlan() */
  rate: number; layers: number; layerDeg: number; turnS: number;
  /** 窄、中两档的左右范围，是宽档的几成。老雷达差别大，相控阵差别小 */
  part: [narrow: number, mid: number];
  /** 盯住想锁的目标：每隔几秒回头照它一次，一次停几秒。revisitS 是 0 就一直停在它身上，不再扫别处 */
  revisitS: number; dwellS: number;
  /** 扫中几次才算搜到；连着扫中几次才跟得住 */
  find: number; follow: number;
  /** 第一次扫中以后，会不会马上回头再照一次来确认。老雷达不会，要等下一遍 */
  confirm: boolean;
  /** 跟住以后，按下锁定还要几秒 */
  lockS: number;
  /** 照不到以后，锁定还能靠记忆撑几秒；目标还能在屏幕上留几秒 */
  coastS: number; memoryS: number;
  /** 抗干扰，0 到 1 */
  eccm: number;
  /** 目标横着飞：它朝着我或背着我的速度低于 notch（米每秒）就容易丢，越低越容易。notchW 是背后没有地面时丢的可能，0 到 1；背后是地面时一律接近 1 */
  notch: number; notchW: number;
  /** 目标背后紧挨着地面时，能看见的距离剩几成 */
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
  gunsight: { name: 'GS-1', scan: 3, doppler: false, halfAz: 5, halfEl: 5, tracks: 0, rate: 0, layers: 1, layerDeg: 10, turnS: 0, part: [1, 1], revisitS: 0, dwellS: 0.1, find: 2, follow: 3, confirm: false, lockS: 1, coastS: 0, memoryS: 0, eccm: 0, notch: 0, notchW: 0, lookDown: 0, heard: 0 },
  pulse: { name: 'PR-2', scan: 0, doppler: false, halfAz: 45, halfEl: 25, tracks: 1, rate: 70, layers: 2, layerDeg: 12, turnS: 0.15, part: [0.35, 0.65], revisitS: 0, dwellS: 0.1, find: 2, follow: 5, confirm: false, lockS: 2.2, coastS: 0.6, memoryS: 2, eccm: 0.15, notch: 60, notchW: 0.7, lookDown: 0.3, heard: 1.4 },
  doppler: { name: 'PD-3', scan: 0, doppler: true, halfAz: 60, halfEl: 35, tracks: 2, rate: 110, layers: 2, layerDeg: 14, turnS: 0.1, part: [0.35, 0.65], revisitS: 0.6, dwellS: 0.1, find: 2, follow: 4, confirm: false, lockS: 1.4, coastS: 1, memoryS: 3, eccm: 0.35, notch: 52, notchW: 0.6, lookDown: 0.7, heard: 1.4 },
  doppler2: { name: 'PD-4', scan: 0, doppler: true, halfAz: 60, halfEl: 40, tracks: 4, rate: 200, layers: 3, layerDeg: 12, turnS: 0.075, part: [0.4, 0.7], revisitS: 0.5, dwellS: 0.1, find: 2, follow: 3, confirm: true, lockS: 1.2, coastS: 1.2, memoryS: 3, eccm: 0.5, notch: 42, notchW: 0.45, lookDown: 0.88, heard: 1.3 },
  pesa: { name: 'PA-5', scan: 1, doppler: true, halfAz: 65, halfEl: 45, tracks: 8, rate: 480, layers: 4, layerDeg: 11, turnS: 0.025, part: [0.7, 0.85], revisitS: 0.25, dwellS: 0.025, find: 2, follow: 3, confirm: true, lockS: 0.9, coastS: 1.4, memoryS: 3, eccm: 0.55, notch: 34, notchW: 0.3, lookDown: 0.92, heard: 1.2 },
  aesa: { name: 'AA-6', scan: 2, doppler: true, halfAz: 60, halfEl: 50, tracks: 12, rate: 900, layers: 5, layerDeg: 11, turnS: 0.025, part: [0.8, 0.9], revisitS: 0.2, dwellS: 0.025, find: 2, follow: 3, confirm: true, lockS: 0.7, coastS: 1.6, memoryS: 3, eccm: 0.75, notch: 26, notchW: 0.2, lookDown: 0.95, heard: 0.45 },
};
export const JAMMERS = {
  light: { power: 0.35, onS: 6, coolS: 16 }, medium: { power: 0.5, onS: 7, coolS: 15 }, heavy: { power: 0.65, onS: 9, coolS: 14 },
} satisfies Record<string, JammerSpec>;

/**
 * 雷达弹怎么追。semi 半主动：从发射到命中都要锁着；active 主动：飞到离目标 seekerM 米以内自己开机，之前要雷达跟着。
 * 表里没有的雷达弹按主动、1600 米算。
 */
export const GUIDE: Record<string, { link: 'semi' | 'active'; seekerM: number }> = {
  aim7: { link: 'semi', seekerM: 0 },
  // 老式雷达弹都是半主动：打中以前要一直锁着
  aim7e: { link: 'semi', seekerM: 0 }, aim4f: { link: 'semi', seekerM: 0 }, rb27: { link: 'semi', seekerM: 0 }, r530: { link: 'semi', seekerM: 0 }, super530: { link: 'semi', seekerM: 0 }, rs2us: { link: 'semi', seekerM: 0 }, r8mr: { link: 'semi', seekerM: 0 }, r98: { link: 'semi', seekerM: 0 }, k9: { link: 'semi', seekerM: 0 }, r4r: { link: 'semi', seekerM: 0 }, r24r: { link: 'semi', seekerM: 0 }, r27r: { link: 'semi', seekerM: 0 }, r40r: { link: 'semi', seekerM: 0 },
  aim47: { link: 'active', seekerM: 1500 }, pl12: { link: 'active', seekerM: 1800 },
  aim120: { link: 'active', seekerM: 1800 }, micaem: { link: 'active', seekerM: 1700 }, r77: { link: 'active', seekerM: 1700 }, r77m: { link: 'active', seekerM: 2000 },
  meteor: { link: 'active', seekerM: 2200 }, pl15: { link: 'active', seekerM: 2200 }, aim54: { link: 'active', seekerM: 2000 }, r37: { link: 'active', seekerM: 2200 },
};
/** 断了以后还能撑几秒：半主动、主动。主动弹撑完时，目标在自己导引头距离的 near 倍以内、偏角 cone 度以内，就提前开机自己追 */
export const GUIDE_LOSS = { semiS: 1, activeS: 1.5, near: 1.5, cone: 35 };
/** 导弹自己开机以后也怕横飞：目标朝它的速度小于全速的 beam 时，每 everyS 秒有这么大可能跟丢。low 是目标离地 lowM 米以内，high 是在高处 */
export const SEEKER = { beam: 0.3, everyS: 0.5, high: 0.06, low: 0.3, lowM: 700 };
/** 告警器：none 没有；old 只知道在八个方向里的哪一个，不知道是谁；new 知道准确方向和机型 */
export type Warner = 'none' | 'old' | 'new';

/** 一架飞机的雷达设置。rangeM、stealth 不写就用飞机定义里原有的 radar、stealth。 */
export interface AirSensors {
  tier: RadarTier; rangeM?: number;
  /** 隐身，0 到 1：0.4 表示别人的雷达看它的距离少四成；负数更显眼 */
  stealth?: number;
  jammer?: keyof typeof JAMMERS;
  /** 有没有雷达告警器 */
  rwr?: boolean;
  /** 哪一种告警器。不写就按雷达猜：老脉冲、早期多普勒和没雷达的对地飞机是 old，更新的是 new */
  warner?: Warner;
}
const S = (tier: RadarTier, jammer?: AirSensors['jammer'], rangeM?: number, stealth?: number, rwr = true): AirSensors => ({ tier, jammer, rangeM, stealth, rwr });
const NO_RADAR = S('none', undefined, 0, 0, false);
/** 按机型编号查。编号和离线空战选机列表（formalAirLooks.ts）一致。 */
export const AIR_SENSORS: Record<string, AirSensors> = {
  // 正式机：距离沿用 vehicles.ts，隐身机的隐身在这里单独写，是正面的数，侧面和后面会差一些
  f22: S('aesa', 'medium', undefined, 0.62), f35a: S('aesa', 'heavy', undefined, 0.58), f15ex: S('aesa', 'heavy'), f16c: S('doppler2', 'medium'), fa18e: S('aesa', 'medium'), f14d: S('doppler2', 'light'),
  typhoon: S('doppler2', 'heavy'), rafale: S('aesa', 'heavy'), gripen: S('doppler2', 'medium'), m2000: S('doppler2', 'medium'), f4e: S('pulse', 'light'),
  su57: S('aesa', 'medium', undefined, 0.42), su35: S('pesa', 'heavy'), mig31: S('pesa', 'light'), su34: S('pesa', 'heavy'), j20: S('aesa', 'medium', undefined, 0.54), j16: S('aesa', 'heavy'), j10c: S('aesa', 'medium'),
  // 离线空战里另外能选的飞机
  j10a: S('doppler2', 'light', 7500), tejas: S('doppler2', 'medium', 7500), f35c: S('aesa', 'heavy', 9500, 0.58), b52h: S('doppler', 'heavy', 7000, -0.3), xb70: S('doppler', 'heavy', 9000, -0.25),
  j35: S('aesa', 'medium', 9000, 0.54), f16a: S('doppler', 'light', 7000), f16b: S('doppler', 'light', 7000), f16d: S('doppler2', 'medium', 8000),
  f15a: S('doppler', 'light', 9500), f15c: S('doppler2', 'medium', 10000), f15e: S('doppler2', 'medium', 10000), f20: S('doppler2', 'light', 7500),
  su27: S('doppler', 'light', 9000), su27ub: S('doppler', 'light', 9000), su30sm: S('pesa', 'medium', 9500), su33: S('doppler', 'light', 9000), su47: S('doppler2', 'light', 9000),
  mig29: S('doppler', 'light', 8000), mig144: S('pesa', 'medium', 9500, 0.15), j11b: S('doppler2', 'medium', 9500), j15: S('doppler2', 'medium', 9500),
  kf21: S('aesa', 'medium', 9000, 0.25), yf23: S('aesa', 'medium', 9000, 0.62), tornado: S('doppler', 'medium', 7000), av8b: S('doppler', 'light', 7000), mitsuf1: S('doppler', 'light', 6000),
  t4: S('pulse', 'light', 6500, -0.15), h6k: S('doppler2', 'heavy', 8000, -0.25), tu22m: S('doppler', 'heavy', 8000, -0.2), b1b: S('pesa', 'heavy', 8500),
  b2: S('aesa', 'medium', 8500, 0.72), b21: S('aesa', 'medium', 9000, 0.76), h6n: S('doppler2', 'heavy', 8000, -0.25), f117: S('none', undefined, 0, 0.68),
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
  // 单发螺旋桨飞机小一点，轰炸机大一点
  ...group(S('none', undefined, 0, 0.08, false), ['spitfire', 'hurricane', 'defiant', 'bf109', 'p51d', 'f4u1d', 'f6f5', 'a6m5', 'ju87', 'd4y2']),
  ...group(S('none', undefined, 0, -0.08, false), ['blenheim', 'bf110', 'tbm3', 'b6n2', 'he111', 'g4m2']),
};
/**
 * 每架飞机自己的扫法：[左右各多少度, 上下各多少度, 天线每秒扫多少度, 宽档分几层]。游戏数值，调手感改这里。
 * 同一档雷达里，机头大的、能转动天线的扫得宽，机头小的、对地为主的扫得窄。左右最多 135 度。
 * 表里没有的飞机用所在档的默认角度。
 */
export const SCAN: Record<string, [az: number, el: number, rate: number, layers: number]> = {
  // 有源相控阵
  f22: [60, 52, 905, 5], f35a: [60, 55, 900, 5], f35c: [60, 55, 900, 5], f15ex: [60, 50, 900, 5], fa18e: [60, 46, 900, 5], rafale: [60, 50, 900, 5], su57: [135, 50, 2033, 5], j20: [60, 52, 900, 5], j16: [60, 46, 900, 5], j10c: [60, 46, 900, 5],
  j35: [60, 50, 900, 5], kf21: [60, 46, 900, 5], yf23: [60, 50, 900, 5], b2: [50, 34, 750, 4], b21: [54, 38, 810, 5],
  // 无源相控阵
  su35: [120, 50, 885, 4], mig31: [70, 46, 520, 4], su34: [60, 40, 445, 4], su30sm: [70, 46, 515, 4], mig144: [65, 45, 483, 4], b1b: [60, 34, 444, 4],
  // 新一点的多普勒
  f16c: [60, 42, 207, 3], f16d: [60, 40, 220, 3], f14d: [65, 46, 195, 4], typhoon: [70, 48, 201, 4], gripen: [60, 44, 142, 3], m2000: [60, 40, 228, 3], f15c: [60, 44, 194, 3], f15e: [60, 42, 200, 3], f20: [60, 34, 262, 3], j10a: [60, 40, 228, 3],
  tejas: [60, 38, 237, 3], su47: [60, 42, 200, 3], j11b: [60, 42, 194, 3], j15: [60, 42, 200, 3], h6k: [44, 28, 220, 2], h6n: [46, 28, 210, 2],
  // 早一点的多普勒
  f16a: [60, 36, 138, 2], f16b: [60, 36, 144, 2], f15a: [60, 40, 110, 3], su27: [65, 40, 128, 3], su27ub: [65, 40, 138, 3], su33: [65, 38, 136, 2], mig29: [65, 36, 144, 2], b52h: [42, 24, 120, 2], xb70: [46, 26, 120, 2], tornado: [48, 30, 115, 2],
  av8b: [46, 34, 120, 2], mitsuf1: [42, 28, 120, 2], tu22m: [44, 24, 120, 2], mig25: [52, 32, 115, 2], mig25p: [50, 32, 115, 2], yf12: [56, 32, 110, 2], mig23: [30, 28, 104, 2], mig23ml: [30, 30, 90, 2], viggen: [46, 30, 120, 2],
  superetendard: [40, 26, 120, 2], miragef1c: [44, 30, 120, 2],
  // 老式脉冲雷达
  f4e: [60, 30, 91, 2], t4: [38, 20, 71, 2], f106: [46, 26, 72, 2], f106a: [46, 26, 72, 2], f111: [40, 22, 71, 2], su15: [36, 20, 71, 2], su15tm: [40, 22, 71, 2], tu128: [42, 22, 71, 2], su24: [34, 18, 71, 2], a6: [44, 24, 71, 2], tu22b: [38, 18, 70, 2],
  f101: [42, 24, 72, 2], f102: [40, 24, 72, 2], f102a: [40, 24, 72, 2], f104: [32, 20, 72, 2], f104c: [32, 20, 72, 2], f105: [34, 20, 72, 2], f105d: [36, 20, 71, 2], f8: [36, 22, 72, 2], f8e: [38, 24, 73, 2], f5e: [38, 24, 73, 2],
  mig21: [30, 20, 72, 2], su9: [28, 16, 71, 2], su9fishpot: [28, 16, 71, 2], su11c: [32, 18, 71, 2], j35f: [40, 24, 72, 2], lightningf6: [36, 22, 72, 2], f3h2: [40, 24, 72, 2], f4d1: [40, 26, 73, 2], f89d: [44, 24, 71, 2], f94c: [34, 20, 72, 2],
  f86d: [35, 20, 71, 2], f3d2: [46, 26, 72, 2], ye152a: [32, 18, 71, 2], f107a: [36, 20, 71, 2], a7: [34, 20, 72, 2], a7e: [36, 20, 71, 2], tu16: [40, 18, 69, 2], il28: [34, 16, 70, 2], mirage3c: [38, 22, 72, 2],
};
function group(a: AirSensors, ids: string[]): Record<string, AirSensors> { return Object.fromEntries(ids.map((id) => [id, a])); }
export interface Sensors { radar: RadarSpec | null; stealth: number; jammer: JammerSpec | null; rwr: boolean; warner: Warner }
/** 天线会机械转动、往边上看也不缩短的电子扫描雷达（雪豹-E，苏-57 的机头阵加两侧阵） */
const TURNS = new Set(['su35', 'su57']);
/** 固定的电子扫描天线，波束偏到 60 度时距离只剩这几成 */
const EDGE = 0.72;
/** 这架飞机的扫描角。测距瞄准具不扫描，保持默认 */
function scanOf(id: string, tier: RadarTier): Partial<RadarSpec> {
  const v = tier !== 'gunsight' && Object.hasOwn(SCAN, id) ? SCAN[id]! : null;
  const edge = (tier === 'aesa' || tier.startsWith('pesa')) && !TURNS.has(id) ? { edge: EDGE } : {};
  return v ? { halfAz: v[0], halfEl: v[1], rate: v[2], layers: v[3], ...edge } : edge;
}
const cache = new Map<string, Sensors>();
/**
 * 200 公里大地图上，所有雷达的探测距离一起乘这个数；10 公里的小地图是 1，数值不变。调大地图的雷达远近只改这里。
 * 4.75 让现代战斗机落在 40 到 50 公里（F-15EX 49.9，苏-35 47.5，F-22 42.8），别的飞机按同样比例放大，新老差距不变。
 */
export const BIG_MAP_RADAR = 4.75;
/** 这张地图的雷达距离倍数。half 是地图半边长，米 */
export const mapRadarScale = (half: number) => (half > 20000 ? BIG_MAP_RADAR : 1);
/** 一架飞机的雷达、隐身、干扰机和告警器。scale 是这张地图的距离倍数，见 mapRadarScale。表里没有的，按飞机定义猜：没有雷达距离的就是没雷达，隐身机用最好的一档，其余用普通一档。 */
export function sensorsOf(id: string, def: { radar?: number; stealth?: number }, scale = 1): Sensors {
  const key = id + '|' + (def.radar ?? 0) + '|' + (def.stealth ?? 0) + '|' + scale;
  let s = cache.get(key);
  if (!s) {
    const own = AIR_SENSORS[id] as AirSensors | undefined;
    const a: AirSensors = own ?? { tier: !def.radar ? 'none' : (def.stealth ?? 0) > 0 ? 'aesa' : 'doppler', rwr: !!def.radar };
    const rangeM = Math.round((a.rangeM ?? def.radar ?? 0) * scale);
    const radar = a.tier === 'none' || (rangeM <= 0 && a.tier !== 'gunsight') ? null : { ...TIERS[a.tier], rangeM, ...scanOf(id, a.tier) };
    cache.set(key, (s = { radar, stealth: a.stealth ?? def.stealth ?? 0, jammer: a.jammer ? JAMMERS[a.jammer] : null, rwr: a.rwr ?? true, warner: a.rwr === false ? 'none' : a.warner ?? (a.tier === 'doppler2' || a.tier === 'pesa' || a.tier === 'aesa' ? 'new' : 'old') }));
  }
  return s;
}
/**
 * 反射面积，平方米，只给界面显示。它和隐身系数是同一件事的两种写法：普通飞机 5，
 * 看见它的距离正比于面积的四次方根，所以是 5 ×（1 - 隐身）的四次方。
 */
export function rcsM2(stealth: number): number { const k = 1 - stealth, q = k * k; return 5 * q * q; }

/** 0 窄，1 中，2 宽 */
export type ScanWidth = 0 | 1 | 2;
export interface ScanPlan {
  /** 左右半角；几层；一层扫多少步、换层多少步；整遍多少步 */
  az: number; bars: number; sweepT: number; turnT: number; frameT: number;
  /** 盯目标：隔多少步回头照一次，一次停多少步 */
  revisitT: number; dwellT: number;
}
const plans = new WeakMap<RadarSpec, Map<number, ScanPlan>>();
/** 某一档怎么扫。hz 是每秒几步。窄档层数减半，中档四分之三 */
export function scanPlan(r: RadarSpec, w: ScanWidth, hz: number): ScanPlan {
  let m = plans.get(r); if (!m) plans.set(r, (m = new Map()));
  let p = m.get(w * 1000 + hz);
  if (!p) {
    const az = r.halfAz * (w === 2 ? 1 : r.part[w]), bars = w === 2 ? r.layers : w === 1 ? Math.max(1, Math.round(r.layers * 0.75)) : Math.ceil(r.layers / 2);
    const n = (s: number) => Math.max(1, Math.round(s * hz)), sweepT = n((2 * az) / Math.max(1, r.rate)), turnT = r.turnS > 0 ? n(r.turnS) : 0;
    m.set(w * 1000 + hz, (p = { az, bars, sweepT, turnT, frameT: bars * (sweepT + turnT), revisitT: r.revisitS > 0 ? n(r.revisitS) : 0, dwellT: n(r.dwellS) }));
  }
  return p;
}
/** 老办法说的“扫一遍几秒”，按每秒 40 步 */
export const frameSeconds = (r: RadarSpec, w: ScanWidth = 2) => scanPlan(r, w, 40).frameT / 40;
