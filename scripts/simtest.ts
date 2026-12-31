// Headless bot-vs-bot match used to sanity check the simulation.
import { Match, TICK_HZ } from '../src/shared/match';
import { MAPS } from '../src/shared/maps';

const mode = (process.argv[2] ?? 'combined') as any;
const secs = Number(process.argv[3] ?? 180);
const only = process.argv[4];
for (const map of MAPS) {
  if (only && map.id !== only) continue;
  const counts: Record<string, number> = {};
  const kills: Record<string, number> = {};
  const hitRes: Record<string, number> = {};
  const m = new Match({ name: 't', map: map.id, mode, objective: 'capture', isPublic: true, maxPlayers: 8, teamSize: 8, bots: true, difficulty: 'normal', timeLimit: 900 }, (_pid, msg) => {
    if (msg.t !== 'snap') return;
    for (const ev of msg.ev) {
      counts[ev.k] = (counts[ev.k] ?? 0) + 1;
      if (ev.k === 'kill') kills[ev.c] = (kills[ev.c] ?? 0) + 1;
      if (ev.k === 'hit') hitRes[ev.r] = (hitRes[ev.r] ?? 0) + 1;
    }
  });
  m.addPlayer(1, 'Tester');
  const t0 = performance.now();
  let worst = 0;
  for (let i = 0; i < secs * TICK_HZ; i++) {
    const a = performance.now();
    m.step(1 / TICK_HZ);
    worst = Math.max(worst, performance.now() - a);
  }
  const el = performance.now() - t0;
  let nan = 0;
  for (const e of m.ents.values()) if (!isFinite(e.s.x + e.s.y + e.s.z)) nan++;
  const byCls: Record<string, number> = {};
  for (const e of m.ents.values()) if (e.alive) { const k = e.def.cls + (e.kind !== 'veh' ? '/' + e.kind : ''); byCls[k] = (byCls[k] ?? 0) + 1; }
  console.log(`\n${map.name} [${mode}] sim ${secs}s in ${el.toFixed(0)}ms (avg ${(el / (secs * TICK_HZ)).toFixed(2)}ms, worst ${worst.toFixed(1)}ms) NaN=${nan} tickets=${m.tickets} state=${m.state}`);
  console.log(' events', JSON.stringify(counts));
  console.log(' kills by cause', JSON.stringify(kills));
  console.log(' hit results', JSON.stringify(hitRes));
  console.log(' alive', JSON.stringify(byCls), 'caps', m.caps.map((c) => c.id + ':' + c.owner).join(' '));
  const top = [...m.players.values()].sort((a, b) => b.score - a.score).slice(0, 5).map((p) => `${p.name}(${p.vid}) k${p.kills} d${p.deaths}`);
  console.log(' top', top.join(' | '));
}
