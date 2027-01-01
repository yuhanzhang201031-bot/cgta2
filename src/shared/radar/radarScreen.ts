// 雷达画面的完整数据：快照私有部分的 me.rds，客户端用 decodeScreen(game.me) 变成有名字的对象。
// 每秒 20 次，和快照一起来。字段名从 2026-12-27 起固定，说明见 雷达字段说明.md。只有类型和纯函数。
//
// 单位：距离、高度米，角度度，时间秒，速度米每秒。左右以机头为 0、右正左负；高低以地平线为 0、上正下负。
// 飞机的滚转已经去掉，压坡度时画面不会歪。
import type { LostWhy } from './core';
import type { RadarContact, RadarView, ScanKind } from './radarWire';

/** none 这架飞机没有雷达；off 有雷达但没开（停在地面）；search 搜索；track 搜索，同时跟着目标；locking 正在锁；lock 锁住了，还在扫别处；stt 锁住了，天线只盯这一个 */
export type RadarMode = 'none' | 'off' | 'search' | 'track' | 'locking' | 'lock' | 'stt';
export interface RadarScreenTarget {
  /** 实体编号，game.remotes 里查得到机型和名字 */
  id: number;
  state: 'seen' | 'track' | 'lock';
  /** 不稳：最近一次扫过没看见，或者很久没扫到了。快要丢了，画得闪一点或淡一点 */
  shaky: boolean;
  /** 上次扫到是多久以前 */
  ageS: number;
  /** 可信程度 0 到 1 */
  confidence: number;
  distM: number; azDeg: number; elDeg: number;
  /** 离海平面多高 */
  altM: number;
  /** 接近速度，正数在靠近 */
  closingMs: number;
  /** 目标往哪边飞：0 是世界 +z 方向，往右转为正 */
  headingDeg: number;
  /** 目标机头偏离“正对着我”多少度：0 迎头，90 横着飞，180 背对我 */
  aspectDeg: number;
  speedMs: number;
  /** 推算到现在的世界坐标，和上次扫到时的速度。两次快照之间可以自己接着推：x + vx × 秒数 */
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
}
export interface RadarScreenWarning {
  /** search 被搜索，lock 被锁定，missile 导弹来袭 */
  kind: 'search' | 'lock' | 'missile';
  /** 对方飞机的编号；导弹来袭时是导弹编号 */
  id: number;
  azDeg: number;
  /** 方向有多粗：0 是准的，45 表示只知道在哪个八分之一方向 */
  spreadDeg: number;
  /** 只有导弹来袭给距离，其余是 null */
  distM: number | null;
  /** 来源机型或弹种的编号，不知道是空 */
  source: string;
}
export interface RadarScreen {
  mode: RadarMode;
  /** 雷达本身，换飞机才会变 */
  set: {
    name: string; scan: ScanKind; doppler: boolean;
    /** 对普通大小目标最远看多远；现在用的距离档（锁着近处目标时会变小） */
    rangeM: number; rangeScaleM: number;
    /** 天线最多能偏多少度 */
    gimbalAzDeg: number; gimbalElDeg: number;
    maxTracks: number;
  };
  /** 天线现在指的方向；在第几层（0 是最上面）、共几层；onTarget 是正停在想锁的目标上 */
  antenna: { azDeg: number; elDeg: number; layer: number; layers: number; onTarget: boolean };
  /** 这一遍扫的范围 */
  pattern: {
    halfAzDeg: number; centerAzDeg: number; topElDeg: number; bottomElDeg: number;
    /** 0 窄，1 中，2 宽 */
    width: 0 | 1 | 2;
    tiltDeg: number; tiltAuto: boolean;
    /** 扫一遍要几秒 */
    frameS: number;
  };
  /** 想锁的目标，没有是 -1；进度 0 到 1 */
  lockId: number; lockProgress: number;
  targets: RadarScreenTarget[];
  /** 正在干扰我的方向，没有距离 */
  jamAzDeg: number[];
  ownJam: boolean;
  /** 刚才锁定为什么丢了（2.5 秒内），没有是空 */
  lostWhy: LostWhy | '';
  warnings: RadarScreenWarning[];
  /** 眼睛看得见的敌机编号，和现在大约能看多远 */
  sightings: number[]; sightM: number;
  /** 设置里开了“简单雷达” */
  simple: boolean;
}

/** 快照里的样子，数组省流量。只给 decodeScreen 用，画面不要直接读 */
export interface ScreenWire {
  /** 模式 0 到 6，顺序和 RadarMode 一样 */
  m: number;
  a?: [az: number, el: number, layer: number, layers: number, onTarget: number];
  s?: [halfAz: number, centerAz: number, top: number, bottom: number, width: number, tilt: number, auto: number, frameS: number];
  r?: [name: string, scan: number, doppler: number, range: number, scale: number, gimbalAz: number, gimbalEl: number, tracks: number];
  t: number[][];
  w: [kind: number, id: number, az: number, spread: number, dist: number, source?: string][];
  j?: number[]; e?: 1; l?: LostWhy; k?: [id: number, progress: number];
  v?: number[]; vm?: number; q?: 1;
}

const MODES: RadarMode[] = ['none', 'off', 'search', 'track', 'locking', 'lock', 'stt'], STATES = ['seen', 'track', 'lock'] as const, KINDS = ['search', 'lock', 'missile'] as const;
/** me 是 game.me。没有雷达规则的房间（联机默认）、还没出生、不是飞机时返回 null */
export function decodeScreen(me: any): RadarScreen | null {
  const w = me?.rds as ScreenWire | undefined;
  if (!w || typeof w !== 'object') return null;
  const a = w.a ?? [0, 0, 0, 0, 0], s = w.s ?? [0, 0, 0, 0, 2, 0, 1, 0], r = w.r ?? ['', 3, 0, 0, 0, 0, 0, 0];
  return {
    mode: MODES[w.m] ?? 'none',
    set: { name: r[0], scan: r[1] as ScanKind, doppler: !!r[2], rangeM: r[3], rangeScaleM: r[4], gimbalAzDeg: r[5], gimbalElDeg: r[6], maxTracks: r[7] },
    antenna: { azDeg: a[0], elDeg: a[1], layer: a[2], layers: a[3], onTarget: !!a[4] },
    pattern: { halfAzDeg: s[0], centerAzDeg: s[1], topElDeg: s[2], bottomElDeg: s[3], width: s[4] as 0 | 1 | 2, tiltDeg: s[5], tiltAuto: !!s[6], frameS: s[7] },
    lockId: w.k?.[0] ?? -1, lockProgress: w.k?.[1] ?? 0,
    targets: (w.t ?? []).map((q) => ({ id: q[0]!, state: STATES[q[1]! - 1] ?? 'seen', shaky: !!q[2], ageS: q[3]!, confidence: q[4]!, distM: q[5]!, azDeg: q[6]!, elDeg: q[7]!, altM: q[8]!, closingMs: q[9]!, headingDeg: q[10]!, aspectDeg: q[11]!, speedMs: q[12]!, x: q[13]!, y: q[14]!, z: q[15]!, vx: q[16]!, vy: q[17]!, vz: q[18]! })),
    jamAzDeg: w.j ?? [], ownJam: !!w.e, lostWhy: w.l ?? '',
    warnings: (w.w ?? []).map((q) => ({ kind: KINDS[q[0] - 1] ?? 'search', id: q[1], azDeg: q[2], spreadDeg: q[3], distM: q[4] < 0 ? null : q[4], source: q[5] ?? '' })),
    sightings: w.v ?? [], sightM: w.vm ?? 0, simple: !!w.q,
  };
}

// ---------------------------------------------------------------- 200 公里大地图的画面。10 公里的小地图不用下面这几样
/** 雷达屏按现在的距离档画：没锁人时是全程（40 多公里），锁着近处目标时放大到一半或四分之一，近战才看得清 */
export function scaledView(v: RadarView, s: RadarScreen | null): RadarView {
  const m = s?.set.rangeScaleM ?? 0;
  return m > 0 && m < v.rangeM ? { ...v, rangeM: m } : v;
}
/** 角落小地图的边长，米：飞机的跟着雷达距离档走，最小还是 24 公里；没有雷达（或联机房间）是 24 公里 */
export function miniSpanM(s: RadarScreen | null): number {
  return Math.max(24000, Math.round((s?.set.rangeScaleM ?? 0) * 2.1));
}
/** 按锁定键时选谁：先选导弹够得着的，再选离机头近的；选过的排到后面，连按就轮着来。选不出返回 undefined */
export function nextContact<T extends Pick<RadarContact, 'id' | 'azDeg' | 'elDeg' | 'distM'>>(list: readonly T[], now: number, maxM: number, tried: ReadonlySet<number>): T | undefined {
  const key = (c: T) => (tried.has(c.id) ? 2000 : 0) + (c.distM <= maxM ? 0 : 1000) + Math.hypot(c.azDeg, c.elDeg);
  return list.filter((c) => c.id !== now).sort((a, b) => key(a) - key(b) || a.id - b.id)[0];
}
