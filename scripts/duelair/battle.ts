// Whole offline air battles with the offline-only aircraft, run headless on the same Match the page uses.
// The "player" takes the aircraft given and is then flown by the AI pilot, so every aircraft gets flown and fought.
// Usage: npx tsx scripts/duelair/battle.ts [seconds] [map|all] [player aircraft,...|all] [difficulty] [team size]
import { Match, TICK_HZ, VID_LIST } from '../../src/shared/match';
import { MAPS } from '../../src/shared/maps';
import { DUEL_AIR, duelInfo } from '../../src/shared/duelair';
import { VEHICLES } from '../../src/shared/vehicles';
import { machAt } from '../../src/shared/physics';
const secs = Number(process.argv[2] ?? 300), only = process.argv[3] ?? 'pacific', who = process.argv[4] ?? 'spitfire,bf109', diff = process.argv[5] ?? 'normal', size = Number(process.argv[6] ?? 4);
const ids = who === 'all' ? DUEL_AIR.map(d => d.id) : who.split(',');
let fails = 0; const fail = (s: string) => { fails++; console.log('  FAIL ' + s); };
for (const map of MAPS) for (const id of ids) {
  if (only !== 'all' && map.id !== only) continue;
  (globalThis as any).__matchSeed = 11;
  const kills: Record<string, number> = {}, by: Record<string, [number, number]> = {}, flown = new Map<string, number>(), top = new Map<string, number>();
  let hits = 0, gnr = 0, shots = 0, raids = 0, af = 0, nan = 0, ended = '', worst = 0, wrong = 0;
  const m = new Match({ name: 't', map: map.id, mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 1, teamSize: size, bots: true, difficulty: diff as any, timeLimit: Math.min(900, secs - 5) }, (_p, msg: any) => {
    if (msg.t === 'end') ended = `${msg.rc} winner ${msg.winner}`;
  });
  m.localArcadeEvent = (ev: any) => {
    if (ev.k === 'kill') { const c = ev.kn ? 'shot' : ev.c; kills[c] = (kills[c] ?? 0) + 1; (by[ev.vv] ??= [0, 0])[1]++; if (ev.kn) (by[ev.kv] ??= [0, 0])[0]++; if (c !== 'shot') kills[`${ev.vv}:${ev.c}`] = (kills[`${ev.vv}:${ev.c}`] ?? 0) + 1; }
    if (ev.k === 'hit') hits++; if (ev.k === 'gnr') gnr++; if (ev.k === 'raid') raids++; if (ev.k === 'afhit') af++;
  };
  m.localAirframes = true; m.addPlayer(1, 'Tester'); const p = m.players.get(1)!;
  const t0 = performance.now(); let spawns = 0;
  for (let i = 0; i < secs * TICK_HZ && !ended; i++) {
    if (!p.ent && m.canSpawn(p) && m.t > 2) { p.bot = false; const e = m.spawnPlayer(p, id, 0, spawns % 3 === 2 ? 'airfield' : 'air'); if (!e) fail('player could not take off in ' + id); spawns++; p.bot = true; p.respawnAt = 1e9; if (e) e.brain = null; }
    if (!p.ent && p.respawnAt < 1e8) { /* waits */ }
    const a = performance.now(); m.step(1 / TICK_HZ); worst = Math.max(worst, performance.now() - a);
    if (p.deaths && !p.ent && p.respawnAt > 1e8) p.respawnAt = m.t + 5;
    shots = Math.max(shots, m.proj.length);
    if (i % 10 === 0) for (const e of m.ents.values()) if (e.alive && e.kind === 'veh') {
      if (!isFinite(e.s.x + e.s.y + e.s.z + e.s.q.w + e.s.speed)) nan++;
      flown.set(e.def.id, (flown.get(e.def.id) ?? 0) + .25);
      const M = machAt(Math.hypot(e.s.vx, e.s.vy, e.s.vz), e.s.y); top.set(e.def.id, Math.max(top.get(e.def.id) ?? 0, M));
      const inf = duelInfo(e.def.id); if ((inf?.theatre ?? 'modern') !== m.theatre) wrong++;
    }
  }
  const ms = (performance.now() - t0) / Math.max(1, m.tick);
  console.log(`\n${map.id} player ${id} (${m.theatre}) ${m.t.toFixed(0)}s ${ended || 'not ended'} tickets ${m.tickets} | ${ms.toFixed(2)} ms/step worst ${worst.toFixed(0)} | player K${p.kills} D${p.deaths} spawns ${spawns}`);
  console.log('  kills', JSON.stringify(kills), 'hits', hits, 'gunner tracers', gnr, 'raid warnings', raids, 'airfield hits', af);
  console.log('  K/D', Object.entries(by).map(([k, [a, b]]) => `${k} ${a}/${b}`).join(', '));
  console.log('  flown s', [...flown].map(([k, v]) => `${k} ${v.toFixed(0)} (M${top.get(k)!.toFixed(2)})`).join(', '));
  if (nan) fail('bad numbers ' + nan); if (wrong > 40) fail('aircraft of another era in the air ' + wrong);
  for (const [k, M] of top) if (duelInfo(k)?.prop && M >= 1) fail(`${k} went supersonic M${M.toFixed(2)}`);
}
if (VID_LIST.length > 255) console.log('note: VID_LIST', VID_LIST.length);
void VEHICLES; console.log(fails ? `\n${fails} FAILED` : '\nall ok'); process.exit(fails ? 1 : 0);
