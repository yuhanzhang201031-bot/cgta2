// Air battles (Team Deathmatch, fixed seed, bots only): bot jets must keep fighting speed and stay out of the reach
// of the enemy base's laser air defence. Reports the median speed, the share of flying time under twice the stall
// speed, and losses by cause. Fails when a map has more than a third of flying time under twice stall speed (bots
// that pulled as hard as they could spent about half; with the energy rule it is 8 to 29% depending on map and seed),
// crashes and flying off the map make up more than a sixth of the losses, or lasers more than a fifth.
// Usage: npx tsx scripts/airfight.ts [seconds=300] [maps]   (SEED=n plays another fixed seed; the default is 1000)
import { Match, TICK_HZ } from '../src/shared/match';
import { MAPS } from '../src/shared/maps';
import { isAir } from '../src/shared/vehicles';
const secs = Number(process.argv[2] ?? 300), only = process.argv[3]?.split(',');
let fails = 0;
const fail = (msg: string) => { fails++; console.log('FAIL ' + msg); };
for (const md of MAPS.filter((d) => !only || only.includes(d.id))) {
  (globalThis as { __matchSeed?: number }).__matchSeed = Number(process.env.SEED ?? 1000);
  const cause: Record<string, number> = {};
  let deaths = 0;
  const m = new Match({ name: 't', map: md.id, mode: 'air', objective: 'tdm', isPublic: true, maxPlayers: 8, teamSize: 8, bots: true, difficulty: 'normal', timeLimit: 3600 } as any, (_p, msg: any) => {
    if (msg.t === 'snap') for (const ev of msg.ev) if (ev.k === 'kill') { deaths++; cause[ev.c] = (cause[ev.c] ?? 0) + 1; }
  });
  m.addPlayer(1, 'Observer');
  const speeds: number[] = [];
  let slow = 0;
  for (let i = 0; i < secs * TICK_HZ; i++) {
    m.step(1 / TICK_HZ);
    if (i % TICK_HZ) continue;
    for (const e of m.ents.values()) {
      if (!e.alive || e.kind !== 'veh' || !isAir(e.def.cls) || e.s.onGround) continue;
      speeds.push(e.s.speed);
      if (e.s.speed < (e.def.stall ?? 50) * 2) slow++;
    }
  }
  speeds.sort((a, b) => a - b);
  const crashes = (cause.crash ?? 0) + (cause['out of bounds'] ?? 0);
  const slowShare = slow / Math.max(1, speeds.length);
  const q = (f: number) => speeds[Math.floor(speeds.length * f)]?.toFixed(0) ?? '-';
  console.log(`${md.id.padEnd(8)} ${secs} s: bot jet speed median ${q(0.5)} m/s (quartiles ${q(0.25)} / ${q(0.75)}); under twice stall speed ${(100 * slowShare).toFixed(0)}% of the time; ${deaths} losses, ${cause.laser ?? 0} to laser air defence, ${crashes} to crashes or the map edge`);
  if (slowShare > 1 / 3) fail(`${md.id}: bot jets under twice stall speed ${(100 * slowShare).toFixed(0)}% of the time`);
  if (crashes > deaths / 6) fail(`${md.id}: ${crashes} of ${deaths} losses were crashes`);
  if ((cause.laser ?? 0) > deaths / 5) fail(`${md.id}: ${cause.laser} of ${deaths} losses were to laser air defence`);
}
console.log(fails ? `${fails} FAIL` : 'PASS: bot jets keep fighting speed without flying into the ground or into laser air defence');
