// Bot flying checks under the energy model: every jet flown by the AI from an airfield take-off and from an air
// spawn must still be flying 45 s later (no stall after lift-off, no terrain crash), and the strike drone must loiter
// near its 55 m/s design speed instead of stalling or running away to fighter speeds.
// Usage: npx tsx scripts/airbottest.ts [map]
import { Match, TICK_HZ } from '../src/shared/match';
import { AIRCRAFT, DRONE } from '../src/shared/vehicles';
let fails = 0;
const check = (name: string, ok: boolean, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ' - ' + info : ''}`); if (!ok) fails++; };
const map = process.argv[2] ?? 'pacific';
const arena = (mode = 'air') => new Match({ name: 't', map, mode, objective: 'conquest', isPublic: false, maxPlayers: 2, teamSize: 1, bots: false, difficulty: 'normal', timeLimit: 900 } as any, () => {});
for (const at of ['airfield', 'air'] as const) {
  for (const def of AIRCRAFT) {
    const m = arena(), p = m.addPlayer(1, 'Bot', true);
    const e = m.spawnPlayer(p, def.id, 0, at)!; e.brain = null;
    let lifted = -1, minAfter = Infinity, maxAgl = 0, died = '', cause = '', by = '';
    const kill = m.kill.bind(m); m.kill = (v, k, c) => { if (v === e) { cause = c; by = k >= 0 ? m.ents.get(k)?.def.id ?? '?' : ''; } kill(v, k, c); };
    for (let i = 0; i < 45 * TICK_HZ; i++) {
      m.step(1 / TICK_HZ);
      if (!e.alive) { died = `died at ${m.t.toFixed(1)} s, ${e.s.speed.toFixed(0)} m/s, cause ${cause}${by ? ' by ' + by : ''}`; break; }
      if (lifted < 0 && !e.s.onGround) lifted = m.t;
      if (lifted >= 0 && m.t > lifted + 1) minAfter = Math.min(minAfter, e.s.speed);
      maxAgl = Math.max(maxAgl, e.s.y - m.w.heightAt(e.s.x, e.s.z));
    }
    const stall = def.stall ?? 50;
    // being shot down by the enemy team's fixed air defences is combat, not a flying fault
    const shot = !!died && cause !== 'crash' && cause !== 'out of bounds';
    check(`${def.id} from ${at}`, (shot || !died) && (shot || !e.s.onGround) && minAfter > stall * 1.05, died || `lift-off ${lifted.toFixed(1)} s, slowest ${minAfter.toFixed(0)} m/s (stall ${stall}), highest ${maxAgl.toFixed(0)} m AGL, now ${e.s.speed.toFixed(0)} m/s`);
  }
}
{
  const m = arena('combined'), sp = m.w.spawns[0].ground[0];
  const e = m.addEnt(DRONE, 'drone', 0, -1, sp.x, m.w.heightAt(sp.x, sp.z) + 250, sp.z, sp.heading);
  e.s.speed = 50; e.s.gear = false; e.s.thr = 0.9; e.brain = { kind: 'drone' } as any;
  let lo = Infinity, hi = 0, cause = '';
  const kill = m.kill.bind(m); m.kill = (v, k, c) => { if (v === e) cause = c; kill(v, k, c); };
  for (let i = 0; i < 90 * TICK_HZ && e.alive; i++) { m.step(1 / TICK_HZ); if (m.t > 10) { lo = Math.min(lo, e.s.speed); hi = Math.max(hi, e.s.speed); } }
  check('strike drone loiters near its design speed', (e.alive || cause !== 'crash') && lo > (DRONE.stall ?? 22) && hi < DRONE.maxSpeed * 1.15, `alive ${e.alive}${cause ? ' (' + cause + ')' : ''}, speed ${lo.toFixed(0)}-${hi.toFixed(0)} m/s over 80 s (design ${DRONE.maxSpeed})`);
}
console.log(fails ? `${fails} FAIL` : 'all checks passed'); if (fails) process.exitCode = 1;
