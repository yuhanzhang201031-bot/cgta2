// Sustained level flight for every jet with full throttle and afterburner (and military power without it), using the
// same stepAir the browser and server run. An altitude-hold autopilot keeps the jet level; reports the speed, Mach and
// time to Mach 1 at several altitudes. Usage: npx tsx scripts/machtest.ts [ids] [secs]
import { Vector3 } from 'three';
import { AIRCRAFT } from '../src/shared/vehicles';
import { World } from '../src/shared/world';
import { MAPS } from '../src/shared/maps';
import { airAutopilot, atmosphere, levelTopSpeed, newInput, newState, propulsion, stepAir, SIM_DT } from '../src/shared/physics';
const ids = process.argv[2] ? process.argv[2].split(',') : undefined, secs = Number(process.argv[3] ?? 240);
const world = new World((MAPS as any)[0] ?? Object.values(MAPS)[0]);
(world as any).groundAt = () => 0; (world as any).pointInBuilding = () => false; (world as any).surfAt = () => 0;
export function fly(def: any, alt: number, ab: boolean, T = secs, thr = 1) {
  const s = newState(def, 0, alt, 0, 0); s.gear = false; s.onGround = false; s.speed = 0.6 * atmosphere(alt).a; s.thr = thr;
  const inp = newInput(); inp.throttle = thr; inp.ab = ab;
  let tM1 = -1, tTop = -1, top = levelTopSpeed(def, alt, ab), minY = alt, maxY = alt;
  const ap = { pitch: 0, roll: 0, yaw: 0 };
  for (let t = 0; t < T; t += SIM_DT) {
    const dy = Math.max(-0.3, Math.min(0.3, (alt - s.y) / 400 - s.vy / 200));
    airAutopilot(s, new Vector3(0, dy, 1), ap); inp.pitch = ap.pitch; inp.roll = ap.roll; inp.yaw = ap.yaw;
    stepAir(s, inp, def, SIM_DT, world);
    if (tM1 < 0 && (s.mach ?? 0) >= 1) tM1 = t;
    if (tTop < 0 && (s.mach ?? 0) >= (def.mach ?? 9)) tTop = t;
    if (t > 10) { minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y); }
  }
  return { tTop, top, speed: s.speed, mach: s.mach ?? 0, kmh: s.speed * 3.6, tM1, y: s.y, minY, maxY };
}
if (process.argv[1]?.endsWith('machtest.ts')) {
  const jets = AIRCRAFT.filter((d) => d.cls === 'jet' && (!ids || ids.includes(d.id)));
  console.log('jet      listed | T/W wet dry | alt    AB: flown Mach (predicted)  0.6->1.0  ->listed | MIL: Mach');
  let fail = 0;
  for (const d of jets) {
    const pr = propulsion(d);
    for (const alt of [300, 2000, 4000]) {
      const a = fly(d, alt, true), m = fly(d, alt, false), snd = atmosphere(alt).a;
      // supersonic jets must pass Mach 1 at every altitude and reach their listed Mach at the reference altitude
      const ok = a.mach >= 1.05 && (alt !== 4000 || a.mach >= (d.mach ?? 0) - 0.01) && m.mach < a.mach && Math.abs(a.y - alt) < 60;
      if (!ok) fail++;
      console.log(`${d.id.padEnd(7)} M${(d.mach ?? 0).toFixed(2)} | ${pr.wet.toFixed(2)} ${pr.dry.toFixed(2)} | ${String(alt).padStart(4)}  M${a.mach.toFixed(2)} ${a.kmh.toFixed(0).padStart(4)} km/h (M${(a.top / snd).toFixed(2)})  ${a.tM1 < 0 ? '   --' : (a.tM1.toFixed(0) + 's').padStart(5)}  ${a.tTop < 0 ? '  --' : (a.tTop.toFixed(0) + 's').padStart(5)}  | M${m.mach.toFixed(2)}${ok ? '' : '  FAIL'}`);
    }
  }
  console.log(fail ? `${fail} FAIL` : 'all jets pass Mach 1 at every altitude and reach their listed Mach at 4 km');
  if (fail) process.exitCode = 1;
}
