// Air battles with capture points (fixed seed, the default 15 minutes, bots only): zones are taken by flying low
// through them, so bot jets must go down to them and the zones must change hands. Reports zone changes, the share
// of flying time spent low (under 600 m above the ground) and losses to crashes. Fails when no zone changes hands
// on a map or crashes make up more than a third of the losses.
// Usage: npx tsx scripts/aircap.ts [seconds=900] [maps]
import { Match, TICK_HZ } from '../src/shared/match';
import { MAPS } from '../src/shared/maps';
import { isAir } from '../src/shared/vehicles';
const secs = Number(process.argv[2] ?? 900), only = process.argv[3]?.split(',');
let fails = 0;
const fail = (msg: string) => { fails++; console.log('FAIL ' + msg); };
for (const md of MAPS.filter((d) => !only || only.includes(d.id))) {
  (globalThis as { __matchSeed?: number }).__matchSeed = 1000;
  const cause: Record<string, number> = {};
  let deaths = 0;
  const m = new Match({ name: 't', map: md.id, mode: 'air', objective: 'capture', isPublic: true, maxPlayers: 8, teamSize: 8, bots: true, difficulty: 'normal', timeLimit: 3600 } as any, (_p, msg: any) => {
    if (msg.t === 'snap') for (const ev of msg.ev) if (ev.k === 'kill') { deaths++; cause[ev.c] = (cause[ev.c] ?? 0) + 1; }
  });
  m.addPlayer(1, 'Observer');
  const own = new Map(m.caps.map((c) => [c.id, c.owner]));
  const changes: string[] = [];
  let low = 0, flying = 0;
  for (let i = 0; i < secs * TICK_HZ; i++) {
    m.step(1 / TICK_HZ);
    if (i % TICK_HZ) continue;
    for (const c of m.caps) if (own.get(c.id) !== c.owner) { own.set(c.id, c.owner); changes.push(`${c.id} ${c.owner < 0 ? 'neutral' : c.owner ? 'Red' : 'Blue'} ${m.t.toFixed(0)} s`); }
    for (const e of m.ents.values()) if (e.alive && e.kind === 'veh' && isAir(e.def.cls) && !e.s.onGround) { flying++; if (e.s.y - m.w.heightAt(e.s.x, e.s.z) < 600) low++; }
  }
  const crashes = (cause.crash ?? 0) + (cause['out of bounds'] ?? 0);
  console.log(`${md.id.padEnd(8)} ${secs} s: ${changes.length} zone changes${changes.length ? ' (' + changes.slice(0, 5).join(', ') + (changes.length > 5 ? ', ...' : '') + ')' : ''}; held at the end ${m.caps.map((c) => c.id + ':' + (c.owner < 0 ? '-' : c.owner ? 'R' : 'B')).join(' ')}; flying low ${(100 * low / Math.max(1, flying)).toFixed(0)}% of the time; ${deaths} losses, ${crashes} to crashes or the map edge; tickets ${m.tickets.join(':')}`);
  if (!changes.length) fail(`${md.id}: no zone changed hands`);
  if (crashes > deaths / 3) fail(`${md.id}: ${crashes} of ${deaths} losses were crashes`);
}
console.log(fails ? `${fails} FAIL` : 'PASS: zones change hands on every map without bots flying into the ground');
