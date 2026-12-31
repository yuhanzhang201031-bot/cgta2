// Where each team's ground bots are over a headless ground battle: distance driven, distance from spawn, stuck time.
// Usage: npx tsx dev/stuckprobe.ts <map> [seconds=300] [seed=1000]
import { Match, TICK_HZ } from '../src/shared/match';
import { isGround } from '../src/shared/vehicles';
const map = process.argv[2] ?? 'metro', secs = Number(process.argv[3] ?? 300);
(globalThis as any).__matchSeed = Number(process.argv[4] ?? 1000);
const m = new Match({ name: 't', map, mode: 'ground', objective: 'capture', isPublic: true, maxPlayers: 8, teamSize: 8, bots: true, difficulty: 'normal', timeLimit: 3600 } as any, () => {});
m.addPlayer(1, 'Observer');
const track = new Map<number, { team: number; v: string; x0: number; z0: number; px: number; pz: number; dist: number; slow: number; life: number }>();
for (let i = 0; i < secs * TICK_HZ; i++) {
  m.step(1 / TICK_HZ);
  if (i % TICK_HZ) continue;
  for (const e of m.ents.values()) {
    if (!e.alive || e.kind !== 'veh' || !e.brain || !isGround(e.def.cls)) continue;
    let t = track.get(e.id);
    if (!t) track.set(e.id, (t = { team: e.team, v: e.def.id, x0: e.s.x, z0: e.s.z, px: e.s.x, pz: e.s.z, dist: 0, slow: 0, life: 0 }));
    const d = Math.hypot(e.s.x - t.px, e.s.z - t.pz); t.dist += d; t.px = e.s.x; t.pz = e.s.z; t.life++;
    if (d < 0.5) t.slow++;
  }
}
for (const [id, t] of [...track].sort((a, b) => a[1].team - b[1].team)) console.log(`team ${t.team} #${id} ${t.v.padEnd(9)} alive ${t.life}s drove ${t.dist.toFixed(0)} m, ends ${Math.hypot(t.px - t.x0, t.pz - t.z0).toFixed(0)} m from spawn at (${t.px.toFixed(0)}, ${t.pz.toFixed(0)}), still ${t.slow}s`);
console.log('caps', m.caps.map((c) => `${c.id}:${c.owner}`).join(' '), 'tickets', m.tickets.join(':'));
