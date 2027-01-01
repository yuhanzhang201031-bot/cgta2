// 只有外形的飞机的飞行性能。以前它们都占着 F-16C 的位置，飞起来也是 F-16C；现在每架有自己的一行。只在离线空战用，联机不会走到这里。
// 全部是游戏数值，三种来源分开放：
//   DATA 按游戏里现成的发动机资料算的（推重比、加力比、过载、失速），算法和试飞模式一样，由 scripts/looks/build-look-flight.ts 生成；
//   SAME 同一种飞机的别的型号，直接用那一行，是近似；
//   GUESS 没有资料，按年代和类型估的，要改就改这里。
// 俯仰、滚转、方向的快慢没有资料，三种都是借别的飞机的手感，都算估的。血量、体形、挨打的范围仍是 F-16C 的。
import type { VehicleDef } from './vehicles';
import { VEHICLES } from './vehicles';
import { AIRFRAMES } from './flight/airframes';
import { syncAirSpeeds } from './physics';
import { withLookGun } from './lookGuns';

/** 借谁的手感、游戏里的最高马赫、开加力的推重比、不开加力剩几成、最大过载、失速速度（米每秒） */
type Row = [slot: string, mach: number, tw: number, dry: number, g: number, stall: number];
const DATA: Record<string, Row> = {
  j35: ['j20', 1.52, 1.35, 0.62, 9, 50], f16a: ['f16c', 1.65, 1.00, 0.61, 9, 53], f16b: ['f16c', 1.65, 0.98, 0.61, 9, 54], f16d: ['f16c', 1.65, 1.09, 0.58, 9, 55],
  f15a: ['f15ex', 1.98, 1.15, 0.61, 7.33, 54], f15c: ['f15ex', 1.98, 1.07, 0.61, 9, 55], f15e: ['f15ex', 1.98, 1.10, 0.61, 9, 58], su27: ['j16', 1.88, 1.07, 0.61, 9, 50],
  su27ub: ['j16', 1.65, 1.04, 0.61, 9, 52], su30sm: ['j16', 1.65, 0.96, 0.61, 9, 50], su33: ['j16', 1.76, 0.85, 0.59, 8, 48], j11b: ['j16', 1.88, 1.12, 0.60, 9, 51],
  j15: ['j16', 1.76, 1.02, 0.63, 8, 50], mig29: ['typhoon', 1.81, 1.09, 0.62, 9, 52], mig21: ['m2000', 1.68, 0.81, 0.58, 8.5, 64], mirage3c: ['m2000', 1.65, 0.68, 0.70, 7, 62],
  meteorf8: ['f4e', 0.8, 0.46, 1, 6, 46], su25: ['su34', 0.77, 0.62, 1, 6.5, 55], a10: ['su34', 0.56, 0.60, 1, 7.33, 45], av8b: ['f35a', 0.87, 1.03, 1, 8, 42],
  tornado: ['f14d', 1.78, 0.77, 0.57, 7.5, 60], f117: ['su34', 0.89, 0.43, 1, 6, 70], f5e: ['gripen', 1.39, 0.65, 0.70, 7.33, 62], viggen: ['m2000', 1.72, 0.69, 0.57, 7, 58],
  kf21: ['f16c', 1.52, 1.14, 0.59, 9, 52], mig15: ['gripen', 0.89, 0.54, 1, 8, 50], mig17: ['gripen', 0.97, 0.65, 0.78, 8, 52], mig19: ['m2000', 1.23, 0.86, 0.80, 8, 60],
  mig23: ['m2000', 1.88, 0.88, 0.66, 8.5, 66], mig25: ['mig31', 2.19, 0.56, 0.73, 4.5, 80], mig27: ['su34', 1.46, 0.64, 0.70, 7, 68], su7: ['su34', 1.39, 0.80, 0.71, 7, 76],
  su9: ['mig31', 1.52, 0.84, 0.71, 7, 78], su15: ['mig31', 1.72, 0.83, 0.57, 6.5, 76], su17: ['su34', 1.49, 0.69, 0.69, 7, 68], su24: ['su34', 1.39, 0.67, 0.68, 6.5, 70],
  yak38: ['f35a', 0.92, 0.66, 1, 5, 70], tu128: ['mig31', 1.39, 0.51, 0.69, 3, 82], mig144: ['su35', 2.04, 1.33, 0.56, 9, 50], su47: ['su35', 1.42, 1.24, 0.61, 9, 46],
  f86: ['gripen', 0.89, 0.39, 1, 7.3, 52], f100: ['f4e', 1.2, 0.56, 0.63, 7.3, 70], f101: ['f4e', 1.47, 0.74, 0.70, 6.3, 72], f102: ['f4e', 1.16, 0.62, 0.69, 6, 70],
  f104: ['m2000', 1.65, 0.76, 0.67, 7.3, 86], f105: ['su34', 1.7, 0.59, 0.62, 8.67, 82], f106: ['f4e', 1.85, 0.71, 0.64, 6, 70], f111: ['su34', 1.98, 0.61, 0.58, 7.33, 62],
  f8: ['f4e', 1.56, 0.63, 0.59, 6.4, 64], a4: ['f16c', 0.85, 0.46, 1, 8, 56], a6: ['su34', 0.82, 0.45, 1, 6.5, 56], a7: ['su34', 0.89, 0.52, 1, 7, 60],
  yf12: ['mig31', 2.25, 0.51, 0.73, 3, 85], yf23: ['f22', 1.78, 1.39, 0.58, 7, 54], f20: ['f16c', 1.65, 0.97, 0.62, 9, 56], t4: ['xb70', 1.2, 0.56, 0.61, 3, 80],
  tu22m: ['xb70', 1.57, 0.45, 0.57, 2.5, 78], b1b: ['xb70', 1.16, 0.38, 0.57, 3, 75], h6k: ['b52h', 0.83, 0.32, 1, 2.5, 70], h6n: ['b52h', 0.83, 0.31, 1, 2.5, 70],
  b2: ['b52h', 0.92, 0.21, 1, 2.5, 68], b21: ['b52h', 0.82, 0.34, 1, 2.5, 66],
};
/** 照资料算出来在游戏的跑道上飞不起来的，手动放宽。和资料不一样，算估的 */
const ADJUST: Record<string, Partial<{ tw: number; stall: number }>> = { f104: { stall: 74 }, yf12: { stall: 74 }, b2: { tw: 0.3, stall: 62 } };
const SAME: Record<string, string> = {
  f104c: 'f104', f86f30: 'f86', f86f40: 'f86', rf86f40: 'f86', mig15bis: 'mig15', mig15uti: 'mig15', mig17f: 'mig17', mig19s: 'mig19', f100d: 'f100', f105d: 'f105', f106a: 'f106', f102a: 'f102',
  su7b: 'su7', su9fishpot: 'su9', su11c: 'su9', su15tm: 'su15', su17m4: 'su17', mig23ml: 'mig23', mig25p: 'mig25', a4e: 'a4', a7e: 'a7', f8e: 'f8', tu16: 'h6k',
};
/** 估的：每一类一行，后面是属于它的飞机 */
const GUESS: [Row, string][] = [
  [['f4e', 0.72, 0.32, 1, 6, 46], 'me262a he162a2 e2839 e2839late yak15 yak17 mig9 p59a kikka ar234b2'],            // 第一批喷气机
  [['f4e', 0.8, 0.4, 1, 7, 46], 'f80c f84g f9f2 f2h2 fj1 yak23 yak19 yak25p47 md450 t33a'],                          // 平直翼
  [['gripen', 0.92, 0.48, 1, 7.3, 52], 'la15 la168 la176 yak30 hunterf6 j29f f84f mystere4a f9f8 swiftfr5 gnatt1 g91r3 bellx5'], // 后掠翼，接近音速
  [['su34', 0.84, 0.4, 0.8, 5, 52], 'f89d f94c f3d2'],                                                             // 双座夜间截击机
  [['b52h', 0.8, 0.36, 1, 4, 50], 'il28 canberrab2'],                                                               // 轻型轰炸机
  [['f4e', 1.06, 0.58, 0.68, 6.5, 60], 'f86d f3h2 f4d1 f11f1 a32a smb2'],                                           // 刚过音速
  [['m2000', 1.65, 0.78, 0.66, 7.5, 62], 'j35f lightningf6 miragef1c f107a ye152a i350'],                            // 两倍音速
  [['su34', 1.3, 0.62, 0.66, 7.3, 62], 'jaguargr1 mitsuf1'],                                                       // 超音速攻击机
  [['f4e', 0.94, 0.5, 1, 7, 58], 'superetendard amxa1a'],                                                          // 亚音速攻击机
  [['gripen', 0.78, 0.42, 1, 7.5, 46], 'alphajeta hawkt1 l39c mb326 l29 strike88'],                                // 教练机
  [['gripen', 1.2, 0.68, 0.7, 7.3, 60], 't38a'],
  [['xb70', 1.3, 0.42, 0.66, 2.5, 78], 'tu22b'],
];
const guess: Record<string, Row> = {}; for (const [r, ids] of GUESS) for (const id of ids.split(' ')) guess[id] = r;

/** 这架的数从哪来：data 有资料，same 用同型号的，guess 估的，空是没有自己的数（还是 F-16C） */
export const lookSource = (id: string): 'data' | 'same' | 'guess' | '' => (Object.hasOwn(DATA, id) ? 'data' : Object.hasOwn(SAME, id) ? 'same' : Object.hasOwn(guess, id) ? 'guess' : '');
export const LOOK_FLIGHT_IDS = [...Object.keys(DATA), ...Object.keys(SAME), ...Object.keys(guess)];
const cache = new Map<string, VehicleDef>();
/**
 * 换上这架外形自己的飞行性能和机炮（lookGuns.ts）。编号、血量、体形都留着原来的，所以存档、快照和挂载不受影响。
 * 对局和画面必须用同一个结果，不然自己的飞机会被拉回来。
 */
export function lookDef(base: VehicleDef, look: unknown): VehicleDef {
  if (typeof look !== 'string' || base.cls !== 'jet') return base;
  const key = base.id + '|' + look; let d = cache.get(key); if (d) return d;
  const src = lookSource(look); base = withLookGun(base, look); if (!src) return base;
  const main = src === 'same' ? SAME[look]! : look, [slot, mach, tw0, dry, gmax, stall0] = src === 'guess' ? guess[look]! : DATA[main]!, h = VEHICLES[slot]!, air = AIRFRAMES[main], tw = ADJUST[main]?.tw ?? tw0, stall = ADJUST[main]?.stall ?? stall0;
  d = { ...base, mach, tw, dry, gmax, stall, wave: mach < 1 ? 1.3 : 1, pitchRate: h.pitchRate, rollRate: h.rollRate, yawRate: h.yawRate, induced: h.induced, accel: h.accel, tvc: !!air && (air.tvc.type === '2d' || air.tvc.type === 'canted'), flightData: main };
  syncAirSpeeds([d]); cache.set(key, d); return d;
}
