// 接口文件 radarWire.ts 之外多给屏幕的几样，放在快照的 me.rdx 里。旧数据没有这一项时返回 null。
import type { LostWhy, RadarExtraWire } from './core';
export interface RadarExtra {
  /** 正在干扰我的敌机方位，度，右正左负。只有方向 */
  jamAz: number[];
  /** 自己的干扰机正开着 */
  ownJam: boolean;
  /** 刚才锁定为什么丢了，没丢是空 */
  lost: LostWhy | '';
}
export function decodeExtra(me: any): RadarExtra | null {
  const w = me?.rdx as RadarExtraWire | undefined;
  return w && Array.isArray(w.j) ? { jamAz: w.j, ownJam: !!w.o, lost: w.l || '' } : null;
}
