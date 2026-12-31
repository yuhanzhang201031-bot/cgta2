// AI pilots spawned in four air battles: count stores from outside the aircraft's own side. usage: npx tsx scripts/botorigincheck.ts
import { Match, TICK_HZ } from '../src/shared/match';
import { STORE_BY_ID } from '../src/shared/armory';
import { isAir } from '../src/shared/vehicles';
const SIDE: Record<string, string[]> = { typhoon: ['europe', 'uk', 'usa'], rafale: ['france', 'europe'], gripen: ['sweden', 'europe', 'usa', 'uk'] };
let checked = 0, bad = 0;
for (const map of ['pacific', 'desert', 'alpine', 'metro']) {
  const m = new Match({ name: 't', map, mode: 'air', objective: 'capture', isPublic: true, maxPlayers: 12, teamSize: 8, bots: true, difficulty: 'normal', timeLimit: 900 } as any, () => {});
  m.addPlayer(1, 'Tester');
  const seen = new Set<number>();
  for (let i = 0; i < 300 * TICK_HZ; i++) {
    m.step(1 / TICK_HZ);
    for (const e of m.ents.values()) if (e.kind === 'veh' && isAir(e.def.cls) && !seen.has(e.id)) {
      seen.add(e.id); checked++;
      const ok = SIDE[e.def.id] ?? [e.def.nation];
      for (const w of e.wpn) { const sp = (w.slot as any).missile; if (sp && STORE_BY_ID.has(sp.id) && !ok.includes(sp.nation)) { bad++; if (bad <= 6) console.log('FOREIGN', e.def.id, sp.name); } }
    }
  }
}
console.log(`${checked} aircraft spawns checked, ${bad} foreign stores`);
