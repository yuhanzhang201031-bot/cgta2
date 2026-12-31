// How often AI jets use the air brake: a headless air battle with bots on each map, counting the jet-seconds spent
// with the air brake out and the air kills. Usage: npx tsx scripts/botbrake.ts [seconds]
import { Match, TICK_HZ } from '../src/shared/match';
import { MAPS } from '../src/shared/maps';
import { isAir } from '../src/shared/vehicles';
const secs = Number(process.argv[2] ?? 240);
for (const map of MAPS) {
  let kills = 0, brk = 0, flying = 0;
  const m = new Match({ name: 't', map: map.id, mode: 'air', objective: 'capture', isPublic: true, maxPlayers: 8, teamSize: 8, bots: true, difficulty: 'hard', timeLimit: 900 } as any, (_pid, msg: any) => {
    if (msg.t === 'snap') for (const ev of msg.ev) if (ev.k === 'kill') kills++;
  });
  m.addPlayer(1, 'Tester');
  for (let i = 0; i < secs * TICK_HZ; i++) {
    m.step(1 / TICK_HZ);
    for (const e of m.ents.values()) if (e.alive && isAir(e.def.cls) && !e.s.onGround) { flying++; if (e.s.brk) brk++; }
  }
  console.log(`${map.id.padEnd(8)} ${secs} s: ${(flying / TICK_HZ).toFixed(0)} jet-seconds in the air, air brake out for ${(brk / TICK_HZ).toFixed(1)} s (${(100 * brk / Math.max(1, flying)).toFixed(1)}%), ${kills} kills`);
}
