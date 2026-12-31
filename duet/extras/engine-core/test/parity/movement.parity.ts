// Movement parity with V165: the same scripted controls through V165's stepVehicle (its own World) and through the
// engine-core reference models (HeightmapTerrain) must give the same path. Needs the V165 sources and its three.js:
//   LEGACY_ROOT=<V165>/src/shared LEGACY_ALLOW_THREE=1 node --import ./tools/legacy-loader.mjs --test test/parity/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { legacyContent, legacyTerrain } from '../../tools/packs.ts';
import { newBody, newControls, newDrive, FULL_MODS, type MovementModel } from '../../src/movement/port.ts';
import { legacyAir, gearHeight } from '../../src/movement/legacyAir.ts';
import { legacyGround, settleGround } from '../../src/movement/legacyGround.ts';
import { legacyNaval } from '../../src/movement/legacyNaval.ts';
import { qcopy } from '../../src/core/math.ts';

const root = process.env.LEGACY_ROOT!;
const L = (f: string) => import(pathToFileURL(join(root, f)).href);
const P = await L('physics.ts'), W = await L('world.ts'), MP = await L('maps.ts'), V = await L('vehicles.ts');
const content = legacyContent();

type Script = (t: number) => Partial<{ throttle: number; steer: number; pitch: number; roll: number; yaw: number; ab: boolean; brake: boolean; gear: boolean }>;

function run(mapId: string, vid: string, model: MovementModel, place: (w: any) => { x: number; y: number; z: number; h: number; air?: boolean; ground?: boolean }, script: Script, ticks: number) {
  const world = W.buildWorld(MP.MAP_BY_ID[mapId], false);
  const terrain = legacyTerrain(mapId);
  const oldDef = V.VEHICLES[vid], def = content.must(vid);
  const sp = place(world);
  const s = P.newState(oldDef, sp.x, sp.y, sp.z, sp.h);
  const b = newBody(sp.x, sp.y, sp.z, sp.h);
  qcopy(b.q, s.q);
  const st = model.create(def, b), drv = newDrive(), c = newControls();
  if (sp.air) { s.speed = b.speed = (oldDef.maxSpeed ?? 250) * 0.75; s.gear = false; drv.gear = c.gear = false; s.thr = 0.85; (st as any).thr = 0.85; s.onGround = b.onGround = false; }
  if (sp.ground) { s.onGround = b.onGround = true; }
  if (oldDef.cls === 'tank' || oldDef.cls === 'atgm') { P.settleGround(s, oldDef, world); settleGround(b, def, terrain); }
  const inp = P.newInput();
  let maxErr = 0, firstBad = -1;
  for (let i = 0; i < ticks; i++) {
    const t = i / 40, sc = script(t);
    const { gear, ...axes } = sc;
    Object.assign(c, { throttle: 0, steer: 0, pitch: 0, roll: 0, yaw: 0, ab: false, brake: false }, axes);
    if (gear !== undefined) c.gear = gear;
    Object.assign(inp, { throttle: c.throttle, steer: c.steer, pitch: c.pitch, roll: c.roll, yaw: c.yaw, ab: c.ab, brake: c.brake });
    if (sc.gear !== undefined && !s.onGround) s.gear = sc.gear;
    P.stepVehicle(s, inp, oldDef, 1 / 40, world, t);
    model.step(b, st, c, drv, def, { terrain, dt: 1 / 40, t, mods: FULL_MODS });
    const e = Math.hypot(s.x - b.p.x, s.y - b.p.y, s.z - b.p.z);
    if (e > maxErr) maxErr = e;
    if (e > 1e-6 && firstBad < 0) firstBad = i;
    if (s.crashed !== b.crashed) { firstBad = firstBad < 0 ? i : firstBad; break; }
  }
  return { maxErr, firstBad, old: s, neu: b };
}

test('air (F-16C) in flight: manoeuvres and afterburner match V165', () => {
  const r = run('pacific', 'f16c', legacyAir, (w) => { const a = w.spawns[0].air[0]; return { x: a.x, y: Math.max(a.y ?? 1500, 1500), z: a.z, h: a.heading, air: true }; },
    (t) => t < 5 ? { throttle: 0.85 } : t < 10 ? { throttle: 1, ab: true, pitch: 0.6, roll: 0.3 } : t < 20 ? { throttle: 1, roll: -0.8, pitch: 1 } : { throttle: 0.3, pitch: -0.4, yaw: 0.5, brake: t > 25 }, 40 * 30);
  assert.equal(r.firstBad, -1, `diverged at tick ${r.firstBad}, max error ${r.maxErr}`);
});

test('air (Su-35) take-off from the runway matches V165', () => {
  const r = run('desert', 'su35', legacyAir, (w) => { const af = w.airfields[w.spawns[1].airfield]; const back = af.length * 0.42; return { x: af.x - Math.sin(af.heading) * back, y: af.y + gearHeight(content.must('su35')), z: af.z - Math.cos(af.heading) * back, h: af.heading, ground: true }; },
    (t) => ({ throttle: 1, ab: t > 2, pitch: t > 14 ? 0.5 : 0, gear: t > 20 ? false : undefined }), 40 * 35);
  assert.equal(r.firstBad, -1, `diverged at tick ${r.firstBad}, max error ${r.maxErr}`);
  assert.ok(!r.neu.onGround && r.neu.p.y > 100, 'airborne and climbing');
});

test('ground (M1A2) driving over terrain matches V165', () => {
  const r = run('alpine', 'm1a2', legacyGround, (w) => { const g = w.spawns[0].ground[0]; return { x: g.x, y: w.groundAt(g.x, g.z), z: g.z, h: g.heading, ground: true }; },
    (t) => t < 10 ? { throttle: 1 } : t < 20 ? { throttle: 0.7, steer: 0.8 } : t < 25 ? { throttle: -1 } : { throttle: 1, steer: -1, brake: t > 38 }, 40 * 40);
  assert.equal(r.firstBad, -1, `diverged at tick ${r.firstBad}, max error ${r.maxErr}`);
});

test('naval (Arleigh Burke) manoeuvring matches V165', () => {
  const r = run('pacific', 'burke', legacyNaval, (w) => { const n = w.spawns[1].naval[0]; return { x: n.x, y: 0, z: n.z, h: n.heading }; },
    (t) => t < 30 ? { throttle: 1 } : { throttle: 0.6, steer: t < 60 ? 1 : -0.5 }, 40 * 90);
  assert.equal(r.firstBad, -1, `diverged at tick ${r.firstBad}, max error ${r.maxErr}`);
});
