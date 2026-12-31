// Bot battles on the 200 km map, run the way the game server runs them: nothing leaves the numbers, both sides reach
// the fight, and a step stays inside the server's time slice.
// Usage: MAPS_DIR=/path/to/maps npx tsx scripts/big/matchcheck.ts [mode=combined] [seconds=120] [objective=capture]
import { openWorld, def } from './open';
import { storeOf } from '../../src/shared/big/bigworld';
import { Match, TICK_HZ } from '../../src/shared/match';
import { isAir, isGround } from '../../src/shared/vehicles';
const mode = (process.argv[2] ?? 'combined') as any, secs = Number(process.argv[3] ?? 120), objective = (process.argv[4] ?? 'capture') as any;
const t00 = performance.now(); openWorld(); const open = performance.now() - t00;
const counts: Record<string, number> = {};
const m = new Match({ name: 't', map: def.id, mode, objective, isPublic: true, maxPlayers: 8, teamSize: 8, bots: true, difficulty: 'normal', timeLimit: 900 }, (_p, msg) => { if (msg.t === 'snap') for (const ev of msg.ev) counts[ev.k] = (counts[ev.k] ?? 0) + 1; });
m.addPlayer(1, 'Tester');
const ms: number[] = [], first = new Map<number, [number, number]>(); let bad = 0, sunk = 0, far = 0, wet = 0, checks = 0;
for (let i = 0; i < secs * TICK_HZ; i++) {
  const a = performance.now(); m.step(1 / TICK_HZ); ms.push(performance.now() - a);
  if (i % 30) continue;
  for (const e of m.ents.values()) {
    if (!e.alive || e.kind !== 'veh') continue; checks++;
    if (!first.has(e.id)) first.set(e.id, [e.s.x, e.s.z]);
    const f = first.get(e.id)!; far = Math.max(far, Math.hypot(e.s.x - f[0], e.s.z - f[1]));
    if (!isFinite(e.s.x + e.s.y + e.s.z)) bad++;
    const g = m.w.heightAt(e.s.x, e.s.z);
    if (isGround(e.def.cls)) { if (e.s.y < g - 1.5) sunk++; if (g < -2) wet++; }
    if (isAir(e.def.cls) && e.s.y < g - 3) sunk++;
  }
}
ms.sort((a, b) => a - b);
const own = m.caps.map((c) => c.id + ':' + c.owner).join(' '), s = storeOf(def.tiles!)!;
console.log(`${mode}/${objective} ${secs}s: open ${open.toFixed(0)} ms, step median ${ms[ms.length >> 1].toFixed(2)} ms, 99% ${ms[Math.floor(ms.length * .99)].toFixed(2)}, worst ${ms[ms.length - 1].toFixed(1)}; not finite ${bad}, below ground ${sunk}/${checks}, tanks in deep water ${wet}; farthest from start ${far.toFixed(0)} m; tiles read ${s.stats.loaded}, dropped ${s.stats.dropped}, memory ${(process.memoryUsage().rss / 1e6).toFixed(0)} MB`);
console.log('  captures', own, 'tickets', m.tickets.map((v) => Math.round(v)).join('/'), 'events', JSON.stringify(counts));
process.exit(bad || sunk ? 1 : 0);
