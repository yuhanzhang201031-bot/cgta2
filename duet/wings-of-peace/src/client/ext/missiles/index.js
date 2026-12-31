// Steel Horizon — missile visuals: one entry point for the game.
// Visual only. Positions, directions, ages and the motor-burning rule all come
// from the game's own missile records; nothing here steers, seeks or damages.
//
//   import { createMissileVisual, carriedMissile, MissileFX } from './missiles/index.js';
//
//   addMissile:    const v = createMissileVisual(spec, { quality });   // replaces fT(spec)
//                  record.mesh = v.g; record.vis = v; record.flame = null;
//   updateMissiles (after the game sets record.pos / record.dir):  fx.updateMissile(record, dt, camera);
//   removeMissile: fx.removeMissile(record);
//   every frame:   fx.frame(dt, scene);
//   stores on aircraft (Vj): carriedMissile(spec, { quality }) in place of Dk(spec, true).clone()

import * as THREE from 'three';
import { missileModel } from './missileModels.js';
import { missileSpec, MOTORS } from './missileSpecs.js';
import { MissilePlume } from './missilePlume.js';
import { MissileTrails } from './missileTrails.js';

export { MISSILES, MOTORS, missileSpec } from './missileSpecs.js';
export { buildMissileModel, missileModel, buildLevel, setSkinBaking, pumpSkinBakes } from './missileModels.js';
export { MissileTrails } from './missileTrails.js';
export { MissilePlume } from './missilePlume.js';

// The game shows small missiles a little larger than life so they stay visible:
// fT() uses scale = max(1, 3 * size / L). Kept identical here.
export const gameScale = (gameSpec, L) => Math.max(1, 3 * (gameSpec?.size ?? 1) / L);

export function createMissileVisual(gameSpec, { quality = 'high' } = {}) {
  const sp = missileSpec(gameSpec ?? 'aim9m'), model = missileModel(sp, { quality });
  const L = sp.L, n = gameScale(gameSpec, L), g = new THREE.Group(); g.name = 'msl2:flight';
  model.scale.setScalar(n); g.add(model);
  const near = model.levels[0].object.userData;
  const plume = new MissilePlume(sp.motor, near.nozzleR, -L / 2, quality); model.add(plume.group);
  return { g, flame: null, smoke: (MOTORS[sp.motor] ?? MOTORS.none).density, scale: n, model, plume,
    nozzleBack: L / 2 * n, diameter: sp.d * n, motorKind: sp.motor, hasBooster: !!sp.booster, id: sp.id };
}
export function carriedMissile(gameSpec, { quality = 'high' } = {}) {
  return missileModel(missileSpec(gameSpec), { stores: true, quality });
}

const tmp = new THREE.Vector3();
export class MissileFX {
  constructor(scene, { quality = 'high', wind } = {}) {
    this.quality = quality; this.trails = new MissileTrails({ quality, wind }); this.time = 0;
    scene.add(this.trails.group);
  }
  setQuality(q) { this.quality = q; this.trails.setQuality(q); }
  // The game's own rule from updateMissiles(): burning while age < motor + .3, never for guided bombs.
  static motorOn(rec) { const s = rec.spec; return s ? rec.age >= 0 && rec.age < s.motor + .3 && s.guidance !== 'gbu' && s.guidance !== 'torp' : true; }
  updateMissile(rec, dt, camera) {
    const v = rec.vis; if (!v) return;
    const on = MissileFX.motorOn(rec);
    v.plume.update(this.time, on, rec.pos.y);
    tmp.copy(rec.pos).addScaledVector(rec.dir, -v.nozzleBack);
    const camDist = camera ? camera.position.distanceTo(rec.pos) : 0;
    this.trails.emit(rec.id, tmp, rec.dir, { motorKind: v.motorKind, diameter: v.diameter / v.scale, age: rec.age, motorOn: on, camDist, hasBooster: v.hasBooster });
  }
  removeMissile(rec) { this.trails.end(rec.id); rec.vis?.plume.dispose(); }
  frame(dt, scene, sun) {
    this.time += dt; this.trails.update(dt);
    const f = scene?.fog; if (f) this.trails.setEnvironment({ fogColor: f.color, fogDensity: f.density ?? 0 });
    if (sun) this.trails.setEnvironment(sun);
  }
  dispose() { this.trails.group.parent?.remove(this.trails.group); this.trails.dispose(); }
}

// Builds (and caches) the models for the given missile ids ahead of time, e.g. on the
// loading screen for every weapon in the match's loadouts. First-use cost on this
// machine is about 0.1–0.2 s per type at 'high' and about 15 ms at 'low'.
export function prewarmMissiles(ids, { quality = 'high' } = {}) {
  for (const id of ids) { missileModel(id, { quality }); missileModel(id, { quality, stores: true }); }
}
