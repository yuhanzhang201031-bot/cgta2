// The battle follows the player's aircraft: change era several times in one match, then play a rematch, and check who
// flies, that the laser sites come and go, and that nothing is left over. Usage: npx tsx scripts/duelair/switch.ts
import { Match, TICK_HZ } from '../../src/shared/match';
import { duelInfo } from '../../src/shared/duelair';
let bad = 0; const check = (ok: boolean, s: string) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + s); };
for (const objective of ['tdm', 'capture'] as const) {
  (globalThis as any).__matchSeed = 3; let ends = 0;
  const m = new Match({ name: 't', map: 'pacific', mode: 'air', objective, isPublic: false, maxPlayers: 1, teamSize: 4, bots: true, difficulty: 'normal', timeLimit: 240 }, (_p, msg: any) => { if (msg.t === 'end') ends++; });
  m.localAirframes = true; m.addPlayer(1, 'P'); const p = m.players.get(1)!, run = (s: number) => { for (let i = 0; i < s * TICK_HZ; i++) m.step(1 / TICK_HZ); };
  const sites0 = [...m.ents.values()].filter(e => e.kind === 'site').length;
  const go = (vid: string, theatre: string) => {
    if (p.ent) m.kill(p.ent, -1, 'self'); let e = null; for (let i = 0; i < 40 && !(e = m.canSpawn(p) ? m.spawnPlayer(p, vid, 0, 'air') : null); i++) run(.5);
    check(!!e, `${objective} ${vid} takes off`); run(12);
    const flying = [...m.ents.values()].filter(x => x.alive && x.kind === 'veh'), wrong = flying.filter(x => (duelInfo(x.def.id)?.theatre ?? 'modern') !== theatre);
    const mixed = theatre === 'modern' ? [] : flying.filter(x => (duelInfo(x.def.id)!.side === duelInfo(vid)!.side) !== (x.team === p.team));
    const sites = [...m.ents.values()].filter(x => x.kind === 'site').length;
    check(flying.length >= 6 && !wrong.length && !mixed.length, `${objective} ${vid}: ${flying.length} aircraft, all ${theatre}, sides kept (${[...new Set(flying.map(x => x.def.id))].join(' ')})`);
    check(sites === (theatre === 'modern' ? sites0 : 0), `${objective} ${vid}: ${sites} laser sites`);
  };
  go('spitfire', 'britain'); go('f22', 'modern'); go('a6m5', 'pacific'); go('he111', 'britain'); go('b52h', 'modern'); go('bf109', 'britain');
  for (let i = 0; i < 600 && !ends; i++) run(1); check(ends === 1, `${objective} match ended`);
  const t = m.tick; for (let i = 0; i < 60 && m.t > 5; i++) run(1); check(m.t <= 6, `${objective} rematch began (t ${m.t.toFixed(1)}, tick ${t} -> ${m.tick})`);
  go('hurricane', 'britain'); run(30); check(m.players.size === 8, `${objective} ${m.players.size} pilots`);
}
console.log(bad ? bad + ' PROBLEMS' : 'all ok'); process.exit(bad ? 1 : 0);
