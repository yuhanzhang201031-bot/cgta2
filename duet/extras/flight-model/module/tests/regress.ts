// Module regression: run with  node tests/regress.ts   (Node ≥ 22.18, no install)
import { strict as assert } from 'node:assert';
import { cobra, kulbit, herbst, fly } from './pilots.ts';
import { FlightBody } from '../src/body.ts';
import { LOADS } from '../src/profile.ts';
import { gameAero } from './gameaero.ts';
import { Trail, SnapshotInterpolator, FixedStep, catmullRom } from '../src/trajectory.ts';
import { fromEulerYXZ, DEG } from '../src/vec.ts';
for (const id of ['su35', 'su57', 'su30sm', 'f22']) assert(cobra(id, 'half').ok, id + ' cobra');
for (const id of ['f16c', 'fa18e', 'j20', 'f15ex', 'gripen', 'mig31', 'su34', 'b2']) assert(!cobra(id, 'clean').ok, id + ' must not cobra');
for (const id of ['su35', 'su57', 'su30sm']) assert(kulbit(id, 'half').ok, id + ' kulbit');
for (const id of ['f22', 'su27', 'mig29', 'f16c']) assert(!kulbit(id, 'clean').ok, id + ' must not kulbit');
for (const id of ['su35', 'su57']) assert(herbst(id, 'half').ok, id + ' herbst');
assert(cobra('su27', 'clean').ok && !cobra('su27', 'half').ok, 'Su-27: cobra only light');
// no elevator chatter after a cobra: count full-throw reversals in the 4 s after recovery
{
  const b = new FlightBody(gameAero('su35'), LOADS.clean);
  b.reset({ x: 0, y: 1500, z: 0 }, fromEulerYXZ(0, 0, 0), { x: 0, y: 0, z: 112 }, 0.8);
  let flips = 0, last = 0;
  for (let i = 0; i < 60 * 12; i++) {
    const t = i / 60, o = b.step({ pitch: t > 1 && t < 3 ? 1 : 0, roll: 0, yaw: 0, throttle: 0.9, ab: false, pst: true }, 1 / 60);
    if (t > 7) { const s = o.elev > 0.6 ? 1 : o.elev < -0.6 ? -1 : 0; if (s && last && s !== last) flips++; if (s) last = s; }
  }
  assert(flips <= 1, 'elevator chatter after cobra: ' + flips);
}
// trajectory helpers
{
  const tr = new Trail(10, 6);
  for (let i = 0; i < 600; i++) { const a = i / 100; tr.push(i / 60, { x: 100 * Math.sin(a), y: 0, z: 100 * Math.cos(a) }, { x: Math.cos(a), y: 0, z: -Math.sin(a) }); }
  const pts = tr.smooth(3);
  for (const p of pts) assert(Math.abs(Math.hypot(p.p.x, p.p.z) - 100) < 0.6, 'smoothed circle stays on the circle');
  const m = catmullRom({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }, { x: 3, y: 0, z: 0 }, 0.5);
  assert(Math.abs(m.x - 1.5) < 1e-9);
  const fs = new FixedStep(1 / 120); let n = 0; const al = fs.advance(1 / 50, () => n++); assert(n === 2 && al > 0 && al < 1);
  const si = new SnapshotInterpolator(0.1);
  for (let k = 0; k < 10; k++) si.push({ t: k * 0.05, p: { x: k * 5, y: 0, z: 0 }, v: { x: 100, y: 0, z: 0 }, q: { x: 0, y: 0, z: 0, w: 1 } });
  assert(Math.abs(si.sample(0.3)!.pos.x - 20) < 1e-6);
  assert(Math.abs(si.sample(0.65)!.pos.x - (45 + 100 * 0.1)) < 1e-6, 'bounded dead reckoning');
}
console.log('module regression: all passed');
