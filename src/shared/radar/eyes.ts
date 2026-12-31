// 眼睛：谁看得见谁。没有雷达的飞机只靠它，有雷达的飞机也用它补近处。能看多远受目标大小、朝向、天气、太阳、云和夜晚影响。
// 全部是游戏数值，集中在 EYES 这张表里。和雷达核心一样只用加减乘除和开方，两边算出来逐位相同。
import type { Match } from '../match';
import type { Ent } from '../entity';
import type { Environment } from '../world';
import { envForTime } from '../daytime';
import { isAir, isNaval } from '../vehicles';
import { cosDeg, sinDeg } from './dmath';

export const EYES = {
  /** 每架飞机隔几步看一圈（40 步是一秒） */
  every: 8,
  /** 晴天里，15 米长的战斗机迎头飞来，能看多远（米）；这么近的不管怎样都看得见，除非挡住了 */
  baseM: 4200, nearM: 350,
  /** 按长度放大缩小，开方以后夹在这两个数中间 */
  sizeM: 15, minSize: 0.7, maxSize: 2.2,
  /** 从侧面、上下看，比迎头大多少 */
  broad: 1.4,
  /** 坦克、车：隐在地面里；军舰有尾迹，好找 */
  ground: 0.75, ship: 1.6,
  /** 目标在我下面、背景是地面时打几折 */
  backdrop: 0.8,
  /** 雾：密度是 fogClear 时不打折，越浓越近，最少剩 fogMin */
  fogClear: 0.00009, fogMin: 0.5,
  /** 下雨最多减多少；夜里剩多少；夜里开加力的火光看得见 */
  rain: 0.45, night: 0.45, burner: 1.8,
  /** 太阳：目标离太阳多少度以内开始晃眼，正中间剩多少；太阳低于几度就不晃 */
  sunDeg: 16, sun: 0.25, sunLow: 2,
  /** 云层：底和顶（离海平面，米）。隔着云看，乘 1 减去 云量 × cloud */
  cloudLo: 1500, cloudHi: 2300, cloud: 0.8,
  /** 座舱看不到的地方：正后方这么多度以内；偏离机头 60 度以外没那么留意 */
  blindDeg: 28, aside: 0.8,
};

export class Eyes {
  private seen = new Map<number, Set<number>>();
  private env: Environment | null = null; private of: unknown = null; private tod: unknown;
  private sx = 0; private sy = 1; private sz = 0; private air = 1;
  private cBlind = -cosDeg(EYES.blindDeg); private cSun = cosDeg(EYES.sunDeg);
  constructor(readonly m: Match, readonly blocked: (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => boolean) {}
  reset() { this.seen.clear(); this.of = null; }
  drop(id: number) { this.seen.delete(id); }

  private weather() {
    const m = this.m, d = m.w.def; if (this.of === d && this.tod === m.opts.tod) return;
    this.of = d; this.tod = m.opts.tod; const e = (this.env = envForTime(d.env, m.opts.tod));
    const h = cosDeg(e.sunElevation), az = e.sunAzimuth > 180 ? e.sunAzimuth - 360 : e.sunAzimuth; this.sx = sinDeg(az) * h; this.sy = sinDeg(e.sunElevation); this.sz = cosDeg(az) * h;
    this.air = Math.max(EYES.fogMin, Math.min(1.1, EYES.fogClear / Math.max(1e-6, e.fogDensity) * 0.5 + 0.5)) * (1 - EYES.rain * Math.max(0, Math.min(1, e.rain))) * (e.night ? EYES.night : 1);
  }
  /** 现在大约能看多远：普通战斗机迎头，不算太阳和云 */
  rangeM() { this.weather(); return EYES.baseM * this.air; }

  /** a 看 b 能看多远。d 是两架的距离，dx 是从 a 指向 b */
  reach(a: Ent, b: Ent, dx: number, dy: number, dz: number, d: number): number {
    this.weather(); const E = EYES, e = this.env!, q = a.s.q, p = b.s.q;
    const fx = 2 * (q.x * q.z + q.w * q.y), fy = 2 * (q.y * q.z - q.w * q.x), fz = 1 - 2 * (q.x * q.x + q.y * q.y), nose = (dx * fx + dy * fy + dz * fz) / d;
    if (nose < this.cBlind) return 0;
    let r = E.baseM * this.air * Math.max(E.minSize, Math.min(E.maxSize, Math.sqrt(b.def.size / E.sizeM)));
    if (isAir(b.def.cls) || b.kind === 'drone') { const gx = 2 * (p.x * p.z + p.w * p.y), gy = 2 * (p.y * p.z - p.w * p.x), gz = 1 - 2 * (p.x * p.x + p.y * p.y), c = (dx * gx + dy * gy + dz * gz) / d; r *= 1 + (E.broad - 1) * (1 - c * c); if (e.night && b.s.ab) r *= E.burner; }
    else r *= isNaval(b.def.cls) ? E.ship : E.ground;
    if (nose < 0.5) r *= E.aside;
    if (dy < -0.05 * d) r *= E.backdrop;
    if (!e.night && this.sy > sinDeg(E.sunLow)) { const c = (dx * this.sx + dy * this.sy + dz * this.sz) / d; if (c > this.cSun) r *= 1 - (1 - E.sun) * ((c - this.cSun) / (1 - this.cSun)); }
    // 视线有多少穿过云层：两头都在云上面、或者都在云下面就没有
    const lo = Math.min(a.s.y, b.s.y), hi = Math.max(a.s.y, b.s.y), in0 = Math.max(lo, E.cloudLo), in1 = Math.min(hi, E.cloudHi);
    if (in1 >= in0 && hi >= E.cloudLo && lo <= E.cloudHi) { const long = hi - lo < 1 ? d : ((in1 - in0) / (hi - lo)) * d; r *= 1 - E.cloud * Math.max(0, Math.min(1, e.cloudCover)) * Math.min(1, long / 900); }
    return r;
  }
  /** 现在看得见吗，当场算 */
  look(a: Ent, b: Ent): boolean {
    const dx = b.s.x - a.s.x, dy = b.s.y - a.s.y, dz = b.s.z - a.s.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    if (d > EYES.baseM * 1.1 * EYES.maxSize * EYES.ship) return false;
    const r = this.reach(a, b, dx, dy, dz, d); return r > 0 && d <= Math.max(EYES.nearM, r) && !this.blocked(a.s, b.s);
  }
  /** 每步叫一次。飞机轮流看，每架每 every 步看一圈 */
  step(list: Iterable<Ent>, tick: number) {
    for (const a of list) {
      if (!a.alive) { this.seen.delete(a.id); continue; }
      const s = this.seen.get(a.id); if (s && (tick + a.id) % EYES.every) continue;
      const now = s ?? new Set<number>(); now.clear(); for (const b of this.m.ents.values()) if (b.alive && b.team !== a.team && this.look(a, b)) now.add(b.id);
      this.seen.set(a.id, now);
    }
  }
  sees(a: number, b: number) { return !!this.seen.get(a)?.has(b); }
  list(a: number): ReadonlySet<number> { return this.seen.get(a) ?? NONE; }
}
const NONE: ReadonlySet<number> = new Set();
