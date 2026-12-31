// Scores, requisition points, tickets and respawn timers, all driven by events (kill, cap, collapse, spotted).
import type { GameEvent } from '../sim/events.ts';
import type { PlayerRT, SimState } from '../sim/state.ts';
import { inZone } from './objectives.ts';

function addRp(s: SimState, p: PlayerRT | undefined, delta: number, why: string) {
  if (!p || !s.rules.economy || delta === 0) return;
  p.rp = Math.max(0, Math.round(p.rp + delta));
  s.emit({ k: 'rp', pid: p.id, delta: Math.round(delta), total: p.rp, why });
}
function addScore(s: SimState, p: PlayerRT | undefined, delta: number, why: string) {
  if (!p || delta === 0) return;
  p.score += delta;
  s.emit({ k: 'score', pid: p.id, delta, why });
}
const ownerOf = (s: SimState, entId: number) => { const e = s.get(entId); return e ? s.players.get(e.owner) : undefined; };

/** Install the scoring listener on a state. */
export function installScoring(s: SimState) {
  s.listeners.push((ev: GameEvent, st: SimState) => {
    const R = st.rules;
    if (ev.k === 'kill') {
      const victim = st.get(ev.victim);
      const vp = st.players.get(ev.vp);
      if (vp && vp.ent?.id === ev.victim) {
        vp.deaths++;
        vp.respawnAt = st.t + (vp.bot ? st.rnd('spawn').range(R.respawnBot[0], R.respawnBot[1]) : R.respawnHuman);
        vp.ent = null;
      }
      const kp = st.players.get(ev.kp);
      const value = victim ? (victim.kind === 'veh' ? R.value[victim.def.cls] ?? 3 : victim.kind === 'site' ? R.siteValue : 0) : 0;
      if (kp && victim && victim.kind !== 'drone') {
        kp.kills++;
        addScore(st, kp, R.score.killBase + value * R.score.killPerValue, 'kill');
        addRp(st, kp, R.rp.killBase + value * R.rp.killPerValue, 'kill');
      } else if (kp && victim?.kind === 'drone') addScore(st, kp, R.score.drone, 'drone');
      for (const a of ev.assists) {
        const ap = ownerOf(st, a);
        if (ap) { ap.assists++; addScore(st, ap, R.score.assist, 'assist'); addRp(st, ap, R.rp.assist, 'assist'); }
      }
      // spotting assist: whoever put the victim on the killer team's picture in the last 10 s
      if (victim && ev.kteam >= 0 && R.rp.spotAssist) {
        const spotter = victim.seenBy[ev.kteam];
        if (spotter >= 0 && spotter !== ev.killer && st.t - victim.seenT[ev.kteam] < 10 && !ev.assists.includes(spotter)) addRp(st, ownerOf(st, spotter), R.rp.spotAssist, 'spot');
      }
      if (value && victim) st.teams[victim.team].tickets = Math.max(0, st.teams[victim.team].tickets - value);
    } else if (ev.k === 'cap' && ev.team >= 0) {
      const z = st.zones.find((c) => c.id === ev.zone);
      if (z) for (const e of inZone(st, z, ev.team)) { const p = st.players.get(e.owner); if (p) { p.caps++; addScore(st, p, R.score.capture, 'capture'); addRp(st, p, R.rp.capture, 'capture'); } }
    } else if (ev.k === 'collapse') {
      const sr = st.structures[ev.s];
      if (sr?.strategic && sr.team >= 0) {
        st.teams[sr.team].tickets = Math.max(0, st.teams[sr.team].tickets - sr.strategic.tickets);
        const total = [...sr.damagers.values()].reduce((a, b) => a + b, 0) || 1;
        for (const [id, d] of [...sr.damagers.entries()].sort((a, b) => a[0] - b[0])) {
          const p = ownerOf(st, id);
          addScore(st, p, Math.round(R.score.structure * d / total), 'structure');
          addRp(st, p, Math.round(R.rp.structure * d / total), 'structure');
        }
      }
    }
  });
}
