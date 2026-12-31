// Energy check: each jet is brought to its full-afterburner level speed at 4 km, then (a) chases a target 90 degrees
// to the side, a sustained hard turn, and (b) holds a 30 degree climb, both still in afterburner. Reports the
// speed and Mach lost in 10 s. Usage: npx tsx scripts/energytest.ts [ids]
import { Vector3 } from 'three';
import { AIRCRAFT } from '../src/shared/vehicles';
import { World } from '../src/shared/world';
import { MAPS } from '../src/shared/maps';
import { airAutopilot, atmosphere, newInput, newState, stepAir, SIM_DT } from '../src/shared/physics';
const ids = process.argv[2] ? process.argv[2].split(',') : undefined;
const world = new World((MAPS as any)[0] ?? Object.values(MAPS)[0]);
(world as any).groundAt = () => 0; (world as any).pointInBuilding = () => false; (world as any).surfAt = () => 0;
let fail = 0;
for (const def of AIRCRAFT.filter((d) => d.cls === 'jet' && (!ids || ids.includes(d.id)))) {
  const run = (mode: 'turn' | 'climb') => {
    const alt = 4000, s = newState(def, 0, alt, 0, 0); s.gear = false; s.onGround = false; s.speed = 0.9 * atmosphere(alt).a; s.thr = 1;
    const inp = newInput(); inp.throttle = 1; inp.ab = true; const ap = { pitch: 0, roll: 0, yaw: 0 };
    let t = 0, v0 = 0, M0 = 0, h0 = 0;
    for (; t < 130; t += SIM_DT) {
      let dir: Vector3;
      if (t < 120) dir = new Vector3(0, Math.max(-0.3, Math.min(0.3, (alt - s.y) / 400 - s.vy / 200)), 1);
      else {
        if (!v0) { v0 = s.speed; M0 = s.mach ?? 0; h0 = Math.atan2(s.vx, s.vz); }
        const h = Math.atan2(s.vx, s.vz);
        dir = mode === 'turn' ? new Vector3(Math.sin(h + Math.PI / 2), Math.max(-0.2, Math.min(0.2, (alt - s.y) / 400 - s.vy / 200)), Math.cos(h + Math.PI / 2)) : new Vector3(Math.sin(h) * 0.866, 0.5, Math.cos(h) * 0.866);
      }
      airAutopilot(s, dir, ap); inp.pitch = ap.pitch; inp.roll = ap.roll; inp.yaw = ap.yaw;
      stepAir(s, inp, def, SIM_DT, world);
    }
    let dh = Math.atan2(s.vx, s.vz) - h0; dh = Math.abs(Math.atan2(Math.sin(dh), Math.cos(dh)));
    return { v0, M0, v1: s.speed, M1: s.mach ?? 0, y: s.y, deg: (dh * 180) / Math.PI };
  };
  const tr = run('turn'), cl = run('climb');
  const ok = tr.v1 < tr.v0 * ((def.gmax ?? 9) < 6 ? 0.95 : 0.92) && cl.v1 < cl.v0 * 0.97;
  if (!ok) fail++;
  console.log(`${def.id.padEnd(7)} level M${tr.M0.toFixed(2)} | 10 s hard turn -> M${tr.M1.toFixed(2)} (${(100 * (1 - tr.v1 / tr.v0)).toFixed(0)}% speed lost, turned ${tr.deg.toFixed(0)} deg) | 10 s 30deg climb -> M${cl.M1.toFixed(2)} (${(100 * (1 - cl.v1 / cl.v0)).toFixed(0)}% lost, +${(cl.y - 4000).toFixed(0)} m)${ok ? '' : '  FAIL'}`);
}
console.log(fail ? `${fail} FAIL` : 'every jet loses over 8% of its speed (5% for the MiG-31, limited to 5 g) in 10 s of hard turning and over 3% in a 30 degree climb, even in afterburner');
if (fail) process.exitCode = 1;
