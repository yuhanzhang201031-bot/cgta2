// 机载雷达核心：天线扫描、搜索、跟踪、锁定、丢失、干扰。目标只在天线扫过它的那一刻更新。不依赖 three、DOM 或对局代码，离线和服务器用同一份。
//
// 一致性靠三条：
//  1. 时间只用整数步数，每次 step() 走一步，不看真实时间；
//  2. 数学只用 dmath.ts 里的那几样，各家引擎逐位相同；
//  3. 每一步先用上一步的干扰状态算完所有雷达，再更新告警和干扰机，所以和飞机的排列先后无关。
import { Digest, atan2Deg, cosDeg, len3, roll, sinDeg } from './dmath';
import type { JammerSpec, RadarSpec, ScanPlan, ScanWidth } from './specs';
import { rcsM2, scanPlan } from './specs';
import type { ScreenWire } from './radarScreen';
import type { ContactState, OwnMissileState, RadarWire } from './radarWire';

/** 一架飞机这一步的样子，由对局填 */
export interface RadarUnit {
  id: number; team: number; alive: boolean; onGround: boolean;
  x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number; vx: number; vy: number; vz: number;
  radar: RadarSpec | null; stealth: number; jammer: JammerSpec | null; rwr: boolean;
  /** 想锁谁，没有是 -1 */
  want: number;
  /** 干扰机：auto 是被锁定时自己开 */
  jam?: 'auto' | 'on' | 'off';
  /** 告警器是老式的：方向只分八个，也不知道是谁 */
  crude?: boolean;
  /** 弹舱：0 没有，1 关着，2 开着；机外挂了几件东西 */
  bay?: 0 | 1 | 2; stores?: number;
  /** 扫描宽度，不写是宽 */
  width?: ScanWidth;
  /** 天线高低，相对地平线，度。null 或不写是自动对准附近的敌机 */
  tilt?: number | null;
}
/** 飞行中的导弹。link 是要不要发射机照射：self 不用，active 到 seekerM 以内就自己追，semi 一直要照到命中 */
export interface RadarMissile {
  id: number; spec: string; shooter: number; target: number; lost: boolean;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  link: 'self' | 'active' | 'semi'; seekerM: number;
}
export interface RadarEnv {
  /** 两架飞机之间有没有被地形、建筑挡住 */
  blocked(a: RadarUnit, b: RadarUnit): boolean;
  /** 地面（或海面）高度 */
  ground(x: number, z: number): number;
  /** 目标身后多远以内有地面，算往下看 */
  backdropM: number;
}
export type LostWhy = 'range' | 'fov' | 'notch' | 'terrain' | 'jam' | 'chaff' | 'gone' | 'busy' | 'cmd' | 'off';
export interface RadarEvent { k: 'seen' | 'track' | 'lock' | 'lost' | 'unlock' | 'jam'; by: number; id: number; why?: LostWhy }
export interface RadarExtraWire { j: number[]; o: 0 | 1; l: LostWhy | '' }
export interface WeaponInfo { spec: string; maxM: number; minM: number; ignites?: boolean; igniteMach?: number }

interface Contact {
  /** 0 还没搜到，只记着什么时候扫过它；1 搜到；2 跟踪。hits 是连着扫中几次，bad 是连着几次没看见 */
  state: 0 | 1 | 2; seen: number; look: number; hits: number; bad: number; why: LostWhy;
  /** 上次看见时的位置和速度 */
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** 箔条：已经判定过的那一团，和被骗到哪一步为止 */
  cloud: number; blind: number;
  /** 上次扫到它时被干扰压住，是哪一步 */
  jamAt: number;
  /** 可信程度 0 到 1，每扫到一次就涨，没扫到就跌；最近一次扫过它时有没有看见 */
  conf: number; miss: boolean;
}
interface State {
  contacts: Map<number, Contact>; want: number; prog: number; locked: boolean;
  /** 天线。az、el 是现在指的方向：以机头为 0、把滚转去掉（右正、上正）。p 是这一遍走到第几步，flip 是第一层往哪边扫，bar 是第几层 */
  az: number; el: number; p: number; flip: 0 | 1; bar: number; width: ScanWidth;
  /** 这一遍的中心：左右相对机头，高低相对地平线 */
  cAz: number; tilt: number;
  /** 这一遍是哪一步开始的。一遍里每个目标最多更新一次 */
  began: number;
  /** 天线正停在哪个目标上、还剩几步：想锁的，或者刚扫中一次要确认的 */
  eye: number; dwell: number;
  /** 谁在照我：编号 → 种类和到哪一步为止 */
  warn: Map<number, { kind: 1 | 2; until: number }>;
  jamOn: boolean; jamCharge: number; jamHold: number; chaffAt: number; chaffN: number;
  /** 最近一次锁定是怎么丢的 */
  lostWhy: LostWhy | ''; lostAt: number;
}

const BEAM = 2.5, DWELL_S = 0.1, CHAFF_S = 2, CHAFF_BLIND_S = 2, KEEP = 1.08, WARN2_S = 0.8, JAM_HOLD_S = 3;
/** 相邻两层叠一成，免得正好从缝里漏过去；回头照目标时，推算位置差多少度以内算照到 */
const OVERLAP = 0.9, GATE = 6;
/** 窄、中、宽档看得远近的差别：扫得慢一点、停得久一点，就抓得稳一点 */
const GRIP = [1.08, 1.03, 1];
/** 能不能看见的可能性：到能看距离的 75% 以内一定看见，92.5% 是一半，110% 以外一定看不见 */
const SURE = 0.75, NEVER = 1.1;
/** 停在目标上连着照时，好坏运气多久换一次。不隔开的话，每秒照十次总有一次看见，横着飞就躲不掉 */
const LUCK_S = 0.9;
/** 弹舱开着时，隐身只剩几成 */
const BAY = 0.3;
const r1 = (v: number) => Math.round(v * 10) / 10;

export class RadarCore {
  tick = 0;
  events: RadarEvent[] = [];
  private units: RadarUnit[] = [];
  private byId = new Map<number, RadarUnit>();
  private st = new Map<number, State>();
  private readonly dwell: number;
  /** 简单雷达：在扫描范围和距离以内、没被山挡住就一定看得见，低空、横飞、干扰、箔条都不管 */
  simple = false;
  /** hz 是每秒几步，必须和对局一样 */
  constructor(readonly env: RadarEnv, readonly hz = 40, readonly seed = 0x5bd1) { this.dwell = this.n(DWELL_S); }

  private n(s: number) { return Math.max(1, Math.round(s * this.hz)); }
  private state(u: RadarUnit): State {
    let s = this.st.get(u.id);
    if (!s) this.st.set(u.id, (s = { contacts: new Map(), want: -1, prog: 0, locked: false, az: 0, el: 0, p: -1, flip: 0, bar: 0, width: 2, cAz: 0, tilt: 0, began: 0, eye: -1, dwell: 0, warn: new Map(), jamOn: false, jamHold: -1, jamCharge: u.jammer ? this.n(u.jammer.onS) * this.n(u.jammer.coolS) : 0, chaffAt: -1e9, chaffN: 0, lostWhy: '', lostAt: -1e9 }));
    return s;
  }
  reset() { this.tick = 0; this.st.clear(); this.units = []; this.byId.clear(); this.events = []; }

  /** 这架飞机刚放了一把箔条。在 step 之前叫。 */
  chaff(id: number) { const s = this.st.get(id); if (s) { s.chaffAt = this.tick; s.chaffN++; } }

  /** 走一步。units 是所有空中单位，先后不限。 */
  step(units: readonly RadarUnit[]) {
    this.tick++;
    this.events = [];
    this.units.length = 0; let last = -1, tidy = true; for (const u of units) { this.units.push(u); if (u.id < last) tidy = false; last = u.id; }
    if (!tidy) this.units.sort((a, b) => a.id - b.id);
    this.byId.clear();
    for (const u of this.units) { this.byId.set(u.id, u); this.state(u); }
    if (this.st.size > this.byId.size) for (const id of [...this.st.keys()]) if (!this.byId.has(id)) this.st.delete(id);
    for (const u of this.units) this.scan(u, this.st.get(u.id)!);
    for (const u of this.units) this.selfDefence(u, this.st.get(u.id)!);
  }

  // ------------------------------------------------------------------------------------------ 天线
  /** 这一步没有回头照目标，天线就往前扫一步。返回这一步扫过的一小段，换层时是 null */
  private sweep(a: RadarUnit, s: State, r: RadarSpec, P: ScanPlan, n: Nose): { lo: number; hi: number; el: number } | null {
    const w = a.width ?? 2, one = P.sweepT + P.turnT;
    if (s.p < 0) { s.p = (a.id * 13) % P.frameT; s.width = w; this.centre(a, s, r, P, n); }
    else if (s.width !== w) { s.p = 0; s.width = w; this.centre(a, s, r, P, n); }
    else if (++s.p >= P.frameT) { s.p = 0; if (P.bars & 1) s.flip = s.flip ? 0 : 1; this.centre(a, s, r, P, n); }
    const bar = Math.floor(s.p / one), q = s.p - bar * one, right = ((s.flip + bar) & 1) === 0;
    // 高低跟着地平线走，机头抬起来时天线往下压，压到头为止
    const mid = Math.max(-r.halfEl, Math.min(r.halfEl, s.tilt - n.pitch)), h = r.layerDeg * OVERLAP, at = (k: number) => mid + ((P.bars - 1) / 2 - k) * h;
    const x = (k: number) => s.cAz + (right ? 1 : -1) * ((2 * k) / P.sweepT - 1) * P.az;
    s.bar = bar;
    if (q >= P.sweepT) { s.az = x(P.sweepT); s.el = at(bar) + (at((bar + 1) % P.bars) - at(bar)) * ((q - P.sweepT + 1) / P.turnT); return null; }
    const x0 = x(q), x1 = x(q + 1); s.az = x1; s.el = at(bar);
    return { lo: Math.min(x0, x1) - BEAM, hi: Math.max(x0, x1) + BEAM, el: s.el };
  }
  /** 每扫完一遍，重新定下一遍的中心 */
  private centre(a: RadarUnit, s: State, r: RadarSpec, P: ScanPlan, n: Nose) {
    const T = this.tick; let best = -1, near = 1e12, az = 0; s.began = T;
    // 窄、中档对着想锁的目标，没有就对着最近的目标；用的是记录里推算的位置
    for (const [id, c] of s.contacts) if (c.state) {
      const age = (T - c.seen) / this.hz, dx = c.x + c.vx * age - a.x, dy = c.y + c.vy * age - a.y, dz = c.z + c.vz * age - a.z, d = id === s.want ? -1 : len3(dx, dy, dz);
      if (d < near || (d === near && id < best)) { near = d; best = id; az = noseAngles(n, dx, dy, dz)[0]; }
    }
    const room = r.halfAz - P.az; s.cAz = Math.max(-room, Math.min(room, az));
    if (typeof a.tilt === 'number') { s.tilt = a.tilt; return; }
    // 自动高低：像有地面指挥报高度，对着附近最久没照过的敌机。只决定天线指多高，看不看得见还是要靠扫
    const never = P.frameT * 3; let score = -1, close = 1e12; s.tilt = 0;
    for (const b of this.units) {
      if (b.team === a.team || !b.alive || b.onGround) continue;
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = len3(dx, dy, dz) || 1;
      if (d > r.rangeM * visible(b, dx, dy, dz, d) * 1.05) continue;
      const [ba, be] = angles(a, dx, dy, dz); if (Math.abs(ba) > r.halfAz || Math.abs(be) > r.halfEl) continue;
      const c = s.contacts.get(b.id), v = !c ? never : c.state && T - c.seen >= P.frameT * 1.5 ? never + 2 : c.state === 0 && c.hits > 0 ? never + 1 : Math.min(never, T - c.look); // 快丢的先看一眼，再确认刚扫中一次的
      if (v > score || (v === score && d < close)) { score = v; close = d; s.tilt = Math.round(atan2Deg(dy, Math.sqrt(dx * dx + dz * dz)) / 4) * 4; }
    }
  }

  // ------------------------------------------------------------------------------------------ 搜索
  private scan(a: RadarUnit, s: State) {
    const r = a.radar, T = this.tick;
    if (s.want !== a.want) { this.unlock(a, s, 'cmd'); s.want = a.want; s.dwell = 0; }
    if (!r || r.tracks === 0 || !a.alive || a.onGround) {
      for (const [id, c] of s.contacts) if (c.state) this.events.push({ k: 'lost', by: a.id, id, why: 'off' });
      s.contacts.clear(); this.unlock(a, s, 'off'); s.az = s.el = 0; s.p = -1; s.dwell = 0; s.eye = -1; return;
    }
    const P = scanPlan(r, a.width ?? 2, this.hz), F = P.frameT, n = nose(a);
    let looked = false; // 这一步有没有照到谁、少了谁：没有的话跟踪名额不用重排
    const wc = s.contacts.get(s.want), hold = !!wc && wc.state > 0 && this.flying(s.want);
    // 只能盯一个的雷达，锁定时天线停在目标上，不再搜索；别的雷达隔一会儿回头照它一次
    const stare = hold && P.revisitT === 0;
    let glance = false; // 这一步要不要回头照一次 s.eye
    if (stare) { s.eye = s.want; glance = T - wc!.look >= this.dwell; }
    else if (s.dwell > 0) { if (s.contacts.has(s.eye) && this.flying(s.eye)) s.dwell--; else s.dwell = 0; }
    else if (P.revisitT > 0) {
      let eye = hold && T - wc!.look >= P.revisitT ? s.want : -1;
      // 刚扫中一次的，隔一小会儿回头确认；编号小的先
      if (eye < 0 && r.confirm) for (const [id, c] of s.contacts) if (c.state === 0 && c.hits > 0 && c.bad === 0 && T - c.look >= P.revisitT && this.flying(id) && (eye < 0 || id < eye)) eye = id;
      if (eye >= 0) { s.eye = eye; s.dwell = P.dwellT; glance = true; }
    }
    const busy = stare || s.dwell > 0, ec = busy ? s.contacts.get(s.eye) : undefined;
    let seg: ReturnType<RadarCore['sweep']> = null;
    if (ec) {
      const age = (T - ec.seen) / this.hz; [s.az, s.el] = noseAngles(n, ec.x + ec.vx * age - a.x, ec.y + ec.vy * age - a.y, ec.z + ec.vz * age - a.z);
    } else seg = this.sweep(a, s, r, P, n);
    for (const b of this.units) {
      if (b.team === a.team) continue;
      let c = s.contacts.get(b.id);
      if (!b.alive || b.onGround) { if (c) { this.drop(a, s, b.id, c, 'gone'); looked = true; } continue; }
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = len3(dx, dy, dz) || 1;
      // 换层或正盯着别人的时候，这一步跟它没关系，记录也没过期，就不用算
      if (!seg && !(glance && b.id === s.eye) && (!c || !c.state || T - c.seen <= this.keep(r, P))) { if (c && !c.state && T - c.look > F * 4) s.contacts.delete(b.id); continue; }
      if (!c && d > r.rangeM * 1.8) continue; // 再显眼也看不到这么远
      const max = r.rangeM * visible(b, dx, dy, dz, d);
      if (!c && d > max * 1.2) continue;
      const [az, el] = angles(a, dx, dy, dz), inside = Math.abs(az) <= r.halfAz && Math.abs(el) <= r.halfEl;
      const mine = !!c && c.state > 0 && b.id === s.want, held = glance && b.id === s.eye;
      let swept = false;
      if (seg && inside && (!c || c.look < s.began)) {
        const [na, ne] = noseAngles(n, dx, dy, dz);
        swept = na >= seg.lo && na <= seg.hi && Math.abs(ne - seg.el) <= r.layerDeg * 0.5;
      }
      if (swept || held) {
        if (!c) s.contacts.set(b.id, (c = { state: 0, seen: -1e9, look: T, hits: 0, bad: 0, why: 'range', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, cloud: 0, blind: -1e9, jamAt: -1e9, conf: 0, miss: false }));
        c.look = T; looked = true;
        if (b.rwr && d < r.rangeM * r.heard) this.warn(b, a.id, 1, T + Math.round(F * 1.6));
        let why: LostWhy | null = null;
        if (held && T >= c.blind) { const [na, ne] = noseAngles(n, dx, dy, dz); if (Math.abs(na - s.az) > GATE || Math.abs(ne - s.el) > GATE) why = 'fov'; }
        why ??= this.observe(a, r, b, c, dx, dy, dz, d, az, el, max * GRIP[s.width]!, held);
        c.miss = !!why;
        if (why) { c.why = why; c.conf *= 0.6; c.bad++; c.hits = c.bad > 1 ? 0 : Math.max(0, c.hits - 1); if (why === 'jam') c.jamAt = T; }
        else {
          c.seen = T; c.hits++; c.bad = 0; c.conf += (1 - c.conf) * 0.45; c.x = b.x; c.y = b.y; c.z = b.z; c.vx = b.vx; c.vy = b.vy; c.vz = b.vz;
          if (c.state === 0 && c.hits >= r.find) { c.state = 1; this.events.push({ k: 'seen', by: a.id, id: b.id }); }
        }
      }
      if (!c) continue;
      // 太久没看见就从屏幕上去掉
      if (c.state && T - c.seen > this.keep(r, P)) { looked = true; this.drop(a, s, b.id, c, stare && b.id !== s.want ? 'busy' : !inside ? 'fov' : c.why); }
      else if (!c.state && T - c.look > F * 4) s.contacts.delete(b.id);
    }
    // 目标已经不在对局里
    for (const [id, c] of s.contacts) if (!this.byId.has(id)) { this.drop(a, s, id, c, 'gone'); looked = true; }
    if (looked) this.allot(a, s, r);
    this.lock(a, s, r, P);
  }
  private flying(id: number) { const b = this.byId.get(id); return !!b && b.alive && !b.onGround; }
  /** 没再扫到的目标在屏幕上留多少步 */
  private keep(r: RadarSpec, P: ScanPlan) { return Math.max(this.n(r.memoryS), Math.round(P.frameT * 2.6)); }
  /** 锁着的目标，两次照到之间最多隔多少步 */
  private pace(P: ScanPlan) { return P.revisitT ? P.revisitT + P.dwellT + 2 : this.dwell + 1; }

  /**
   * 照一次能不能看见，看不见返回原因。每次都从最便宜的检查做起，挡没挡住最后才查。
   * 先按距离、大小、朝向、高度、背景算出 0 到 1 的可能性，再由种子和时刻定这一次看没看见，所以两边算得一样。
   */
  private observe(a: RadarUnit, r: RadarSpec, b: RadarUnit, c: Contact, dx: number, dy: number, dz: number, d: number, az: number, el: number, max: number, held: boolean): LostWhy | null {
    const T = this.tick, bs = this.st.get(b.id)!;
    if (Math.abs(az) > r.halfAz || Math.abs(el) > r.halfEl) return 'fov';
    if (T < c.blind) return 'chaff';
    // 目标朝着我或背着我的速度：横着飞接近 0
    const radial = Math.abs(b.vx * dx + b.vy * dy + b.vz * dz) / d;
    let eff = max * (c.state === 2 ? KEEP : 1);
    if (r.edge !== undefined) { const q = Math.min(1, Math.abs(az) / 60); eff *= 1 - (1 - r.edge) * q * q; } // 固定的电子扫描天线，越往边上看得越近
    if (this.simple) return d > eff ? 'range' : this.env.blocked(a, b) ? 'terrain' : null;
    if (d > eff * NEVER) return 'range';
    // 贴地飞的目标回波弱一点；从上往下看时，身后的地面离它越近，越分不出来
    const agl = Math.max(0, b.y - Math.max(0, this.env.ground(b.x, b.z)));
    eff *= 0.85 + 0.15 * Math.min(1, agl / 300);
    const mess = dy < 0 ? Math.min(1, 1.5 * Math.max(0, 1 - agl / ((-dy / d) * this.env.backdropM))) : 0, far = eff;
    eff *= 1 - (1 - r.lookDown) * mess;
    const reach = chance(d / eff), n = radial / r.notch, w = r.notchW + (1 - r.notchW) * mess, beam = r.notch > 0 && n < 1 ? 1 - w * (1 - n * n) : 1;
    const luck = held ? Math.floor((T + a.id * 7 + b.id * 11) / this.n(LUCK_S)) : T;
    if (roll(this.seed, luck, a.id, b.id, held ? 3 : 1) >= reach * beam) return beam < reach || chance(d / far) > reach + 0.3 ? 'notch' : 'range';
    if (bs.jamOn && b.jammer && d > eff * (1 - b.jammer.power * (1 - r.eccm))) return 'jam';
    // 箔条：一把判定一次。横着飞时最管用
    if (c.cloud !== bs.chaffN && T - bs.chaffAt <= this.n(CHAFF_S)) {
      c.cloud = bs.chaffN;
      const side = radial < 0.35 * len3(b.vx, b.vy, b.vz);
      if (roll(this.seed, bs.chaffAt, a.id, b.id, 2) < (1 - r.eccm) * (side ? 0.85 : 0.3)) { c.blind = T + this.n(CHAFF_BLIND_S); return 'chaff'; }
    }
    return this.env.blocked(a, b) ? 'terrain' : null;
  }

  // ------------------------------------------------------------------------------------------ 跟踪
  /** 搜到以后，连着扫中 follow 次才跟得住；连着三次没看见就只剩“搜到”。名额先给想锁的，再给近的 */
  private allot(a: RadarUnit, s: State, r: RadarSpec) {
    const list: { id: number; c: Contact; d: number }[] = [];
    for (const [id, c] of s.contacts) if (c.state) list.push({ id, c, d: id === s.want ? -1 : len3(c.x - a.x, c.y - a.y, c.z - a.z) - (c.state === 2 ? 300 : 0) });
    list.sort((p, q) => p.d - q.d || p.id - q.id);
    let left = r.tracks;
    for (const { id, c } of list) {
      const track = left > 0 && (c.state === 2 ? c.bad < 3 : c.hits >= r.follow);
      if (track) left--;
      if (track && c.state === 1) this.events.push({ k: 'track', by: a.id, id });
      c.state = track ? 2 : 1;
    }
  }

  // ------------------------------------------------------------------------------------------ 锁定
  private lock(a: RadarUnit, s: State, r: RadarSpec, P: ScanPlan) {
    const T = this.tick, L = this.n(r.lockS), c = s.contacts.get(s.want), b = this.byId.get(s.want);
    const fresh = !!c && c.state === 2 && T - c.seen <= this.pace(P);
    if (fresh) {
      if (s.prog < L) s.prog++;
      if (s.prog >= L && !s.locked) { s.locked = true; this.events.push({ k: 'lock', by: a.id, id: s.want }); }
      if (b && b.rwr && s.prog > L * 0.3) this.warn(b, a.id, 2, T + this.n(WARN2_S));
    } else if (s.locked) {
      // 照不到了：靠记忆撑一会儿，撑不住就丢
      if (!c || !c.state || T - c.seen > this.pace(P) + this.n(r.coastS)) this.unlock(a, s, c ? c.why : 'gone');
    } else if (s.prog > 0) s.prog--;
  }

  // ------------------------------------------------------------------------------------------ 丢失
  private drop(a: RadarUnit, s: State, id: number, c: Contact, why: LostWhy) {
    if (id === s.want) this.unlock(a, s, why);
    s.contacts.delete(id);
    if (c.state) this.events.push({ k: 'lost', by: a.id, id, why });
  }
  private unlock(a: RadarUnit, s: State, why: LostWhy) {
    if (s.locked) { this.events.push({ k: 'unlock', by: a.id, id: s.want, why }); s.lostWhy = why; s.lostAt = this.tick; }
    s.locked = false; s.prog = 0;
  }

  // ------------------------------------------------------------------------------------------ 告警和干扰
  private warn(b: RadarUnit, by: number, kind: 1 | 2, until: number) {
    const w = this.st.get(b.id)!.warn, o = w.get(by);
    if (!o || kind > o.kind || o.until < this.tick) w.set(by, { kind, until });
    else if (kind === o.kind && until > o.until) o.until = until;
  }
  private selfDefence(u: RadarUnit, s: State) {
    let locked = false;
    for (const [id, w] of s.warn) { if (w.until < this.tick) s.warn.delete(id); else if (w.kind === 2) locked = true; }
    if (!u.jammer) { s.jamOn = false; return; }
    // 锁定断了以后再开一会儿，不然对方马上又锁回来
    if (locked) s.jamHold = this.tick + this.n(JAM_HOLD_S);
    // 电量用整数记：开着每步减 coolS，关着每步加 onS
    const on = this.n(u.jammer.onS), cool = this.n(u.jammer.coolS), full = on * cool, mode = u.jam ?? 'auto';
    const wantOn = u.alive && !u.onGround && (mode === 'on' || (mode === 'auto' && this.tick <= s.jamHold));
    const next = wantOn && (s.jamOn ? s.jamCharge >= cool : s.jamCharge * 2 >= full);
    if (next && !s.jamOn) this.events.push({ k: 'jam', by: u.id, id: u.id });
    s.jamOn = next;
    s.jamCharge = next ? s.jamCharge - cool : Math.min(full, s.jamCharge + on);
  }

  // ------------------------------------------------------------------------------------------ 给对局和电脑飞行员问的
  /** 正在锁或已锁定的目标，和进度 0 到 1。lockedOn 为真才算锁住 */
  lockOf(id: number): { target: number; progress: number; locked: boolean } {
    const s = this.st.get(id), u = this.byId.get(id);
    return !s || !u?.radar || s.want < 0 ? { target: -1, progress: 0, locked: false } : { target: s.want, progress: s.locked ? 1 : s.prog / this.n(u.radar.lockS), locked: s.locked };
  }
  /** 屏幕上的状态：0 没有，1 看见，2 跟踪，3 锁定 */
  contactState(id: number, target: number): 0 | ContactState {
    const s = this.st.get(id), c = s?.contacts.get(target);
    return !s || !c ? 0 : s.locked && s.want === target ? 3 : c.state;
  }
  /** 检查脚本用：有没有扫中过它（哪怕还不算搜到） */
  lookedAt(id: number, target: number) { const c = this.st.get(id)?.contacts.get(target); return !!c && c.seen > 0; }
  /** 检查脚本用：这一步天线扫没扫过它，看没看见。没扫到是空 */
  lastLook(id: number, target: number): '' | 'seen' | LostWhy { const c = this.st.get(id)?.contacts.get(target); return !c || c.look !== this.tick ? '' : c.seen === this.tick ? 'seen' : c.why; }
  /** 现在能不能给导弹照射这个目标。semi 是半主动弹，要锁定着 */
  supports(id: number, target: number, semi: boolean): boolean {
    const s = this.st.get(id), u = this.byId.get(id), c = s?.contacts.get(target);
    if (!s || !u?.radar || !c || c.state !== 2) return false;
    const P = scanPlan(u.radar, s.width, this.hz);
    return semi ? s.locked && s.want === target && this.tick - c.seen <= this.pace(P) : this.tick - c.seen <= P.frameT * 2.1;
  }
  /** 屏幕上有的目标，都是上次扫到时的位置和速度；seen 是哪一步扫到的 */
  *known(id: number): Iterable<{ id: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; seen: number }> {
    for (const [cid, c] of this.st.get(id)?.contacts ?? []) if (c.state) yield { id: cid, x: c.x, y: c.y, z: c.z, vx: c.vx, vy: c.vy, vz: c.vz, seen: c.seen };
  }
  /** 正锁着我的那架，告警器说它在哪边（相对机头，去掉压坡度，右正，度）。没有告警器或没人锁是空 */
  locker(id: number): { id: number; azDeg: number } | null {
    const u = this.byId.get(id); if (!u?.rwr) return null;
    for (const [by, w] of [...(this.st.get(id)?.warn ?? [])].sort((a, b) => a[0] - b[0])) { const o = this.byId.get(by); if (w.kind === 2 && o?.alive) return { id: by, azDeg: heard(u, noseAngles(nose(u), o.x - u.x, o.y - u.y, o.z - u.z)[0]) }; }
    return null;
  }
  jamming(id: number) { return !!this.st.get(id)?.jamOn; }
  /** 最严重的告警，0 没有 */
  warned(id: number): 0 | 1 | 2 { let k: 0 | 1 | 2 = 0; for (const w of this.st.get(id)?.warn.values() ?? []) if (w.kind > k) k = w.kind; return k; }

  // ------------------------------------------------------------------------------------------ 快照
  /** 给本人看的数据，格式见 radarWire.ts。目标位置只来自上次扫到的位置和速度，不会泄露真实位置。 */
  wire(id: number, missiles: readonly RadarMissile[] = [], weapon: WeaponInfo | null = null, bay: 0 | 1 | 2 = 0): RadarWire | undefined {
    const u = this.byId.get(id), s = this.st.get(id);
    if (!u || !s) return undefined;
    const r = u.radar, F = r ? scanPlan(r, s.width, this.hz).frameT / this.hz : 0, out: RadarWire = { r: r ? [r.name, r.scan, r.doppler ? 1 : 0, Math.round(r.rangeM), r.halfAz, r.halfEl, r.tracks, r1(bodyAz(u, s.az, s.el)), r1(F)] : 0, c: [], w: [], m: [] };
    for (const [cid, c] of [...s.contacts].sort((a, b) => a[0] - b[0])) {
      if (!c.state) continue;
      const age = (this.tick - c.seen) / this.hz, dx = c.x + c.vx * age - u.x, dy = c.y + c.vy * age - u.y, dz = c.z + c.vz * age - u.z, d = len3(dx, dy, dz) || 1;
      const [az, el] = angles(u, dx, dy, dz);
      const closing = ((u.vx - c.vx) * dx + (u.vy - c.vy) * dy + (u.vz - c.vz) * dz) / d;
      out.c!.push([cid, r1(az), r1(el), Math.round(d), Math.round(closing), this.contactState(id, cid) as number, age <= DWELL_S * 1.5 ? 0 : r1(age)]);
    }
    for (const [by, w] of [...s.warn].sort((a, b) => a[0] - b[0])) { const o = this.byId.get(by); if (o?.alive) out.w!.push([w.kind, by, heard(u, angles(u, o.x - u.x, o.y - u.y, o.z - u.z)[0]), -1]); }
    for (const m of missiles) {
      const near = len3(m.x - u.x, m.y - u.y, m.z - u.z);
      if (u.rwr && m.target === id && !m.lost && m.shooter !== id) out.w!.push([3, m.id, heard(u, angles(u, m.x - u.x, m.y - u.y, m.z - u.z)[0]), u.crude ? -1 : Math.round(near)]);
      if (m.shooter !== id) continue;
      const t = m.lost || m.target < 0 ? undefined : this.byId.get(m.target);
      let state: OwnMissileState = m.lost || (m.target >= 0 && !t?.alive) ? 4 : 0, d = -1, eta = -1, need = 0;
      if (t && t.alive) {
        const dx = t.x - m.x, dy = t.y - m.y, dz = t.z - m.z;
        d = len3(dx, dy, dz);
        const cl = Math.max(80, ((m.vx - t.vx) * dx + (m.vy - t.vy) * dy + (m.vz - t.vz) * dz) / (d || 1));
        eta = d / cl;
        if (m.link === 'self' || (m.link === 'active' && d <= m.seekerM)) state = 3;
        else { state = this.supports(id, m.target, m.link === 'semi') ? 1 : 2; need = m.link === 'semi' ? eta : (d - m.seekerM) / cl; }
      }
      out.m!.push([m.id, m.spec, state, t && t.alive ? m.target : -1, Math.round(d), r1(eta), r1(need)]);
    }
    out.b = bay || (u.bay ?? 0); out.s = Math.round(rcsM2(1 - visible(u, 0, 0, 0, 1)) * 1000) / 1000;
    if (weapon) {
      const d = out.c!.find((v) => v[0] === s.want)?.[3] ?? -1;
      out.a = [weapon.spec, weapon.maxM, weapon.minM, d < 0 ? -1 : d <= weapon.maxM && d >= weapon.minM ? 1 : 0, weapon.ignites === false ? 0 : 1, weapon.igniteMach ?? 0];
    }
    return out;
  }
  /**
   * 接口文件里没有、屏幕又用得上的几样：正在干扰我的敌机方位（只有方向，没有距离）、自己的干扰机开没开、
   * 刚才锁定为什么丢了（2.5 秒内）。
   */
  extra(id: number): RadarExtraWire | undefined {
    const u = this.byId.get(id), s = this.st.get(id);
    if (!u?.radar || !s) return undefined;
    const j: number[] = [], hold = scanPlan(u.radar, s.width, this.hz).frameT * 1.6;
    for (const [cid, c] of [...s.contacts].sort((a, b) => a[0] - b[0])) { const o = this.byId.get(cid); if (o?.alive && this.tick - c.jamAt <= hold && this.st.get(cid)?.jamOn) j.push(r1(angles(u, o.x - u.x, o.y - u.y, o.z - u.z)[0])); }
    return { j, o: s.jamOn ? 1 : 0, l: this.tick - s.lostAt <= this.n(2.5) ? s.lostWhy : '' };
  }
  /**
   * 给雷达画面的完整数据，格式和说明见 radarScreen.ts。方向都去掉了滚转：左右相对机头，高低相对地平线，
   * 所以飞机转弯时画面不会跟着歪。目标的位置、速度都是上次扫到时的，不含真实位置。
   */
  screen(id: number, missiles: readonly RadarMissile[] = []): ScreenWire | undefined {
    const u = this.byId.get(id), s = this.st.get(id);
    if (!u || !s) return undefined;
    const r = u.radar, T = this.tick, n = nose(u), up = (dx: number, dy: number, dz: number): [number, number] => [r1(noseAngles(n, dx, dy, dz)[0]), r1(atan2Deg(dy, Math.sqrt(dx * dx + dz * dz)))];
    const out: ScreenWire = { m: 0, t: [], w: [] };
    if (r && r.tracks > 0) {
      const P = scanPlan(r, s.width, this.hz), wc = s.contacts.get(s.want), on = u.alive && !u.onGround, keep = this.keep(r, P);
      const track = [...s.contacts.values()].some((c) => c.state === 2), single = s.locked && P.revisitT === 0;
      out.m = !on ? 1 : single ? 6 : s.locked ? 5 : s.prog > 0 ? 4 : track ? 3 : 2;
      const half = ((P.bars - 1) / 2) * r.layerDeg * OVERLAP + r.layerDeg / 2, mid = Math.max(-r.halfEl, Math.min(r.halfEl, s.tilt - n.pitch)) + n.pitch;
      const far = wc?.state ? len3(wc.x - u.x, wc.y - u.y, wc.z - u.z) * 1.15 : 1e9, scale = [0.25, 0.5, 1].find((k) => far <= r.rangeM * k) ?? 1;
      out.a = [r1(s.az), r1(s.el + n.pitch), s.bar, P.bars, s.dwell > 0 || (!!wc?.state && P.revisitT === 0) ? 1 : 0];
      out.s = [r1(P.az), r1(s.cAz), r1(mid + half), r1(mid - half), s.width, r1(s.tilt), typeof u.tilt === 'number' ? 0 : 1, Math.round((P.frameT / this.hz) * 100) / 100];
      out.r = [r.name, r.scan, r.doppler ? 1 : 0, Math.round(r.rangeM), Math.round(r.rangeM * scale), r.halfAz, r.halfEl, r.tracks];
      for (const [cid, c] of [...s.contacts].sort((p, q) => p[0] - q[0])) {
        if (!c.state) continue;
        const age = (T - c.seen) / this.hz, x = c.x + c.vx * age, y = c.y + c.vy * age, z = c.z + c.vz * age, dx = x - u.x, dy = y - u.y, dz = z - u.z, d = len3(dx, dy, dz) || 1, [az, el] = up(dx, dy, dz);
        const closing = ((u.vx - c.vx) * dx + (u.vy - c.vy) * dy + (u.vz - c.vz) * dz) / d, v = len3(c.vx, c.vy, c.vz) || 1;
        // 朝向：航向以正北（+z）为 0、往右转为正；aspect 是目标机头偏离“正对着我”多少度，0 迎头，180 背对
        const head = atan2Deg(-c.vx, c.vz), toMe = (-(c.vx * dx + c.vy * dy + c.vz * dz)) / (d * v), side = Math.sqrt(Math.max(0, 1 - toMe * toMe));
        out.t.push([cid, this.contactState(id, cid) as number, c.miss || T - c.seen > P.frameT * 1.4 ? 1 : 0, Math.round(age * 100) / 100, Math.round(c.conf * Math.max(0, 1 - (T - c.seen) / keep) * 100) / 100,
          Math.round(d), az, el, Math.round(y), Math.round(closing), Math.round(head), Math.round(atan2Deg(side, toMe)), Math.round(v), r1(x), r1(y), r1(z), r1(c.vx), r1(c.vy), r1(c.vz)]);
      }
      const j = this.extra(id)!; if (j.j.length) out.j = [...s.contacts].filter(([cid, c]) => T - c.jamAt <= P.frameT * 1.6 && this.st.get(cid)?.jamOn && this.byId.get(cid)?.alive).map(([cid]) => { const o = this.byId.get(cid)!; return up(o.x - u.x, o.y - u.y, o.z - u.z)[0]; }).sort((p, q) => p - q);
      if (j.o) out.e = 1;
      if (j.l) out.l = j.l;
      out.k = [s.want, Math.round((s.locked ? 1 : s.prog / this.n(r.lockS)) * 100) / 100];
    }
    if (u.rwr) {
      for (const [by, w] of [...s.warn].sort((p, q) => p[0] - q[0])) { const o = this.byId.get(by); if (o?.alive) out.w.push([w.kind, by, heard(u, up(o.x - u.x, o.y - u.y, o.z - u.z)[0]), u.crude ? 45 : 0, -1]); }
      for (const m of missiles) if (m.target === id && !m.lost && m.shooter !== id) out.w.push([3, m.id, heard(u, up(m.x - u.x, m.y - u.y, m.z - u.z)[0]), u.crude ? 45 : 0, u.crude ? -1 : Math.round(len3(m.x - u.x, m.y - u.y, m.z - u.z))]);
    }
    return out;
  }
  /** 快照私有部分里和雷达有关的几项：lk 和 rdr 交给 decodeRadar，rds 交给 decodeScreen */
  me(id: number, missiles?: readonly RadarMissile[], weapon?: WeaponInfo | null, bay?: 0 | 1 | 2) {
    const l = this.lockOf(id);
    return { lk: [l.target, Math.round(l.progress * 100) / 100], rdr: this.wire(id, missiles, weapon, bay), rds: this.screen(id, missiles) };
  }

  /** 全部内部状态的指纹，逐位比较用 */
  digest(): string {
    const h = new Digest();
    h.add(this.tick);
    for (const id of [...this.st.keys()].sort((a, b) => a - b)) {
      const s = this.st.get(id)!;
      for (const v of [id, s.want, s.prog, s.locked ? 1 : 0, s.az, s.el, s.p, s.flip, s.bar, s.width, s.cAz, s.tilt, s.began, s.eye, s.dwell, s.jamOn ? 1 : 0, s.jamCharge, s.jamHold, s.chaffAt, s.chaffN, s.lostAt]) h.add(v);
      for (const [k, w] of [...s.warn].sort((a, b) => a[0] - b[0])) { h.add(k); h.add(w.kind); h.add(w.until); }
      for (const [k, c] of [...s.contacts].sort((a, b) => a[0] - b[0])) for (const v of [k, c.state, c.seen, c.look, c.hits, c.bad, c.x, c.y, c.z, c.vx, c.vy, c.vz, c.cloud, c.blind, c.jamAt, c.conf, c.miss ? 1 : 0]) h.add(v);
    }
    return h.hex();
  }
}

/** 从机头看过去的方位（右正）和俯仰（上正），度。把世界方向用姿态四元数转回机身：机头 +z，左翼 +x。 */
export function angles(u: RadarUnit, dx: number, dy: number, dz: number): [number, number] {
  const x = -u.qx, y = -u.qy, z = -u.qz, w = u.qw;
  const tx = 2 * (y * dz - z * dy), ty = 2 * (z * dx - x * dz), tz = 2 * (x * dy - y * dx);
  const bx = dx + w * tx + (y * tz - z * ty), by = dy + w * ty + (z * tx - x * tz), bz = dz + w * tz + (x * ty - y * tx);
  return [atan2Deg(-bx, bz), atan2Deg(by, Math.sqrt(bx * bx + bz * bz))];
}

/** 告警器听到的方向：老式的只分八个方向 */
const heard = (u: RadarUnit, az: number) => (u.crude ? Math.round(az / 45) * 45 || 0 : r1(az));
/** 看见的可能性，x 是距离除以能看的距离 */
export function chance(x: number): number { const k = Math.max(0, Math.min(1, (NEVER - x) / (NEVER - SURE))); return k * k * (3 - 2 * k); }
/**
 * 别的雷达看这架飞机，距离是标准的几倍。d 是从看的人指向它的方向和距离；d 全是 0 时按迎头算。
 * 隐身正面最好，侧面少三成半，背后少两成；弹舱开着只剩三成。不隐身的飞机侧面稍微显眼，机外每挂一件多 1.2%，最多 12%。
 */
export function visible(b: RadarUnit, dx: number, dy: number, dz: number, d: number): number {
  const fx = 2 * (b.qx * b.qz + b.qw * b.qy), fy = 2 * (b.qy * b.qz - b.qw * b.qx), fz = 1 - 2 * (b.qx * b.qx + b.qy * b.qy);
  const front = dx || dy || dz ? -(fx * dx + fy * dy + fz * dz) / d : 1, side = Math.sqrt(Math.max(0, 1 - front * front)), tail = Math.max(0, -front);
  const hide = b.stealth > 0.2 ? b.stealth * (1 - 0.35 * side - 0.2 * tail) * (b.bay === 2 ? BAY : 1) : b.stealth;
  return (1 - hide) * (b.stealth > 0.2 ? 1 : 1 + 0.12 * side + 0.03 * tail) * (1 + Math.min(0.12, 0.012 * (b.stores ?? 0)));
}
/** 机头朝哪边、抬多高，和去掉滚转以后的右边、上边。天线就在这套方向里扫，飞机压坡度时扫描面不跟着歪 */
interface Nose { fx: number; fy: number; fz: number; rx: number; rz: number; ux: number; uy: number; uz: number; pitch: number }
function nose(u: RadarUnit): Nose {
  const { qx: x, qy: y, qz: z, qw: w } = u, fx = 2 * (x * z + w * y), fy = 2 * (y * z - w * x), fz = 1 - 2 * (x * x + y * y), h = Math.sqrt(fx * fx + fz * fz);
  const rx = h > 1e-6 ? -fz / h : -1, rz = h > 1e-6 ? fx / h : 0;
  return { fx, fy, fz, rx, rz, ux: -rz * fy, uy: rz * fx - rx * fz, uz: rx * fy, pitch: atan2Deg(fy, h) };
}
/** 从机头看过去的左右、上下，度，滚转去掉。上下是相对机头，不是相对地平线 */
function noseAngles(n: Nose, dx: number, dy: number, dz: number): [number, number] {
  const f = dx * n.fx + dy * n.fy + dz * n.fz, r = dx * n.rx + dz * n.rz, u = dx * n.ux + dy * n.uy + dz * n.uz;
  return [atan2Deg(r, f), atan2Deg(u, Math.sqrt(r * r + f * f))];
}
/** 天线方向换成相对机身的左右（滚转算进去），给旧的雷达屏画扫描线用 */
function bodyAz(a: RadarUnit, az: number, el: number): number {
  const n = nose(a), c = cosDeg(el), f = cosDeg(az) * c, r = sinDeg(az) * c, u = sinDeg(el);
  return angles(a, f * n.fx + r * n.rx + u * n.ux, f * n.fy + u * n.uy, f * n.fz + r * n.rz + u * n.uz)[0];
}
