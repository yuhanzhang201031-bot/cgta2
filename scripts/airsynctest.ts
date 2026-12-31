// Multiplayer flight consistency: a client flies a jet with the shared stepAir at full afterburner and sends its
// state to the server every tick, as the browser does. Checks that the server entity (what other players see) keeps
// the client's supersonic speed, Mach and afterburner flag instead of clamping them. Usage: npx tsx scripts/airsynctest.ts
import { Vector3 } from 'three';
import { Match, TICK_HZ } from '../src/shared/match';
import { VEHICLES } from '../src/shared/vehicles';
import { F } from '../src/shared/protocol';
import { airAutopilot, atmosphere, newInput, stepAir } from '../src/shared/physics';
let fails = 0;
const check = (name: string, ok: boolean, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ' - ' + info : ''}`); if (!ok) fails++; };
for (const vid of ['mig31', 'f22', 'su34']) {
  const m = new Match({ name: 't', map: 'pacific', mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 2, teamSize: 1, bots: false, difficulty: 'normal', timeLimit: 900 } as any, () => {});
  const pa = m.addPlayer(1, 'A'); pa.team = 0;
  const e = m.spawnPlayer(pa, vid, 0, 'air' as any)!; e.protectUntil = 0;
  const def = VEHICLES[vid], s: any = JSON.parse(JSON.stringify({ ...e.s, q: undefined })); s.q = e.s.q.clone();
  s.y = 4000; s.gear = false; s.onGround = false; s.thr = 1;
  const inp = newInput(); inp.throttle = 1; inp.ab = true; const ap = { pitch: 0, roll: 0, yaw: 0 };
  const dt = 1 / TICK_HZ;
  let worst = 0;
  for (let i = 0; i < 90 * TICK_HZ; i++) {
    airAutopilot(s, new Vector3(Math.sin(s.yaw), Math.max(-0.3, Math.min(0.3, (4000 - s.y) / 400 - s.vy / 200)), Math.cos(s.yaw)), ap);
    inp.pitch = ap.pitch; inp.roll = ap.roll; inp.yaw = ap.yaw;
    stepAir(s, inp, def, dt, m.w);
    // the map is ~10 km wide: report the server's own horizontal position so the long run stays in bounds
    const fl = (s.gear ? F.gear : 0) | (s.ab ? F.ab : 0);
    m.applyState(pa, { t: 'state', trig: 0, ws: 0, d: [e.s.x, s.y, e.s.z, s.q.x, s.q.y, s.q.z, s.q.w, s.speed, 0, 0, s.ax, s.ay, s.az, s.thr, s.cp, s.cr, s.cy, fl] });
    m.step(dt);
    worst = Math.max(worst, Math.abs(e.s.speed - s.speed));
  }
  const a = atmosphere(e.s.y).a, M = e.s.speed / a;
  check(`${vid}: server keeps the client's speed`, worst < 1, `client ${s.speed.toFixed(0)} m/s M${(s.mach ?? 0).toFixed(2)}, server ${e.s.speed.toFixed(0)} m/s M${M.toFixed(2)}, worst gap ${worst.toFixed(2)} m/s`);
  check(`${vid}: supersonic and afterburner flag on the server`, M > 1.2 && e.s.ab && e.alive);
}
// a missile fired from a jet flying faster than the missile's rated speed keeps its launch speed (it used to be cut
// to the rated speed on the first tick, so the launcher overtook its own missile)
{
  const m = new Match({ name: 't', map: 'pacific', mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 2, teamSize: 1, bots: false, difficulty: 'normal', timeLimit: 900 } as any, () => {});
  const pa = m.addPlayer(1, 'A'); pa.team = 0;
  const e = m.spawnPlayer(pa, 'mig31', 0, 'air' as any)!;
  e.s.y = 4000; e.s.speed = 757;
  const slot: any = VEHICLES.mig31.loadouts!.flatMap((l) => l.weapons).filter((w: any) => w.kind === 'missile' && w.missile.targets === 'air').sort((a: any, b: any) => a.missile.speed - b.missile.speed)[0];
  m.launchMissile(e, slot.missile, -1, false, slot);
  const ms = m.miss[m.miss.length - 1], v0 = ms.speed;
  for (let i = 0; i < TICK_HZ / 2; i++) m.stepMissiles(1 / TICK_HZ);
  check(`missile fired at ${e.s.speed} m/s keeps its launch speed (rated ${slot.missile.speed})`, ms.speed > e.s.speed, `${slot.missile.name}: launched at ${v0.toFixed(0)} m/s, ${ms.speed.toFixed(0)} m/s after 0.5 s`);
}
console.log(fails ? `${fails} FAIL` : 'all checks passed'); if (fails) process.exitCode = 1;
