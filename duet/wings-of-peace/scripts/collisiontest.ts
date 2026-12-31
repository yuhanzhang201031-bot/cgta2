// Focused checks for ground-vehicle terrain contact and collisions (headless, shared simulation code).
// - drives every ground vehicle over slopes on every map and checks that no footprint contact point
//   is ever below the terrain and that the hull never stays inside a building or boulder
// - drives two tanks head-on and side-on into each other with the client-side separation
// - spawns a full team and checks every spawn is clear
// - checks the gun cannot depress into the rear deck
import { buildWorld, World, rockRadius, ROCK_SOLID } from '../src/shared/world';
import { MAPS } from '../src/shared/maps';
import { TANKS, LIGHT, VEHICLES, VehicleDef } from '../src/shared/vehicles';
import { Body, aimTurret, elevLimits, hullCapsule, newInput, newState, separateVehicle, settleGround, stepGround, refitGround } from '../src/shared/physics';
import { RNG } from '../src/shared/noise';
import { Vector3 } from 'three';
import { Match } from '../src/shared/match';

const GROUND = [...TANKS, ...LIGHT];
let fails = 0;
const fail = (m: string) => { fails++; if (fails < 25) console.log('  FAIL', m); };

function contactDepth(s: ReturnType<typeof newState>, def: VehicleDef, w: World) {
  const L = def.hitboxes[0].s[2], W = def.hitboxes[0].s[0];
  let worst = 0;
  for (const [lx, lz] of [[-W * 0.44, L * 0.46], [W * 0.44, L * 0.46], [-W * 0.44, -L * 0.46], [W * 0.44, -L * 0.46], [0, 0]]) {
    const p = new Vector3(lx, 0, lz).applyQuaternion(s.q).add(new Vector3(s.x, s.y, s.z));
    worst = Math.max(worst, w.vehicleGroundAt(p.x, p.z, s.y + 1.5) - p.y);
  }
  return worst;
}
function obstaclePen(s: ReturnType<typeof newState>, def: VehicleDef, w: World) {
  const { half, r } = hullCapsule(def);
  const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
  let worst = 0;
  for (const k of [-1, -0.5, 0, 0.5, 1]) {
    const cx = s.x + fx * half * k, cz = s.z + fz * half * k;
    // hull mid-height: a hull resting on the edge of a roof set into a hillside is on top, not inside
    const p = { x: cx, y: s.y + 1.2, z: cz };
    w.collideCircle(p, r - 0.15); w.collideRocks(p, r - 0.15);
    worst = Math.max(worst, Math.hypot(p.x - cx, p.z - cz));
  }
  return worst;
}

for (const map of MAPS) {
  const w = buildWorld(map, false);
  const rng = new RNG(map.seed);
  let steps = 0, maxSink = 0, maxPen = 0, slopeSteps = 0, rockHits = 0, buildingTests = 0;
  // drive on random land, half the runs aimed at the nearest building or boulder
  for (let run = 0; run < 160; run++) {
    const def = GROUND[run % GROUND.length];
    let x = 0, z = 0;
    for (let k = 0; k < 200; k++) { x = rng.range(-4500, 4500); z = rng.range(-4500, 4500); if (w.heightAt(x, z) > 2) break; }
    let heading = rng.range(0, Math.PI * 2);
    if (run % 2 === 1) {
      // steer at a nearby obstacle
      const R = w.rocks; let best = -1, bd = 1e9;
      for (let i = 0; i < R.length; i += 5) if (R[i + 3] >= ROCK_SOLID) { const d = Math.hypot(R[i] - x, R[i + 2] - z); if (d < bd) { bd = d; best = i; } }
      const b = w.buildings.reduce((a, bb) => { const d = Math.hypot(bb.x - x, bb.z - z); return d < a.d ? { d, b: bb } : a; }, { d: 1e9, b: null as any });
      if (run % 4 === 1 && best >= 0) { x = R[best] - 40; z = R[best + 2] - 40; heading = Math.atan2(R[best] - x, R[best + 2] - z); rockHits++; }
      else if (b.b) { x = b.b.x - 60; z = b.b.z - 60; heading = Math.atan2(b.b.x - x, b.b.z - z); buildingTests++; }
      if (w.heightAt(x, z) < 1) continue;
    }
    const s = newState(def, x, w.groundAt(x, z), z, heading);
    settleGround(s, def, w);
    if (obstaclePen(s, def, w) > 0.05) continue; // started inside something (test placement, not spawn)
    const inp = newInput();
    let reported = false;
    const f1 = (m: string) => { if (!reported) { reported = true; fail(m); } };
    for (let i = 0; i < 40 * 25; i++) {
      inp.throttle = 1; inp.steer = Math.sin(i * 0.01 + run) * 0.6;
      inp.ax = s.x + Math.sin(s.yaw) * 500; inp.az = s.z + Math.cos(s.yaw) * 500; inp.ay = s.y;
      s.ax = inp.ax; s.ay = inp.ay; s.az = inp.az;
      stepGround(s, inp, def, 1 / 40, w);
      steps++;
      if (!isFinite(s.x + s.y + s.z)) { fail(`${map.id} ${def.id} NaN`); break; }
      const sink = contactDepth(s, def, w);
      if (Math.abs(s.pitch) > 0.15 || Math.abs(s.roll) > 0.15) slopeSteps++;
      maxSink = Math.max(maxSink, sink);
      if (sink > 0.08) f1(`${map.id} ${def.id} sank ${sink.toFixed(2)} m at ${s.x.toFixed(0)},${s.z.toFixed(0)} pitch ${s.pitch.toFixed(2)}`);
      const pen = obstaclePen(s, def, w);
      maxPen = Math.max(maxPen, pen);
      if (pen > 0.25) f1(`${map.id} ${def.id} inside obstacle by ${pen.toFixed(2)} m at ${s.x.toFixed(0)},${s.z.toFixed(0)}`);
    }
  }
  console.log(`${map.id}: ${steps} steps (${slopeSteps} on slopes >8.5deg), driven at ${rockHits} boulders / ${buildingTests} buildings; worst sink ${maxSink.toFixed(3)} m, worst obstacle overlap ${maxPen.toFixed(3)} m`);
}

// vehicle vs vehicle
{
  const w = buildWorld(MAPS[0], false);
  const A = VEHICLES.m1a2, B = VEHICLES.t90m;
  let x0 = 0, z0 = 0;
  const rng = new RNG(3);
  for (let k = 0; k < 500; k++) { x0 = rng.range(-3000, 3000); z0 = rng.range(-3000, 3000); if (w.heightAt(x0, z0) > 3 && w.circleClear(x0, w.heightAt(x0, z0), z0, 40)) break; }
  for (const [name, ang] of [['head-on', Math.PI], ['side-on', Math.PI / 2], ['rear', 0]] as const) {
    const a = newState(A, x0, 0, z0 - 20, 0), b = newState(B, x0 + (name === 'side-on' ? -20 : 0), 0, z0 + (name === 'side-on' ? 0 : name === 'rear' ? -5 : 20), ang === Math.PI / 2 ? Math.PI / 2 : ang);
    settleGround(a, A, w); settleGround(b, B, w);
    let worst = 0;
    const ca = hullCapsule(A), cb = hullCapsule(B);
    for (let i = 0; i < 40 * 10; i++) {
      for (const [s, def, o, od, oc] of [[a, A, b, B, cb], [b, B, a, A, ca]] as const) {
        const inp = newInput(); inp.throttle = 1;
        stepGround(s, inp, def, 1 / 40, w);
        const body: Body = { x: o.x, y: o.y, z: o.z, yaw: o.yaw, half: oc.half, r: oc.r, mass: 1 };
        if (separateVehicle(s, def, [body], 0.5)) refitGround(s, def, w);
        void od;
      }
      // overlap between the two capsules
      const segd = (() => { let best = 1e9; for (let i2 = 0; i2 <= 20; i2++) for (let j = 0; j <= 20; j++) { const ta = i2 / 10 - 1, tb = j / 10 - 1; const ax = a.x + Math.sin(a.yaw) * ca.half * ta, az = a.z + Math.cos(a.yaw) * ca.half * ta, bx = b.x + Math.sin(b.yaw) * cb.half * tb, bz = b.z + Math.cos(b.yaw) * cb.half * tb; best = Math.min(best, Math.hypot(ax - bx, az - bz)); } return best; })();
      worst = Math.max(worst, ca.r + cb.r - segd);
    }
    console.log(`vehicles ${name}: worst capsule overlap ${Math.max(0, worst).toFixed(3)} m (tolerance 0.30)`);
    if (worst > 0.3) fail(`vehicles ${name} overlap ${worst.toFixed(2)}`);
  }
}

// spawning a full team on every map
for (const map of MAPS) {
  const m = new Match({ name: 't', map: map.id, mode: 'ground', objective: 'capture', isPublic: true, maxPlayers: 16, teamSize: 0, bots: false, difficulty: 'normal', timeLimit: 900 }, () => {});
  let bad = 0, n = 0;
  for (let i = 0; i < 24; i++) {
    const p = m.addPlayer(100 + i, 'p' + i); p.team = i % 2;
    const def = GROUND[i % GROUND.length];
    const e = m.spawnPlayer(p, def.id, 0, 'ground');
    if (!e) continue;
    n++;
    const w = m.w;
    const sink = contactDepth(e.s, def, w), pen = obstaclePen(e.s, def, w);
    let overlap = 0;
    for (const o of m.ents.values()) if (o !== e && o.kind === 'veh' && VEHICLES[o.def.id] && o.def.maxSpeed > 0 && o.def.cls !== 'jet' && !(o.def.cls as string).match(/ship|battle|cruiser|destroyer|frigate/)) {
      const c1 = hullCapsule(def), c2 = hullCapsule(o.def);
      if (Math.hypot(o.s.x - e.s.x, o.s.z - e.s.z) < c1.r + c2.r) overlap++;
    }
    if (sink > 0.08 || pen > 0.05 || overlap) { bad++; fail(`${map.id} spawn ${def.id} sink ${sink.toFixed(2)} pen ${pen.toFixed(2)} overlap ${overlap}`); }
  }
  console.log(`${map.id}: ${n} ground spawns, ${bad} inside terrain/objects/vehicles`);
}

// gun depression over the rear deck
{
  const def = VEHICLES.m1a2;
  const s = newState(def, 0, 0, 0, 0);
  s.ax = 0; s.ay = -20; s.az = -60; // behind and below
  for (let i = 0; i < 400; i++) aimTurret(s, def, 1 / 40);
  const [lo] = elevLimits(def, s.ty);
  console.log(`rear aim: turret ${s.ty.toFixed(2)} rad, gun ${s.tp.toFixed(3)} rad, limit there ${lo.toFixed(3)} (front limit ${def.minElev})`);
  if (s.tp < lo - 1e-6 || s.tp < -0.05) fail('gun depressed into rear deck');
}
void rockRadius;
console.log(fails ? `${fails} failures` : 'all collision checks passed');
process.exit(fails ? 1 : 0);
