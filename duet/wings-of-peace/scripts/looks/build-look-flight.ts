// 生成 src/shared/lookFlight.ts 里的 DATA 表。来源是游戏里现成的发动机资料（ext/engines），算法和试飞模式一样（flightRoster.ts 的 coldWar）。
// 运行：npx tsx scripts/looks/build-look-flight.ts ，把输出贴进去。
import { BY_ID } from '../../src/client/ext/engines/engineData.js';
import { STALL } from '../../src/client/ext/engines/enginePerf.js';
/** 手感（俯仰、滚转、方向、诱导阻力）借谁的。大多和试飞模式借的一样 */
const SLOT: Record<string, string> = {
  j35: 'j20', f16a: 'f16c', f16b: 'f16c', f16d: 'f16c', f15a: 'f15ex', f15c: 'f15ex', f15e: 'f15ex', su27: 'j16', su27ub: 'j16', su30sm: 'j16', su33: 'j16', j11b: 'j16', j15: 'j16',
  mig29: 'typhoon', mig21: 'm2000', mirage3c: 'm2000', meteorf8: 'f4e', su25: 'su34', a10: 'su34', av8b: 'f35a', tornado: 'f14d', f117: 'su34', f5e: 'gripen', viggen: 'm2000', kf21: 'f16c',
  mig15: 'gripen', mig17: 'gripen', mig19: 'm2000', mig23: 'm2000', mig25: 'mig31', mig27: 'su34', su7: 'su34', su9: 'mig31', su15: 'mig31', su17: 'su34', su24: 'su34', yak38: 'f35a', tu128: 'mig31', mig144: 'su35', su47: 'su35',
  f86: 'gripen', f100: 'f4e', f101: 'f4e', f102: 'f4e', f104: 'm2000', f105: 'su34', f106: 'f4e', f111: 'su34', f8: 'f4e', a4: 'f16c', a6: 'su34', a7: 'su34', yf12: 'mig31', yf23: 'f22', f20: 'f16c',
  t4: 'xb70', tu22m: 'xb70', b1b: 'xb70', h6k: 'b52h', h6n: 'b52h', b2: 'b52h', b21: 'b52h',
};
const gameMach = (m: number) => (m <= 1 ? Math.max(0.55, m * 0.97) : Math.min(2.25, 1 + (m - 1) * 0.65));
const out: string[] = []; for (const [id, slot] of Object.entries(SLOT)) { const e = (BY_ID as any)[id], T = (e.n ?? 1) * (e.ab ?? e.dry) * 1000, m = gameMach(e.mach); out.push(`${id}: ['${slot}', ${+m.toFixed(2)}, ${(T / (e.gross * 9.81)).toFixed(2)}, ${e.ab ? (e.dry / e.ab).toFixed(2) : 1}, ${e.g}, ${(STALL as any)[id]}]`); }
for (let i = 0; i < out.length; i += 4) console.log('  ' + out.slice(i, i + 4).join(', ') + ',');
