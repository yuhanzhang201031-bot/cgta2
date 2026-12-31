// Shared movement models for aircraft, ground vehicles and ships.
// Used by the client for the locally controlled vehicle and by the server for bots.
import { shapeHit, shapeSegHit, shapedWorlds } from './buildingShape';
import { Euler, Quaternion, Vector3 } from 'three';
import { approach, approachAngle, clamp, smoothstep, wrapAngle } from './noise';
import { DUEL_AIR } from './duelair';
import { AIRCRAFT, ShellSpec, Slot, VehicleDef, isAir, isGround, isNaval } from './vehicles';
import { HALF, Surf, World } from './world';

export interface PhysState {
  x: number; y: number; z: number;
  q: Quaternion;
  vx: number; vy: number; vz: number;
  speed: number;
  yaw: number; pitch: number; roll: number;
  thr: number;
  ty: number; tp: number;
  gear: boolean; onGround: boolean; ab: boolean;
  /** aircraft: air brake out (from the last step) */
  brk?: boolean;
  cp: number; cr: number; cy: number;
  /** aircraft on the post-stall flight model: thrust-vectoring nozzle angles (rad; + nose up, + nose right). Unset on
   * the classic model, where the art follows the stick. */
  nzp?: number; nzy?: number;
  sink: number;
  /** aircraft: current Mach number (from the last step) */
  mach?: number;
  /** Per ship-battery turret yaws (relative to hull). */
  mounts: number[][];
  /** Per ship-battery gun elevations (radians above the horizontal; the guns are stabilised against roll). */
  mountsP?: number[][];
  /** Ship: shell index selected per weapon slot, so the guns are laid for that shell's ballistics. */
  shellSel?: number[];
  /** Aim point in world space. */
  ax: number; ay: number; az: number;
  crashed: boolean;
}

export interface Input {
  throttle: number; steer: number;
  pitch: number; roll: number; yaw: number;
  ab: boolean; brake: boolean;
  ax: number; ay: number; az: number;
}

export interface Mods { engine: number; tracks: number; turret: number; control: number; flood: number }
export const FULL_MODS: Mods = { engine: 1, tracks: 1, turret: 1, control: 1, flood: 0 };

export const newInput = (): Input => ({ throttle: 0, steer: 0, pitch: 0, roll: 0, yaw: 0, ab: false, brake: false, ax: 0, ay: 0, az: 0 });

export function newState(def: VehicleDef, x: number, y: number, z: number, heading: number): PhysState {
  const q = new Quaternion().setFromEuler(new Euler(0, heading, 0, 'YXZ'));
  const mounts = def.weapons.map((w) => (w.kind === 'battery' ? w.turrets.map((m) => m.facing) : []));
  const mountsP = def.weapons.map((w) => (w.kind === 'battery' ? w.turrets.map(() => 0) : []));
  return { x, y, z, q, vx: 0, vy: 0, vz: 0, speed: 0, yaw: heading, pitch: 0, roll: 0, thr: 0, ty: 0, tp: 0, gear: true, onGround: false, ab: false, cp: 0, cr: 0, cy: 0, sink: 0, mounts, mountsP, ax: x + Math.sin(heading) * 1000, ay: y, az: z + Math.cos(heading) * 1000, crashed: false };
}

const _v = new Vector3(), _v2 = new Vector3(), _v3 = new Vector3(), _q = new Quaternion(), _q2 = new Quaternion(), _e = new Euler(0, 0, 0, 'YXZ');
const AX = new Vector3(1, 0, 0), AY = new Vector3(0, 1, 0), AZ = new Vector3(0, 0, 1);

export function forwardOf(q: Quaternion, out = new Vector3()) { return out.set(0, 0, 1).applyQuaternion(q); }
export function upOf(q: Quaternion, out = new Vector3()) { return out.set(0, 1, 0).applyQuaternion(q); }

// ------------------------------------------------------------------------------------ aircraft
export const GEAR_H = 1.9;
/** Height of an aircraft's origin above the ground on its gear. */
export const gearHeight = (def: VehicleDef) => def.gearH ?? GEAR_H;

/** Mouse-aim style instructor: steer the aircraft toward a world direction. Returns control inputs. */
export function airAutopilot(s: PhysState, dir: Vector3, out = { pitch: 0, roll: 0, yaw: 0 }) {
  _q.copy(s.q).invert();
  const l = _v.copy(dir).normalize().applyQuaternion(_q); // local: +z fwd, +y up, -x right
  const right = -l.x, up = l.y, fwd = l.z;
  const off = Math.acos(clamp(fwd, -1, 1));
  // roll so the target is above the nose, but level the wings when the target is nearly ahead
  let rollErr = Math.atan2(right, Math.max(up, 0.02));
  if (fwd < 0) rollErr = Math.atan2(right, up);
  const worldUp = upOf(s.q, _v2);
  const bank = Math.atan2(-(new Vector3(-1, 0, 0).applyQuaternion(s.q).y), worldUp.y); // + when right wing down
  const level = -bank;
  const w = smoothstep(0.02, 0.18, off);
  const rollTarget = rollErr * w + level * (1 - w) * 0.8;
  out.roll = clamp(rollTarget * 2.2, -1, 1);
  const pitchErr = Math.atan2(up, Math.max(Math.abs(fwd), 0.05));
  out.pitch = clamp(pitchErr * 5.5, -1, 1) * (Math.abs(rollErr) < 1.2 || off < 0.25 ? 1 : 0.35);
  out.yaw = clamp(Math.atan2(right, Math.abs(fwd)) * 3, -1, 1) * (off < 0.3 ? 1 : 0.2);
  if (fwd < 0) out.pitch = up >= 0 ? 1 : out.pitch;
  return out;
}

/** International Standard Atmosphere (troposphere): speed of sound (m/s) and density ratio at altitude h. */
export function atmosphere(h: number) {
  const T = 288.15 - 0.0065 * clamp(h, 0, 11000);
  return { a: 20.05 * Math.sqrt(T), sigma: (T / 288.15) ** 4.256 };
}
/** Mach number of an aircraft flying at speed v (m/s) and altitude h. */
export const machAt = (v: number, h: number) => v / atmosphere(h).a;
/** Transonic wave-drag rise: nothing below Mach 0.85, a peak just above Mach 1, easing off when fully supersonic. */
export function waveDrag(M: number) {
  const up = clamp((M - 0.85) / 0.2, 0, 1), down = clamp((M - 1.05) / 0.6, 0, 1);
  return 1.1 * up * up * (3 - 2 * up) * (1 - 0.45 * down * down * (3 - 2 * down));
}
/** Reference altitude at which an aircraft reaches its listed top Mach number in afterburner. */
export const TOP_MACH_ALT = 4000;
const G0 = 9.81;
/** Thrust scale for play: published thrust-to-weight is multiplied by this so speed builds within a map's width. */
export const GAME_THRUST = 1.5;
/** Military (dry) thrust as a share of afterburning thrust. */
export const DRY_RATIO = 0.52;
/**
 * Engine thrust per unit weight relative to the static sea-level figure. Dry thrust falls with density and gains a
 * little from ram pressure; afterburning thrust gains much more with speed (ram recovery feeds the reheat), which is
 * what lets a fighter push on through Mach 1 instead of stalling on the transonic drag rise.
 */
export const lapseDry = (sigma: number, M: number) => sigma ** 0.75 * (1 + 0.2 * Math.min(M, 2));
export const lapseWet = (sigma: number, M: number) => sigma ** 0.7 * (1 + 0.55 * Math.min(M, 2.2));
/** Parasite drag coefficient multiplier at Mach M (1 subsonic, wave drag on top through and beyond Mach 1). */
export const dragMul = (def: VehicleDef, M: number) => 1 + waveDrag(M) * (def.wave ?? 1);
/** Induced-drag constant (m³/s⁴): a 7 g turn at 300 m/s at 2 km costs about 10 m/s² on top of parasite drag. */
export const INDUCED = 14000;
/**
 * Share of the 1 g induced drag charged in level flight. INDUCED is set for the energy cost of hard turns (it counts
 * n² - 1 there); level flight pays this smaller share on top, so slow flight near the stall costs thrust as on a real
 * wing without making a military-power take-off or climb-out sluggish.
 */
export const LEVEL_INDUCED = 0.3;
/**
 * Induced drag per unit mass (m/s²) at load factor n: lift costs energy in proportion to the load factor squared over
 * dynamic pressure, so pulling g bleeds speed fast when slow and still noticeably when fast, and level flight near
 * the stall pays part of it too. Past the transonic band the lift-dependent factor grows with Mach (the wing's lift
 * slope falls), so a supersonic hard turn still costs real energy.
 */
export const inducedAcc = (def: VehicleDef, n: number, v: number, sigma: number, M: number) =>
  (INDUCED * (def.induced ?? 1) * (1 + 1.6 * Math.max(0, M - 0.85)) * (n * n - 1 + LEVEL_INDUCED)) / (sigma * Math.max(v, def.stall ?? 50) ** 2);
/**
 * Engine at idle: the intake still swallows air at flight speed and its ram drag exceeds the small idle thrust, so
 * closing the throttle gives a net drag that grows with speed and density (share of dry thrust per unit of Mach).
 * With the air brake (parasite drag x AIR_BRAKE) it is how a jet slows down for a landing or a turn fight.
 */
export const IDLE_DRAG = 0.4;
/** Air brake out: parasite drag multiplier (speed brakes, or split control surfaces on jets without them). */
export const AIR_BRAKE = 4;
/**
 * Per-aircraft propulsion and drag, derived once from the vehicle data so that every reader (flight model, HUD,
 * hangar, server checks, tests) uses the same numbers:
 *  - `K`: parasite drag per unit mass = K x density ratio x v² x dragMul(M) (m/s² with v in m/s);
 *  - `wet`: afterburner thrust-to-weight: the published static figure (def.tw) times GAME_THRUST, with K sized so the
 *    aircraft settles 6% above its listed top Mach (def.mach) in level flight (parasite plus level induced drag) at
 *    TOP_MACH_ALT, so it gets there in a reasonable time rather than creeping up on it forever;
 *  - `dry`: military-power thrust-to-weight, DRY_RATIO of the wet figure (typical of afterburning turbofans).
 * def.maxSpeed for aircraft is then the military-power level top speed at sea level computed from these numbers
 * (see `syncAirSpeeds`), so the data, the flight model, the HUD and the hangar agree.
 */
export interface Propulsion { K: number; wet: number; dry: number }
const propCache = new WeakMap<VehicleDef, Propulsion>();
export function propulsion(def: VehicleDef): Propulsion {
  let p = propCache.get(def);
  if (!p) {
    if (def.mach === undefined) {
      // a subsonic air vehicle without performance data (the strike drone): static thrust is def.accel, no
      // afterburner, and drag sized so full military power settles at def.maxSpeed at sea level
      const dry = Math.max(1, def.accel) / G0, v = Math.max(20, def.maxSpeed), M = v / atmosphere(0).a;
      p = { K: (G0 * dry * lapseDry(1, M) - inducedAcc(def, 1, v, 1, M)) / (v * v * dragMul(def, M)), wet: dry, dry };
    } else {
      const { a, sigma } = atmosphere(TOP_MACH_ALT);
      const wet = (def.tw ?? 1) * GAME_THRUST, dry = wet * (def.dry ?? DRY_RATIO);
      const Mt = def.mach * 1.06, vt = Mt * a;
      const K = (G0 * wet * lapseWet(sigma, Mt) - inducedAcc(def, 1, vt, sigma, Mt)) / (sigma * vt * vt * dragMul(def, Mt));
      p = { K, wet, dry };
    }
    propCache.set(def, p);
  }
  return p;
}
/**
 * Net thrust per unit mass (m/s²) at a throttle setting, with or without afterburner, at density ratio sigma and Mach
 * M. Below full throttle part of the idle ram drag shows, so at idle it is negative at speed.
 */
export function thrustAcc(def: VehicleDef, thr: number, ab: boolean, sigma: number, M: number) {
  const p = propulsion(def);
  return G0 * (ab ? p.wet * lapseWet(sigma, M) : p.dry * (thr * lapseDry(sigma, M) - IDLE_DRAG * (1 - thr) * sigma * M));
}
/**
 * Load factor (g) an aircraft can hold in afterburner at its present speed, height and climb angle without losing
 * speed: thrust less parasite drag and the pull of gravity along the flight path, spent on induced drag.
 * `engine` scales thrust for a damaged engine.
 */
export function sustainedLoad(def: VehicleDef, s: PhysState, engine = 1) {
  const { a, sigma } = atmosphere(s.y), v = Math.max(s.speed, 1), M = v / a;
  const excess = thrustAcc(def, 1, true, sigma, M) * engine - propulsion(def).K * sigma * v * v * dragMul(def, M) - G0 * forwardOf(s.q, _v3).y;
  const lvl = inducedAcc(def, 1, v, sigma, M), per = (inducedAcc(def, 2, v, sigma, M) - lvl) / 3; // induced = per * (n² - 1) + lvl
  return Math.sqrt(Math.max(1, 1 + (excess - lvl) / per));
}
/** Pitch input that flies load factor n at the present speed (the inverse of stepAir's pitch-rate law). */
export function pitchForLoad(def: VehicleDef, s: PhysState, n: number, control = 1) {
  const st = def.stall ?? 50, v = Math.max(s.speed, 1), M = v / atmosphere(s.y).a;
  let eff = clamp((v - st * 0.45) / st, 0.12, 1) * (1 - 0.28 * clamp((M - 0.9) / 0.5, 0, 1));
  if (def.tvc) eff = Math.max(eff, 0.55 * s.thr);
  return ((n - 1) * G0) / v / ((def.pitchRate ?? 0.5) * eff * control);
}
/** Level-flight top speed (m/s) at altitude h, from the same thrust and drag (parasite plus level induced) the flight model uses. */
export function levelTopSpeed(def: VehicleDef, h: number, ab: boolean) {
  const { a, sigma } = atmosphere(h), p = propulsion(def);
  let lo = 30, hi = 1200;
  for (let i = 0; i < 50; i++) { const v = (lo + hi) / 2, M = v / a; if (thrustAcc(def, 1, ab, sigma, M) > p.K * sigma * v * v * dragMul(def, M) + inducedAcc(def, 1, v, sigma, M)) lo = v; else hi = v; }
  return lo;
}

/**
 * Aircraft data: maxSpeed becomes the military-power (no afterburner) level top speed at sea level and abSpeed the
 * afterburner level top speed at TOP_MACH_ALT, both computed from the flight model so every reader agrees with it.
 */
export function syncAirSpeeds(defs: VehicleDef[]) {
  for (const d of defs) {
    if (d.cls !== 'jet' || d.mach === undefined) continue;
    d.maxSpeed = Math.round(levelTopSpeed(d, 0, false));
    d.abSpeed = Math.round(levelTopSpeed(d, TOP_MACH_ALT, true));
  }
}
syncAirSpeeds(AIRCRAFT);
syncAirSpeeds(DUEL_AIR);
// Vehicle visuals share a fixed waterline. Never use the depth of the
// seabed as a flying or landing surface. It must not vary with quality,
// local time or the animated swell. Covers the low corner on a bank or dive.
export function seaFootprint(def:VehicleDef,q:{x:number;y:number;z:number;w:number}){
 const upNose=Math.abs(2*(q.y*q.z-q.w*q.x)),upSide=Math.abs(2*(q.x*q.y+q.w*q.z));
 return 2.85+Math.max(gearHeight(def),def.size*(.54*upNose+.35*upSide));
}
export function touchesSea(world:World,x:number,y:number,z:number,clear:number){
 if(y>clear)return false;
 return world.groundAt(x,z,y)<=0;
}
export function stopAtSea(world:World,s:PhysState,def:VehicleDef){
 const clear=seaFootprint(def,s.q);
 if(!touchesSea(world,s.x,s.y,s.z,clear))return false;
 s.y=clear;s.speed=0;s.vx=0;s.vy=0;s.vz=0;s.sink=0;s.onGround=false;s.crashed=true;
 return true;
}

/** Direction of travel for the optional solo arcade stunt. All normal and
 * online aircraft keep the existing direct movement model. */
export interface PracticeAirPath {
  direction: Vector3;
  influence: number;
  /** Game-only side drift during a player-driven leaf. */
  leafSlip: number;
}
const SWEEP_STEP = 3; // metres between terrain and building samples along a step's path
export function stepAir(s: PhysState, inp: Input, def: VehicleDef, dt: number, world: World, mods: Mods = FULL_MODS, offlinePilot = false, practicePath?: PracticeAirPath) {
  if(s.crashed||stopAtSea(world,s,def))return;
  const GH = gearHeight(def);
  const stall = def.stall ?? 50;
  const spd = s.speed;
  const { a: sound, sigma } = atmosphere(s.y);
  const M = spd / sound;
  let eff = clamp((spd - stall * 0.45) / (stall * 1.0), 0.12, 1);
  // controls stiffen through the transonic region (shock-induced loss of elevator authority, heavier stick)
  eff *= 1 - 0.28 * clamp((M - 0.9) / 0.5, 0, 1);
  if (def.tvc) eff = Math.max(eff, 0.55 * s.thr);
  eff *= mods.control;
  s.ab = inp.ab && mods.engine > 0.3;
  s.brk = inp.brake;
  s.thr = approach(s.thr, clamp(inp.throttle, 0, 1), dt * 0.8);
  let pr = inp.pitch * (def.pitchRate ?? 0.5) * eff;
  let rr = inp.roll * (def.rollRate ?? 3) * eff * (0.6 + 0.4 * mods.control);
  let yr = inp.yaw * (def.yawRate ?? 0.3) * eff;
  // load-factor limits: above corner speed the structure (gmax), so the same stick input gives a wider turn; below it
  // the wing, whose lift can only reach (v / stall speed)² g, so a slow aircraft cannot haul hard g it could never
  // generate (and dump its energy doing so)
  const gmax = def.gmax ?? 9;
  if (!s.onGround && spd > 1) {
    const nAvail = Math.min(gmax, Math.max(0.15, (spd / stall) ** 2 - 1));
    const prMax = (nAvail * 9.81) / spd; pr = clamp(pr, -prMax * 0.6, prMax);
  }
  // Extra low-speed rotational authority on powered, clean TVC jets. No scripted attitude change.
  const vector = def.tvc && !s.onGround && !s.gear
    ? clamp((1.95-spd/stall)/.95,0,1)*clamp((s.thr-.55)/.45,0,1)*mods.engine*mods.control : 0;
  if(vector>0){
    const demand=clamp((Math.abs(inp.pitch)-.55)/.45,0,1);
    const limit=Math.min(.95,(gmax-1)*9.81/Math.max(1,spd));
    pr+=vector*demand*(inp.pitch*limit-pr);
    yr+=vector*.27*inp.yaw;
  }
  s.cp = approach(s.cp, inp.pitch, dt * 6); s.cr = approach(s.cr, inp.roll, dt * 6); s.cy = approach(s.cy, inp.yaw, dt * 6);
  if (s.onGround) {
    rr = 0;
    yr = clamp(inp.yaw + inp.roll * 0.6 + inp.steer, -1, 1) * 0.45 * clamp(spd / 8, 0, 1);
    if (spd < stall * 0.95) pr = Math.min(pr, 0) * 0; // cannot rotate yet
  }
  _q.setFromAxisAngle(AX, -pr * dt); s.q.multiply(_q);
  _q.setFromAxisAngle(AY, -yr * dt); s.q.multiply(_q);
  _q.setFromAxisAngle(AZ, rr * dt); s.q.multiply(_q);
  s.q.normalize();
  const f = forwardOf(s.q, _v);
  // In the solo stunt, the travel direction retains inertia while the nose
  // rotates. It converges again during recovery. This is arcade motion.
  const path = practicePath && !s.onGround;
  const influence = path ? clamp(practicePath!.influence, 0, 1) : 0;
  const travel = path ? practicePath!.direction : f;
  if (path) {
    travel.lerp(f, 1-Math.exp(-dt*(.26+3.4*(1-influence)))).normalize();
    if (travel.lengthSq()<.01) travel.copy(f);
  }
  const separation = path ? clamp(1-f.dot(travel),0,1) : 0;
  // thrust: dry thrust and afterburner both lapse with altitude and gain with ram pressure; parasite drag grows with
  // density and v², plus wave drag through Mach 1. The afterburner replaces dry thrust with the much larger wet figure.
  const prop = propulsion(def);
  const thrust = thrustAcc(def, s.thr, s.ab, sigma, M) * mods.engine;
  let acc = thrust - prop.K * sigma * dragMul(def, M) * spd * spd * (s.gear ? 1.6 : 1) * (inp.brake ? AIR_BRAKE : 1) - 9.81 * travel.y - spd*.56*separation;
  if (!s.onGround) {
    // induced drag at the load factor flown, plus a little for yawing
    const n = 1 + (Math.abs(pr) * spd) / 9.81;
    acc -= inducedAcc(def, n, spd, sigma, M) + 0.02 * Math.abs(yr) * spd;
  }
  if (s.onGround) acc -= (inp.brake || s.thr < 0.05 ? 7 : 0.4) * Math.sign(spd);
  s.speed = Math.max(0, spd + acc * dt);
  s.mach = s.speed / sound;
  // lift & stall
  const lift = clamp((s.speed - stall * 0.7) / (stall * 0.55), 0, 1) * (1 - .85*separation);
  const sinkTarget = 9.81 * (1 - lift) * 2.5;
  s.sink = approach(s.sink, sinkTarget, 9.81 * dt);
  if (lift < 0.7 && !s.onGround && (!path || influence < .05)) {
    // nose falls toward the flight path
    const nd = Math.atan2(-s.sink, s.speed + 1);
    const pitchNow = Math.asin(clamp(f.y, -1, 1));
    const corr = clamp(nd - pitchNow, -0.6, 0.6) * (1 - lift) * dt * 1.4 * (1-.7*vector*Math.abs(inp.pitch));
    if (offlinePilot) {
      // The sink target is measured against the horizon. A body-X correction
      // yaws in a knife edge and raises an inverted nose. Keep stick inputs
      // body-relative, but apply this passive correction in the vertical plane.
      const axis = _v2.set(f.z, 0, -f.x);
      if (axis.lengthSq() < 1e-12) axis.set(Math.cos(s.yaw), 0, -Math.sin(s.yaw));
      else axis.normalize();
      s.q.premultiply(_q.setFromAxisAngle(axis, -corr)).normalize();
      forwardOf(s.q, f); // integrate this tick with the corrected nose
    } else {
      _q.setFromAxisAngle(AX, -corr); s.q.multiply(_q);
    }
  }
  s.vx = travel.x * s.speed; s.vy = travel.y * s.speed - s.sink; s.vz = travel.z * s.speed;
  if(path && Math.abs(practicePath!.leafSlip)>.001){
    const horizontal=Math.hypot(travel.x,travel.z);
    if(horizontal>.001){
      const drift=practicePath!.leafSlip * 9 * clamp((stall*1.55-s.speed)/stall,0,1);
      s.vx+=drift*travel.z/horizontal; s.vz-=drift*travel.x/horizontal;
    }
  }
  const x0 = s.x, y0 = s.y, z0 = s.z;
  s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
  airContact(s, def, world, dt, x0, y0, z0);
}

/**
 * The end of an aircraft step, shared by stepAir and the post-stall flight model (shared/flight): ceiling, swept
 * terrain / building / sea collision along the step's path from (x0, y0, z0), wheels on the ground (landing rules
 * unchanged) and crash detection. Expects s.x/y/z, s.q, s.vy, s.speed already advanced.
 */
export function airContact(s: PhysState, def: VehicleDef, world: World, dt: number, x0: number, y0: number, z0: number) {
  const shaped = shapedWorlds.has(world);
  const GH = gearHeight(def);
  const stall = def.stall ?? 50;
  // ceiling
  if (s.y > 6000) { s.y = 6000; s.vy = Math.min(0, s.vy); }
  // swept collision: a fast jet covers 10+ m per step, so sample the path for terrain and buildings and stop at
  // the first contact instead of testing only the end point (which lets it skip through ridges and buildings)
  const sea=seaFootprint(def,s.q);
  if (!s.onGround||Math.min(y0,s.y)<=sea) {
    const dist = Math.hypot(s.x - x0, s.y - y0, s.z - z0), n = Math.ceil(dist / SWEEP_STEP);
    // 离线房间（buildingShape.ts）：这一步的整段路和楼的形状精确求交，第一次碰到的位置（0..1，没碰到 -1）
    const segHit = shaped ? shapeSegHit(world, x0, y0, z0, s.x, s.y, s.z) : -1;
    let stopped = false;
    for (let i = 1; i < n; i++) {
      const t = i / n, px = x0 + (s.x - x0) * t, py = y0 + (s.y - y0) * t, pz = z0 + (s.z - z0) * t;
      if(touchesSea(world,px,py,pz,sea)){
        s.x=px;s.y=py;s.z=pz;stopAtSea(world,s,def);return;
      }
      if(s.onGround)continue;
      // 离线房间：先碰到楼（按画面形状，整段都查；原来只在离地 60 米以内取点查，高楼上半截、烟囱、吊臂、天线能穿过去）
      if (shaped && segHit >= 0 && segHit <= t) { s.x = x0 + (s.x - x0) * segHit; s.y = y0 + (s.y - y0) * segHit; s.z = z0 + (s.z - z0) * segHit; s.crashed = true; stopped = true; break; }
      if (py < world.groundAt(px, pz, py) + GH) { s.x = px; s.y = py; s.z = pz; stopped = true; break; }
      if (!shaped && py < world.groundAt(px, pz, py) + 60 && world.pointInBuilding(px, py, pz)) { s.x = px; s.y = py; s.z = pz; s.crashed = true; stopped = true; break; }
    }
    // 碰楼的位置在最后一小段里（取样点之后、终点之前）
    if (shaped && !stopped && segHit >= 0) { s.x = x0 + (s.x - x0) * segHit; s.y = y0 + (s.y - y0) * segHit; s.z = z0 + (s.z - z0) * segHit; s.crashed = true; }
  }
  if(stopAtSea(world,s,def))return;
  // ground interaction
  const gh = world.groundAt(s.x, s.z, s.y);
  _e.setFromQuaternion(s.q, 'YXZ');
  s.yaw = _e.y; s.pitch = -_e.x; s.roll = _e.z;
  const gap = s.y - (gh + GH);
  // Count an exact wheel touch, and follow small bumps while rolling.
  // Positive lift must still release the wheels instead of gluing them down.
  if (gap < 0 || (s.vy <= 0 && gap <= (s.onGround ? 0.45 : 1e-5))) {
    const surf = world.surfAt(s.x, s.z);
    const paved = surf === Surf.Runway || surf === Surf.Urban || surf === Surf.Road;
    const open = surf === Surf.Grass || surf === Surf.Dirt || surf === Surf.Sand || surf === Surf.Snow;
    // Flat, open terrain can take a gentle landing too. Reject cliff edges,
    // wooded slopes and water even if the centre point itself is dry.
    let goodSurface = gh > 0.5 && (paved || open);
    if (goodSurface && !paved) {
      const r = 4;
      for (let i = 0; i < 4; i++) {
        const x = s.x + (i < 2 ? (i ? r : -r) : 0), z = s.z + (i < 2 ? 0 : (i === 2 ? r : -r));
        const y = world.groundAt(x, z, s.y);
        if (y <= 0.5 || Math.abs(gh - y) > 0.55) { goodSurface = false; break; }
      }
    }
    const gentle = s.vy > -7.5 && Math.abs(s.roll) < 0.35 && s.pitch > -0.12 && s.pitch < 0.4;
    if (s.gear && goodSurface && (gentle || s.onGround)) {
      s.onGround = true;
      s.y = gh + GH; s.sink = 0;
      s.pitch = Math.max(0, s.pitch) * (s.speed > stall * 0.9 ? 1 : 0.3);
      s.roll = 0;
      _e.set(-s.pitch, s.yaw, 0, 'YXZ');
      s.q.setFromEuler(_e);
      s.vy = Math.max(0, s.vy);
      if (s.speed > 95) s.speed -= 20 * dt;
      if (!paved) s.speed = Math.max(0, s.speed - 2.5 * dt);
    } else {
      s.crashed = true;
    }
  } else if (s.y > gh + GH + 0.6) {
    s.onGround = false;
  }
  if (shaped) {
    if (!s.crashed && (shapeHit(world, s.x, s.y, s.z) || (s.speed > 30 && shapeHit(world, s.x, s.y + 1, s.z)))) s.crashed = true;
  } else {
    if (!s.crashed && !s.onGround && s.y < gh + 12 && world.pointInBuilding(s.x, s.y, s.z)) s.crashed = true;
    if (!s.crashed && world.pointInBuilding(s.x, s.y + 1, s.z) && s.speed > 30) s.crashed = true;
  }
}

// ------------------------------------------------------------------------------------ ground
const SURF_SPEED: number[] = [0.95, 0.8, 0.82, 0.72, 1.12, 1.08, 1.12, 0.88, 0.9, 0.5];

/** Contact points of the track/wheel footprint in hull coordinates (x across, z along). */
function contactPoints(L: number, W: number): [number, number][] {
  const hx = W * 0.44, hz = L * 0.46;
  return [[-hx, hz], [hx, hz], [-hx, -hz], [hx, -hz], [-hx, 0], [hx, 0], [0, hz], [0, -hz], [0, 0], [-hx, hz * 0.5], [hx, hz * 0.5], [-hx, -hz * 0.5], [hx, -hz * 0.5]];
}

/**
 * Terrain contact for a ground vehicle. Pitch and roll follow the ground under the footprint (with a
 * little suspension lag); the height is then chosen so that no contact point of the hull, at its current
 * attitude, is below the ground, so tracks never sink into slopes or bumps.
 */
function groundContact(s: PhysState, def: VehicleDef, world: World, dt: number) {
  const L = def.hitboxes[0].s[2], W = def.hitboxes[0].s[0];
  const pts = contactPoints(L, W);
  const h = _gh, off = _go;
  // heights under where each contact point actually is at the current attitude (a pitched hull's footprint
  // is shorter in plan than the hull), then a least-squares plane through them gives the attitude to follow
  const sample = () => {
    _e.set(-s.pitch, s.yaw, s.roll, 'YXZ'); s.q.setFromEuler(_e);
    for (let i = 0; i < pts.length; i++) {
      const p = _v.set(pts[i][0], 0, pts[i][1]).applyQuaternion(s.q);
      off[i] = p.y;
      h[i] = world.vehicleGroundAt(s.x + p.x, s.z + p.z, s.y + 1.5);
    }
  };
  sample();
  let sxx = 0, szz = 0, sz = 0, sx = 0, mean = 0;
  for (let i = 0; i < pts.length; i++) mean += h[i];
  mean /= pts.length;
  for (let i = 0; i < pts.length; i++) { const [lx, lz] = pts[i], d = h[i] - mean; sz += lz * d; szz += lz * lz; sx += lx * d; sxx += lx * lx; }
  const cp = Math.cos(s.pitch) || 1, cr = Math.cos(s.roll) || 1;
  const tp = Math.atan(sz / szz / cp), tr = Math.atan(-sx / sxx / cr);
  if (dt <= 0) { s.pitch = tp; s.roll = tr; }
  else { const k = 1 - Math.exp(-dt * 7); s.pitch += (tp - s.pitch) * k; s.roll += (tr - s.roll) * k; }
  sample();
  // lowest height that keeps every contact point on or above the ground at this attitude
  let need = -Infinity;
  for (let i = 0; i < pts.length; i++) need = Math.max(need, h[i] - off[i]);
  if (dt <= 0 || s.y <= need + 0.02) { s.vy = 0; s.y = need; }
  else {
    // airborne (crest or drop): fall under gravity until the footprint touches down
    s.vy -= 9.81 * dt; s.y += s.vy * dt;
    if (s.y < need) { s.y = need; s.vy = 0; }
  }
}
const _gh: number[] = [], _go: number[] = [];

/** After an external push (vehicle contact): keep clear of static obstacles and back on the ground. */
export function refitGround(s: PhysState, def: VehicleDef, world: World) {
  collideStatic(s, def, world);
  groundContact(s, def, world, 1e-3);
}

/** Put a ground vehicle at rest on the terrain at its position and heading (spawning, corrections). */
export function settleGround(s: PhysState, def: VehicleDef, world: World) {
  if (!isGround(def.cls)) return;
  s.y = world.groundAt(s.x, s.z, s.y + 1.5) + 0.5;
  groundContact(s, def, world, 0);
}

/**
 * Footprint of a ground vehicle as a capsule (segment along the hull, radius half the width): used for
 * buildings, boulders and other vehicles so collisions match the drawn hull without per-detail colliders.
 */
export const isGroundDef = (def: VehicleDef) => isGround(def.cls);

export function hullCapsule(def: VehicleDef) {
  const L = def.hitboxes[0].s[2], W = def.hitboxes[0].s[0];
  const r = W * 0.5 + 0.05;
  return { half: Math.max(0, L / 2 - r), r };
}

/** Push the hull capsule out of buildings and solid boulders. Returns true on contact. */
function collideStatic(s: PhysState, def: VehicleDef, world: World): boolean {
  const { half, r } = hullCapsule(def);
  const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
  let hit = false;
  for (let iter = 0; iter < 2; iter++) {
    let any = false;
    for (const k of [-1, -0.5, 0, 0.5, 1]) {
      const cx = s.x + fx * half * k, cz = s.z + fz * half * k;
      const p = { x: cx, y: s.y + 0.3, z: cz };
      const a = world.collideCircle(p, r), b = world.collideRocks(p, r);
      if (a || b) { s.x += p.x - cx; s.z += p.z - cz; any = true; }
    }
    if (!any) break;
    hit = true;
  }
  return hit;
}

/** A vehicle another one can bump into: position, heading and capsule. */
export interface Body { x: number; y: number; z: number; yaw: number; half: number; r: number; mass: number }

/** Closest points between two 2D segments (p1 + s*d1, p2 + t*d2, s,t in [0,1]). */
function segSeg(p1x: number, p1z: number, d1x: number, d1z: number, p2x: number, p2z: number, d2x: number, d2z: number) {
  const rx = p1x - p2x, rz = p1z - p2z;
  const a = d1x * d1x + d1z * d1z, e = d2x * d2x + d2z * d2z, f = d2x * rx + d2z * rz;
  let sp = 0, tp = 0;
  if (a <= 1e-9 && e <= 1e-9) { sp = tp = 0; }
  else if (a <= 1e-9) { sp = 0; tp = clamp(f / e, 0, 1); }
  else {
    const c = d1x * rx + d1z * rz;
    if (e <= 1e-9) { tp = 0; sp = clamp(-c / a, 0, 1); }
    else {
      const b = d1x * d2x + d1z * d2z, den = a * e - b * b;
      sp = den > 1e-9 ? clamp((b * f - c * e) / den, 0, 1) : 0;
      tp = (b * sp + f) / e;
      if (tp < 0) { tp = 0; sp = clamp(-c / a, 0, 1); } else if (tp > 1) { tp = 1; sp = clamp((b - c) / a, 0, 1); }
    }
  }
  return { ax: p1x + d1x * sp, az: p1z + d1z * sp, bx: p2x + d2x * tp, bz: p2z + d2z * tp };
}

/**
 * Separate a ground vehicle from others (capsule vs capsule). `share` is the fraction of the overlap this
 * vehicle takes (1 when the other side is not simulated here). Speed into the contact is removed.
 */
export function separateVehicle(s: PhysState, def: VehicleDef, others: Iterable<Body>, share = 1): boolean {
  const { half, r } = hullCapsule(def);
  const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
  let hit = false;
  for (const o of others) {
    if (Math.abs(o.y - s.y) > 3.5) continue; // on a bridge above / below
    const dx0 = o.x - s.x, dz0 = o.z - s.z;
    if (dx0 * dx0 + dz0 * dz0 > (half + r + o.half + o.r) ** 2) continue;
    const ofx = Math.sin(o.yaw), ofz = Math.cos(o.yaw);
    const c = segSeg(s.x - fx * half, s.z - fz * half, fx * half * 2, fz * half * 2, o.x - ofx * o.half, o.z - ofz * o.half, ofx * o.half * 2, ofz * o.half * 2);
    let nx = c.ax - c.bx, nz = c.az - c.bz;
    let d = Math.hypot(nx, nz);
    const min = r + o.r;
    if (d >= min) continue;
    if (d < 1e-4) { nx = s.x - o.x || 1; nz = s.z - o.z; d = Math.hypot(nx, nz); }
    nx /= d || 1; nz /= d || 1;
    const push = (min - Math.max(0, Math.min(d, min))) * share;
    s.x += nx * push; s.z += nz * push;
    // no driving further into the other vehicle
    const into = -(fx * nx + fz * nz) * Math.sign(s.speed || 1);
    if (into > 0.2) s.speed *= 1 - Math.min(0.9, into);
    hit = true;
  }
  return hit;
}

export function stepGround(s: PhysState, inp: Input, def: VehicleDef, dt: number, world: World, mods: Mods = FULL_MODS) {
  if (def.maxSpeed <= 0) { aimTurret(s, def, dt, mods); return; }
  // gun stabiliser: remember where the barrel points in the world before the hull moves this step
  const gw = gunDir(s, _gw);
  const wheeled = !!def.shape.wheeled;
  const L = def.hitboxes[0].s[2];
  const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
  const surf = world.surfAt(s.x, s.z);
  let sf = SURF_SPEED[surf] ?? 0.9;
  if (wheeled) sf = surf === Surf.Road || surf === Surf.Urban || surf === Surf.Runway ? 1.15 : sf * 0.85;
  const hA = world.vehicleGroundAt(s.x + fx * L * 0.5, s.z + fz * L * 0.5, s.y + 1.5), hB = world.vehicleGroundAt(s.x - fx * L * 0.5, s.z - fz * L * 0.5, s.y + 1.5);
  const grade = (hA - hB) / L;
  const mob = mods.engine * (mods.tracks > 0 ? 1 : 0);
  const thr = clamp(inp.throttle, -1, 1);
  let target = thr >= 0 ? thr * def.maxSpeed : thr * (def.reverse ?? 5);
  target *= sf * mob;
  target *= clamp(1 - Math.sign(s.speed || thr) * grade * 1.8, 0.1, 1.15);
  const acc = (Math.sign(target - s.speed) !== Math.sign(s.speed) && Math.abs(s.speed) > 0.5 ? 2.4 : 1) * def.accel * (inp.brake ? 2 : 1);
  s.speed = approach(s.speed, inp.brake ? 0 : target, acc * dt * (mob > 0 ? 1 : 2));
  s.thr = thr;
  // steering
  let yr: number;
  if (wheeled) yr = inp.steer * def.turn * clamp(Math.abs(s.speed) / 5, 0, 1) * Math.sign(s.speed || 1);
  else yr = inp.steer * def.turn * (1 - 0.35 * Math.abs(s.speed) / def.maxSpeed) * (s.speed < -0.5 ? -1 : 1) * (mods.tracks > 0 ? 1 : 0);
  s.yaw = wrapAngle(s.yaw - yr * dt);
  const nfx = Math.sin(s.yaw), nfz = Math.cos(s.yaw);
  const ox = s.x, oz = s.z;
  s.x += nfx * s.speed * dt; s.z += nfz * s.speed * dt;
  // deep water, cliffs and map bounds block movement: test the leading edge of the hull, not just the centre
  const lead = Math.sign(s.speed || 1) * L * 0.5;
  const g0 = world.vehicleGroundAt(ox + nfx * lead, oz + nfz * lead, s.y + 1.5), g1 = world.vehicleGroundAt(s.x + nfx * lead, s.z + nfz * lead, s.y + 1.5);
  const steep = (g1 - g0) / Math.max(0.01, Math.hypot(s.x - ox, s.z - oz));
  const ng = world.vehicleGroundAt(s.x, s.z, s.y + 1.5);
  if (ng < -1.6 || g1 < -1.6 || !world.inBounds(s.x, s.z, 30) || (steep > 1.1 && Math.abs(s.speed) > 0.1)) {
    s.x = ox; s.z = oz; s.speed *= -0.1;
  }
  // buildings and boulders: the hull capsule is pushed out; turning into a wall is undone
  if (collideStatic(s, def, world)) s.speed *= 0.6;
  // terrain following
  groundContact(s, def, world, dt);
  const vy = s.vy;
  s.vx = nfx * s.speed; s.vz = nfz * s.speed; s.vy = vy;
  s.onGround = true;
  stabilise(s, def, gw, dt, mods);
  aimTurret(s, def, dt, mods);
}

const _gw = new Vector3(), _gl = new Vector3(), _gq = new Quaternion();
/**
 * Two-axis gun stabiliser: turn the turret and gun against the hull's own yaw, pitch and roll so the barrel
 * keeps its world direction while the vehicle drives over bumps and turns. The drives are faster than the
 * gunner's slew rate but not instant, and a damaged turret drive stabilises less.
 */
function stabilise(s: PhysState, def: VehicleDef, gw: Vector3, dt: number, mods: Mods) {
  if (mods.turret <= 0) return;
  _gl.copy(gw).applyQuaternion(_gq.copy(s.q).invert());
  const ty = Math.atan2(_gl.x, _gl.z), tp = Math.atan2(_gl.y, Math.hypot(_gl.x, _gl.z));
  const rate = 2.5 * dt * mods.turret;
  s.ty = approachAngle(s.ty, ty, rate);
  const [lo, hi] = elevLimits(def, s.ty);
  s.tp = clamp(approach(s.tp, tp, rate), lo, hi);
}

/** Turret pivot in world space. */
export function turretWorld(s: PhysState, def: VehicleDef, out = new Vector3()) {
  const tp = def.turretPos ?? [0, 2, 0];
  return out.set(tp[0], tp[1], tp[2]).applyQuaternion(s.q).add(_v2.set(s.x, s.y, s.z));
}

/**
 * Gun elevation limits at a turret bearing (relative to the hull). Over the rear deck the gun cannot
 * depress as far, or the barrel would pass through the engine deck; the limit blends in around the sides.
 */
export function elevLimits(def: VehicleDef, relYaw: number): [number, number] {
  const lo = def.minElev ?? -0.15, hi = def.maxElev ?? 0.35;
  const rear = smoothstep(1.9, 2.5, Math.abs(wrapAngle(relYaw)));
  return [lo + (Math.max(lo, def.rearMinElev ?? -0.03) - lo) * rear, hi];
}

export function aimTurret(s: PhysState, def: VehicleDef, dt: number, mods: Mods = FULL_MODS) {
  const piv = turretWorld(s, def, _v);
  const tru = gunOrigin(s, def, new Vector3());
  const d = _v2.set(s.ax - piv.x, s.ay - piv.y, s.az - piv.z);
  _q.copy(s.q).invert();
  d.applyQuaternion(_q);
  const wantYaw = Math.atan2(d.x, d.z);
  s.ty = approachAngle(s.ty, wantYaw, (def.traverse ?? 0.7) * dt * mods.turret);
  // elevation limits follow the bearing the turret is at now, so the barrel never dips into the hull
  const [lo, hi] = elevLimits(def, s.ty);
  // elevation is laid from the trunnion, which sits above and ahead of the turret pivot; like the bearing it is
  // measured in hull coordinates (s.tp is relative to the hull), so a pitched or rolled hull is taken into account
  const tl = tru.set(s.ax - tru.x, s.ay - tru.y, s.az - tru.z).applyQuaternion(_q);
  const wantPitch = clamp(Math.atan2(tl.y, Math.hypot(tl.x, tl.z)), lo, hi);
  s.tp = approach(s.tp, wantPitch, (def.elevate ?? 0.3) * dt * Math.max(0.3, mods.turret));
  s.tp = clamp(s.tp, lo, hi);
}

/** Direction the gun barrel points (world). */
export function gunDir(s: PhysState, out = new Vector3()) {
  out.set(Math.sin(s.ty) * Math.cos(s.tp), Math.sin(s.tp), Math.cos(s.ty) * Math.cos(s.tp));
  return out.applyQuaternion(s.q);
}

/** Gun trunnion (elevation pivot) in world space: the turret pivot plus the trunnion offset turned with the turret. */
export function gunOrigin(s: PhysState, def: VehicleDef, out = new Vector3()) {
  const tp = def.turretPos ?? [0, 2, 0], gp = def.gunPivot;
  if (!gp) return turretWorld(s, def, out);
  const c = Math.cos(s.ty), sn = Math.sin(s.ty);
  return out.set(tp[0] + gp[0] * c + gp[2] * sn, tp[1] + gp[1], tp[2] - gp[0] * sn + gp[2] * c).applyQuaternion(s.q).add(_v3.set(s.x, s.y, s.z));
}

/** Muzzle in world space: trunnion plus the barrel along the gun direction (matches the model's muzzle node). */
export function muzzlePos(s: PhysState, def: VehicleDef, out = new Vector3()) {
  gunOrigin(s, def, out);
  const d = gunDir(s, _v2);
  return out.addScaledVector(d, def.gunLen ?? 4);
}

// ------------------------------------------------------------------------------------ ships
export function stepShip(s: PhysState, inp: Input, def: VehicleDef, dt: number, world: World, t: number, mods: Mods = FULL_MODS) {
  const L = def.shape.L as number, draft = def.shape.draft as number;
  const thr = clamp(inp.throttle, -0.4, 1);
  s.thr = thr;
  const target = (thr >= 0 ? thr * def.maxSpeed : thr * 2.5 * (def.reverse ?? 5)) * (1 - mods.flood * 0.55) * mods.engine;
  s.speed = approach(s.speed, target, def.accel * dt);
  const yr = inp.steer * def.turn * clamp(Math.abs(s.speed) / (def.maxSpeed * 0.35), 0.12, 1) * (s.speed < -0.3 ? -1 : 1);
  s.yaw = wrapAngle(s.yaw - yr * dt);
  const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
  const ox = s.x, oz = s.z;
  s.x += fx * s.speed * dt; s.z += fz * s.speed * dt;
  // grounding: check bow, stern and beam points
  const minDepth = -(draft * 0.7);
  const B = def.shape.B as number;
  const pts: [number, number][] = [[0, L * 0.48], [0, -L * 0.46], [B * 0.5, 0], [-B * 0.5, 0], [B * 0.35, L * 0.3], [-B * 0.35, L * 0.3]];
  // the map edge stops a ship moving further out, never back in (a ship left outside could not move at all)
  const out = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) - (world.half - 60);
  let blocked = out(s.x, s.z) > 0 && out(s.x, s.z) >= out(ox, oz);
  const rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw);
  for (const [lx, lz] of pts) {
    if (blocked) break;
    const px = s.x + rx * lx + fx * lz, pz = s.z + rz * lx + fz * lz;
    if (world.heightAt(px, pz) > minDepth || world.pierAt(px, pz, 2)) blocked = true;
  }
  if (blocked) { s.x = ox; s.z = oz; s.speed *= -0.25; }
  // wave motion & flooding
  const sinkY = -mods.flood * draft * 0.65;
  s.y = sinkY + Math.sin(t * 0.6 + s.x * 0.01) * 0.35;
  s.pitch = Math.sin(t * 0.45 + s.z * 0.01) * 0.006 + mods.flood * 0.02;
  s.roll = Math.sin(t * 0.37) * 0.012 + yr * 0.6 * Math.sign(s.speed);
  _e.set(-s.pitch, s.yaw, s.roll, 'YXZ');
  s.q.setFromEuler(_e);
  s.vx = fx * s.speed; s.vz = fz * s.speed; s.vy = 0;
  aimMounts(s, def, dt, mods);
}

/**
 * Geometry of a ship gun mount, shared by the 3D model, the server and the client's predictions: the trunnion
 * (elevation pivot) sits `up` above and `fwd` ahead of the mount's position along its bearing, each barrel is
 * `len` long from the trunnion and barrels are `gap` apart. Capital-ship main guns use the big gun-house layout.
 */
export interface MountGeom { up: number; fwd: number; len: number; gap: number; pair: number; lo: number; hi: number; rate: number; recoil: number; th: number; cal: number }
export function mountGeom(def: VehicleDef, slot: Extract<Slot, { kind: 'battery' }>, m: { scale: number }): MountGeom {
  const lo = slot.elev?.[0] ?? (def.cls === 'battleship' && !slot.secondary ? -0.05 : -0.15);
  const hi = slot.elev?.[1] ?? (def.cls === 'battleship' && !slot.secondary ? 0.785 : 1.2);
  const rate = slot.elevRate ?? (def.cls === 'battleship' && !slot.secondary ? 0.14 : 0.3);
  const main = def.cls === 'battleship' && !slot.secondary;
  const gs = slot.gun;
  if (gs) {
    // the breech end sits about a sixth of the barrel behind the trunnion; the rest runs out to the muzzle
    const cal = gs.cal / 1000, bl = cal * gs.calib;
    return { up: main ? 0 : -0.6 + gs.th, fwd: gs.tr, len: bl * 0.84, gap: gs.gap, pair: gs.pair ?? 0, lo, hi, rate, recoil: Math.max(0.25, cal * 3), th: gs.th, cal };
  }
  // battleship secondaries are drawn (and fire) at 1.7x their nominal scale so 5-6 in mounts read at a realistic size
  const s = def.cls === 'battleship' && slot.secondary ? m.scale * 1.7 : m.scale;
  if (main) return { up: 0, fwd: 4.5 * s, len: 17 * s, gap: 2.3 * s, pair: 0, lo, hi, rate, recoil: 1.25 * s, th: 1.8 * s, cal: 0.4 * s };
  return { up: -0.6 + 1.3 * s, fwd: 2 * s, len: 6.5 * s, gap: 1.6 * s, pair: 0, lo, hi, rate, recoil: 0.55 * s, th: 1.3 * s, cal: 0.12 * s };
}

/** Sideways offset of barrel `b` of an `n`-gun mount from the mount's centre line (quadruple mounts in two halves). */
export function barrelLat(g: MountGeom, n: number, b: number) {
  if (n === 4 && g.pair > 0) return (b < 2 ? -1 : 1) * g.pair / 2 + (b % 2 === 0 ? -1 : 1) * g.gap / 2;
  return (b - (n - 1) / 2) * g.gap;
}

const _m1 = new Vector3(), _m2 = new Vector3(), _mq = new Quaternion();
/**
 * World position of a barrel's muzzle and the direction it points, from the mount's current bearing (relative
 * to the hull) and elevation. The trunnion follows the hull (heave, pitch and roll); the guns are stabilised,
 * so their direction uses only the hull's heading. Returns the muzzle in `out` and the unit direction in `dir`.
 */
export function barrelMuzzle(s: PhysState, def: VehicleDef, wi: number, mi: number, b: number, out: Vector3, dir: Vector3) {
  const slot = def.weapons[wi] as Extract<Slot, { kind: 'battery' }>, m = slot.turrets[mi], g = mountGeom(def, slot, m);
  const yawRel = s.mounts[wi]?.[mi] ?? m.facing, el = s.mountsP?.[wi]?.[mi] ?? 0;
  const lat = barrelLat(g, m.barrels, b);
  // trunnion of this barrel in hull coordinates, then into the world with the full hull attitude
  const sy = Math.sin(yawRel), cy = Math.cos(yawRel);
  _m1.set(m.x + sy * g.fwd + cy * lat, m.y + g.up, m.z + cy * g.fwd - sy * lat).applyQuaternion(s.q).add(_m2.set(s.x, s.y, s.z));
  const wy = s.yaw + yawRel;
  dir.set(Math.sin(wy) * Math.cos(el), Math.sin(el), Math.cos(wy) * Math.cos(el));
  return out.copy(_m1).addScaledVector(dir, g.len);
}

// --- fast elevation solver: per-shell table of trajectories, so every mount can be laid every tick
interface PTab { p0: number; dp: number; xs: Float32Array[]; ys: Float32Array[] }
const pTabs = new Map<string, PTab>();
const PT_N = 241, PT_LO = -0.25, PT_HI = 0.85, PT_EVERY = 2;
function pitchTable(shell: { id: string; vel: number; drag: number }): PTab {
  let tab = pTabs.get(shell.id);
  if (tab) return tab;
  const dp = (PT_HI - PT_LO) / (PT_N - 1), xs: Float32Array[] = [], ys: Float32Array[] = [];
  for (let i = 0; i < PT_N; i++) {
    const pitch = PT_LO + i * dp;
    const p = { x: 0, y: 0, z: 0, vx: Math.cos(pitch) * shell.vel, vy: Math.sin(pitch) * shell.vel, vz: 0 };
    const X: number[] = [0], Y: number[] = [0];
    for (let tick = 1; tick < 4000; tick++) {
      const sub = shellSubsteps(Math.hypot(p.vx, p.vy)), h = SIM_DT / sub;
      for (let k = 0; k < sub; k++) shellStep(p, shell.drag, h);
      if (tick % PT_EVERY === 0) { X.push(p.x); Y.push(p.y); }
      if (p.vy < 0 && p.y < -3000) break;
    }
    xs.push(Float32Array.from(X)); ys.push(Float32Array.from(Y));
  }
  tab = { p0: PT_LO, dp, xs, ys };
  pTabs.set(shell.id, tab);
  return tab;
}
function tabHeight(xs: Float32Array, ys: Float32Array, dist: number) {
  if (dist > xs[xs.length - 1]) return -1e9;
  let lo = 0, hi = xs.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (xs[mid] < dist) lo = mid; else hi = mid; }
  const f = (dist - xs[lo]) / Math.max(1e-6, xs[hi] - xs[lo]);
  // quadratic blend through the next sample keeps the error far below a metre between table points
  return ys[lo] + (ys[hi] - ys[lo]) * f;
}
/** Low-trajectory elevation for a shell to reach (dist, dy) from the muzzle, from the cached table; null if out of reach. */
export function shellPitchFast(shell: { id: string; vel: number; drag: number }, dist: number, dy: number, maxPitch = 0.785): number | null {
  const t = pitchTable(shell);
  let prev = tabHeight(t.xs[0], t.ys[0], dist);
  if (prev >= dy) return t.p0;
  const iMax = Math.min(PT_N - 1, Math.floor((maxPitch - t.p0) / t.dp));
  for (let i = 1; i <= iMax; i++) {
    const h = tabHeight(t.xs[i], t.ys[i], dist);
    if (h >= dy) { const f = (dy - prev) / Math.max(1e-6, h - prev); return t.p0 + (i - 1 + f) * t.dp; }
    if (h < prev - 1 && prev > -1e8) return null; // past the maximum-range elevation
    prev = h;
  }
  return null;
}

/** Train and elevate ship turrets toward the aim point within their arcs and elevation limits. */
export function aimMounts(s: PhysState, def: VehicleDef, dt: number, mods: Mods = FULL_MODS) {
  const P = s.mountsP ?? (s.mountsP = []);
  def.weapons.forEach((w, wi) => {
    if (w.kind !== 'battery') return;
    const arr = s.mounts[wi] || (s.mounts[wi] = w.turrets.map((m) => m.facing));
    const pa = P[wi] || (P[wi] = w.turrets.map(() => 0));
    const shell = w.shells[s.shellSel?.[wi] ?? 0] ?? w.shells[0];
    w.turrets.forEach((m, mi) => {
      const want = mountWantYaw(s, m.x, m.y, m.z);
      const rel = wrapAngle(want - m.facing);
      const lim = clamp(rel, -m.arc, m.arc);
      arr[mi] = approachAngle(arr[mi] ?? 0, wrapAngle(m.facing + lim), w.traverse * dt * mods.turret);
      const g = mountGeom(def, w, m);
      const el = mountWantElev(s, def, wi, mi, shell);
      // the elevation floor follows the bearing the mount is at now (firing cut-outs over the ship's own structure)
      const lo = mountLoAt(g.lo, m, wrapAngle(arr[mi] - m.facing));
      pa[mi] = clamp(approach(pa[mi] ?? 0, el ?? g.hi, g.rate * dt * Math.max(0.3, mods.turret)), lo, g.hi);
    });
  });
}

/** Lowest elevation of a mount at a bearing relative to its facing: its depression limit, raised by any firing cut-out. */
export function mountLoAt(lo: number, m: { cuts?: [number, number, number][] }, rel: number) {
  if (m.cuts) for (const [a, b, e] of m.cuts) if (rel >= a && rel <= b && e > lo) lo = e;
  return lo;
}

/** Elevation a mount needs to put the selected shell on the aim point (null when it is out of range). */
export function mountWantElev(s: PhysState, def: VehicleDef, wi: number, mi: number, shell: ShellSpec) {
  const w = def.weapons[wi] as Extract<Slot, { kind: 'battery' }>, m = w.turrets[mi], g = mountGeom(def, w, m);
  const p = _v.set(m.x, m.y + g.up, m.z).applyQuaternion(s.q);
  const px = s.x + p.x, py = s.y + p.y, pz = s.z + p.z;
  const dist = Math.hypot(s.ax - px, s.az - pz), dy = s.ay - py;
  // solve from the muzzle, not the trunnion: shorten by the barrel and correct once
  let el = shellPitchFast(shell, dist, dy, g.hi);
  if (el !== null) { const e2 = shellPitchFast(shell, Math.max(1, dist - g.len * Math.cos(el)), dy - g.len * Math.sin(el), g.hi); if (e2 !== null) el = e2; }
  return el === null ? null : clamp(el, g.lo, g.hi);
}

export function mountWantYaw(s: PhysState, mx: number, my: number, mz: number) {
  const p = _v.set(mx, my, mz).applyQuaternion(s.q);
  const dx = s.ax - (s.x + p.x), dz = s.az - (s.z + p.z);
  const a = Math.atan2(dx, dz);
  return wrapAngle(a - s.yaw);
}

/** Bearing laid within 2 mrad and elevation within 1.5 mrad of the solution: the guns may fire. */
export function mountCanFire(s: PhysState, def: VehicleDef, wi: number, mi: number) {
  const w = def.weapons[wi];
  if (w.kind !== 'battery') return false;
  const m = w.turrets[mi];
  const want = mountWantYaw(s, m.x, m.y, m.z);
  const rel = wrapAngle(want - m.facing);
  if (Math.abs(rel) > m.arc) return false;
  if (Math.abs(wrapAngle(want - (s.mounts[wi]?.[mi] ?? 0))) >= 0.002) return false;
  const shell = w.shells[s.shellSel?.[wi] ?? 0] ?? w.shells[0];
  const el = mountWantElev(s, def, wi, mi, shell);
  if (el === null) return false;
  // a solution below a firing cut-out would put the shells into the ship's own structure: hold fire
  if (el < mountLoAt(mountGeom(def, w, m).lo, m, rel) - 0.0005) return false;
  return Math.abs(el - (s.mountsP?.[wi]?.[mi] ?? 0)) < 0.0015;
}

// ------------------------------------------------------------------------------------ generic
export function stepVehicle(s: PhysState, inp: Input, def: VehicleDef, dt: number, world: World, t: number, mods: Mods = FULL_MODS) {
  s.ax = inp.ax; s.ay = inp.ay; s.az = inp.az;
  if (isAir(def.cls)) stepAir(s, inp, def, dt, world, mods);
  else if (isGround(def.cls)) stepGround(s, inp, def, dt, world, mods);
  else if (isNaval(def.cls)) stepShip(s, inp, def, dt, world, t, mods);
}

export const DRAG_SCALE = 0.12;
/** Server simulation step; projectiles are integrated with exactly this step on both sides. */
export const SIM_DT = 1 / 40;

/**
 * Number of integration sub-steps the server uses for a projectile moving at `speed` during one tick.
 * Client-side prediction (sight compensation, gun marker) uses the same stepping so the predicted
 * trajectory is the trajectory the server will fly.
 */
export const shellSubsteps = (speed: number) => Math.max(1, Math.ceil((speed * SIM_DT) / 45));

/** Advance a shell one integration step (semi-implicit Euler with quadratic drag), in place. */
export function shellStep(p: { x: number; y: number; z: number; vx: number; vy: number; vz: number }, drag: number, h: number) {
  const v = Math.hypot(p.vx, p.vy, p.vz);
  const kd = drag * DRAG_SCALE * v;
  p.vx -= p.vx * kd * h; p.vy -= (p.vy * kd + 9.81) * h; p.vz -= p.vz * kd * h;
  p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h;
}

/** Height of the shell path (relative to the muzzle) when it has travelled `dist` horizontally; -1e9 if it never gets there. */
function shellHeightAt(vel: number, drag: number, pitch: number, dist: number, maxT: number): number {
  const p = { x: 0, y: 0, z: 0, vx: Math.cos(pitch) * vel, vy: Math.sin(pitch) * vel, vz: 0 };
  let t = 0;
  while (t < maxT) {
    const sub = shellSubsteps(Math.hypot(p.vx, p.vy)), h = SIM_DT / sub;
    for (let k = 0; k < sub; k++) {
      const x0 = p.x, y0 = p.y;
      shellStep(p, drag, h);
      if (p.x >= dist) { const f = (dist - x0) / Math.max(1e-6, p.x - x0); return y0 + (p.y - y0) * f; }
      if (p.vy < 0 && p.y < -4000) return -1e9;
    }
    t += SIM_DT;
  }
  return -1e9;
}

/**
 * Elevation (radians) that puts a shell `dist` metres away horizontally and `dy` metres higher than the
 * muzzle, on the low trajectory, using the server's own integrator. null when out of reach.
 */
export function solveShellPitch(shell: { vel: number; drag: number }, dist: number, dy: number, maxPitch = 0.75, maxT = 60): number | null {
  let lo = -0.35, hi = maxPitch;
  if (shellHeightAt(shell.vel, shell.drag, hi, dist, maxT) < dy) return null;
  if (shellHeightAt(shell.vel, shell.drag, lo, dist, maxT) > dy) return lo;
  for (let it = 0; it < 24; it++) { const mid = (lo + hi) / 2; if (shellHeightAt(shell.vel, shell.drag, mid, dist, maxT) < dy) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

const rangeCache = new Map<string, number>();
/** Longest horizontal reach of a shell fired at the highest elevation ship guns use (same drag model as the server). */
export function shellMaxRange(shell: { id: string; vel: number; drag: number }, maxPitch = 0.75): number {
  const key = shell.id + ':' + maxPitch;
  const c = rangeCache.get(key); if (c !== undefined) return c;
  const p = { x: 0, y: 0, z: 0, vx: Math.cos(maxPitch) * shell.vel, vy: Math.sin(maxPitch) * shell.vel, vz: 0 };
  for (let i = 0; i < 8000; i++) {
    const sub = shellSubsteps(Math.hypot(p.vx, p.vy)), h = SIM_DT / sub;
    for (let k = 0; k < sub; k++) shellStep(p, shell.drag, h);
    if (p.y < 0 && p.vy < 0) break;
  }
  rangeCache.set(key, p.x);
  return p.x;
}

/** Simple ballistic solve: elevation angle for a projectile to hit a horizontal distance with height delta. */
export function ballisticPitch(v: number, dist: number, dy: number, g = 9.81): number | null {
  const v2 = v * v;
  const disc = v2 * v2 - g * (g * dist * dist + 2 * dy * v2);
  if (disc < 0) return null;
  return Math.atan((v2 - Math.sqrt(disc)) / (g * dist));
}

export const inMap = (x: number, z: number) => Math.abs(x) < HALF && Math.abs(z) < HALF;
