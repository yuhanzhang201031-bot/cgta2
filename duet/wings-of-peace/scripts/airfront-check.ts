// Whole period air battles on the simulation alone: only that battle's aircraft fly, each on its own side; aircraft
// are shot down and come back; the battle ends by its own rules; other battles and every online room keep out of it.
import { strict as A } from 'node:assert';
import { Room, sanitizeOpts } from '../src/shared/room';
import { AIR_FRONTS, airFrontIds, airFrontMap, airNation, isFrontMap, isRaider, type AirFront } from '../src/shared/airfront';
import { MAPS } from '../src/shared/maps';
import { frontRoster } from '../src/shared/fronts';
import { VID_LIST } from '../src/shared/match';
import { VEHICLES } from '../src/shared/vehicles';

const base = { name: 'f', map: 'pacific', mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 1, teamSize: 8, bots: true, difficulty: 'normal', timeLimit: 900 };
// ---- the options
function options() {
A.equal(new Set(VID_LIST).size, VID_LIST.length);
A(!MAPS.some((m) => isFrontMap(m.id)));
for (const f of Object.keys(AIR_FRONTS) as AirFront[]) {
  for (const id of airFrontIds({ front: f })) { A(VEHICLES[id], id); A(VID_LIST.includes(id), id); }
  // an online room never runs a front, its map or its aircraft
  const online = new Room('ABCDE', sanitizeOpts({ ...base, front: f, frontSide: 1 }));
  A.equal(online.opts.front, undefined); A(!isFrontMap(online.opts.map));
  A.equal(sanitizeOpts({ ...base, map: airFrontMap(f, 0) }).map, 'pacific');
  online.join(1, 'me', 'x', () => {}); const p = online.match.players.get(1)!;
  for (const id of airFrontIds({ front: f })) A(!online.match.spawnPlayer(p, id, 0, 'air'), 'online room let in ' + id);
}
}
options();
// ---- the battles
// all four, or one of them with `airfront-check.ts britain 1` (each takes under a minute; run them side by side)
const minutes = 16, [only, army] = process.argv.slice(2);
for (const front of Object.keys(AIR_FRONTS) as AirFront[]) for (const side of [0, 1] as const) {
  if ((only && only !== front) || (army && Number(army) !== side)) continue;
  (globalThis as { __matchSeed?: number }).__matchSeed = 11 + side;
  let end: { winner: number; rc?: string; reason?: string } | null = null;
  const r = new Room('LOCAL', sanitizeOpts({ ...base, front, frontSide: side })), m = r.match; m.localAirframes = true;
  A.equal(m.opts.map, airFrontMap(front, side)); A.equal(m.opts.mode, 'air');
  r.join(1, 'me', 'local', (msg) => { if (msg.t === 'end') end = msg; });
  const me = m.players.get(1)!, mine = airFrontIds(m.opts, 0), theirs = airFrontIds(m.opts, 1); A.equal(me.team, 0);
  A(!m.spawnPlayer(me, 'f16c', 0, 'air')); A(!m.spawnPlayer(me, theirs[0]!, 0, 'air'));
  A.deepEqual(frontRoster(m.opts, 0).map((v) => v.id), mine);
  A(m.spawnPlayer(me, mine[0]!, 0, 'air'));
  const seen = new Set<string>(); let t0 = performance.now(), worst = 0, raids = 0, most = 0, spawns = 0; const had = new Set<number>();
  while (!end && m.t < minutes * 60) {
    const a = performance.now(); m.step(1 / 40); worst = Math.max(worst, performance.now() - a);
    if (m.tick % 20) continue;
    let out = 0;
    for (const e of m.ents.values()) {
      if (e.kind !== 'veh') { A.fail('only aircraft here, found ' + e.def.id); }
      A((e.team === 0 ? mine : theirs).includes(e.def.id), e.def.id + ' on team ' + e.team);
      A(Number.isFinite(e.s.x + e.s.y + e.s.z + e.s.speed)); seen.add(e.def.id);
      if (!had.has(e.id)) { had.add(e.id); spawns++; if (isRaider(e.def.id)) raids++; }
      if (e.alive && isRaider(e.def.id)) out++;
    }
    most = Math.max(most, out);
  }
  const by = [0, 1].map((t) => [...m.players.values()].filter((p) => p.team === t).reduce((s, p) => s + p.kills, 0));
  const crash = [...m.players.values()].reduce((s, p) => s + p.deaths, 0) - by[0]! - by[1]!;
  console.log(`${front} team0=${airNation(m.opts, 0)}: ${(m.t / 60).toFixed(1)} min, winner ${end ? (end as { winner: number }).winner : 'none'} ${end ? (end as { rc?: string }).rc ?? '' : ''}, tickets ${m.tickets.map(Math.round).join('/')}, airfield hits ${m.afHits.join('/')}, kills ${by.join('/')}, other losses ${crash}, sorties ${spawns} (bombers ${raids}, at once ${most}), types ${seen.size}/8, step worst ${worst.toFixed(1)} ms, ${(((performance.now() - t0) / 1000)).toFixed(0)} s`);
  A(end, 'the battle must end'); A(seen.size >= 7); A(by[0]! + by[1]! > 5);
}
console.log('Air fronts OK');
