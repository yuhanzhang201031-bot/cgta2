// 对局里的机载雷达：谁看见了谁、跟踪、锁定、告警、弹舱门和反射面积。规则在 radar.ts，这里只管按时间推进。
// 服务器和单机用同一份；结果写在 Ent.sense 上，快照里的 me.rdr 由 radarWire 生成（格式见 radarWire.ts）。
import { Quaternion, Vector3 } from 'three';
import type { Match } from './match';
import type { Ent } from './entity';
import type { MissileSpec } from './missiles';
import { isAir } from './vehicles';
import { HISTORY_BY_ID } from './data/airHistory';
import { Item, airframe, assignStations } from './armory';
import { AamInfo, aamFor } from './aamSpecs';
import { BayState, Radar, detectRange, groundBehind, hasRwr, radarOf, rcsFactor, rcsOf, scanTarget, searchHeard } from './radar';
import type { RadarWire } from './radarWire';
import { bit } from './airparts';

const NOSE_BIT = bit('nose'), BAY_BIT = bit('bay');
export const MACH = 330; // 游戏里 1 马赫，米每秒
const LOOK_HZ = 10, DOOR_S = 0.5, DOOR_HOLD_S = 1;
/** 锁定断了以后还记得多久（秒） */
export const MEMORY_S = 3;

export interface Contact {
  id: number; seen: number; next: number; hits: number;
  /** 0 还没扫到，1 看见，2 跟踪 */
  state: number;
  az: number; el: number; dist: number; closing: number;
  blocked: boolean; rayAt: number;
}
export interface Sense {
  /** 按哪个型号算（单机的外形和飞行用的型号不同） */
  id: string; radar: Radar | null; contacts: Map<number, Contact>;
  lockId: number; lock: number;
  warn: Map<number, { kind: 1 | 2; until: number }>;
  next: number; last: number;
  /** 弹舱：有没有、门开了多少（0 到 1）、最后一次需要开着的时间 */
  hasBay: boolean; door: number; wantAt: number;
  /** 每个武器槽有几件在弹舱里 */
  inBay: number[]; slotsFor: unknown;
  rcs: number; rcsKey: number;
  /** 等门打开再发射的那一枚：武器槽和从什么时候起可以发射 */
  pend: { slot: number; at: number } | null;
  /** 红外导引头上次的结果 */
  ir: { id: number; spec: string; until: number; ok: boolean } | null;
}

const _q = new Quaternion(), _v = new Vector3(), _t = new Vector3();
const DEG = 180 / Math.PI;

/** 这架飞机的雷达按哪个型号算 */
export const senseId = (e: Ent) => e.look || e.def.id;

export function senseOf(e: Ent): Sense {
  const id = senseId(e);
  if (e.sense?.id === id) return e.sense;
  const hasBay = !!HISTORY_BY_ID[id]?.rcs.bayOpen || !!airframe(e.def).bay;
  return (e.sense = { id, radar: e.def.radar === 0 && !HISTORY_BY_ID[id] ? null : radarOf(id), contacts: new Map(), lockId: -1, lock: 0, warn: new Map(), next: 0, last: 0, hasBay, door: 0, wantAt: -9, inBay: [], slotsFor: null, rcs: 5, rcsKey: NaN, pend: null, ir: null });
}

/** 每个武器槽有几件挂在弹舱里（换了挂载才重算） */
function bayCounts(e: Ent, s: Sense): number[] {
  if (s.slotsFor === e.weapons) return s.inBay;
  s.slotsFor = e.weapons; s.inBay = e.wpn.map(() => 0);
  if (!s.hasBay) return s.inBay;
  const af = airframe(e.def), items: Item[] = [], at: number[] = [];
  e.wpn.forEach((w, i) => { const sl = w.slot; if ((sl.kind === 'missile' || sl.kind === 'bomb') && sl.stores) { items.push([sl.missile.id, sl.stores]); at.push(i); } });
  if (!af.bay) { at.forEach((i, k) => (s.inBay[i] = items[k][1])); return s.inBay; } // 单机外形：带弹舱的真机，全算在里面
  const kinds = items.length ? assignStations(af, items) : null;
  kinds?.forEach((ks, k) => { const inside = ks.filter((x) => x === 'bay' || x === 'side').length; s.inBay[at[k]] = Math.min(items[k][1], Math.round((items[k][1] * inside) / Math.max(1, ks.length))); });
  return s.inBay;
}
const storesLeft = (w: Ent['wpn'][number]) => { const sl = w.slot; return (sl.kind === 'missile' || sl.kind === 'bomb') && sl.stores ? Math.ceil((w.ammo / Math.max(1, sl.count)) * sl.stores - 1e-6) : 0; };
/** 还挂在外面的件数（先打外面的） */
export function externalStores(e: Ent): number {
  const s = senseOf(e), inside = bayCounts(e, s);
  let n = 0;
  e.wpn.forEach((w, i) => { n += Math.max(0, storesLeft(w) - inside[i]); });
  return n;
}
/** 这个武器槽的下一枚在弹舱里，要开门才能打 */
export function needsDoor(e: Ent, slot: number): boolean {
  const s = senseOf(e), w = e.wpn[slot];
  if (!s.hasBay || !w || w.ammo <= 0) return false;
  const inside = bayCounts(e, s)[slot];
  return inside > 0 && storesLeft(w) <= inside;
}
export const bayState = (e: Ent): BayState => { const s = senseOf(e); return !s.hasBay ? 0 : s.door > 0.05 || (e.parts && e.parts.lost & BAY_BIT) ? 2 : 1; }; // 弹舱掉了和开着门一样显眼
/** 现在的正面反射面积（平方米）。挂载和弹舱门没变就用上次的数。 */
export function rcsNow(e: Ent): number {
  const s = senseOf(e), bay = bayState(e);
  let key = bay; for (const w of e.wpn) key = key * 31 + w.ammo;
  if (s.rcsKey !== key || s.slotsFor !== e.weapons) { s.rcs = rcsOf(s.id, bay, externalStores(e), e.def.stealth ?? 0); s.rcsKey = key; }
  return s.rcs;
}

/** 弹舱门：选中弹舱里的弹就开，换到别的武器一秒后关。每步都要算。 */
export function stepDoors(m: Match, e: Ent, slot: number, dt: number) {
  const s = senseOf(e);
  if (!s.hasBay) return;
  if ((needsDoor(e, slot) && !e.s.onGround) || s.pend) s.wantAt = m.t;
  const open = m.t - s.wantAt < DOOR_HOLD_S;
  s.door = Math.max(0, Math.min(1, s.door + (open ? dt : -dt) / DOOR_S));
}

/** 开火前问一句：门开好了吗？没开好就记下来，门一开就发射。返回 true 表示现在不要发射。 */
export function holdForDoor(m: Match, e: Ent, slot: number): boolean {
  if (!needsDoor(e, slot)) return false;
  const s = senseOf(e);
  s.wantAt = m.t;
  if (s.door >= 0.999) { s.pend = null; return false; }
  if (!s.pend) s.pend = { slot, at: m.t };
  return true;
}
/** 门开好了，轮到刚才按过的那一枚 */
export function doorReady(m: Match, e: Ent, slot: number): boolean {
  const s = e.sense;
  if (!s?.pend || s.pend.slot !== slot) return false;
  if (m.t - s.pend.at > 2) { s.pend = null; return false; }
  return s.door >= 0.999;
}

/** 目标在本机机身坐标里的方位（右正）、俯仰（上正），度 */
export function bearing(e: Ent, x: number, y: number, z: number): [number, number] {
  _q.copy(e.s.q).invert();
  _v.set(x - e.s.x, y - e.s.y, z - e.s.z).applyQuaternion(_q);
  return [Math.atan2(-_v.x, _v.z) * DEG, Math.atan2(_v.y, Math.hypot(_v.x, _v.z)) * DEG];
}

/** 一架飞机的雷达扫一次。每秒 10 次，各架错开。 */
export function stepRadar(m: Match, e: Ent) {
  const s = senseOf(e);
  if (!s.next) s.next = m.t + (e.id % 4) * 0.025;
  if (m.t < s.next) return;
  const dt = Math.min(0.5, s.last ? m.t - s.last : 0.1);
  s.last = m.t; s.next = m.t + 1 / LOOK_HZ - 1e-6;
  for (const [k, w] of s.warn) if (w.until < m.t) s.warn.delete(k);
  const r = e.parts && e.parts.lost & NOSE_BIT ? null : s.radar; // 机头没了，雷达就没了
  if (s.lockId !== e.lockTarget) { s.lockId = e.lockTarget; s.lock = 0; }
  if (!r || r.scan === 3 || e.s.onGround) { if (s.contacts.size) s.contacts.clear(); s.lock = 0; return; }
  const half = m.w.half, single = r.tracks === 1 && s.lock >= 1, base = detectRange(r, half), reach = base * 2.1;
  _q.copy(e.s.q).invert();
  for (const o of m.ents.values()) {
    if (o.team === e.team || !(isAir(o.def.cls) || o.kind === 'drone')) continue;
    let c = s.contacts.get(o.id);
    if (!o.alive || (o.s.onGround && !c)) { if (c) s.contacts.delete(o.id); continue; }
    const dx = o.s.x - e.s.x, dy = o.s.y - e.s.y, dz = o.s.z - e.s.z, dist = Math.hypot(dx, dy, dz) || 1;
    if (dist > reach || (!c && dist > base * rcsFactor(o.kind === 'drone' ? 1 : rcsNow(o)))) { if (c) s.contacts.delete(o.id); continue; }
    _v.set(dx, dy, dz).applyQuaternion(_q);
    const az = Math.atan2(-_v.x, _v.z) * DEG, el = Math.atan2(_v.y, Math.hypot(_v.x, _v.z)) * DEG;
    const tv = o.vel(_t), toward = -(tv.x * dx + tv.y * dy + tv.z * dz) / dist;
    const ground = dy < 0 && groundBehind(dy / dist, o.s.y - Math.max(0, m.w.heightAt(o.s.x, o.s.z)), half);
    let ok = scanTarget(r, half, { dist, azDeg: az, elDeg: el, rcs: o.kind === 'drone' ? 1 : rcsNow(o), ground, closing: toward }) === null;
    // 只会盯一个的雷达锁住以后，别的目标不再更新
    if (ok && single && o.id !== s.lockId) ok = false;
    if (ok) {
      if (!c) s.contacts.set(o.id, (c = { id: o.id, seen: -9, next: m.t + r.frame * ((o.id * 7 + e.id * 3) % 10) / 10, hits: 0, state: 0, az, el, dist, closing: 0, blocked: false, rayAt: -9 }));
      if (m.t - c.rayAt > 0.6) { c.rayAt = m.t; c.blocked = m.w.raycast(e.s.x, e.s.y + 2, e.s.z, o.s.x, o.s.y + 1, o.s.z, Math.max(18, dist / 250)) >= 0; } // 远了步子放大，省时间
      ok = !c.blocked;
    }
    if (!c) continue;
    if (ok && (m.t >= c.next || c.state >= 2)) {
      if (m.t >= c.next) { c.hits++; c.next = m.t + r.frame; }
      c.seen = m.t; c.az = az; c.el = el; c.dist = dist;
      const ev = e.vel(_t); c.closing = toward + (ev.x * dx + ev.y * dy + ev.z * dz) / dist;
      if (c.state === 0) c.state = 1;
      if (hasRwr(senseId(o)) && isAir(o.def.cls) && searchHeard(r, dist, half)) {
        const w = senseOf(o).warn, old = w.get(e.id);
        if (!old || old.kind === 1) w.set(e.id, { kind: 1, until: m.t + r.frame + 0.6 });
      }
    } else if (m.t - c.seen > (c.state >= 2 ? MEMORY_S : r.frame * 1.6) && c.state > 0) s.contacts.delete(o.id);
    else if (c.state === 0 && !ok) s.contacts.delete(o.id);
  }
  // 跟踪：先跟指定的目标，再跟近的
  const seen = [...s.contacts.values()].filter((c) => c.state > 0).sort((a, b) => (a.id === s.lockId ? -1 : b.id === s.lockId ? 1 : a.dist - b.dist));
  seen.forEach((c, i) => { c.state = i < r.tracks && (c.hits >= 2 || c.id === s.lockId) ? 2 : 1; });
  // 锁定：跟踪住才涨，断了慢慢掉
  const lc = s.contacts.get(s.lockId), fresh = !!lc && lc.state === 2 && m.t - lc.seen < 0.3;
  s.lock = Math.max(0, Math.min(1, s.lock + (fresh ? dt / r.lockTime : -dt / (r.lockTime * 1.5))));
  if (fresh && s.lock > 0.4) {
    const o = m.ents.get(s.lockId)!;
    if (isAir(o.def.cls) && hasRwr(senseId(o))) { senseOf(o).warn.set(e.id, { kind: 2, until: m.t + 0.8 }); o.rwr = Math.max(o.rwr, 0.8); }
  }
}

/** 雷达现在能不能给导弹照射这个目标：single 是半主动弹（要锁定，相控阵可以同时照几个），否则跟踪住就行 */
export function supports(m: Match, e: Ent | undefined, target: number, sarh: boolean): boolean {
  const s = e?.alive ? e.sense : undefined, c = s?.contacts.get(target);
  if (!s || !s.radar || !c || c.state < 2 || m.t - c.seen > 0.4) return false;
  return !sarh || (s.lockId === target && s.lock >= 1) || s.radar.tracks >= 8;
}

/** 红外导引头发射前看不看得见：角度、距离、只能从后面打的老弹 */
export function irSees(m: Match, info: AamInfo, range: number, ax: number, ay: number, az: number, fx: number, fy: number, fz: number, o: Ent, cone: number): boolean {
  const dx = o.s.x - ax, dy = o.s.y - ay, dz = o.s.z - az, d = Math.hypot(dx, dy, dz) || 1;
  if (d > range || (dx * fx + dy * fy + dz * fz) / d < Math.cos(cone)) return false;
  const tail = tailOn(o, dx / d, dy / d, dz / d);
  if (info.rear ? tail < (o.s.ab ? 0 : 0.35) : tail < 0 && d > range * 0.6 && !o.s.ab) return false;
  return m.w.raycast(ax, ay, az, o.s.x, o.s.y + 1, o.s.z, Math.max(18, d / 250)) < 0;
}
/** 挂在机翼下的红外弹现在咬不咬得住这个目标。每秒算 10 次，中间用上次的结果。 */
export function irLock(m: Match, e: Ent, o: Ent, spec: MissileSpec): boolean {
  const s = senseOf(e), c = s.ir;
  if (c && c.id === o.id && c.spec === spec.id && m.t < c.until) return c.ok;
  const sp = aamFor(spec, m.w.half), f = _v.set(0, 0, 1).applyQuaternion(e.s.q);
  const ok = irSees(m, sp.aam!, Math.min(sp.range, sp.aam!.seeker), e.s.x, e.s.y + 2, e.s.z, f.x, f.y, f.z, o, sp.aam!.look);
  s.ir = { id: o.id, spec: spec.id, until: m.t + 0.1, ok };
  return ok;
}
/** 1 是正对它的尾巴，-1 是迎头 */
export function tailOn(o: Ent, ux: number, uy: number, uz: number) { const f = _t.set(0, 0, 1).applyQuaternion(o.s.q); return f.x * ux + f.y * uy + f.z * uz; }

/** 发射那一刻交给导弹的目标：红外弹要导引头已经咬住，雷达弹要雷达跟踪住；没有就是 -1（照样能发射） */
export function launchTarget(m: Match, e: Ent, sp: MissileSpec): number {
  const t = m.ents.get(e.lockTarget);
  if (!t || !t.alive || t.team === e.team || !(isAir(t.def.cls) || t.kind === 'drone')) return -1;
  if (sp.guidance === 'ir') return e.lockProgress >= 0.999 ? t.id : -1;
  return supports(m, e, t.id, sp.aam!.kind !== 'arh') ? t.id : -1;
}
/** 电脑飞行员现在该用哪枚空空导弹：先射程外的雷达弹，再近距红外弹；没有合适的就是 -1（弹舱门关着） */
export function botMissile(m: Match, e: Ent, t: Ent, d: number, offNose: number, skill = 0.5): { slot: number; fire: boolean } {
  const s = senseOf(e), half = m.w.half;
  let best = -1, fire = false, score = -1;
  e.wpn.forEach((w, i) => {
    const sl = w.slot;
    if (sl.kind !== 'missile' || !sl.missile.aam || w.ammo <= 0) return;
    const sp = aamFor(sl.missile, half), info = sp.aam!, ir = info.kind === 'ir';
    if (d < Math.max(info.min * 1.5, ir ? 0 : 1200)) return;
    // 射程打个折：目标会躲，追着打更短；水平高的敢打得更远
    const tail = tailOn(t, (t.s.x - e.s.x) / d, (t.s.y - e.s.y) / d, (t.s.z - e.s.z) / d);
    if (d > sp.range * (tail > 0.3 ? 0.4 + 0.2 * skill : 0.5 + 0.35 * skill) || !ignites(e, sp)) return;
    if (!ir && s.contacts.get(t.id)?.state !== 2) return;
    if (ir && (offNose > info.look * 1.3 || (info.rear && tail < 0.35))) return;
    const k = (ir ? (d < 3000 ? 2 : 1) : d > 2500 ? 2 : 0.8) + (info.kind === 'arh' ? 0.3 : 0) + info.year * 1e-4;
    if (k > score) { score = k; best = i; fire = ir ? e.lockProgress >= 1 && e.brain?.ws === i : s.lockId === t.id && s.lock >= 1; }
  });
  return { slot: best, fire };
}

/** 现在发射点不点得着（高超音速弹要速度） */
export const ignites = (e: Ent, sp: MissileSpec) => !sp.aam?.ignite || Math.hypot(e.s.vx, e.s.vy, e.s.vz) >= sp.aam.ignite * MACH;

const r1 = (v: number) => Math.round(v * 10) / 10;
/** 快照里给本人看的雷达数据。不是飞机就没有。 */
export function radarWire(m: Match, e: Ent, slot: number): RadarWire | undefined {
  if (!isAir(e.def.cls) || e.kind !== 'veh') return undefined;
  const s = senseOf(e), r = s.radar, half = m.w.half, out: RadarWire = {};
  out.r = 0;
  if (r) {
    const ph = ((m.t + e.id * 0.37) % (r.frame * 2)) / r.frame, sweep = (ph < 1 ? ph : 2 - ph) * 2 - 1;
    out.r = [r.name, r.scan, r.doppler ? 1 : 0, Math.round(detectRange(r, half)), r1(r.halfAz), r1(r.halfEl), r.tracks, r1(sweep * r.halfAz), r.frame];
  }
  out.c = [];
  for (const c of s.contacts.values()) {
    if (!c.state) continue;
    const age = m.t - c.seen;
    out.c.push([c.id, r1(c.az), r1(c.el), Math.round(c.dist), Math.round(c.closing), c.id === s.lockId && s.lock >= 1 && c.state === 2 ? 3 : c.state, age < 0.15 ? 0 : r1(age)]);
  }
  out.w = [];
  for (const [id, w] of s.warn) { const o = m.ents.get(id); if (o?.alive) out.w.push([w.kind, id, r1(bearing(e, o.s.x, o.s.y, o.s.z)[0]), -1]); }
  out.m = [];
  for (const ms of m.miss) {
    if (ms.target === e.id && ms.warn) out.w.push([3, ms.id, r1(bearing(e, ms.x, ms.y, ms.z)[0]), Math.round(Math.hypot(ms.x - e.s.x, ms.y - e.s.y, ms.z - e.s.z))]);
    if (ms.shooter !== e.id || !ms.aa) continue;
    const t = ms.aa.gs === 4 ? undefined : m.ents.get(ms.target);
    let d = -1, eta = -1, sup = 0;
    if (t) {
      const dx = t.s.x - ms.x, dy = t.s.y - ms.y, dz = t.s.z - ms.z; d = Math.hypot(dx, dy, dz);
      const tv = t.vel(_t), cl = Math.max(80, ((ms.dx * ms.speed - tv.x) * dx + (ms.dy * ms.speed - tv.y) * dy + (ms.dz * ms.speed - tv.z) * dz) / Math.max(1, d));
      eta = d / cl;
      const k = ms.spec.aam!.kind;
      sup = ms.aa.gs === 3 || k === 'ir' ? 0 : k === 'arh' ? Math.max(0, (d - ms.spec.aam!.seeker * Math.max(0.5, rcsFactor(rcsNow(t)))) / cl) : eta;
    }
    out.m.push([ms.id, ms.spec.id, ms.aa.gs, t ? t.id : -1, Math.round(d), eta < 0 ? -1 : r1(eta), r1(sup)]);
  }
  out.b = bayState(e); out.s = Math.round(rcsNow(e) * 10000) / 10000;
  const sl = e.wpn[slot]?.slot;
  if (sl?.kind === 'missile' && sl.missile.aam) {
    const sp = aamFor(sl.missile, half), t = m.ents.get(e.lockTarget), d = t?.alive ? Math.hypot(t.s.x - e.s.x, t.s.y - e.s.y, t.s.z - e.s.z) : -1;
    out.a = [sp.id, sp.range, sp.aam!.min, d < 0 ? -1 : d <= sp.range && d >= sp.aam!.min ? 1 : 0, ignites(e, sp) ? 1 : 0, sp.aam!.ignite];
  }
  return out;
}
