// 机载雷达核心：搜索、跟踪、锁定、丢失、干扰。不依赖 three、DOM 或对局代码，离线和服务器用同一份。
//
// 一致性靠三条：
//  1. 时间只用整数步数，每次 step() 走一步，不看真实时间；
//  2. 数学只用 dmath.ts 里的那几样，各家引擎逐位相同；
//  3. 每一步先用上一步的干扰状态算完所有雷达，再更新告警和干扰机，所以和飞机的排列先后无关。
import { Digest, atan2Deg, len3, roll } from './dmath';
import type { JammerSpec, RadarSpec } from './specs';
import { rcsM2 } from './specs';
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
  /** 0 还没看见，只记着什么时候扫过它 */
  state: 0 | 1 | 2; seen: number; look: number; hits: number; why: LostWhy;
  /** 上次看见时的位置和速度 */
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** 箔条：已经判定过的那一团，和被骗到哪一步为止 */
  cloud: number; blind: number;
  /** 上次扫到它时被干扰压住，是哪一步 */
  jamAt: number;
}
interface State {
  contacts: Map<number, Contact>; want: number; prog: number; locked: boolean; sweep: number;
  /** 谁在照我：编号 → 种类和到哪一步为止 */
  warn: Map<number, { kind: 1 | 2; until: number }>;
  jamOn: boolean; jamCharge: number; jamHold: number; chaffAt: number; chaffN: number;
  /** 最近一次锁定是怎么丢的 */
  lostWhy: LostWhy | ''; lostAt: number;
}

const BEAM = 2.5, DWELL_S = 0.1, CHAFF_S = 2, CHAFF_BLIND_S = 2, KEEP = 1.08, WARN2_S = 0.8, JAM_HOLD_S = 3;
const r1 = (v: number) => Math.round(v * 10) / 10;

export class RadarCore {
  tick = 0;
  events: RadarEvent[] = [];
  private units: RadarUnit[] = [];
  private byId = new Map<number, RadarUnit>();
  private st = new Map<number, State>();
  private readonly dwell: number;
  /** hz 是每秒几步，必须和对局一样 */
  constructor(readonly env: RadarEnv, readonly hz = 40, readonly seed = 0x5bd1) { this.dwell = this.n(DWELL_S); }

  private n(s: number) { return Math.max(1, Math.round(s * this.hz)); }
  private state(u: RadarUnit): State {
    let s = this.st.get(u.id);
    if (!s) this.st.set(u.id, (s = { contacts: new Map(), want: -1, prog: 0, locked: false, sweep: 0, warn: new Map(), jamOn: false, jamHold: -1, jamCharge: u.jammer ? this.n(u.jammer.onS) * this.n(u.jammer.coolS) : 0, chaffAt: -1e9, chaffN: 0, lostWhy: '', lostAt: -1e9 }));
    return s;
  }
  reset() { this.tick = 0; this.st.clear(); this.units = []; this.byId.clear(); this.events = []; }

  /** 这架飞机刚放了一把箔条。在 step 之前叫。 */
  chaff(id: number) { const s = this.st.get(id); if (s) { s.chaffAt = this.tick; s.chaffN++; } }

  /** 走一步。units 是所有空中单位，先后不限。 */
  step(units: readonly RadarUnit[]) {
    this.tick++;
    this.events = [];
    this.units = [...units].sort((a, b) => a.id - b.id);
    this.byId.clear();
    for (const u of this.units) { this.byId.set(u.id, u); this.state(u); }
    for (const id of [...this.st.keys()]) if (!this.byId.has(id)) this.st.delete(id);
    for (const u of this.units) this.scan(u, this.st.get(u.id)!);
    for (const u of this.units) this.selfDefence(u, this.st.get(u.id)!);
  }

  // ------------------------------------------------------------------------------------------ 搜索
  private scan(a: RadarUnit, s: State) {
    const r = a.radar, T = this.tick;
    if (s.want !== a.want) { this.unlock(a, s, 'cmd'); s.want = a.want; }
    if (!r || r.tracks === 0 || !a.alive || a.onGround) {
      for (const [id, c] of s.contacts) if (c.state) this.events.push({ k: 'lost', by: a.id, id, why: 'off' });
      s.contacts.clear(); this.unlock(a, s, 'off'); return;
    }
    const F = this.n(r.frameS), wc = s.contacts.get(s.want);
    // 只能盯一个的雷达，锁定时波束停在目标上，不再搜索
    const stare = r.tracks === 1 && !!wc && wc.state === 2;
    const beam = (t: number) => { const ph = (t + a.id * 13) % (F * 2); return ((ph < F ? ph / F : 2 - ph / F) * 2 - 1) * r.halfAz; };
    const prev = beam(T - 1);
    if (!stare) s.sweep = beam(T);
    const lo = Math.min(prev, s.sweep) - BEAM, hi = Math.max(prev, s.sweep) + BEAM;
    for (const b of this.units) {
      if (b.team === a.team) continue;
      let c = s.contacts.get(b.id);
      if (!b.alive || b.onGround) { if (c) this.drop(a, s, b.id, c, 'gone'); continue; }
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = len3(dx, dy, dz) || 1;
      const max = r.rangeM * (1 - b.stealth);
      if (!c && d > max * 1.2) continue;
      const [az, el] = angles(a, dx, dy, dz);
      const mine = !!c && c.state > 0 && b.id === s.want;
      if (stare && b.id === s.want) s.sweep = Math.max(-r.halfAz, Math.min(r.halfAz, az));
      const swept = !stare && az >= lo && az <= hi && Math.abs(el) <= r.halfEl && Math.abs(az) <= r.halfAz && (!c || T - c.look > F * 0.4);
      // 想锁的目标另外每 0.1 秒照一次，不用等扫描转回来
      const held = mine && T - c!.look >= this.dwell;
      if (swept || held) {
        if (!c) s.contacts.set(b.id, (c = { state: 0, seen: -1e9, look: T, hits: 0, why: 'range', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, cloud: 0, blind: -1e9, jamAt: -1e9 }));
        c.look = T;
        if (b.rwr && d < r.rangeM * r.heard) this.warn(b, a.id, 1, T + this.n(r.frameS * 1.3));
        const why = this.observe(a, r, b, c, dx, dy, dz, d, az, el, max, swept && !mine);
        if (why) { c.why = why; if (why === 'jam') c.jamAt = T; }
        else {
          c.seen = T; c.hits++; c.x = b.x; c.y = b.y; c.z = b.z; c.vx = b.vx; c.vy = b.vy; c.vz = b.vz;
          if (c.state === 0) { c.state = 1; this.events.push({ k: 'seen', by: a.id, id: b.id }); }
        }
      }
      if (!c) continue;
      // 太久没看见就从屏幕上去掉
      const keep = Math.max(this.n(r.memoryS), Math.round(F * 2.3));
      if (c.state && T - c.seen > keep) this.drop(a, s, b.id, c, stare && b.id !== s.want ? 'busy' : Math.abs(az) > r.halfAz || Math.abs(el) > r.halfEl ? 'fov' : c.why);
      else if (!c.state && T - c.look > F * 3) s.contacts.delete(b.id);
    }
    // 目标已经不在对局里
    for (const [id, c] of s.contacts) if (!this.byId.has(id)) this.drop(a, s, id, c, 'gone');
    this.allot(a, s, r);
    this.lock(a, s, r);
  }

  /** 照一次能不能看见，看不见返回原因。每次都从最便宜的检查做起。 */
  private observe(a: RadarUnit, r: RadarSpec, b: RadarUnit, c: Contact, dx: number, dy: number, dz: number, d: number, az: number, el: number, max: number, flutter: boolean): LostWhy | null {
    const T = this.tick, bs = this.st.get(b.id)!;
    if (Math.abs(az) > r.halfAz || Math.abs(el) > r.halfEl) return 'fov';
    if (T < c.blind) return 'chaff';
    // 目标自己沿视线的速度：横着飞接近 0
    const radial = Math.abs(b.vx * dx + b.vy * dy + b.vz * dz) / d;
    let eff = max * (c.state === 2 ? KEEP : 1);
    if (flutter) eff *= 0.96 + 0.08 * roll(this.seed, T, a.id, b.id, 1); // 距离边上时有时无
    const ground = dy < 0 && b.y - Math.max(0, this.env.ground(b.x, b.z)) + (dy / d) * this.env.backdropM < 0;
    if (ground) { if (!r.doppler) eff *= r.lookDown; else if (radial < r.notch) return 'notch'; }
    if (r.edge !== undefined) { const q = Math.min(1, Math.abs(az) / 60); eff *= 1 - (1 - r.edge) * q * q; }
    if (d > eff) return 'range';
    if (bs.jamOn && b.jammer && d > eff * (1 - b.jammer.power * (1 - r.eccm))) return 'jam';
    // 箔条：一把判定一次。横着飞时最管用
    if (c.cloud !== bs.chaffN && T - bs.chaffAt <= this.n(CHAFF_S)) {
      c.cloud = bs.chaffN;
      const beam = radial < 0.35 * len3(b.vx, b.vy, b.vz);
      if (roll(this.seed, bs.chaffAt, a.id, b.id, 2) < (1 - r.eccm) * (beam ? 0.85 : 0.3)) { c.blind = T + this.n(CHAFF_BLIND_S); return 'chaff'; }
    }
    return this.env.blocked(a, b) ? 'terrain' : null;
  }

  // ------------------------------------------------------------------------------------------ 跟踪
  /** 看见两次以上才能跟踪；名额先给想锁的，再给近的 */
  private allot(a: RadarUnit, s: State, r: RadarSpec) {
    const list: { id: number; c: Contact; d: number }[] = [];
    for (const [id, c] of s.contacts) if (c.state) list.push({ id, c, d: id === s.want ? -1 : len3(c.x - a.x, c.y - a.y, c.z - a.z) - (c.state === 2 ? 300 : 0) });
    list.sort((p, q) => p.d - q.d || p.id - q.id);
    let left = r.tracks;
    for (const { id, c } of list) {
      const track = left > 0 && (c.hits >= 2 || id === s.want);
      if (track) left--;
      if (track && c.state === 1) this.events.push({ k: 'track', by: a.id, id });
      c.state = track ? 2 : 1;
    }
  }

  // ------------------------------------------------------------------------------------------ 锁定
  private lock(a: RadarUnit, s: State, r: RadarSpec) {
    const T = this.tick, L = this.n(r.lockS), c = s.contacts.get(s.want), b = this.byId.get(s.want);
    const fresh = !!c && c.state === 2 && T - c.seen <= this.dwell;
    if (fresh) {
      if (s.prog < L) s.prog++;
      if (s.prog >= L && !s.locked) { s.locked = true; this.events.push({ k: 'lock', by: a.id, id: s.want }); }
      if (b && b.rwr && s.prog > L * 0.3) this.warn(b, a.id, 2, T + this.n(WARN2_S));
    } else if (s.locked) {
      // 照不到了：靠记忆撑一会儿，撑不住就丢
      if (!c || !c.state || T - c.seen > this.dwell + this.n(r.coastS)) this.unlock(a, s, c ? c.why : 'gone');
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
  /** 现在能不能给导弹照射这个目标。semi 是半主动弹，要锁定着 */
  supports(id: number, target: number, semi: boolean): boolean {
    const s = this.st.get(id), u = this.byId.get(id), c = s?.contacts.get(target);
    if (!s || !u?.radar || !c || c.state !== 2) return false;
    return semi ? s.locked && s.want === target && this.tick - c.seen <= this.dwell : this.tick - c.seen <= this.n(u.radar.frameS) * 2.1;
  }
  jamming(id: number) { return !!this.st.get(id)?.jamOn; }
  /** 最严重的告警，0 没有 */
  warned(id: number): 0 | 1 | 2 { let k: 0 | 1 | 2 = 0; for (const w of this.st.get(id)?.warn.values() ?? []) if (w.kind > k) k = w.kind; return k; }

  // ------------------------------------------------------------------------------------------ 快照
  /** 给本人看的数据，格式见 radarWire.ts。目标位置只来自上次扫到的位置和速度，不会泄露真实位置。 */
  wire(id: number, missiles: readonly RadarMissile[] = [], weapon: WeaponInfo | null = null, bay: 0 | 1 | 2 = 0): RadarWire | undefined {
    const u = this.byId.get(id), s = this.st.get(id);
    if (!u || !s) return undefined;
    const r = u.radar, out: RadarWire = { r: r ? [r.name, r.scan, r.doppler ? 1 : 0, Math.round(r.rangeM), r.halfAz, r.halfEl, r.tracks, r1(s.sweep), r.frameS] : 0, c: [], w: [], m: [] };
    for (const [cid, c] of [...s.contacts].sort((a, b) => a[0] - b[0])) {
      if (!c.state) continue;
      const age = (this.tick - c.seen) / this.hz, dx = c.x + c.vx * age - u.x, dy = c.y + c.vy * age - u.y, dz = c.z + c.vz * age - u.z, d = len3(dx, dy, dz) || 1;
      const [az, el] = angles(u, dx, dy, dz);
      const closing = ((u.vx - c.vx) * dx + (u.vy - c.vy) * dy + (u.vz - c.vz) * dz) / d;
      out.c!.push([cid, r1(az), r1(el), Math.round(d), Math.round(closing), this.contactState(id, cid) as number, age <= DWELL_S * 1.5 ? 0 : r1(age)]);
    }
    for (const [by, w] of [...s.warn].sort((a, b) => a[0] - b[0])) { const o = this.byId.get(by); if (o?.alive) out.w!.push([w.kind, by, r1(angles(u, o.x - u.x, o.y - u.y, o.z - u.z)[0]), -1]); }
    for (const m of missiles) {
      const near = len3(m.x - u.x, m.y - u.y, m.z - u.z);
      if (u.rwr && m.target === id && !m.lost && m.shooter !== id) out.w!.push([3, m.id, r1(angles(u, m.x - u.x, m.y - u.y, m.z - u.z)[0]), Math.round(near)]);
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
    out.b = bay; out.s = Math.round(rcsM2(u.stealth) * 1000) / 1000;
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
    const j: number[] = [], hold = this.n(u.radar.frameS) * 1.3;
    for (const [cid, c] of [...s.contacts].sort((a, b) => a[0] - b[0])) { const o = this.byId.get(cid); if (o?.alive && this.tick - c.jamAt <= hold && this.st.get(cid)?.jamOn) j.push(r1(angles(u, o.x - u.x, o.y - u.y, o.z - u.z)[0])); }
    return { j, o: s.jamOn ? 1 : 0, l: this.tick - s.lostAt <= this.n(2.5) ? s.lostWhy : '' };
  }
  /** 快照私有部分里和雷达有关的两项：lk 和 rdr，可以直接交给 decodeRadar */
  me(id: number, missiles?: readonly RadarMissile[], weapon?: WeaponInfo | null, bay?: 0 | 1 | 2) {
    const l = this.lockOf(id);
    return { lk: [l.target, Math.round(l.progress * 100) / 100], rdr: this.wire(id, missiles, weapon, bay) };
  }

  /** 全部内部状态的指纹，逐位比较用 */
  digest(): string {
    const h = new Digest();
    h.add(this.tick);
    for (const id of [...this.st.keys()].sort((a, b) => a - b)) {
      const s = this.st.get(id)!;
      for (const v of [id, s.want, s.prog, s.locked ? 1 : 0, s.sweep, s.jamOn ? 1 : 0, s.jamCharge, s.jamHold, s.chaffAt, s.chaffN, s.lostAt]) h.add(v);
      for (const [k, w] of [...s.warn].sort((a, b) => a[0] - b[0])) { h.add(k); h.add(w.kind); h.add(w.until); }
      for (const [k, c] of [...s.contacts].sort((a, b) => a[0] - b[0])) for (const v of [k, c.state, c.seen, c.look, c.hits, c.x, c.y, c.z, c.vx, c.vy, c.vz, c.cloud, c.blind, c.jamAt]) h.add(v);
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
