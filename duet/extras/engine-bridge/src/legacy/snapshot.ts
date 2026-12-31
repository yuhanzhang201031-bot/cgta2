// SimState -> V165 'snap' / 'players' / 'end' messages, filtered per player when fog of war is on.
import type { Entity } from '../../../engine-core/src/sim/entity.ts';
import type { GameEvent } from '../../../engine-core/src/sim/events.ts';
import type { PlayerRT, SimState } from '../../../engine-core/src/sim/state.ts';
import { known } from '../../../engine-core/src/detect/detection.ts';
import { gradeDamage, repairFlags, REPAIR_SECONDS } from '../../../engine-core/src/service/repair.ts';
import { adCode, F, GRADE_CODE } from './protocol.ts';
import { toLegacyEvent } from './events.ts';
import { deckView } from '../unlocks.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const r4 = (v: number) => Math.round(v * 10000) / 10000;

/** Which entities a player may receive. Without fog of war: all (V165). */
export function visibleSet(s: SimState, p: PlayerRT): Set<number> | null {
  if (!s.rules.fogOfWar) return null;
  const out = new Set<number>(), me = p.ent, near2 = s.rules.nearAlways ** 2;
  for (const e of s.list) {
    if (e.team === p.team || known(s, p.team, e)) { out.add(e.id); continue; }
    if (me) { const dx = e.body.p.x - me.body.p.x, dy = e.body.p.y - me.body.p.y, dz = e.body.p.z - me.body.p.z; if (dx * dx + dy * dy + dz * dz < near2) out.add(e.id); }
  }
  return out;
}

export function entityFlags(s: SimState, e: Entity): number {
  const b = e.body, d = e.drive;
  let f = 0;
  if (e.alive) f |= F.alive;
  if (d.gear) f |= F.gear; if (d.ab) f |= F.ab; if (b.onGround) f |= F.ground; if (d.brk && !b.onGround) f |= F.brake;
  if (e.fire > 0) f |= F.fire;
  if (e.laser?.firing) f |= F.laser;
  if (e.gunFiring & 1) f |= F.gun0; if (e.gunFiring & 2) f |= F.gun1; if (e.adFire.length) f |= F.ciws;
  if (s.t < e.protectUntil) f |= F.protect;
  if (e.flood.some((x) => x > 0.02)) f |= F.flood;
  f |= repairFlags(e, s.t);
  if (e.hp < e.maxHp * 0.5) f |= F.damaged;
  if (e.hp < e.maxHp * 0.25) f |= F.lowHp;
  return f;
}

export function entityRow(s: SimState, e: Entity): unknown[] {
  const b = e.body, d = e.drive;
  const extra = e.laser?.firing ? [r2(e.laser.tx), r2(e.laser.ty), r2(e.laser.tz)] : e.autoTarget ? e.autoTarget.map(r2) : 0;
  return [e.id, s.content.vidIndex.get(e.def.id) ?? -1, e.team, r2(b.p.x), r2(b.p.y), r2(b.p.z), r4(b.q.x), r4(b.q.y), r4(b.q.z), r4(b.q.w), r2(b.speed), r3(e.aim.ty), r3(e.aim.tp),
    r1(e.ctl.ax), r1(e.ctl.ay), r1(e.ctl.az), r2(d.thr), r2(d.cp), r2(d.cr), r2(d.cy), entityFlags(s, e), Math.round(Math.min(1, Math.max(0, e.hp / e.maxHp)) * 255), extra,
    e.owner, e.ad.length ? adCode(e.ad) : 0, e.adFire.length ? e.adFire.slice() : 0, s.content.skinIndex(e.def, e.skin), e.storeCode()];
}

/** V165 landing-repair HUD tuple: [grade code, seconds left, total, 1 repairing / 2 minor crew] or 0. */
export function landRepairHud(s: SimState, e: Entity): [number, number, number, number] | 0 {
  const j = e.rep.job;
  if (j?.kind === 'land') return [GRADE_CODE[j.grade], r1(Math.max(0, j.start + j.total - s.t)), j.total, 1];
  if (e.rep.crewUntil > s.t) return [GRADE_CODE.minor, 0, REPAIR_SECONDS.minor, 2];
  return 0;
}

/**
 * V165 per-weapon air-defence summary: [max heat, overheated mounts, magazine fraction, longest reload,
 * lowest power, firing mounts], or 0 for weapons without AD mounts (V165 match.ts privateFor `ad`).
 */
export function adSummary(s: SimState, e: Entity): (number | number[])[] {
  return e.wpn.map((w) => {
    if (!w.mt.length || w.slot.kind !== 'ad') return 0;
    const sys = s.content.pack.adSystems[w.slot.sys];
    const per = sys?.type === 'gun' ? sys.mag ?? 1 : sys?.type === 'missile' ? sys.cells ?? 1 : 1;
    let heat = 0, over = 0, mag = 0, rl = 0, pw = 1, firing = 0;
    for (const m of w.mt) { heat = Math.max(heat, m.heat); over += m.over ? 1 : 0; mag += m.mag / per; rl = Math.max(rl, m.reloadUntil ? m.reloadUntil - s.t : 0); pw = Math.min(pw, m.power); firing += m.firing ? 1 : 0; }
    return [r2(heat), over, r2(mag / w.mt.length), r1(rl), r2(pw), firing];
  });
}

/** V165 privateFor, plus the new loop's fields (rp, deck, ack, grade) that V165 clients ignore. */
export function privateFor(s: SimState, p: PlayerRT): Record<string, unknown> {
  const e = p.ent;
  const common = { rp: p.rp, ack: p.ack, deck: s.rules.economy ? deckView(s, p) : undefined };
  if (!e) return { ent: -1, wait: r1(Math.max(0, p.respawnAt - s.t)), ...common };
  const j = e.rep.job;
  const fieldRep = j && j.kind !== 'land' ? r1(Math.max(0, j.start + j.total - s.t)) : 0;
  return {
    ent: e.id, hp: Math.round(e.hp), mh: e.maxHp, mods: e.mods, crew: e.crew, mc: e.maxCrew,
    am: e.wpn.map((w) => Math.floor(w.ammo)), rd: e.wpn.map((w) => w.ready), cd: e.wpn.map((w) => r1(Math.max(0, w.nextFire - s.t, w.reloadUntil ? w.reloadUntil - s.t : 0))),
    mn: e.wpn.map((w) => (w.mountNext.length ? w.mountNext.map((x) => r1(Math.max(0, x - s.t))) : 0)),
    sh: e.wpn.map((w) => w.shell), lk: [e.lock.target, r2(e.lock.progress)], rwr: e.warn.rwr > 0 ? 1 : 0, mws: e.warn.mws > 0 ? 1 : 0, lw: e.warn.laser > 0 ? 1 : 0,
    las: e.laser ? [r2(e.laser.heat), r2(e.laser.power), e.laser.overheated ? 1 : 0, e.laser.target] : 0,
    svc: r2(e.rep.service), rep: fieldRep, rcd: r1(Math.max(0, e.rep.cooldown - s.t)), fl: e.flares, sk: e.smoke, lr: landRepairHud(s, e),
    fd: e.flood.map(r2), cp: e.comp.map((c) => Math.round(c)), fire: e.fire > 0 ? 1 : 0, prot: s.t < e.protectUntil ? 1 : 0, oob: e.oob ? r1(12 - e.oob) : 0,
    ad: adSummary(s, e),
    aa: [e.adAuto ? 1 : 0, e.adPri], tw: e.warn.torp > 0 ? 1 : 0, lo: e.loadout, adl: e.ad, cl: e.custom ? e.custom.map(([i, n]) => i + ':' + n).join(',') || '-' : '',
    grade: gradeDamage(e),
    ...common,
  };
}

/** Event ids that reveal an entity a player must not see (fog of war). */
function eventEntity(ev: GameEvent): number {
  switch (ev.k) {
    case 'spawn': case 'shot': case 'launch': case 'cm': case 'smoke': case 'blocked': case 'overheat': case 'repair': case 'rearm': return ev.e;
    case 'hit': return ev.tgt;
    default: return -1;
  }
}

export interface SnapCtx { timeLimit: number; events: GameEvent[] }

export function snapFor(s: SimState, p: PlayerRT, ctx: SnapCtx) {
  const vis = visibleSet(s, p);
  const see = (id: number) => !vis || vis.has(id);
  const ents = s.list.filter((e) => see(e.id)).map((e) => entityRow(s, e));
  const ms = s.miss.filter((m) => !vis || m.team === p.team || see(m.target) && s.get(m.target)?.team === p.team || see(m.shooter))
    .map((m) => [m.id, r2(m.x), r2(m.y), r2(m.z), r3(m.dx), r3(m.dy), r3(m.dz), r1(m.speed), m.team, m.spec.id, m.target]);
  const caps = s.zones.map((c) => [c.id, c.owner, r2(c.prog), c.contested ? 1 : 0]);
  const ev: unknown[] = [];
  for (const e of ctx.events) {
    const id = eventEntity(e);
    if (id >= 0 && !see(id)) continue;
    const le = toLegacyEvent(s, e);
    if (le) ev.push(le);
  }
  const smokes = s.tick % 20 === 0 ? s.smokes.map((m) => [r1(m.x), r1(m.y), r1(m.z), m.r, r1(m.until - s.t)]) : undefined;
  const played = Math.max(0, s.t - s.rules.warmup);
  return { t: 'snap' as const, st: r2(s.t), e: ents, m: ms, c: caps, tk: s.teams.map((t) => t.tickets), tl: Math.max(0, Math.round(ctx.timeLimit - played)), ev, sm: smokes, me: privateFor(s, p) };
}

export function playerInfo(s: SimState) {
  return [...s.players.values()].map((p) => ({ id: p.id, name: p.name, team: p.team, bot: p.bot, kills: p.kills, deaths: p.deaths, assists: p.assists, caps: p.caps, score: p.score, ping: p.ping, ent: p.ent?.alive ? p.ent.id : -1, vid: p.ent?.def.id ?? '', connected: p.connected }));
}

export function endMessage(s: SimState) {
  const r = s.result ?? { winner: -1, reason: 'time', tickets: s.teams.map((t) => t.tickets) };
  return { t: 'end' as const, winner: r.winner, tickets: r.tickets, rc: r.reason, reason: r.reason === 'time' ? 'Time limit reached' : 'Tickets depleted', players: playerInfo(s) };
}
