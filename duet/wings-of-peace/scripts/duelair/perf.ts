// Flight numbers of the offline-only aircraft, measured on the same flight model the battle uses:
// level top speed (sea level), 0 to top time, climb, best sustained and instantaneous turn, roll, full-power dive.
// Usage: npx tsx scripts/duelair/perf.ts
import { DUEL_AIR, duelInfo } from '../../src/shared/duelair';
import { VEHICLES } from '../../src/shared/vehicles';
import { atmosphere, newInput, newState, machAt, forwardOf } from '../../src/shared/physics';
import { PhysicsFlight, gameAeroFor } from '../../src/shared/flight/v165';
import { Vector3 } from 'three';
const world: any = { groundAt: () => -9999, surfAt: () => 0, pointInBuilding: () => false, heightAt: () => -9999 };
const start = (id: string, y: number, v: number, pitch = 0) => {
  const def = VEHICLES[id]!, s = newState(def, 0, y, 0, 0); s.gear = false; s.speed = v; s.thr = 1;
  s.q.setFromAxisAngle(new Vector3(1, 0, 0), -pitch); return { def, s, pf: new PhysicsFlight(def, 'half'), inp: newInput() };
};
const DT = 1 / 40;
let bad = 0;
for (const id of [...DUEL_AIR.map(d => d.id), 'f16c', 'f35a']) {
  const def = VEHICLES[id]!, prop = duelInfo(id)?.prop;
  // steady flight from the same thrust and drag the flight model integrates: excess power, climb and held turn
  const ga = gameAeroFor(def), st = def.stall ?? 50, drag = (v: number, h: number, n: number) => { const { a, sigma } = atmosphere(h); return ga.parasite(sigma, v, v / a) + ga.inducedK * n * n / (sigma * v * v); };
  const thr = (v: number, h: number, ab: boolean) => { const { a, sigma } = atmosphere(h); return ga.thrust(1, ab, sigma, v / a); };
  const top = (h: number, ab: boolean) => { let v = st * 1.5; while (thr(v, h, ab) > drag(v, h, 1) && v < 900) v += .25; return v; };
  let climb = 0, best = 0, vb = 0, corner = 0;
  for (let v = st * 1.2; v < def.maxSpeed * 1.4; v += 1) {
    climb = Math.max(climb, (thr(v, 500, true) - drag(v, 500, 1)) * v / 9.81);
    const { sigma, a } = atmosphere(1000), ex = thr(v, 1000, true) - ga.parasite(sigma, v, v / a), nd = Math.sqrt(Math.max(0, ex * sigma * v * v / ga.inducedK)), nl = Math.min(def.gmax ?? 8, sigma * (v / st) ** 2);
    const w = (n: number) => 9.81 * Math.sqrt(Math.max(0, n * n - 1)) / v * 57.3;
    if (w(Math.min(nd, nl)) > best) { best = w(Math.min(nd, nl)); vb = v; } corner = Math.max(corner, w(nl));
  }
  const lo = { v: top(0, false) }, hi = { v: top(4000, true) };
  // and one flown check: two minutes level at full power must settle at the computed speed
  const r0 = start(id, 1000, def.maxSpeed * .8); r0.inp.throttle = 1; let flown = 0;
  for (let i = 0; i < 150 / DT; i++) { const f = forwardOf(r0.s.q, new Vector3()).y; r0.inp.pitch = Math.max(-.3, Math.min(.3, ((1000 - r0.s.y) * .0008 - r0.s.vy / r0.s.speed) * 1.2)); void f; r0.pf.step(r0.s, r0.inp, DT, world); flown = r0.s.speed; }
  // roll
  let roll = 0; { const r = start(id, 2000, def.maxSpeed * .8); r.inp.throttle = 1; for (let i = 0; i < 2 / DT; i++) { r.inp.roll = 1; r.pf.step(r.s, r.inp, DT, world); } roll = r.pf.body.w.x * 57.3; }
  // dive from 5800 m, straight down at full power with boost
  let vd = 0, md = 0; { const r = start(id, 5800, def.maxSpeed, -1.4); r.inp.throttle = 1; r.inp.ab = true; while (r.s.y > 100 && !r.s.crashed) { r.inp.pitch = 0; r.pf.step(r.s, r.inp, DT, world); vd = Math.max(vd, r.s.speed); md = Math.max(md, machAt(r.s.speed, r.s.y)); } }
  const flag = prop && md >= 1 ? ' SUPERSONIC' : ''; if (flag) bad++;
  console.log(`${id.padEnd(10)} SL ${(lo.v * 3.6).toFixed(0).padStart(5)} km/h  4km+boost ${(hi.v * 3.6).toFixed(0).padStart(5)} flown ${(flown * 3.6).toFixed(0)} vs ${(top(1000, false) * 3.6).toFixed(0)} (h ${r0.s.y.toFixed(0)})  climb ${climb.toFixed(1).padStart(6)} m/s  turn ${best.toFixed(1).padStart(5)} held @${(vb * 3.6).toFixed(0)}, ${corner.toFixed(0)} peak deg/s  roll ${roll.toFixed(0).padStart(4)} deg/s  dive ${(vd * 3.6).toFixed(0)} km/h M${md.toFixed(2)}  hp ${def.hp}${flag}`);
}
if (bad) { console.log('FAIL', bad); process.exit(1); }
