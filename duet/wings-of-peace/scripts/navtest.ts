// Bot ground navigation. (1) From every ground spawn slot to every land capture point on every map a route exists,
// and each leg of it stays on passable cells; the route from the first slot is also found within the default search
// budget. (2) In a headless ground battle on each map, every team's bot tanks get well away from their spawn (they
// used to wedge against town buildings near it). Reports search times.
// Usage: npx tsx scripts/navtest.ts [battle seconds=240]
import { buildWorld } from '../src/shared/world';
import { MAPS } from '../src/shared/maps';
import { Match, TICK_HZ } from '../src/shared/match';
import { isGround } from '../src/shared/vehicles';
import { findGroundPath, navPassable, navStats } from '../src/shared/nav';
const secs = Number(process.argv[2] ?? 240);
let fails = 0;
const fail = (msg: string) => { fails++; console.log('FAIL ' + msg); };
for (const md of MAPS) {
  const w = buildWorld(md, false);
  const caps = w.captures.filter((c) => c.kind === 'land');
  let n = 0, worst = 0, total = 0, len = 0, straight = 0;
  w.spawns.forEach((sp, team) => sp.ground.forEach((g, slot) => {
    for (const c of caps) {
      const t0 = performance.now();
      const p = findGroundPath(w, g.x, g.z, c.x, c.z, slot === 0 ? undefined : 400000);
      const ms = performance.now() - t0;
      n++; worst = Math.max(worst, ms); total += ms;
      if (!p) { fail(`${md.id}: no route from team ${team} spawn slot ${slot} to ${c.id}${slot === 0 ? ' within the default budget' : ''}`); continue; }
      let x = g.x, z = g.z;
      for (let i = 0; i < p.length; i += 2) {
        const d = Math.hypot(p[i] - x, p[i + 1] - z), k = Math.ceil(d / 4);
        for (let j = 1; j <= k; j++) if (!navPassable(w, x + (p[i] - x) * j / k, z + (p[i + 1] - z) * j / k)) { fail(`${md.id}: route ${team}.${slot} -> ${c.id} crosses a blocked cell near (${p[i].toFixed(0)}, ${p[i + 1].toFixed(0)})`); break; }
        len += d; x = p[i]; z = p[i + 1];
      }
      straight += Math.hypot(c.x - g.x, c.z - g.z);
    }
  }));
  console.log(`${md.id.padEnd(8)} ${n} routes spawn -> capture point: mean ${(total / n).toFixed(1)} ms, worst ${worst.toFixed(1)} ms, ${(100 * len / straight - 100).toFixed(0)}% longer than a straight line`);
}
for (const md of MAPS) {
  (globalThis as { __matchSeed?: number }).__matchSeed = 1000;
  Object.assign(navStats, { searches: 0, expanded: 0, failed: 0, ms: 0, worstMs: 0 });
  const m = new Match({ name: 't', map: md.id, mode: 'ground', objective: 'capture', isPublic: true, maxPlayers: 8, teamSize: 8, bots: true, difficulty: 'normal', timeLimit: 3600 } as any, () => {});
  m.addPlayer(1, 'Observer');
  const far = new Map<number, { team: number; x0: number; z0: number; max: number; life: number }>();
  for (let i = 0; i < secs * TICK_HZ; i++) {
    m.step(1 / TICK_HZ);
    if (i % TICK_HZ) continue;
    for (const e of m.ents.values()) {
      if (!e.alive || e.kind !== 'veh' || !e.brain || !isGround(e.def.cls) || e.def.cls === 'laser') continue;
      let t = far.get(e.id);
      if (!t) far.set(e.id, (t = { team: e.team, x0: e.s.x, z0: e.s.z, max: 0, life: 0 }));
      t.max = Math.max(t.max, Math.hypot(e.s.x - t.x0, e.s.z - t.z0)); t.life++;
    }
  }
  const med = [0, 1].map((team) => {
    const v = [...far.values()].filter((t) => t.team === team && t.life >= 120).map((t) => t.max).sort((a, b) => a - b);
    return v.length ? v[Math.floor(v.length / 2)] : 0;
  });
  console.log(`${md.id.padEnd(8)} ${secs} s battle: bots that lived 2 min got a median ${med.map((v) => v.toFixed(0)).join(' / ')} m from spawn (team 0 / 1); ${navStats.searches} route searches, ${navStats.failed} without a route, ${(navStats.ms / secs).toFixed(1)} ms of search per second of play, slowest ${navStats.worstMs.toFixed(1)} ms; captured ${m.caps.filter((c) => c.owner >= 0).length}/${m.caps.length}`);
  med.forEach((v, team) => { if (v < 1000) fail(`${md.id}: team ${team} bots stay near spawn (median ${v.toFixed(0)} m)`); });
}
console.log(fails ? `${fails} FAIL` : 'PASS: routes exist and stay on passable ground; bots leave their spawn on every map');
