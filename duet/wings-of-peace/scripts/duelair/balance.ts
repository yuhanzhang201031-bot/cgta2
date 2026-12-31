// Balance: one aircraft type against another, AI against AI, no bombing raids. Usage: npx tsx scripts/duelair/balance.ts a:b,c:d [seeds] [seconds] [team]
import { Match, TICK_HZ } from '../../src/shared/match';
import { duelInfo } from '../../src/shared/duelair';
import { VEHICLES } from '../../src/shared/vehicles';
import { isDuelAir } from '../../src/shared/duelair';
const pairs = (process.argv[2] ?? 'spitfire:bf109').split(','), seeds = Number(process.argv[3] ?? 4), secs = Number(process.argv[4] ?? 420), size = Number(process.argv[5] ?? 4);
for (const pr of pairs) {
  const [A, B] = pr.split(':') as [string, string]; const k = [0, 0]; let crash = 0, air = 0;
  for (let s = 0; s < seeds; s++) {
    (globalThis as any).__matchSeed = 100 + s * 7;
    const m = new Match({ name: 't', map: ['pacific', 'desert', 'alpine', 'metro'][s % 4]!, mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 1, teamSize: size, bots: false, difficulty: 'normal', timeLimit: 3600 } as any, () => {});
    m.localAirframes = true; m.theatre = duelInfo(A)?.theatre ?? 'modern'; m.homeSide = duelInfo(A)?.side ?? 0;
    for (const e of [...m.ents.values()]) m.despawn(e);
    for (let i = 0; i < size * 2; i++) { const p = m.addPlayer(-1 - i, 'b' + i, true); p.team = i % 2; p.respawnAt = i * .3; m.localFleet.set(p.id, p.team ? B : A); }
    m.localArcadeEvent = (e: any) => { if (e.k === 'kill') { if (e.kn) k[e.kt]!++; else { crash++; if (process.env.CRASH) { const v = m.ents.get(e.ve)!; console.log('  crash', m.w.def.id, v.def.id, e.c, 't', m.t.toFixed(0), 'v', Math.hypot(v.s.vx, v.s.vy, v.s.vz).toFixed(0), 'vy', v.s.vy.toFixed(0), 'y', v.s.y.toFixed(0), 'ground', m.w.heightAt(v.s.x, v.s.z).toFixed(0), 'half', (Math.max(Math.abs(v.s.x), Math.abs(v.s.z)) / m.w.half).toFixed(2), 'mods', JSON.stringify(v.mods), 'mode', v.brain?.duel?.mode, 'last dmg', (m.t - v.lastDamageTime).toFixed(0)); } } } };
    for (let i = 0; i < secs * TICK_HZ; i++) {
      m.tickets = [500, 500]; m.strikeNext = [1e9, 1e9]; m.t = Math.min(m.t, 3000);
      m.step(1 / TICK_HZ); if (i % 40 === 0) for (const e of m.ents.values()) if (e.alive) air++;
    }
  }
  console.log(`${A} ${k[0]} : ${k[1]} ${B}   crashes ${crash}  aircraft-seconds per kill ${(air / Math.max(1, k[0]! + k[1]!)).toFixed(0)}`);
}
void VEHICLES; void isDuelAir;
