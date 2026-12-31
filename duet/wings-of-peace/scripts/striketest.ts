// AI airfield strike in local air matches: both teams send bombers; log raids, releases, airfield runs and the end.
import { Match, TICK_HZ } from '../src/shared/match';
import { MAPS } from '../src/shared/maps';
for (const map of MAPS) for (const seed of [1, 2]) {
  const log: string[] = [];
  let end: any = null, rel = [0, 0];
  const m = new Match({ name: 't', map: map.id, mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 1, teamSize: 4, bots: true, difficulty: 'normal', timeLimit: 900 }, (_pid, msg) => {
    if (msg.t === 'end') end = msg;
    if (msg.t !== 'snap') return;
    for (const ev of msg.ev) {
      if (ev.k === 'raid') log.push(`${Math.round(m.t)}s raid on team ${ev.team}`);
      if (ev.k === 'afhit') log.push(`${Math.round(m.t)}s airfield ${ev.team} run ${ev.n}`);
      if (ev.k === 'msl' && ev.g === 'gbu') { const sh = m.ents.get(ev.s); if (sh?.striker) rel[sh.team]++; }
    }
  });
  m.localAirframes = true;
  (m as any).rng.s = seed * 7919;
  m.addPlayer(1, 'Tester');
  let strikers = 0, lost = 0;
  const seen = new Set<number>();
  for (let i = 0; i < 900 * TICK_HZ && !end; i++) {
    m.step(1 / TICK_HZ);
    for (const e of m.ents.values()) if (e.striker && !seen.has(e.id)) { seen.add(e.id); strikers++; }
  }
  console.log(`${map.id} seed ${seed}: ${strikers} strike sorties, bombs released ${rel.join('/')}, ${end ? `ENDED at ${Math.round(m.t)}s rc=${end.rc} winner=${end.winner}` : 'no end in 900 s (time limit)'} | ${log.slice(0, 8).join('; ')}`);
}
