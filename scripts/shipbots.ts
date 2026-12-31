// Bot ships in headless naval capture battles (the default 15-minute length) on every map: ships must not spend long
// stopped (against a coast or the map edge, where they used to stall or even spawn past the edge and never move, or
// dead in the water with an engine knocked out and never repaired), routes through deep water must exist from each
// naval spawn to the sea capture point and be about as long for both fleets, and ships must reach and take the sea
// point (no ship reached it before ships made for it). Whether a ship gets there in 15 minutes depends a lot on how the
// fighting on the way goes, so one seed says little: three seeds run side by side (one process each) and are judged
// together, the sea point reached in at least 4 and taken in at least 2 of the 12 battles. The headless observer joins
// Blue, so Blue fields one ship fewer.
// Usage: npx tsx scripts/shipbots.ts [seconds=900]   (SEED=n runs one seed on its own; SEEDS=a,b,c picks the seeds)
import { Match, TICK_HZ } from '../src/shared/match';
import { MAPS } from '../src/shared/maps';
import { isNaval } from '../src/shared/vehicles';
import { buildWorld } from '../src/shared/world';
import { findShipPath, navPassable } from '../src/shared/nav';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
const secs = Number(process.argv[2] ?? 900);
let fails = 0, taken = 0, reached = 0;
const fail = (msg: string) => { fails++; console.log('FAIL ' + msg); };
if (process.env.SEED === undefined) {
  // parent: one child per seed, then judge the sea point over all battles together
  const seeds = (process.env.SEEDS ?? '1000,2000,3000').split(',').map(Number);
  const runs = await Promise.all(seeds.map((seed) => new Promise<string>((res) => {
    const c = spawn('npx', ['tsx', fileURLToPath(import.meta.url), String(secs)], { env: { ...process.env, SEED: String(seed) } });
    let out = '';
    c.stdout.on('data', (d) => (out += d));
    c.on('close', () => res(out));
  })));
  let n = 0;
  runs.forEach((out, i) => {
    console.log(`seed ${seeds[i]}:`);
    for (const line of out.split('\n')) {
      if (/^FAIL /.test(line)) fail(`seed ${seeds[i]}: ${line.slice(5)}`);
      else if (/^RESULT /.test(line)) { const r = JSON.parse(line.slice(7)); reached += r.reached; taken += r.taken; n += r.maps; }
      else if (/^[a-z]+ +\d+ s:/.test(line)) console.log('  ' + line);
    }
  });
  if (n !== seeds.length * MAPS.length) fail(`only ${n} of ${seeds.length * MAPS.length} battles reported`);
  if (reached < 4) fail(`ships reached the sea point in ${reached} of ${n} battles (want at least 4)`);
  if (taken < 2) fail(`the sea point changed hands in ${taken} of ${n} battles (want at least 2)`);
  console.log(fails ? `${fails} FAIL` : `PASS: ships keep moving, sea routes exist and are fair, sea point reached in ${reached} and taken in ${taken} of ${n} battles`);
  process.exit(0);
}
for (const md of MAPS) {
  const w = buildWorld(md, false);
  const cap = w.captures.find((c) => c.kind === 'sea');
  const routeKm = [0, 0];
  if (cap) w.spawns.forEach((sp, team) => sp.naval.forEach((n, k) => {
    if (!navPassable(w, n.x, n.z, 'ship')) fail(`${md.id}: team ${team} naval spawn ${k} is not in open deep water`);
    const p = findShipPath(w, n.x, n.z, cap.x, cap.z);
    if (!p) { fail(`${md.id}: no route by sea from team ${team} spawn ${k} to ${cap.id}`); return; }
    let x = n.x, z = n.z;
    for (let i = 0; i < p.length; i += 2) { routeKm[team] += Math.hypot(p[i] - x, p[i + 1] - z) / 1000 / sp.naval.length; x = p[i]; z = p[i + 1]; }
  }));
  if (Math.abs(routeKm[0] - routeKm[1]) > 0.3) fail(`${md.id}: sea point ${routeKm[0].toFixed(2)} km from Blue's spawns by sea, ${routeKm[1].toFixed(2)} km from Red's`);
  (globalThis as { __matchSeed?: number }).__matchSeed = Number(process.env.SEED ?? 1000);
  let kills = 0;
  const m = new Match({ name: 't', map: md.id, mode: 'naval', objective: 'capture', isPublic: true, maxPlayers: 8, teamSize: 8, bots: true, difficulty: 'normal', timeLimit: 3600 } as any, (_p, msg: any) => { if (msg.t === 'snap') for (const ev of msg.ev) if (ev.k === 'kill') kills++; });
  m.addPlayer(1, 'Observer');
  const seen = new Map<number, { v: string; team: number; px: number; pz: number; still: number; life: number }>();
  let stopped = 0, total = 0;
  const owners = new Set<number>();
  let arrived = -1;
  for (let i = 0; i < secs * TICK_HZ; i++) {
    m.step(1 / TICK_HZ);
    if (i % TICK_HZ) continue;
    for (const c of m.caps) if (c.kind === 'sea' && c.owner >= 0) owners.add(c.owner);
    for (const e of m.ents.values()) {
      if (!e.alive || e.kind !== 'veh' || !isNaval(e.def.cls)) continue;
      let t = seen.get(e.id);
      if (!t) seen.set(e.id, (t = { v: e.def.id, team: e.team, px: e.s.x, pz: e.s.z, still: 0, life: 0 }));
      const d = Math.hypot(e.s.x - t.px, e.s.z - t.pz);
      t.px = e.s.x; t.pz = e.s.z; t.life++; total++;
      if (d < 2) { t.still++; stopped++; }
      if (arrived < 0 && cap && Math.hypot(e.s.x - cap.x, e.s.z - cap.z) < cap.r) arrived = m.t;
    }
  }
  const stuck = [...seen.values()].filter((t) => t.still > 90 && t.still > t.life / 2);
  const sea = m.caps.find((c) => c.kind === 'sea');
  console.log(`${md.id.padEnd(8)} ${secs} s: ${seen.size} ships, ${kills} kills, stopped ${(100 * stopped / Math.max(1, total)).toFixed(1)}% of ship-seconds; sea point ${sea?.id} ${routeKm.map((v) => v.toFixed(2)).join(' / ')} km by sea from Blue / Red, first ship in at ${arrived < 0 ? 'never' : arrived.toFixed(0) + ' s'}, ${owners.size ? 'taken by ' + [...owners].map((t) => (t ? 'Red' : 'Blue')).join(' and ') : 'never taken'}`);
  for (const t of stuck) fail(`${md.id}: team ${t.team} ${t.v} stopped ${t.still} s of ${t.life} s at (${t.px.toFixed(0)}, ${t.pz.toFixed(0)})`);
  if (stopped / Math.max(1, total) > 0.05) fail(`${md.id}: ships stopped ${(100 * stopped / total).toFixed(1)}% of the time (limit 5%)`);
  if (owners.size) taken++;
  if (arrived >= 0) reached++;
}
// child (one seed): the per-battle lines and failures, then the sea point counts for the parent
console.log('RESULT ' + JSON.stringify({ reached, taken, maps: MAPS.length }));
