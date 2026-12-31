// Bot aircraft on the post-stall flight model (match.botFlight 'physics', the default) against the classic model:
// air battles on every map must not crash more jets into the ground or the sea, nor slow the server much; a close
// duel between thrust-vectoring jets must see the bots switch post-stall on to point their noses, and come out of it.
// Usage: npx tsx scripts/flight-bot-check.ts [seconds]
import { Match, TICK_HZ } from '../src/shared/match';
import { MAPS } from '../src/shared/maps';
import { isAir } from '../src/shared/vehicles';
import { forwardOf } from '../src/shared/physics';
import { Vector3 } from 'three';
let fails = 0;
const check = (name: string, ok: boolean, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ' - ' + info : ''}`); if (!ok) fails++; };
const secs = Number(process.argv[2] ?? 180);
type Tally = { crash: number; kills: number; flying: number; pst: number; pstSec: number; ms: number; nan: number; maxA: number };
function battle(map: string, flight: 'physics' | 'classic', seed: number): Tally {
  (globalThis as any).__matchSeed = seed;
  const t: Tally = { crash: 0, kills: 0, flying: 0, pst: 0, pstSec: 0, ms: 0, nan: 0, maxA: 0 };
  const m = new Match({ name: 't', map, mode: 'air', objective: 'capture', isPublic: true, maxPlayers: 8, teamSize: 8, bots: true, difficulty: 'hard', timeLimit: 900 } as any, (_pid, msg: any) => {
    if (msg.t === 'snap') for (const ev of msg.ev) if (ev.k === 'kill') { if (ev.c === 'crash') t.crash++; else t.kills++; }
  });
  m.botFlight = flight;
  m.addPlayer(1, 'Tester');
  const was = new Map<number, boolean>();
  for (let i = 0; i < secs * TICK_HZ; i++) {
    const a = performance.now(); m.step(1 / TICK_HZ); t.ms += performance.now() - a;
    for (const e of m.ents.values()) {
      if (!e.alive || !isAir(e.def.cls) || e.kind !== 'veh') continue;
      if (!isFinite(e.s.x + e.s.y + e.s.z + e.s.q.w)) t.nan++;
      if (!e.s.onGround) t.flying++;
      const on = !!e.flight?.pst;
      if (on && !was.get(e.id)) t.pst++;
      if (on) t.pstSec += 1 / TICK_HZ;
      if (e.flight) t.maxA = Math.max(t.maxA, Math.abs(e.flight.out.alpha) * 57.3);
      was.set(e.id, on);
    }
  }
  t.ms /= secs * TICK_HZ;
  return t;
}
let sum = { physics: { crash: 0, jet: 0, pst: 0, ms: 0 }, classic: { crash: 0, jet: 0, pst: 0, ms: 0 } };
for (const map of MAPS) for (const flight of ['classic', 'physics'] as const) {
  const t = battle(map.id, flight, 7);
  const s = sum[flight]; s.crash += t.crash; s.jet += t.flying / TICK_HZ; s.pst += t.pst; s.ms += t.ms / MAPS.length;
  console.log(`  ${map.id.padEnd(8)} ${flight.padEnd(7)} ${(t.flying / TICK_HZ).toFixed(0)} jet-s, crashes ${t.crash}, shot down ${t.kills}, post-stall ${t.pst} times (${t.pstSec.toFixed(0)} s, peak AoA ${t.maxA.toFixed(0)}°), ${t.ms.toFixed(2)} ms/tick${t.nan ? ', NaN ' + t.nan : ''}`);
  check(`${map.id} ${flight}: no NaN`, t.nan === 0);
}
const rate = (f: 'physics' | 'classic') => 3600 * sum[f].crash / Math.max(1, sum[f].jet);
check('crashes per jet-hour no worse than the classic model (+25%, +2)', rate('physics') <= rate('classic') * 1.25 + 2, `physics ${rate('physics').toFixed(1)}, classic ${rate('classic').toFixed(1)}`);
check('server tick no more than 1.5 ms slower', sum.physics.ms <= sum.classic.ms + 1.5, `physics ${sum.physics.ms.toFixed(2)} ms, classic ${sum.classic.ms.toFixed(2)} ms`);
check('bots use post-stall in air battles', sum.physics.pst > 0, `${sum.physics.pst} times`);
// close duel: two Su-35S bots passing head-on 600 m apart at corner speed, 3000 m up
{
  let pst = 0, peak = 0, crashed = 0, maneuvers = new Set<string>(), points = 0;
  for (let k = 0; k < 6; k++) {
    const m = new Match({ name: 't', map: 'pacific', mode: 'air', objective: 'conquest', isPublic: false, maxPlayers: 2, teamSize: 1, bots: false, difficulty: 'hard', timeLimit: 900 } as any, () => {});
    const pa = m.addPlayer(1, 'A', true), pb = m.addPlayer(2, 'B', true);
    pa.skill = 0.9; pb.skill = 0.9;
    const ids = k % 2 ? ['su35', 'su57'] : ['su35', 'f16c'];
    const a = m.spawnPlayer(pa, ids[0], 0, 'air')!, b = m.spawnPlayer(pb, ids[1], 0, 'air')!;
    for (const [e, sx, hd] of [[a, -300, 0], [b, 300, Math.PI]] as const) {
      e.brain = null; e.wpn.forEach((w) => (w.ammo = 0));
      e.s.x = sx + k * 40; e.s.z = (hd ? 1 : -1) * 900; e.s.y = 3000; e.s.yaw = hd; e.s.pitch = 0; e.s.roll = 0;
      e.s.q.setFromAxisAngle(new Vector3(0, 1, 0), hd); e.s.speed = 150; const f = forwardOf(e.s.q, new Vector3());
      e.s.vx = f.x * 150; e.s.vy = 0; e.s.vz = f.z * 150; e.s.gear = false; e.s.onGround = false;
    }
    const was = new Map<number, boolean>();
    for (let i = 0; i < 60 * TICK_HZ; i++) {
      m.step(1 / TICK_HZ);
      for (const e of [a, b]) {
        if (!e.alive) continue;
        const on = !!e.flight?.pst;
        if (on && !was.get(e.id)) pst++;
        was.set(e.id, on);
        if (e.flight) { peak = Math.max(peak, e.flight.out.alpha * 57.3); for (const ev of e.flight.watch.events) maneuvers.add(ev.name); }
        if (on) {
          // nose on the other aircraft while post-stall
          const o = e === a ? b : a, rel = o.pos().sub(e.pos()).normalize();
          if (rel.dot(forwardOf(e.s.q, new Vector3())) > 0.97) points++;
        }
      }
    }
    for (const e of [a, b]) if (!e.alive) crashed++;
  }
  check('close duel: bots go post-stall and come back out', pst >= 3 && peak > 45 && crashed === 0, `${pst} times, peak AoA ${peak.toFixed(0)}°, nose on target ${(points / TICK_HZ).toFixed(1)} s, lost ${crashed} jets, moves ${[...maneuvers].join(' ') || 'none'}`);
}
console.log(fails ? `${fails} FAIL` : 'all checks passed'); if (fails) process.exitCode = 1;
