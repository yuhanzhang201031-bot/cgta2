/** Post-stall flight model (shared/flight) inside V165: parity with stepAir in ordinary flight, supermanoeuvres in
 * the solo practice clock, take-off / landing hand-over, a random-input fuzz over every practice aircraft and the
 * remote-aircraft interpolation. Node only, no WebGL. Run: npx tsx scripts/flight-model-check.ts */
import { strict as assert } from 'node:assert';
import { Quaternion, Vector3 } from 'three';
import { newInput, newState, stepAir, atmosphere, levelTopSpeed, TOP_MACH_ALT } from '../src/shared/physics';
import { practiceAircraft } from '../src/client/flightRoster';
import { buildPracticeWorld } from '../src/client/practiceFields';
import { FlightPracticeState } from '../src/client/flightPracticeState';
import { PhysicsFlight } from '../src/shared/flight/v165';
import { SnapshotInterpolator, pathRoughness } from '../src/shared/flight/trajectory';
import { capability } from '../src/shared/flight/profile';
import type { Input } from '../src/client/input';
import type { VehicleDef } from '../src/shared/vehicles';

const DEG = Math.PI / 180;
const world = buildPracticeWorld(true, 'isles');
const byId = Object.fromEntries(practiceAircraft.map(d => [d.id, d])) as Record<string, VehicleDef>;
const results: Record<string, unknown> = {};

// ---------------------------------------------------------------- 1. ordinary flight matches stepAir
// Same aircraft, same start, afterburner, neutral stick, high over the sea: speed after 60 s at 4 km and the
// level top speed both models settle to. Physics flies at its trim AoA, so allow a few percent.
const parity: Record<string, { classic: number; physics: number; topModel: number }> = {};
for (const d of practiceAircraft) {
  if (d.mach === undefined) continue;
  const runC = newState(d, 0, TOP_MACH_ALT, 0, 0); runC.onGround = false; runC.gear = false; runC.speed = 200; runC.thr = 1;
  const inp = newInput(); inp.throttle = 1; inp.ab = true;
  for (let i = 0; i < 60 * 60; i++) stepAir(runC, inp, d, 1 / 60, world);
  const runP = newState(d, 0, TOP_MACH_ALT, 0, 0); runP.onGround = false; runP.gear = false; runP.speed = 200; runP.thr = 1;
  const pf = new PhysicsFlight(d, 'half');
  for (let i = 0; i < 60 * 60; i++) pf.step(runP, inp, 1 / 60, world);
  const top = levelTopSpeed(d, TOP_MACH_ALT, true);
  parity[d.id] = { classic: Math.round(runC.speed), physics: Math.round(runP.speed), topModel: Math.round(top) };
  assert(!runC.crashed && !runP.crashed, d.id + ' crashed in level flight');
  assert(Math.abs(runP.speed - runC.speed) / runC.speed < 0.06, `${d.id}: physics ${runP.speed.toFixed(0)} vs classic ${runC.speed.toFixed(0)} m/s after 60 s`);
  assert(Math.abs(runP.y - TOP_MACH_ALT) < 400, `${d.id}: neutral stick should hold the flight path (Δh ${(runP.y - TOP_MACH_ALT).toFixed(0)} m)`);
}
results.parity = parity;
console.log(`Level flight in afterburner: ${Object.keys(parity).length} jets within 6% of stepAir after 60 s, path held.`);

// ---------------------------------------------------------------- 2. practice clock: post-stall moves by type
function mockInput(c: Partial<Input['c']>) {
  const m = { c: { throttleAxis: 0, roll: 0, pitch: 0, yaw: 0, steer: 0, brake: false, ...c }, poll() {}, takeActions: () => [] as string[], consumeLook: () => ({ dx: 0, dy: 0, w: 0 }), releaseAll() {}, cancelPracticeDrag() {} };
  return m as unknown as Input & { c: Input['c'] };
}
function cobraIn(id: string, load: 'clean' | 'full' = 'clean') {
  const input = mockInput({});
  const p = new FlightPracticeState(world, byId[id], input, { physics: true, load });
  p.reset('arcade');
  const s = p.state;
  s.speed = Math.min(125, 2.35 * (byId[id].stall ?? 50)); p.throttle = .8;
  for (let i = 0; i < 90; i++) p.frame(1 / 60);
  assert(p.flowAvailable, id + ' air start should allow post-stall');
  p.toggleFlow(); assert(p.pst, id + ' post-stall on');
  let peak = 0, t = 0;
  input.c.pitch = 1;
  for (; t < 3.5; t += 1 / 60) { p.frame(1 / 60); peak = Math.max(peak, p.physics!.out.alpha); if (t > .6 && p.physics!.body.w.y < .02) break; }
  input.c.pitch = 0;
  let back = -1;
  for (let k = 0; k < 8 * 60; k++) { p.frame(1 / 60); if (back < 0 && Math.abs(p.physics!.out.alpha) < 25 * DEG) back = k / 60; }
  assert(!s.crashed, id + ' crashed');
  return { peak: Math.round(peak / DEG), recover: +back.toFixed(1), seen: p.physics!.watch.events.map(e => e.name), cap: capability(p.physics!.profile) };
}
const cobra: Record<string, ReturnType<typeof cobraIn>> = {};
for (const id of ['su35', 'su57', 'su30sm', 'f22', 'su27', 'mig29', 'f16c', 'fa18e', 'j20', 'f15ex', 'mig31', 'su34']) cobra[id] = cobraIn(id);
cobra['su35 full'] = cobraIn('su35', 'full');
results.cobra = cobra;
for (const id of ['su35', 'su57', 'su30sm', 'f22']) { assert(cobra[id].peak >= 75, `${id} cobra ${cobra[id].peak}°`); assert(cobra[id].seen.includes('cobra'), id + ' cobra not recognised'); }
for (const id of ['f16c', 'fa18e', 'j20', 'f15ex']) assert(cobra[id].peak < 65, `${id} should not reach cobra AoA (${cobra[id].peak}°)`);
for (const id of ['mig31', 'su34']) assert(cobra[id].peak < 25, `${id} heavy should stay near its stall (${cobra[id].peak}°)`);
for (const [id, r] of Object.entries(cobra)) assert(r.recover >= 0 && r.recover < 8, `${id} did not come back under 25° after release`);
console.log('Cobra in solo practice:', Object.entries(cobra).map(([k, v]) => `${k} ${v.peak}°`).join(', '));

// ---------------------------------------------------------------- 3. take-off and landing through the hand-over
{
  const input = mockInput({});
  const p = new FlightPracticeState(world, byId.f16c, input, { physics: true });
  p.reset('runway'); p.throttle = 1;
  let air = -1;
  for (let i = 0; i < 60 * 40 && air < 0; i++) {
    input.c.pitch = p.state.speed > (byId.f16c.stall ?? 50) * 1.05 ? .45 : 0;
    p.frame(1 / 60);
    if (!p.state.onGround && p.state.y - world.groundAt(p.state.x, p.state.z) > 30) air = i / 60;
  }
  assert(air > 0 && !p.state.crashed, 'take-off with the physics model');
  results.takeoff = { seconds: air };
  // approach checkpoint: hold about -2.5 m/s sink with the stick, flare near the ground, land
  p.reset('approach'); p.throttle = .55;
  let landed = false, minVy = 0;
  for (let i = 0; i < 60 * 90 && !landed && !p.state.crashed; i++) {
    const s = p.state, agl = s.y - world.groundAt(s.x, s.z) - 2;
    const want = agl > 4 ? -2.5 : -0.8;
    input.c.pitch = Math.max(-1, Math.min(1, (want - s.vy) * 0.02));
    p.frame(1 / 60);
    minVy = Math.min(minVy, s.vy);
    landed = p.state.onGround && p.landed;
  }
  for (let i = 0; i < 60 * 30; i++) { input.c.pitch = 0; p.throttle = 0; input.c.brake = true; p.frame(1 / 60); }
  assert(landed && !p.state.crashed, 'landing with the physics model');
  assert(p.state.speed < 5, 'stopped on the runway after landing');
  results.landing = { landed, sinkMin: +minVy.toFixed(1), stopped: p.stage };
  console.log(`Take-off after ${air.toFixed(1)} s and a landing through the model hand-over (stage ${p.stage}).`);
}

// ---------------------------------------------------------------- 4. fuzz: every practice aircraft, random sticks
let fuzzSteps = 0;
const rough: Record<string, number> = {};
for (const d of practiceAircraft) {
  const input = mockInput({});
  const p = new FlightPracticeState(world, d, input, { physics: true });
  p.reset('arcade'); p.throttle = .9;
  let seed = d.id.length * 7919;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const pos: Vector3[] = [];
  let contact = false;
  for (let i = 0; i < 60 * 25 && !p.state.crashed; i++) {
    if (i % 40 === 0) { input.c.pitch = rnd(); input.c.roll = rnd() * .7; input.c.yaw = rnd() * .5; if (i === 120) p.toggleFlow(); }
    p.frame(1 / 60);
    const s = p.state;
    assert([s.x, s.y, s.z, s.q.x, s.q.w, s.vx, s.speed].every(Number.isFinite), d.id + ' produced NaN');
    assert(Math.abs(s.q.length() - 1) < 1e-6, d.id + ' quaternion drift');
    // the path is measured in flight only: random sticks can fly a slow aircraft into the sea, and the stop is not a path
    if (s.crashed || s.onGround) contact = true;
    if (i >= 240 && i < 600 && !contact) pos.push(new Vector3(s.x, s.y, s.z));
    fuzzSteps++;
  }
  rough[d.id] = Math.round(pathRoughness(pos, 1 / 60).maxJerk);
}
results.fuzzJerk = rough;
const worst = Math.max(...Object.values(rough));
assert(worst < 4000, 'path jerk spike ' + worst);
console.log(`Fuzz: ${practiceAircraft.length} practice aircraft, ${fuzzSteps} frames, no NaN; worst path jerk ${worst} m/s³.`);

// ---------------------------------------------------------------- 5. remote view of a cobra (20 Hz snapshots)
{
  const d = byId.su35, s = newState(d, 0, 1500, 0, 0); s.onGround = false; s.gear = false; s.speed = 112; s.thr = .8;
  const pf = new PhysicsFlight(d, 'clean'); pf.pst = true;
  const inp = newInput(); inp.throttle = .8;
  const truth: { t: number; p: Vector3; q: Quaternion }[] = [];
  let eH = 0, eN = 0;
  const herm = new SnapshotInterpolator(0.1), nose = new SnapshotInterpolator(0.1);
  for (let i = 0; i < 60 * 8; i++) {
    const t = i / 60; inp.pitch = t > 1 && t < 3 ? 1 : 0;
    pf.step(s, inp, 1 / 60, world);
    truth.push({ t, p: new Vector3(s.x, s.y, s.z), q: s.q.clone() });
    if (i % 3 === 0) {
      herm.push({ t, p: { x: s.x, y: s.y, z: s.z }, v: { x: s.vx, y: s.vy, z: s.vz }, q: s.q.clone() });
      // today's protocol: velocity rebuilt as nose × speed on the receiving side
      const f = new Vector3(0, 0, 1).applyQuaternion(s.q).multiplyScalar(s.speed);
      nose.push({ t, p: { x: s.x, y: s.y, z: s.z }, v: { x: f.x, y: f.y, z: f.z }, q: s.q.clone() });
    }
    // what a remote client draws now (100 ms behind) against where the aircraft really was then
    const past = truth[i - 6];
    if (past && t > 0.5) {
      const a = herm.sample(t), b = nose.sample(t);
      if (a) eH = Math.max(eH, past.p.distanceTo(new Vector3(a.pos.x, a.pos.y, a.pos.z)));
      if (b) eN = Math.max(eN, past.p.distanceTo(new Vector3(b.pos.x, b.pos.y, b.pos.z)));
    }
  }
  results.remote = { hermiteWithVelocity: +eH.toFixed(2), velocityFromNose: +eN.toFixed(2) };
  assert(eH < 0.6, 'remote cobra path error with velocity ' + eH);
  console.log(`Remote cobra at 20 Hz: path error ${eH.toFixed(2)} m with the velocity vector, ${eN.toFixed(1)} m if velocity is rebuilt from the nose.`);
}

if (process.env.FM_JSON) (await import('node:fs')).writeFileSync(process.env.FM_JSON, JSON.stringify(results, null, 1));
console.log('flight-model-check: all passed');
