// 服务器上的大地图（所有房间共用一份地块仓库，每个房间各记各的）：每一步先告诉地块仓库“哪些地方有人”，只有这些地块允许当场从硬盘读；
// 远处的问题（很长的视线、电脑往远处看地形）用粗一级的地形先回答，同时在后台把细地块读进来。
// 浏览器没有当场读这一说（store.source.sync 不存在），这里什么也不做；10 公里的小地图也不经过这里。
import type { Match } from '../match';
import type { BigStore } from './store';

/** 每隔多少步重新算一次“有人的地方” */
export const KEEP_EVERY = 10;
/** 单位脚下必须是细地形的半径（米）：物理、开火、电脑往前看几十米都在这里面 */
export const NEED_R = 200;
/** 后台先读进来的半径（米） */
export const KEEP_R = 600;
/** 往前看几秒：飞机每秒几百米，提前把要飞到的地块读进来 */
export const KEEP_AHEAD_S = 8;

export function keepGroundNear(m: Match) {
  const st = (m.w as unknown as { store?: BigStore }).store;
  if (!st || !st.source.sync) return;
  st.stepStart(m);
  if (m.tick % KEEP_EVERY !== 1 && m.tick > 1) return;
  const need: { x: number; z: number; r: number }[] = [], pts: { x: number; z: number; r: number }[] = [];
  for (const e of m.ents.values()) {
    if (!e.alive) continue;
    const s = e.s;
    need.push({ x: s.x, z: s.z, r: NEED_R });
    pts.push({ x: s.x, z: s.z, r: KEEP_R });
    if (Math.abs(s.vx) + Math.abs(s.vz) > 5) pts.push({ x: s.x + s.vx * KEEP_AHEAD_S, z: s.z + s.vz * KEEP_AHEAD_S, r: KEEP_R });
  }
  // 飞着的导弹也要撞对地面
  for (const x of m.miss) { need.push({ x: x.x, z: x.z, r: NEED_R }); pts.push({ x: x.x + x.dx * x.speed * 2, z: x.z + x.dz * x.speed * 2, r: KEEP_R }); }
  // 出生、修理、机场、据点：随时会有单位在这里出现
  const w = m.w;
  for (const t of w.spawns) for (const sp of [...t.ground, ...t.naval, ...t.air]) need.push({ x: sp.x, z: sp.z, r: NEED_R });
  for (const a of w.airfields) need.push({ x: a.x, z: a.z, r: a.length / 2 + 100 });
  for (const c of w.captures) need.push({ x: c.x, z: c.z, r: c.r + 100 });
  for (const sv of w.service) need.push({ x: sv.x, z: sv.z, r: sv.r });
  st.keepNear(m, need, pts);
}

/** 房间关了：清掉它在地块仓库里的记录和还在排队的读取，别的房间不受影响 */
export function releaseGround(m: Match) { (m.w as unknown as { store?: BigStore }).store?.release(m); }
