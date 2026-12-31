// Offline air battle with the aircraft of duelair.ts: who may fly them, which side the AI pilots fly for and what
// they start with. The set of aircraft follows the player: pick a Spitfire and it is RAF against Luftwaffe, pick a
// Corsair and it is America against Japan, pick any jet and everyone flies jets. Local (in-page) air matches only;
// a server room never gets here (Match.localAirframes stays false there).
import type { Match, MatchPlayer } from './match';
import { bombLoadout, duelInfo, duelPick, isDuelAir, type DuelRole, type Theatre } from './duelair';
import { LASER_SITE, VEHICLES } from './vehicles';

export const duelOn = (m: Match) => m.localAirframes && m.opts.mode === 'air';
/** May this aircraft take off in this match? (Period battlefields keep their own list, see kursk.ts frontAllows.) */
export const duelAllows = (m: Match, vid: string) => !isDuelAir(vid) || duelOn(m);
/** Side (0 or 1 of the theatre) a team flies for. */
export const duelTeamSide = (m: Match, team: number): 0 | 1 => (m.homeSide === 1 ? (1 - team) : team) as 0 | 1;

/** Change the set of aircraft: AI pilots of another era leave quietly and come back in the right ones. */
export function setTheatre(m: Match, theatre: Theatre, side: 0 | 1, team: number) {
  const home = (team === 0 ? side : 1 - side) as 0 | 1;
  if (m.theatre === theatre && (theatre === 'modern' || m.homeSide === home)) return;
  m.theatre = theatre; m.homeSide = home;
  if (m.opts.front) return;
  for (const e of [...m.ents.values()]) {
    // laser air defence belongs to the jet age: it leaves for a propeller battle and returns with the jets
    if (e.kind === 'site' && theatre !== 'modern') { m.despawn(e); continue; }
    const p = m.players.get(e.owner);
    if (!p?.bot || !e.alive) continue;
    const i = duelInfo(e.def.id), t: Theatre = i?.theatre ?? 'modern';
    if (t === theatre && (theatre === 'modern' || i!.side === duelTeamSide(m, e.team))) continue;
    if (e.striker) m.strikeNext[e.team] = m.t + 45;
    m.despawn(e); p.respawnAt = m.t + .5 + m.rnd() * 3;
  }
  if (theatre === 'modern' && ![...m.ents.values()].some(e => e.kind === 'site')) for (const ls of m.w.laserSites) {
    m.addEnt(LASER_SITE, 'site', ls.team, -1, ls.x, m.w.heightAt(ls.x, ls.z), ls.z, 0).brain = { kind: 'site' };
  }
}
/** The player took off: the battle follows the aircraft. */
export function duelFollow(m: Match, p: MatchPlayer, vid: string) {
  if (p.bot || !duelOn(m) || m.opts.front) return;
  const i = duelInfo(vid); setTheatre(m, i?.theatre ?? 'modern', i?.side ?? 0, p.team);
}

const strikeDue = (m: Match, team: number) => m.strikeOn && m.t >= m.strikeNext[team] && ![...m.ents.values()].some(o => o.alive && o.striker && o.team === team);
const BOMBERS: DuelRole[] = ['attacker', 'bomber'];
/** AI pick for a local air battle, or null to use the ordinary jet list. */
export function duelBotPick(m: Match, p: MatchPlayer): string | null {
  if (!duelOn(m) || m.opts.front) return null;
  const due = strikeDue(m, p.team);
  if (m.theatre === 'modern') {
    if (due) return m.rnd() < .4 ? duelPick('modern', 0, m.rnd(), ['bomber']) : null;
    return m.rnd() < .22 ? duelPick('modern', 0, m.rnd(), ['fighter']) : null;
  }
  return duelPick(m.theatre, duelTeamSide(m, p.team), m.rnd(), due ? BOMBERS : ['fighter']);
}
/** What an AI pilot of one of these aircraft takes: a bomber goes up with bombs against the other airfield. */
export function duelBotLoad(m: Match, p: MatchPlayer, vid: string): { loadout: number; striker: boolean; air: boolean } | null {
  const i = duelInfo(vid); if (!i) return null;
  const d = VEHICLES[vid]!, b = bombLoadout(d);
  if (i.role !== 'fighter' && b >= 0) return { loadout: b, striker: strikeDue(m, p.team), air: true };
  // fighters fly clean, some with rockets; AI pilots join in the air, because mountain airfields leave no room for a slow climb-out
  const r = (d.loadouts ?? []).findIndex(l => l.weapons.some(w => w.kind === 'missile' && w.missile.role === 'rocketPod'));
  return { loadout: r > 0 && m.rnd() < .25 ? r : 0, striker: false, air: true };
}
