// Tickets, capture zones and strategic structures. Zone rules and rates are V165's.
import { clamp } from '../core/math.ts';
import type { SimState, ZoneRT } from '../sim/state.ts';
import { isGround, isNaval } from '../content/schema.ts';
import { MODE_CLASSES, type Mode } from './spawn.ts';

export const AIR_ZONE_MIN_R = 700;
export const AIR_ZONE_CEILING = 600;

export function initObjectives(s: SimState, mode: Mode, objective: 'tdm' | 'capture', teamSize: number) {
  const allowed = MODE_CLASSES[mode];
  s.zones = s.terrain.captures()
    .filter((c) => objective === 'capture' && (c.kind === 'land' ? allowed.some((a) => isGround(a)) || mode === 'air' : allowed.some((a) => isNaval(a))))
    .map((c): ZoneRT => ({ id: c.id, name: c.name, x: c.x, z: c.z, r: mode === 'air' ? Math.max(c.r, AIR_ZONE_MIN_R) : c.r, kind: c.kind, owner: -1, prog: 0, contested: false }));
  const [base, per] = objective === 'capture' ? s.rules.ticketsCapture : s.rules.ticketsTdm;
  const max = base + teamSize * per;
  s.teams = [{ tickets: max, maxTickets: max }, { tickets: max, maxTickets: max }];
}

const bleedAcc = new WeakMap<SimState, number>();
export function stepZones(s: SimState, mode: Mode, dt: number) {
  if (!s.zones.length || s.phase === 'warmup') return;
  for (const c of s.zones) {
    const n = [0, 0];
    for (const e of s.list) {
      if (!e.alive || e.kind !== 'veh') continue;
      const ok = c.kind === 'sea' ? e.isNaval : mode === 'air' ? e.isAir && e.body.p.y - s.terrain.heightAt(e.body.p.x, e.body.p.z) < AIR_ZONE_CEILING : e.isGround;
      if (ok && Math.hypot(e.body.p.x - c.x, e.body.p.z - c.z) < c.r) n[e.team]++;
    }
    c.contested = n[0] > 0 && n[1] > 0;
    const diff = n[1] - n[0];
    if (diff === 0) continue;
    const rate = (c.kind === 'sea' ? s.rules.capRate.sea : s.rules.capRate.land) * Math.min(3, Math.abs(diff)) * dt * Math.sign(diff);
    const before = c.prog;
    c.prog = clamp(c.prog + rate, -1, 1);
    if (Math.sign(before) !== Math.sign(c.prog) && before !== 0 && c.owner !== -1) { c.owner = -1; s.emit({ k: 'cap', zone: c.id, team: -1 }); }
    const newOwner = c.prog <= -1 ? 0 : c.prog >= 1 ? 1 : c.owner;
    if (newOwner !== c.owner && (c.prog <= -1 || c.prog >= 1)) { c.owner = newOwner; s.emit({ k: 'cap', zone: c.id, team: newOwner }); }
  }
  const acc = (bleedAcc.get(s) ?? 0) + dt;
  if (acc >= s.rules.bleedEvery) {
    bleedAcc.set(s, 0);
    const own = [0, 0];
    for (const c of s.zones) if (c.owner >= 0) own[c.owner]++;
    const k = s.rules.bleedPerZone;
    if (own[0] > own[1]) s.teams[1].tickets = Math.max(0, s.teams[1].tickets - (own[0] - own[1]) * k);
    if (own[1] > own[0]) s.teams[0].tickets = Math.max(0, s.teams[0].tickets - (own[1] - own[0]) * k);
  } else bleedAcc.set(s, acc);
}
export function resetBleed(s: SimState) { bleedAcc.set(s, 0); }
/** entities of a team inside a zone (for capture credit) */
export function inZone(s: SimState, c: ZoneRT, team: number) {
  return s.list.filter((e) => e.alive && e.team === team && Math.hypot(e.body.p.x - c.x, e.body.p.z - c.z) < c.r);
}
