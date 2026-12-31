// 发动机空中停车：被打停、吸不进气憋停、停车后滑翔、在空中重新启动。
// 规则由对局这一边算（离线时就是网页里的那一局），玩家和电脑飞机用同一套；屏幕只负责显示和按键。
// 全部是游戏数值，不代表真实发动机。要调手感改 ENGINE 和 COUNT 这两张表就行。
import type { Ent } from './entity';
import type { Match } from './match';
import { AIRFRAMES } from './flight/airframes';
import { duelInfo } from './duelair';
import { approach, clamp } from './noise';
import { forwardOf } from './physics';
import { isAir } from './vehicles';
import { Vector3 } from 'three';

/** 总开关。false 的房间完全走原来的规则：发动机打坏后还剩一点推力，不会停车，也没有重启。 */
export const ENGINE_ROOMS = {
  /** 离线（在自己电脑或手机里跑的房间） */
  local: true,
  /** 联机房间：先保持原样 */
  online: false,
};

export const ENGINE = {
  // ---------------------------------------------------------------- 1. 被打停
  // 机炮打中机身后段有机会伤到发动机；被导弹打中没掉下来的，一定伤到一台
  /** 一台发动机第一次被打中：推力剩几成，和当场停车的机会（这种停车能重启） */
  hurtThrust: 0.75, hitStop: 0.5,
  /** 同一台被打中几次就彻底坏掉，空中不能再启动，要降落修理 */
  deadHits: 2,
  // ---------------------------------------------------------------- 2. 憋停（只有喷气机）
  /** 机头和飞行方向差多少度以上算吸不进气 */
  surgeDeg: 40,
  /** 油门在多少以上才会憋停。收到以下就不会 */
  surgeThrottle: 0.5,
  /** 一次眼镜蛇按几秒算，用来把 RISK_P 换成每秒的机会 */
  cobraS: 2.5,
  /** 警告条多少秒涨满：普通飞机、大迎角好的飞机（F/A-18、苏-27 一类）、有推力矢量的飞机、垂直起降的 AV-8B。涨满不会一定停，停不停看 RISK */
  surgeS: { normal: 3, hialpha: 4, vector: 6, swivel: 10 },
  /** 姿态恢复后，憋停的进度退得比涨得快几倍；到几成时开始警告 */
  surgeDrain: 1.5, surgeWarn: 0.5,
  // ---------------------------------------------------------------- 3. 重启
  /** 按一次键后要几秒 */
  startS: { jet: 4, prop: 2.5 },
  /** 速度要到失速速度的几倍，让风把发动机吹转 */
  startSpeed: { jet: 1.6, prop: 1.3 },
  /** 机头和飞行方向差多少度以内才能启动 */
  startDeg: 35,
  /** 已经在启动时放宽：速度掉到要求的几成以下才算失败，这样可以边启动边慢慢拉平 */
  startKeep: 0.85,
  /** 启动断掉以后，隔几秒才能再按 */
  retryS: 1.5,
  /** 电脑飞行员停车后，过几秒才想起来重启：最好的和最差的 */
  botDelayS: [0.8, 4] as [number, number],
  // ---------------------------------------------------------------- 4. 滑翔
  /** 建议的滑翔速度，失速速度的几倍 */
  glideSpeed: 2.2,
  /** 推力升降有多快，每秒几成 */
  spool: 0.8,
};

/**
 * 极限动作的停车风险：做一次眼镜蛇（机头偏 40 度以上、大油门约 2.5 秒）停车的机会。按公开事故记录排高低，是游戏数值。
 * 高：光辉（2024 年 3 月有一次滑油泵故障、发动机卡死的事故，不是做机动引起的）、米格-21、F-104、F-100、F-105、F-102（美军统计的事故率最高的一批）。
 * 低：可靠的新发动机；苏-35S 2021 年 7 月有一架因发动机故障坠海，所以不是 0。
 * 0：没有查到公开记录（不等于从来没有）。没列的是“中”，按年代估计。
 */
export type Risk = 'none' | 'low' | 'mid' | 'high';
export const RISK_P: Record<Risk, number> = { none: 0, low: 0.01, mid: 0.05, high: 0.25 };
const RISK: Record<string, Risk> = {
  ...risky('high', ['tejas', 'mig21', 'f104', 'f104c', 'f100', 'f100d', 'f105', 'f105d', 'f102', 'f102a']),
  ...risky('low', ['su35', 'su57', 'f22', 'f35a', 'f35c', 'f15ex', 'f15e', 'f16c', 'f16d', 'fa18e', 'f14d', 'rafale', 'typhoon', 'gripen', 'kf21', 'b2', 'b21', 'b52h', 'av8b']),
  ...risky('none', ['j20', 'j35']),
};
function risky(r: Risk, ids: string[]): Record<string, Risk> { return Object.fromEntries(ids.map((id) => [id, r])); }
/** 螺旋桨飞机不会憋停，返回 null */
export const engineRisk = (id: string): Risk | null => (duelInfo(id)?.prop ? null : Object.hasOwn(RISK, id) ? RISK[id]! : 'mid');

/** 每架飞机有几台发动机。没写的是 1 台；airframes.ts 里有数据的用那边的。 */
const COUNT: Record<string, number> = {
  ...many(2, ['blenheim', 'bf110', 'he111', 'g4m2']),
  ...many(2, ['mig19', 'mig19s', 'mig25', 'mig25p', 'su15', 'su15tm', 'su24', 'tu128', 'mig144', 'su47', 'f101', 'f111', 'a6', 'yf12', 'yf23', 'me262a', 'mig9', 'canberrab2', 't38a', 'f89d', 'il28', 'alphajeta',
    'f2h2', 'tu16', 'lightningf6', 'ye152a', 'tu22b', 'jaguargr1', 'p59a', 'f3d2', 'kikka', 'ar234b2', 'mitsuf1']),
  xb70: 6, b52h: 8,
};
function many(n: number, ids: string[]): Record<string, number> { return Object.fromEntries(ids.map((id) => [id, n])); }
export const engineCount = (id: string): number => (Object.hasOwn(COUNT, id) ? COUNT[id]! : AIRFRAMES[id]?.n ?? 1);

/** 现在为什么不能启动。ok 是可以；dead 是坏了要降落修；busy 是正在启动 */
export type StartWhy = 'ok' | 'slow' | 'nose' | 'fire' | 'dead' | 'wait' | 'busy';
export const START_WHY: StartWhy[] = ['ok', 'slow', 'nose', 'fire', 'dead', 'wait', 'busy'];
/** 快照私有部分的 me.eng：几台、在转几台、坏了几台、憋停进度、启动进度、推力剩几成、能不能启动、启动要的速度、滑翔速度（米每秒） */
export type EngineWire = [n: number, running: number, dead: number, surge: number, start: number, thrust: number, why: number, startSpeed: number, glide: number];

const _f = new Vector3();
const r2 = (v: number) => Math.round(v * 100) / 100;

/** 一架飞机的全部发动机 */
export class Engines {
  readonly n: number;
  readonly prop: boolean;
  /** 每台被打中几次、在不在转 */
  readonly hits: number[]; readonly on: boolean[];
  /** 憋停进度、启动进度，0 到 1 */
  surge = 0; start = 0; starting = false;
  /** 推力剩几成（已经算上慢慢升降） */
  thrust = 1;
  private seen = 0; private wrote = 1; private waitUntil = 0; private warned = false;
  /** 电脑飞行员什么时候动手重启 */
  botAt = -1;
  /** 憋着的时候每秒停车的机会 */
  readonly hazard: number;
  private readonly surgeS: number; private readonly stall: number;
  constructor(e: Ent) {
    const id = e.look || e.def.id, air = AIRFRAMES[id] ?? (e.look ? undefined : AIRFRAMES[e.def.flightData ?? id]);
    this.n = engineCount(id); this.prop = !!duelInfo(e.def.id)?.prop; this.stall = e.def.stall ?? 50;
    this.hits = Array(this.n).fill(0); this.on = Array(this.n).fill(true);
    const S = ENGINE.surgeS;
    this.surgeS = this.prop ? Infinity : air?.sm === 'viff' ? S.swivel : e.def.tvc || air?.sm === 'tvc' ? S.vector : air?.sm === 'hialpha' || air?.sm === 'aero' ? S.hialpha : S.normal;
    const risk = engineRisk(id); this.hazard = risk ? -Math.log(1 - RISK_P[risk]) / ENGINE.cobraS : 0;
    this.seen = e.engineHits;
  }
  get running() { return this.on.filter(Boolean).length; }
  get dead() { return this.hits.filter((h) => h >= ENGINE.deadHits).length; }
  /** 停着、但没坏的有几台 */
  get stopped() { return this.n - this.running - this.dead; }
  /** 一台都不转 */
  get out() { return !this.on.some(Boolean); }
  /** 启动要的速度、建议的滑翔速度，米每秒 */
  get startSpeed() { return this.stall * (this.prop ? ENGINE.startSpeed.prop : ENGINE.startSpeed.jet); }
  get glideSpeed() { return this.stall * ENGINE.glideSpeed; }

  /** 现在能不能启动 */
  why(e: Ent, t: number): StartWhy {
    if (this.starting) return 'busy';
    if (!this.stopped) return 'dead';
    if (e.fire > 0) return 'fire';
    if (t < this.waitUntil) return 'wait';
    return this.air(e);
  }
  /** 空速和姿态够不够。停在地面上有地勤的气源，不看速度 */
  private air(e: Ent): 'ok' | 'slow' | 'nose' {
    if (e.s.onGround) return 'ok';
    return e.s.speed < this.startSpeed * (this.starting ? ENGINE.startKeep : 1) ? 'slow' : noseOff(e) > ENGINE.startDeg ? 'nose' : 'ok';
  }
  /** 按下启动键。返回为什么没启动，'ok' 是已经开始 */
  press(e: Ent, t: number): StartWhy {
    const w = this.why(e, t);
    if (w === 'ok') { this.starting = true; this.start = 0; }
    return w;
  }
  private stop(k: number) { this.on[k] = false; }

  /** 每个对局步叫一次 */
  step(m: Match, e: Ent, dt: number) {
    // 地勤修好了，或者重新整备过：全部换新，直接转起来
    if ((e.mods.engine ?? 1) > this.wrote) { this.hits.fill(0); this.on.fill(true); this.starting = false; this.start = 0; this.surge = 0; this.seen = e.engineHits; }
    const was = this.running;
    let why = '';
    // 1. 被打中：随机落在一台还没坏的发动机上
    for (; this.seen < e.engineHits; this.seen++) {
      const live = this.hits.flatMap((h, k) => (h < ENGINE.deadHits ? [k] : [])); if (!live.length) { this.seen = e.engineHits; break; }
      const k = live[Math.min(live.length - 1, Math.floor(m.rnd() * live.length))]!, ran = this.on[k]!;
      const broke = ++this.hits[k]! >= ENGINE.deadHits;
      if (broke || m.rnd() < ENGINE.hitStop) { this.stop(k); if (ran || broke) why = broke ? 'dead' : 'hit'; }
    }
    // 2. 憋停：机头偏离飞行方向太多、油门又大。快停下时先警告
    if (!this.out && this.hazard > 0 && Number.isFinite(this.surgeS)) {
      const choke = !e.s.onGround && e.s.speed > 25 && e.s.thr > ENGINE.surgeThrottle && noseOff(e) > ENGINE.surgeDeg;
      this.surge = clamp(this.surge + (choke ? dt : -dt * ENGINE.surgeDrain) / this.surgeS, 0, 1);
      if (this.surge >= ENGINE.surgeWarn && choke && !this.warned) { this.warned = true; m.event({ k: 'eng', e: e.id, a: 'surge' }); }
      if (this.surge < ENGINE.surgeWarn * 0.6) this.warned = false;
      // 每次只停一台：双发的还能靠另一台飞
      if (choke && m.rnd() < 1 - Math.exp(-this.hazard * dt)) { this.stop(this.on.indexOf(true)); this.surge = 0; why = 'surge'; }
    } else this.surge = 0;
    if (why) { m.event({ k: 'eng', e: e.id, a: 'stop', why, left: this.running, of: this.n }); this.botAt = -1; }
    // 3. 启动：条件要一直满足到转起来
    if (this.starting) {
      const bad = !this.stopped ? 'dead' : e.fire > 0 ? 'fire' : this.air(e);
      if (bad !== 'ok') { this.starting = false; this.start = 0; this.waitUntil = m.t + ENGINE.retryS; if (bad !== 'dead') m.event({ k: 'eng', e: e.id, a: 'fail', why: bad }); }
      else if ((this.start += dt / (this.prop ? ENGINE.startS.prop : ENGINE.startS.jet)) >= 1) {
        this.starting = false; this.start = 0;
        for (let k = 0; k < this.n; k++) if (this.hits[k]! < ENGINE.deadHits) this.on[k] = true;
        m.event({ k: 'eng', e: e.id, a: 'run', left: this.running, of: this.n });
      }
    }
    if (this.running > was) this.botAt = -1;
    // 4. 推力，和给受损面板、地勤看的完好程度
    let sum = 0, health = 0;
    for (let k = 0; k < this.n; k++) { if (this.on[k]) sum += this.hits[k] ? ENGINE.hurtThrust : 1; health += 1 - Math.min(1, this.hits[k]! / ENGINE.deadHits); }
    this.thrust = approach(this.thrust, sum / this.n, dt * ENGINE.spool);
    e.mods.engine = this.wrote = health / this.n;
  }

  wire(e: Ent, t: number): EngineWire {
    return [this.n, this.running, this.dead, r2(this.surge), this.starting ? Math.max(0.01, r2(this.start)) : 0, r2(this.thrust), START_WHY.indexOf(this.why(e, t)), Math.round(this.startSpeed), Math.round(this.glideSpeed)];
  }
}

/** 机头和飞行方向差多少度 */
export function noseOff(e: Ent): number {
  const s = e.s, v = Math.hypot(s.vx, s.vy, s.vz); if (v < 1) return 0;
  const f = forwardOf(s.q, _f);
  return (Math.acos(clamp((f.x * s.vx + f.y * s.vy + f.z * s.vz) / v, -1, 1)) * 180) / Math.PI;
}
/** 对局每步给每架飞机叫一次。开关关着时什么都不做 */
export function stepEngines(m: Match, e: Ent, dt: number) {
  if (!m.engines || e.kind !== 'veh' || !isAir(e.def.cls)) return;
  (e.eng ??= new Engines(e)).step(m, e, dt);
}
/** 玩家或电脑按了启动键。返回真表示这个按键归发动机管 */
export function pressStart(m: Match, e: Ent): boolean {
  if (!m.engines || !e.eng) return false;
  if (e.eng.running === e.eng.n) return true;
  const w = e.eng.press(e, m.t);
  if (w !== 'busy') m.event({ k: 'eng', e: e.id, a: w === 'ok' ? 'start' : 'no', why: w });
  return true;
}
