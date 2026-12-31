// 按型号限制空空导弹：每架飞机只能挂它真的用过的弹（data/airHistory.ts 的 aams），比如歼-10A 没有 PL-15，歼-10C 不用 PL-12。
// 只管空空导弹；对地、反舰武器还是原来的规则。数据表里没有的飞机不限制。
import type { MissileSpec } from './missiles';
import { HISTORY_BY_ID } from './data/airHistory';
import { MISSILE_DATA } from './data/airMissiles';

/** 这个型号能不能挂这种弹 */
export function fitsModel(id: string, sp: MissileSpec): boolean {
  const h = HISTORY_BY_ID[id];
  return !sp.aam || !h || h.aams.includes(sp.id);
}
/** 真机不带空空导弹的轰炸机，单机空战里还给原来那一对，不然只剩机炮。想严格按真机来就改成 false。 */
export const BOMBERS_KEEP_PAIR = true;
/** 这个型号空战时的标准配法：最新的格斗弹 2 枚、最新的雷达弹 4 枚。没有数据就是 null。 */
export function modelPair(id: string): [string, number][] | null {
  const h = HISTORY_BY_ID[id];
  if (!h || (!h.aams.length && BOMBERS_KEEP_PAIR && (h.emptyKg.v ?? 0) > 30000)) return null;
  const newest = (ok: (g: string) => boolean) => h.aams.filter((x) => MISSILE_DATA[x] && ok(MISSILE_DATA[x].guidance)).sort((a, b) => MISSILE_DATA[b].year - MISSILE_DATA[a].year)[0];
  // 格斗弹选轻的（R-27T 这类重的红外弹不算）
  const ir = h.aams.filter((x) => MISSILE_DATA[x]?.guidance === 'ir' && (MISSILE_DATA[x].massKg.v ?? 0) < 180).sort((a, b) => MISSILE_DATA[b].year - MISSILE_DATA[a].year)[0];
  const rad = newest((g) => g !== 'ir'), heavy = rad && (MISSILE_DATA[rad].massKg.v ?? 0) > 280;
  return [...(ir ? [[ir, 2] as [string, number]] : []), ...(rad ? [[rad, heavy ? 2 : 4] as [string, number]] : [])];
}
