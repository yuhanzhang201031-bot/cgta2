// Air brake check: each jet flies level at 500 m with the throttle closed, from 250 m/s down to 1.3 times its stall
// speed, with the air brake in and out, gear up and gear down. Uses the game's own stepAir and level-flight autopilot.
// Passes when the air brake cuts the time with the gear up to 55% or less, and the jet still holds its height.
// Usage: npx tsx scripts/airbraketest.ts [ids]
import { Vector3 } from 'three';
import { AIRCRAFT } from '../src/shared/vehicles';
import { World } from '../src/shared/world';
import { MAPS } from '../src/shared/maps';
import { airAutopilot, newInput, newState, stepAir, SIM_DT } from '../src/shared/physics';
const ids = process.argv[2] ? process.argv[2].split(',') : undefined;
const world = new World((MAPS as any)[0] ?? Object.values(MAPS)[0]);
(world as any).groundAt = () => 0; (world as any).pointInBuilding = () => false; (world as any).surfAt = () => 0;
const ALT = 500, V0 = 250;
let fail = 0;
const rows: string[] = [];
for (const def of AIRCRAFT.filter((d) => d.cls === 'jet' && (!ids || ids.includes(d.id)))) {
  const stall = def.stall ?? 50;
  const run = (brake: boolean, gear: boolean) => {
    const s = newState(def, 0, ALT, 0, 0); s.gear = gear; s.onGround = false; s.speed = V0; s.vz = V0; s.thr = 0;
    const inp = newInput(); inp.throttle = 0; inp.brake = brake; const ap = { pitch: 0, roll: 0, yaw: 0 };
    let t = 0, dy = 0;
    for (; t < 300 && s.speed > stall * 1.3; t += SIM_DT) {
      const h = Math.atan2(s.vx, s.vz);
      airAutopilot(s, new Vector3(Math.sin(h), Math.max(-0.3, Math.min(0.3, (ALT - s.y) / 400 - s.vy / 200)), Math.cos(h)), ap);
      inp.pitch = ap.pitch; inp.roll = ap.roll; inp.yaw = ap.yaw;
      stepAir(s, inp, def, SIM_DT, world);
      dy = Math.max(dy, Math.abs(s.y - ALT));
      if (s.crashed) break;
    }
    return { t, dy, crashed: s.crashed, brk: !!s.brk };
  };
  const idle = run(false, false), brk = run(true, false), idleG = run(false, true), brkG = run(true, true);
  const ok = brk.t <= idle.t * 0.55 && brk.brk && !brk.crashed && !brkG.crashed && brk.dy < 60 && brkG.dy < 60;
  if (!ok) fail++;
  rows.push(`${def.id.padEnd(8)} gear up: idle ${idle.t.toFixed(1)} s, air brake ${brk.t.toFixed(1)} s (${(brk.t / idle.t * 100).toFixed(0)}%) | gear down: idle ${idleG.t.toFixed(1)} s, air brake ${brkG.t.toFixed(1)} s | height held within ${Math.max(brk.dy, brkG.dy).toFixed(0)} m${ok ? '' : '  FAIL'}`);
}
for (const r of rows) console.log(r);
console.log(fail ? `${fail} FAIL` : `every jet slows from ${V0} m/s to 1.3x stall at ${ALT} m in at most 55% of the idle-only time with the air brake out`);
if (fail) process.exitCode = 1;
