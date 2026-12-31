// 雷达界面的数据接口。服务器把压缩过的数组放进快照的私有部分（snap.me），客户端用 decodeRadar 变成有名字的对象。
// 雷达屏只读 RadarView，不要直接读 snap.me 里的数组。只有类型和纯函数，不依赖 three、DOM 或对局代码。
//
// 单位：距离米（游戏里的距离），角度度，时间秒，速度米每秒。
// 方位：机头为 0，右正左负（-180 到 180）。俯仰：机头为 0，上正下负。都是相对机身的，飞机滚转时会跟着转。

/** 扫描方式。0 机械，1 无源相控阵，2 有源相控阵，3 只能测距的瞄准雷达 */
export type ScanKind = 0 | 1 | 2 | 3;
/** 目标在雷达里的状态。1 看见，2 正在跟踪，3 已锁定 */
export type ContactState = 1 | 2 | 3;
/** 告警。1 被搜索，2 被锁定，3 导弹来袭 */
export type WarnKind = 1 | 2 | 3;
/** 自己发射的导弹。0 没有目标、边飞边找；1 需要照射，正在照；2 需要照射，但断了；3 自己追踪；4 丢失，不会再追 */
export type OwnMissileState = 0 | 1 | 2 | 3 | 4;

export interface RadarContact {
  /** 实体编号，可以在 game.remotes 里查到机型和名字 */
  id: number;
  azDeg: number; elDeg: number; distM: number;
  /** 接近速度，正数是在靠近 */
  closingMs: number;
  state: ContactState;
  /** 距离上一次扫到多久了。大于 0 时目标是记忆位置，可以画淡一点 */
  ageS: number;
}
export interface RadarWarning {
  kind: WarnKind;
  /** 1、2 是对方飞机或军舰的编号，3 是导弹编号 */
  id: number;
  azDeg: number;
  /** 只有导弹来袭给距离，其余是 null（告警器只知道方向） */
  distM: number | null;
}
export interface OwnMissile {
  id: number; spec: string; state: OwnMissileState;
  /** 目标实体编号，没有是 -1 */
  target: number;
  /** 离目标多远、大约多久到；没有目标是 null */
  distM: number | null; etaS: number | null;
  /** 还要照射多久才能自己追踪。半主动弹要一直照到命中，等于 etaS；不需要照射是 0 */
  supportS: number;
}
export interface RadarView {
  /** false：这架飞机没有机载雷达。这时 contacts 是空的，告警和自己的导弹照常给 */
  fitted: boolean;
  name: string;
  scan: ScanKind;
  /** 有没有脉冲多普勒（能不能往下看） */
  doppler: boolean;
  /** 对 5 平方米目标的探测距离，画距离圈用这个 */
  rangeM: number;
  /** 从机头往左、右各能扫多少度，最大 90；往上、下各多少度 */
  halfAzDeg: number; halfElDeg: number;
  /** 最多同时跟踪几个 */
  tracks: number;
  /** 波束现在的方位，和扫完一遍要几秒。相控阵没有明显的扫描线，也给数，画不画由界面决定 */
  sweepDeg: number; framePeriodS: number;
  contacts: RadarContact[];
  /** 已锁定或正在锁定的目标，没有是 -1；锁定进度 0 到 1 */
  lockId: number; lockProgress: number;
  warnings: RadarWarning[];
  missiles: OwnMissile[];
  /** 自己的弹舱：0 没有弹舱，1 关着，2 开着 */
  bay: 0 | 1 | 2;
  /** 自己现在的正面雷达反射面积，平方米 */
  rcsM2: number;
  /** 选中的空空导弹；没选中是 null */
  weapon: {
    spec: string; maxM: number; minM: number;
    /** 锁定的目标在不在射程里；没有目标是 null */
    inRange: boolean | null;
    /** 高超声速导弹：现在发射能不能点着火；没有这个限制的弹一直是 true */
    ignites: boolean;
    /** 需要的发射马赫数；没有限制是 0 */
    igniteMach: number;
  } | null;
}

/** 快照里的样子：snap.me.rdr。字段都可选，旧服务器没有这一项时 decodeRadar 返回 null。 */
export interface RadarWire {
  /** 雷达本身：[名字, 扫描方式, 多普勒 0/1, 距离, 方位半角, 俯仰半角, 跟踪数, 波束方位, 扫一遍的时间]。没有雷达是 0 */
  r?: 0 | [string, number, number, number, number, number, number, number, number];
  /** 目标：[编号, 方位, 俯仰, 距离, 接近速度, 状态, 多久没扫到] */
  c?: [number, number, number, number, number, number, number][];
  /** 告警：[种类, 编号, 方位, 距离或 -1] */
  w?: [number, number, number, number][];
  /** 自己的导弹：[编号, 弹种, 状态, 目标, 距离或 -1, 几秒到或 -1, 还要照几秒] */
  m?: [number, string, number, number, number, number, number][];
  /** 弹舱状态、反射面积 */
  b?: number; s?: number;
  /** 选中的导弹：[弹种, 最大射程, 最小射程, 在不在射程里 1/0/-1, 能不能点火 1/0, 需要的马赫数] */
  a?: [string, number, number, number, number, number];
}

/** me 是 game.me（也就是快照的私有部分）。旧数据、还没出生、不是飞机时返回 null。 */
export function decodeRadar(me: any): RadarView | null {
  const w = me?.rdr as RadarWire | undefined;
  if (!w || typeof w !== 'object') return null;
  const r = Array.isArray(w.r) ? w.r : null, nn = (v: number) => (v < 0 ? null : v);
  return {
    fitted: !!r, name: r?.[0] ?? '', scan: (r?.[1] ?? 3) as ScanKind, doppler: !!r?.[2], rangeM: r?.[3] ?? 0,
    halfAzDeg: r?.[4] ?? 0, halfElDeg: r?.[5] ?? 0, tracks: r?.[6] ?? 0, sweepDeg: r?.[7] ?? 0, framePeriodS: r?.[8] ?? 0,
    contacts: (w.c ?? []).map(([id, azDeg, elDeg, distM, closingMs, state, ageS]) => ({ id, azDeg, elDeg, distM, closingMs, state: state as ContactState, ageS })),
    lockId: Array.isArray(me.lk) ? me.lk[0] : -1, lockProgress: Array.isArray(me.lk) ? me.lk[1] : 0,
    warnings: (w.w ?? []).map(([kind, id, azDeg, d]) => ({ kind: kind as WarnKind, id, azDeg, distM: nn(d) })),
    missiles: (w.m ?? []).map(([id, spec, state, target, d, eta, supportS]) => ({ id, spec, state: state as OwnMissileState, target, distM: nn(d), etaS: nn(eta), supportS })),
    bay: (w.b ?? 0) as 0 | 1 | 2, rcsM2: w.s ?? 0,
    weapon: w.a ? { spec: w.a[0], maxM: w.a[1], minM: w.a[2], inRange: w.a[3] < 0 ? null : !!w.a[3], ignites: !!w.a[4], igniteMach: w.a[5] } : null,
  };
}

/** 做界面时用的假数据，不联机也能画。 */
export const SAMPLE_ME = {
  lk: [12, 1],
  rdr: {
    r: ['AN/APG-68(V)9', 0, 1, 7900, 60, 30, 2, -23.5, 2.4],
    c: [[12, 8.2, -2.1, 5210, 412, 3, 0], [15, -31, 4.4, 7030, 180, 2, 0.4], [18, 44.6, 1, 6400, -35, 1, 1.9]],
    w: [[1, 15, -31, -1], [2, 21, 118.4, -1], [3, 340, 96, 2140]],
    m: [[338, 'aim120', 1, 12, 3300, 4.6, 1.9], [335, 'aim9m', 3, 18, 900, 1.6, 0], [331, 'aim120', 2, 15, 4100, 6.2, 3.4], [329, 'aim120', 4, -1, -1, -1, 0]],
    b: 0, s: 3.4, a: ['aim120', 8000, 700, 1, 1, 0],
  } as RadarWire,
};
