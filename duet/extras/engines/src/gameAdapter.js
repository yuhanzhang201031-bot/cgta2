// 钢铁前线 · 接入游戏的适配层（给 V164 源码用，V143 压缩包里的写法对照）
// Steel Horizon — glue between these modules and the game's flight/visual code.
//
// The V164 source was not available, so this follows the conventions found in
// the V143 bundle (see 说明.md for offsets). Nothing here has run in the game.
//
// 1) Aircraft table: per-aircraft `tw` / `dry` / `tvc` / `gmax` from public data
//    applyEngineSpec(spec)            → returns the spec with those fields set.
// 2) Flight model (game function `zw`): multiply thrust by thrustScale, induced
//    drag by inducedScale, stall by stallScale, gmax by gmaxScale for the
//    current load. Replace the throttle→thrust map with throttleFraction().
//    Swap to the PostStall sim while the player holds the supermaneuver key.
// 3) Visuals (game function `Pm`): updateEngineVisuals() drives nozzle petals,
//    vectoring, turbine spin and flame/diamonds each frame.

import { BY_ID } from './engineData.js';
import { gameParams, loadFactors, spoolStep, abStep, massOf, LOAD_PRESETS } from './enginePerf.js';
import { PostStall, shouldEnter } from './supermaneuver.js';
import { buildEngineAft, updateEngineAft, defaultNozzleSize } from './nozzles.js';
import { buildExhaust, updateExhaust, exhaustState } from './exhaust.js';

/** 1) Static aircraft table fields. Keeps the game's own `mach` for the 18 tuned jets. */
export function applyEngineSpec(spec) {
  const g = gameParams(spec.id);
  return { ...spec, tw: g.tw, dry: g.dry, tvc: g.tvc, gmax: g.gmax, mach: spec.mach ?? g.mach, engine: BY_ID[spec.id] };
}

/** Load state from the game's own fuel (0..1) and the mass of what is still hung. */
export function loadFromGame(id, fuelFrac, storesKg) {
  const a = BY_ID[id];
  return { fuel: fuelFrac, stores: a.payload ? Math.min(1, storesKg / a.payload) : 0 };
}

/** 2) Per-frame scale factors for the game's per-unit-mass flight law. */
export function flightScales(id, load) { return loadFactors(id, load); }

/**
 * Per-aircraft engine state machine (spool lag, AB light delay).
 * Call once per frame; use .spool in place of the game's `a.thr` for thrust,
 * and .ab (0..1) in place of the boolean afterburner.
 */
export class EngineState {
  constructor(id) { this.id = id; this.spool = 0; this.ab = 0; }
  step(throttle, wantAB, dt) {
    this.spool = spoolStep(this.id, this.spool, throttle, dt);
    this.ab = abStep(this.id, this.ab, wantAB && this.spool > .95 ? 1 : 0, dt);
    return this;
  }
}

/**
 * Supermaneuver switch. Returns a PostStall instance while active, else null.
 * game: { q:[x,y,z,w], x, y, z, speed, thr, ab }, input: { pitch, roll, yaw, throttle, ab, sm }
 */
export function supermaneuverTick(ctx, id, load, game, input, dt) {
  if (!ctx.sim && shouldEnter(id, game, input)) {
    const f = rotate(game.q, [0, 0, 1]);
    ctx.sim = new PostStall(id, load, { pos: [game.x, game.y, game.z], q: game.q, vel: f.map(v => v * game.speed), throttle: game.thr, ab: game.ab ? 1 : 0 });
  }
  if (!ctx.sim) return null;
  const o = ctx.sim.step(input, dt);
  if (!input.sm && o.canExit) { const g = ctx.sim.toGame(); ctx.sim = null; return { exit: true, ...g, out: o }; }
  return { exit: false, ...ctx.sim.toGame(), out: o };
}
const rotate = (q, v) => { const [x, y, z, w] = q, [a, b, c] = v; const ix = w * a + y * c - z * b, iy = w * b + z * a - x * c, iz = w * c + x * b - y * a, iw = -x * a - y * b - z * c;
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x]; };

/**
 * 3) Build engine visuals for every nozzle of an aircraft spec (game `noz` list:
 * {x, y, zf, r, len, kind}; mirrored when x > 0). Returns handles for update.
 * zOf(zf) converts the spec's station to model z, like the game's Ei(a, zf).
 */
export function buildEngineVisuals(id, nozList, zOf, parent) {
  const out = [];
  const list = nozList?.length ? nozList : [{ x: 0, y: 0, zf: null, ...defaultNozzleSize(id) }];
  for (const n of list) for (const side of (n.x > .01 ? [1, -1] : [0])) {
    const aft = buildEngineAft(id, { r: n.r, len: n.len, side });
    aft.position.set(side * n.x, n.y, n.zf == null ? 0 : zOf(n.zf));
    const flame = buildExhaust(); aft.userData.engine.flamePivot.add(flame);
    parent.add(aft); out.push({ aft, flame, r: n.r ?? defaultNozzleSize(id).r, side });
  }
  return out;
}

/** Per-frame visual update. sim = PostStall output (or null), eng = EngineState. */
export function updateEngineVisuals(id, handles, eng, flight, sim, t, dt) {
  const st = exhaustState(id, { spool: eng.spool, ab: eng.ab, alt: flight.y, mach: flight.mach ?? 0 });
  for (const h of handles) {
    const nz = sim?.nozzle;
    const vec = nz ? (h.side > 0 ? nz.left : h.side < 0 ? nz.right : nz.pitch) : (flight.cp ?? 0) * -.35 * (BY_ID[id].tvc.pitch || 0) * (BY_ID[id].tvc.type === 'none' ? 0 : 1);
    updateEngineAft(h.aft, { spool: eng.spool, ab: eng.ab, vec, swivel: nz?.pitch ?? 0, reverser: flight.reverser ? 1 : 0 }, dt);
    updateExhaust(h.flame, st, h.r, t);
  }
  return st;
}

export { LOAD_PRESETS, massOf };
