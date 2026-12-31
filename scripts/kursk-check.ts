// A full offline Kursk battle on the simulation alone: only the eight tanks appear, each on its own side, shots land
// and the online room refuses the option.
import { strict as A } from 'node:assert';
import { Room, sanitizeOpts } from '../src/shared/room';
import { KURSK, isKursk, kurskArmy } from '../src/shared/kursk';
import { VID_LIST } from '../src/shared/match';
const base = { name: 'k', map: 'alpine', mode: 'ground', objective: 'capture', isPublic: false, maxPlayers: 1, teamSize: 8, bots: true, difficulty: 'hard', timeLimit: 900, front: 'kursk' };
A.equal(new Room('ABCDE', sanitizeOpts(base)).opts.front, undefined);
A.equal(sanitizeOpts({ ...base, mode: 'air' }).front, undefined);
A.equal(new Set(VID_LIST).size, VID_LIST.length); for (const v of KURSK) A(VID_LIST.includes(v.id));
for (const side of [0, 1] as const) for (const map of ['alpine', 'desert']) {
  const r = new Room('LOCAL', sanitizeOpts({ ...base, map, frontSide: side })), m = r.match; r.join(1, 'me', 'local', () => {});
  const seen = new Set<string>(), army = new Map(KURSK.map(v => [v.id, v.nation === 'germany' ? 1 : 0])); let kills = 0;
  const me = m.players.get(1)!; A.equal(me.team, 0);
  A.equal(m.spawnPlayer(me, 'm1a2', 0, 'ground'), null);
  A.equal(m.spawnPlayer(me, side ? 'ww2_t34' : 'ww2_tiger', 0, 'ground'), null);
  A(m.spawnPlayer(me, side ? 'ww2_tiger' : 'ww2_t34', 0, 'ground'));
  for (let i = 0; i < 40 * 420; i++) { m.step(1 / 40); if (i % 40 === 0) for (const e of m.ents.values()) { A(isKursk(e.def.id), e.def.id); A.equal(army.get(e.def.id), kurskArmy(m.opts, e.team)); seen.add(e.def.id); A(Number.isFinite(e.s.x)); } }
  for (const p of m.players.values()) kills += p.kills;
  const w = [0, 1].map(t => [...m.players.values()].filter(p => p.team === t).reduce((a, p) => a + p.kills, 0));
  console.log(map, 'home', side, 'types', seen.size, 'kills', kills, 'by team', w.join('/'), 'tickets', m.tickets.map(Math.round).join('/')); A(seen.size >= 6); A(kills > 3);
}
console.log('Kursk OK');
