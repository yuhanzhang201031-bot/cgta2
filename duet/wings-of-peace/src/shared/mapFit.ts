// 地图配合（周计划“地图配合”一节）：让电脑的坦克、飞机在每张图上走得正常。
// 只在离线房间打开（MAPFIT_ROOMS），联机默认房间和改之前一模一样；房主以后想在联机也打开，改 online 即可。
//
// 这里只有规则，不画任何东西，也不改地图：地图的形状（隧道、桥、楼）还是 maps.ts / world.ts 给的。
import { clamp } from './noise';
import { ALL_VEHICLES, isNaval } from './vehicles';
import { shellPitchFast } from './physics';
import { NAV_CELL, forgetGroundArea, groundCentre } from './nav';
import { WORLD_SIZE, type World } from './world';
import { LAND_SIZE } from './big/format';
import type { BigStore } from './big/store';

export const MAPFIT_ROOMS = { local: true, online: false };

// ------------------------------------------------------------------------------------------------- 隧道和桥
// 实测（scripts/mapplay/whole-match.ts，雪山图）：坦克沿着路边、偏开隧道中线 8 到 17 米开到洞口，
// 偏得多的撞上洞口上方的山坡，顺着山坡爬到隧道顶上，每秒 2 米往山上蹭，算卡住；桥头也有同样的事。
// 办法：要穿过隧道或过桥时，在洞口（桥头）外 45 米内先并到中线上，对正了再进去；在里面一直沿中线开。
// 不从更远处就往中线上拉：隧道西口的路是 24 米半径拐进洞的，中线往外延长是陡山坡（试过 140 米，西口反而卡得更多）。
export const LANE = {
  /** 离洞口（桥头）多远开始对正，米 */
  approach: 45,
  /** 离中线超过这么远就不管（另有路线绕过去，比如雪山隧道西口的路是拐着进洞的），米 */
  side: 25,
  /** 离中线多远算对正了，米 */
  aligned: 2.2,
  /** 对正时瞄准中线上前方多远的点，米 */
  lead: 26,
  /** 靠右行驶：离中线多远（米），只用在够宽的桥上 */
  keep: 2.6,
  /** 窄于这个宽度的不分道（米）。隧道不分道：车身任何一角出了隧道宽度，物理就按山坡算，会被抬上山（实测偏 3 米就爬上去了） */
  twoWay: 16,
  /** 隧道里有对面开来的车时，在洞口外多远等着（米） */
  wait: 30,
};
/** 坦克找路时允许的最陡坡度（相邻两格的高差/距离）。原来是 0.9，轮式车和老坦克爬不上，卡在雪山隧道西口的山坡上 */
export const GENTLE_GRADE = 0.6;
interface Span { x1: number; z1: number; x2: number; z2: number; y1: number; y2: number; width: number }
const spans = (w: World): { s: Span; tunnel: boolean }[] => [...w.tunnels.map((s) => ({ s, tunnel: true })), ...w.bridges.map((s) => ({ s, tunnel: false }))];

/**
 * 坦克要往 (sx, sz) 开。路线要穿过隧道或桥的时候，换成中线上的点；别的时候原样返回。
 * y：车现在的高度，用来分清是在隧道里还是在隧道顶上的山坡上、是在桥面上还是桥下。
 */
export function lanePoint(w: World, x: number, y: number, z: number, sx: number, sz: number): [number, number] {
  for (const { s, tunnel } of spans(w)) {
    const dx = s.x2 - s.x1, dz = s.z2 - s.z1, L = Math.hypot(dx, dz);
    if (L < 1) continue;
    const ux = dx / L, uz = dz / L;
    const along = (px: number, pz: number) => (px - s.x1) * ux + (pz - s.z1) * uz;
    const side = (px: number, pz: number) => -(px - s.x1) * uz + (pz - s.z1) * ux;
    const a = along(x, z), v = side(x, z), ta = along(sx, sz), tv = side(sx, sz);
    const half = s.width / 2;
    const deck = s.y1 + (s.y2 - s.y1) * clamp(a / L, 0, 1);
    const level = tunnel ? y < deck + 8 : y > deck - 4 && y < deck + 6;
    // 行车道：沿 dir 方向开时靠右（右边是 dir*(uz,-ux)，也就是 side 的负方向）
    const lane = (dir: number) => (!tunnel && s.width >= LANE.twoWay ? -dir * LANE.keep : 0);
    const at = (t: number, off = 0): [number, number] => [s.x1 + ux * t - uz * off, s.z1 + uz * t + ux * off];
    // 在里面：沿中线往要去的那头开
    if (a >= 0 && a <= L && Math.abs(v) < half + 3 && level) {
      const dir = ta >= a ? 1 : -1;
      return at(clamp(a + dir * LANE.lead, -LANE.lead, L + LANE.lead), lane(dir));
    }
    // 在洞口（桥头）外面，要去的点在里面或对面：先对正
    for (const end of [0, 1] as const) {
      const out = end === 0 ? -a : a - L; // 离这一头多远（往外为正）
      if (out <= 0 || out > LANE.approach || Math.abs(v) > LANE.side) continue;
      const through = (end === 0 ? ta > a + 10 : ta < a - 10) && Math.abs(tv) < 60; // 要去的点比车更靠里、离中线不远（路线上的下一个点常常就在洞口外几米）
      if (!through) continue;
      const inward = end === 0 ? 1 : -1, mouth = end === 0 ? 0 : L;
      const off = lane(inward);
      if (Math.abs(v - off) <= LANE.aligned) return at(mouth + inward * LANE.lead, off);
      // 还没对正：瞄准洞口外自己那条道上、比自己近一些的点，一边往前一边并过去
      return at(mouth - inward * Math.max(6, out - LANE.lead), off);
    }
  }
  return [sx, sz];
}

/** 在隧道里或桥面上吗 */
export function inSpan(w: World, x: number, y: number, z: number): boolean {
  for (const { s, tunnel } of spans(w)) {
    const dx = s.x2 - s.x1, dz = s.z2 - s.z1, L = Math.hypot(dx, dz);
    if (L < 1) continue;
    const a = ((x - s.x1) * dx + (z - s.z1) * dz) / L, v = (-(x - s.x1) * dz + (z - s.z1) * dx) / L;
    const deck = s.y1 + (s.y2 - s.y1) * clamp(a / L, 0, 1);
    if (a >= 0 && a <= L && Math.abs(v) < s.width / 2 + 3 && (tunnel ? y < deck + 8 : y > deck - 4 && y < deck + 6)) return true;
  }
  return false;
}

/**
 * 单车道的隧道：车在洞口外、要进去，而隧道里有对面开过来的车，就在洞口外等着（返回 true）。
 * others：别的地面车辆的位置和速度。
 */
export function waitAtMouth(w: World, x: number, y: number, z: number, sx: number, sz: number, others: Iterable<{ x: number; y: number; z: number; vx: number; vz: number }>): boolean {
  for (const s of w.tunnels) {
    const dx = s.x2 - s.x1, dz = s.z2 - s.z1, L = Math.hypot(dx, dz);
    if (L < 1) continue;
    const ux = dx / L, uz = dz / L;
    const a = (x - s.x1) * ux + (z - s.z1) * uz, v = -(x - s.x1) * uz + (z - s.z1) * ux, ta = (sx - s.x1) * ux + (sz - s.z1) * uz;
    if (Math.abs(v) > LANE.side || y > Math.max(s.y1, s.y2) + 12) continue;
    let inward = 0;
    if (a < 0 && -a < LANE.wait && ta > a) inward = 1;
    else if (a > L && a - L < LANE.wait && ta < a) inward = -1;
    if (!inward) continue;
    for (const o of others) {
      const oa = (o.x - s.x1) * ux + (o.z - s.z1) * uz, ov = -(o.x - s.x1) * uz + (o.z - s.z1) * ux;
      const floor = s.y1 + (s.y2 - s.y1) * clamp(oa / L, 0, 1);
      if (oa < -4 || oa > L + 4 || Math.abs(ov) > s.width / 2 + 2 || o.y > floor + 8) continue;
      if ((o.vx * ux + o.vz * uz) * inward < -0.5) return true; // 对面来的
    }
  }
  return false;
}

// ------------------------------------------------------------------------------------------------- 开局先算好弹道表
// 实测：军舰的电脑炮手第一次用某种炮弹时，physics.ts 的 pitchTable() 要现算这种炮弹的弹道表，一种约 40 毫秒，
// 开打后几秒内好几种一起算，一步卡到 100 到 300 毫秒（海战、混合的“最慢一步”就是它）。表只和炮弹有关，
// 先算和后算结果一模一样，所以在开局（离线房间建房时）和服务器启动时先算好，打的时候就不用算了。
let warmed = false;
/** 把所有舰炮炮弹的弹道表算好（一个进程只算一次，约 2 秒）。 */
export function warmGunnery() {
  if (warmed) return;
  warmed = true;
  for (const v of ALL_VEHICLES) {
    if (!isNaval(v.cls)) continue;
    for (const w of v.weapons) {
      const shells = (w as { shells?: { id: string; vel: number; drag: number }[] }).shells;
      if (shells) for (const sh of shells) shellPitchFast(sh, 1000, 0);
    }
  }
}

/**
 * 大地图：细地块是走到附近才读进来的，读进来之前找路的格子里没有房子，路线会直穿村子。
 * 每读进来一块就让找路忘掉这块地（nav.ts forgetGroundArea），坦克下次重新找路时绕开房子。只给离线房间的世界登记。
 */
const tileWatch = new WeakMap<BigStore, Set<WeakRef<World>>>();
export function forgetOnNewTiles(w: World) {
  const st = (w as unknown as { store?: BigStore }).store;
  if (!st?.onLand) return;
  let set = tileWatch.get(st);
  if (!set) {
    const worlds = (set = new Set<WeakRef<World>>());
    tileWatch.set(st, worlds);
    st.onLand.add((t, loaded) => {
      if (!loaded) return;
      for (const r of worlds) { const ww = r.deref(); if (ww) forgetGroundArea(ww, t.x0, t.z0, LAND_SIZE); else worlds.delete(r); }
    });
  }
  set.add(new WeakRef(w));
}

/**
 * 大地图：坦克找路的格子只有 10 公里见方，地图给的中心照顾了军舰，一方坦克的出生点落在格子外面，出门就找不到路。
 * 离线房间把坦克格子的中心挪到两边坦克出生点和陆上据点的正中间（装得下的话）。军舰的格子不动。
 */
export function fitGroundNav(w: World) {
  if (w.half <= WORLD_SIZE / 2) return;
  const pts: [number, number][] = [];
  for (const sp of w.spawns) for (const g of sp.ground) pts.push([g.x, g.z]);
  for (const c of w.captures) if (c.kind === 'land') pts.push([c.x, c.z]);
  if (!pts.length) return;
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const room = Math.ceil(WORLD_SIZE / NAV_CELL) * NAV_CELL - 200;
  if (x1 - x0 > room || z1 - z0 > room) return;
  groundCentre.set(w, [(x0 + x1) / 2, (z0 + z1) / 2]);
}
