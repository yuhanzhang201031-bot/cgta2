import { kurskPick } from './kursk';
import { duelPilot } from './duelAi';
import { glidePilot } from './engineAi';
import { GENTLE_GRADE, inSpan, lanePoint, waitAtMouth } from './mapFit';
import { landingPilot } from './landingAi';
import { duelBotPick } from './duelMatch';
import { airFrontPick, isAirFront } from './airfront';
import { offlineHull } from './fleet';
// Bot behaviour for every vehicle class, plus drones and fixed laser sites.
import { Vector3 } from 'three';
import type { Ent } from './entity';
import type { Match, MatchPlayer } from './match';
import { clamp, wrapAngle } from './noise';
import { airAutopilot, forwardOf, gunDir, pitchForLoad, sustainedLoad, turretWorld, upOf } from './physics';
import { ALL_VEHICLES, MissileSpec, VEHICLES, isAir, isGround, isNaval } from './vehicles';
import { segParam } from './world';
import { findGroundPath, findShipPath } from './nav';
import type { PhysicsFlight } from './flight/v165';
import { airfieldAim, onAirfieldBox, predictFall } from './bombfall';
import { PILOT } from './radar/pilot';

interface Brain {
  /** airfield strike: the warning for the defenders has been sent */
  raidWarned?: boolean;
  /** airfield strike: this sortie's aiming error (m) and whether the stick has started falling */
  raidOff?: [number, number]; dropped?: boolean;
  kind: string; trig: number; ws: number; t: number;
  target: number; retarget: number; wp: [number, number] | null;
  stuck: number; reverse: number; steerBias: number;
  aimErr: Vector3; aimErrT: number; fireCd: number[]; flareCd: number; smokeUsed: boolean; repairCd: number;
  holdT: number; bombCd: number;
  /** Ground route: [x, z] pairs to the goal, the next one to drive to, where and when it was planned. */
  path: number[] | null; pathI: number; pathGoal: [number, number] | null; pathFrom: [number, number]; pathT: number; replan: boolean;
  /** Air capture: this jet works the zones (half of each team's jets), and is crossing one, holding the heading. */
  capper: boolean; zonePass: boolean;
  /** Post-stall: seconds the limiter has been off this time, and the wait before it may go off again. */
  pstT: number; pstCd: number;
  /** Radar rooms: seconds left looking around where a target was lost; beaming a radar that locked it, and the wait before it may again. */
  lookT?: number; beamT?: number; beamCd?: number; beamTo?: number; beamSide?: number; lowT?: number; standT?: number; seekTo?: number; seekT?: number;
}

const newBrain = (kind: string): Brain => ({ kind, trig: 0, ws: 1, t: 0, target: -1, retarget: 0, wp: null, stuck: 0, reverse: 0, steerBias: 0, aimErr: new Vector3(), aimErrT: 0, fireCd: new Array(12).fill(0), flareCd: 0, smokeUsed: false, repairCd: 0, holdT: 0, bombCd: 0, path: null, pathI: 0, pathGoal: null, pathFrom: [0, 0], pathT: -99, replan: false, capper: false, zonePass: false, pstT: 0, pstCd: 0 });

const CLASS_WEIGHT: Record<string, Record<string, number>> = {
  air: { jet: 1 },
  ground: { tank: 0.68, atgm: 0.24, laser: 0.08 },
  naval: { battleship: 0.34, cruiser: 0.12, destroyer: 0.36, frigate: 0.18 },
  combined: { jet: 0.3, tank: 0.33, atgm: 0.11, laser: 0.05, battleship: 0.08, cruiser: 0.03, destroyer: 0.07, frigate: 0.03 },
};

/** The vehicle classes AI players may pick in a mode, most likely first (what a client can build ahead of the battle). */
export function botClasses(mode: string): string[] {
  const w = CLASS_WEIGHT[mode] ?? {};
  return Object.keys(w).filter((k) => w[k] > 0).sort((a, b) => w[b] - w[a]);
}

export function pickBotVehicle(m: Match, p: MatchPlayer): string | null {
  if (isAirFront(m.opts.front)) return airFrontPick(m.opts, p.team, m.rnd(), [...m.players.values()].filter((o) => o !== p && o.team === p.team && o.ent?.alive).map((o) => o.vid), m.opts.teamSize);
  if (m.opts.front) return kurskPick(m.opts, p.team, m.rnd());
  const duel = duelBotPick(m, p); if (duel) return duel; // local air battle with the offline-only aircraft
  const w = { ...CLASS_WEIGHT[m.opts.mode] };
  const teamEnts = [...m.ents.values()].filter((e) => e.alive && e.team === p.team && e.kind === 'veh');
  const count = (c: string) => teamEnts.filter((e) => e.def.cls === c).length;
  if (m.opts.mode === 'combined') {
    if (count('battleship') + count('cruiser') + count('destroyer') + count('frigate') >= 3) { w.battleship = 0; w.cruiser = 0; w.destroyer = 0; w.frigate = 0; }
    if (count('laser') >= 1) w.laser = 0;
  }
  let total = 0; for (const k in w) total += w[k];
  let r = m.rnd() * total, cls = 'tank';
  for (const k in w) { r -= w[k]; if (r <= 0) { cls = k; break; } }
  const list = ALL_VEHICLES.filter((v) => v.cls === cls && !offlineHull(v.id));
  if (!list.length) return null;
  return list[Math.floor(m.rnd() * list.length)].id;
}

export function updateBot(m: Match, e: Ent, p: MatchPlayer | null, dt: number) {
  if (!e.brain || e.brain.t === undefined) e.brain = newBrain(e.brain?.kind ?? e.kind);
  const b = e.brain as Brain;
  b.t += dt;
  // release single-shot triggers after one tick so the next press registers as a new edge
  b.trig = 0;
  b.fireCd = b.fireCd.map((c) => c - dt);
  const skill = p?.skill ?? 0.6;
  b.aimErrT -= dt;
  if (b.aimErrT <= 0) { b.aimErrT = 1.2 + m.rnd() * 1.5; b.aimErr.set(m.rnd() - 0.5, m.rnd() - 0.5, m.rnd() - 0.5).multiplyScalar(2 * (1 - skill)); }
  if (e.kind === 'site') return siteBot(m, e, b, dt);
  if (e.kind === 'drone') return droneBot(m, e, b, dt);
  const c = e.def.cls;
  if (isAir(c)) jetBot(m, e, b, dt, skill);
  else if (isGround(c)) groundBot(m, e, b, dt, skill);
  else if (isNaval(c)) shipBot(m, e, b, dt, skill);
}

// ---------------------------------------------------------------------------- helpers
function enemies(m: Match, e: Ent, filter: (t: Ent) => boolean, maxDist: number) {
  const out: { t: Ent; d: number }[] = [];
  for (const t of m.ents.values()) {
    if (!t.alive || t.team === e.team || !filter(t)) continue;
    const d = Math.hypot(t.s.x - e.s.x, t.s.y - e.s.y, t.s.z - e.s.z);
    if (d < maxDist) out.push({ t, d });
  }
  out.sort((a, b) => a.d - b.d);
  return out;
}

/**
 * The enemy laser air defence (fixed site or laser vehicle) whose beam reaches furthest past the point, if any reaches
 * within `pad` metres of it: the beam's range is a slant distance, so height above the emitter counts.
 */
function laserCover(m: Match, team: number, x: number, y: number, z: number, pad = 0) {
  let best: { t: Ent; d: number; r: number } | null = null;
  for (const t of m.ents.values()) {
    if (!t.alive || t.team === team || !t.laser) continue;
    const r = (t.wpn.find((w) => w.slot.kind === 'laser')?.slot as { range?: number } | undefined)?.range ?? 3300;
    const d = Math.hypot(t.s.x - x, t.s.y - y, t.s.z - z);
    if (d < r + pad && (!best || d - r < best.d - best.r)) best = { t, d, r };
  }
  return best;
}

function slotIndex(e: Ent, pred: (s: any) => boolean) { return e.wpn.findIndex((w) => pred(w.slot)); }
function press(b: Brain, i: number) { if (i >= 0) b.trig |= 1 << i; }

function steerTo(e: Ent, x: number, z: number) {
  const want = Math.atan2(x - e.s.x, z - e.s.z);
  const diff = wrapAngle(want - e.s.yaw);
  return { steer: clamp(-diff * 2.2, -1, 1), diff };
}

// One route search per match per tick at most, so several bots replanning at once do not stall a server tick.
const lastSearch = new WeakMap<Match, number>();

/**
 * Where a ground bot or ship should steer to reach (gx, gz): the next point of a route round buildings, water and
 * steep ground, or for a ship round land and shallows (see nav.ts), planned again when the goal moves, the bot strays
 * from the route, it was stuck, or the route is old. Straight at the goal when it is close or no route is found.
 */
const ROUTE = {
  ground: { near: 30, stray: 40, moved: 30, share: 0.15, age: 15, reach: 10, find: findGroundPath },
  ship: { near: 300, stray: 250, moved: 200, share: 0.2, age: 20, reach: 90, find: findShipPath },
};
function routeTo(m: Match, e: Ent, b: Brain, gx: number, gz: number, kind: 'ground' | 'ship' = 'ground'): [number, number] {
  const s = e.s, R = ROUTE[kind];
  const dGoal = Math.hypot(gx - s.x, gz - s.z);
  if (dGoal < R.near) return [gx, gz];
  let off = 0;
  if (b.path) {
    const i = b.pathI, P = b.path;
    const ax = i > 0 ? P[2 * i - 2] : b.pathFrom[0], az = i > 0 ? P[2 * i - 1] : b.pathFrom[1];
    off = segParam(s.x, s.z, ax, az, P[2 * i], P[2 * i + 1]).d;
  }
  const moved = b.pathGoal ? Math.hypot(gx - b.pathGoal[0], gz - b.pathGoal[1]) : Infinity;
  const stale = !b.path || b.replan || off > R.stray || moved > Math.max(R.moved, dGoal * R.share) || b.t - b.pathT > R.age;
  if (stale && b.t - b.pathT > 1.5 && lastSearch.get(m) !== m.t) {
    lastSearch.set(m, m.t);
    // 离线房间：坦克的路线不走太陡的坡（mapFit.ts GENTLE_GRADE），没有这样的路再按原来的坡度找
    b.path = (kind === 'ground' && m.mapFit ? findGroundPath(m.w, s.x, s.z, gx, gz, undefined, GENTLE_GRADE) : null) ?? R.find(m.w, s.x, s.z, gx, gz);
    b.pathI = 0; b.pathGoal = [gx, gz]; b.pathFrom = [s.x, s.z]; b.replan = false;
    b.pathT = b.path ? b.t : b.t + 6; // a failed search is costly: wait longer before the next try
  }
  const P = b.path;
  if (!P) return [gx, gz];
  const last = P.length / 2 - 1;
  while (b.pathI < last && Math.hypot(P[2 * b.pathI] - s.x, P[2 * b.pathI + 1] - s.z) < R.reach) b.pathI++;
  return b.pathI === last ? [gx, gz] : [P[2 * b.pathI], P[2 * b.pathI + 1]];
}

/** The capture point a bot should go for: the nearest not held by its team (all of them once it holds every one). */
function objectiveCap(m: Match, e: Ent, kind: 'land' | 'sea', air = false) {
  const caps = m.caps.filter((c) => c.kind === kind);
  if (!caps.length) return null;
  const want = caps.filter((c) => c.owner !== e.team);
  const list = want.length ? want : caps;
  // prefer closest, with a stable per-entity tie breaker so bots spread out; jets take zones out of reach of enemy
  // laser air defence first (counted 300 m up, where they cross them)
  const key = (c: typeof caps[number]) => Math.hypot(c.x - e.s.x, c.z - e.s.z) * (1 + ((e.id * 7 + c.id.charCodeAt(0)) % 5) * 0.12) +
    (air && laserCover(m, e.team, c.x, Math.max(m.w.heightAt(c.x, c.z), 0) + 300, c.z) ? 6000 : 0);
  return list.reduce((a, c) => (key(c) < key(a) ? c : a));
}

function objectivePoint(m: Match, e: Ent, kind: 'land' | 'sea'): [number, number] {
  const cap = objectiveCap(m, e, kind);
  if (cap) return [cap.x, cap.z];
  // deathmatch: head toward the enemy side
  const other = m.w.spawns[1 - e.team];
  const sp = kind === 'sea' ? other.naval[0] : other.ground[0];
  const mid = kind === 'sea' ? m.w.captures.find((c) => c.kind === 'sea') : m.w.captures.find((c) => c.kind === 'land');
  if (mid && Math.hypot(mid.x - e.s.x, mid.z - e.s.z) > 400) return [mid.x, mid.z];
  return sp ? [sp.x, sp.z] : [0, 0];
}

// ---------------------------------------------------------------------------- jets
function jetBot(m: Match, e: Ent, b: Brain, dt: number, skill: number) {
  if (glidePilot(m, e, b, dt, skill)) return; // an engine has stopped (engineAi.ts)
  if (duelPilot(m, e, b, dt, skill)) return; // propeller aircraft and heavy bombers (duelAi.ts)
  if (m.mapFit && landingPilot(m, e, b, dt)) return; // 离线房间：弹打光或重伤就回机场降落（landingAi.ts）
  const s = e.s, def = e.def, inp = e.inp;
  const pos = e.pos();
  const fwd = forwardOf(s.q, new Vector3());
  const agl = s.y - m.w.heightAt(s.x, s.z);
  inp.throttle = 1; inp.ab = s.speed < def.maxSpeed * 0.92; inp.brake = false;
  inp.ax = s.x + fwd.x * 2000; inp.ay = s.y + fwd.y * 2000; inp.az = s.z + fwd.z * 2000;
  if (s.onGround) {
    inp.pitch = s.speed > (def.stall ?? 50) * 1.25 ? 0.7 : 0; inp.roll = 0; inp.yaw = 0; inp.steer = 0; inp.ab = true;
    return;
  }
  if (s.gear && agl > 40) s.gear = false;
  // target selection
  b.retarget -= dt;
  const R = m.radar;
  const strike = e.wpn.some((w) => w.slot.kind === 'bomb' || (w.slot.kind === 'missile' && w.slot.missile.targets !== 'air'));
  // airfield strike aircraft: while it has bombs, it flies at the other side's airfield and bombs it from above the
  // reach of the airfield's laser air defence, releasing when the predicted fall lands inside the target box
  const bombI = e.striker ? e.wpn.findIndex((w) => w.slot.kind === 'bomb' && w.ammo > 0) : -1;
  if (e.striker && bombI < 0) { e.striker = false; m.strikeNext[e.team] = m.t + 90 + m.rnd() * 50; }
  const raid = e.striker && m.strikeOn ? m.w.airfields.find((a) => a.team !== e.team) : undefined;
  if (raid) b.target = -1;
  // air capture: half of each team's jets (every other one by id) work the zones while any is not held, and only take
  // shots at aircraft close in front of them; the rest fly top cover and hunt
  if (b.retarget <= 0 && m.opts.mode === 'air') {
    const jets: number[] = [];
    for (const o of m.ents.values()) if (o.alive && o.kind === 'veh' && o.team === e.team && isAir(o.def.cls)) jets.push(o.id);
    jets.sort((a, c) => a - c);
    b.capper = m.caps.length > 0 && jets.indexOf(e.id) % 2 === 0 && m.caps.some((c) => c.owner !== e.team || c.contested);
  }
  const capper = b.capper && m.opts.mode === 'air';
  if (b.retarget <= 0 && !raid) {
    b.retarget = 1.5;
    // aircraft inside the reach of enemy laser air defence are left alone (chasing them there was how most bot jets
    // lost to lasers); the nearest one outside it is the target
    // with the radar rules on, only aircraft this pilot's own radar or eyes have found
    const near = R ? (ok: (t: Ent) => boolean, max: number) => R.pilots.enemies(e, ok, max) : (ok: (t: Ent) => boolean, max: number) => enemies(m, e, ok, max);
    const held = R ? R.guiding(e) : -1; // a radar missile in the air still needs its target kept in the beam
    const air = near((t) => (isAir(t.def.cls) || t.kind === 'drone') && !laserCover(m, e.team, t.s.x, t.s.y, t.s.z, 300), capper ? 1500 : 7500);
    // one under its own base's laser defence comes second, but it is not ignored: a missile reaches in from outside
    const guarded = R && !air.length && !capper ? near((t) => isAir(t.def.cls), 6500) : [];
    if (held >= 0 && R!.pilots.picture(e, held)) b.target = held;
    else if (air.length) b.target = air[0].t.id;
    else if (guarded.length) b.target = guarded[0].t.id;
    else if (strike) {
      const g = near((t) => !isAir(t.def.cls) && t.kind !== 'drone', 9000);
      b.target = g.length ? g[0].t.id : -1;
    } else b.target = -1;
    // the 200 km map: nobody close, so go for the nearest one the radar holds far out (the same distance, grown like the
    // radars). A jet with ground weapons keeps to its ground job where there are ground targets
    if (b.target < 0 && R && R.reach > 1 && !capper && (!strike || m.opts.mode === 'air')) {
      const out = near((t) => isAir(t.def.cls) && !laserCover(m, e.team, t.s.x, t.s.y, t.s.z, 300), 7500 * R.reach);
      if (out.length) b.target = out[0].t.id;
    }
  }
  let tgt = R ? R.pilots.picture(e, b.target) : m.ents.get(b.target);
  // out of sight: it flies to where the target was last seen, looks around there, then gives it up
  if (R) { b.lookT = Math.max(0, (b.lookT ?? 0) - dt); if (tgt && R.pilots.arrived(e, b.target)) { b.target = -1; tgt = undefined; b.lookT = 6; } }
  if (capper && tgt && tgt.alive) {
    // a zone worker lets go of an aircraft that is not close in front (no turning fights away from the zone)
    const rx = tgt.s.x - s.x, ry = tgt.s.y - s.y, rz = tgt.s.z - s.z, rd = Math.hypot(rx, ry, rz);
    if (rd > 1800 || (rx * fwd.x + ry * fwd.y + rz * fwd.z) < rd * 0.8 || ry > 250) { b.target = -1; tgt = undefined; }
  }
  let dir: Vector3;
  if (raid) {
    const [ax, az] = airfieldAim(raid), gy = Math.max(0, m.w.heightAt(ax, az));
    const dh = Math.hypot(ax - s.x, az - s.z), cruise = gy + 3900;
    dir = new Vector3(ax - s.x, 0, az - s.z).normalize();
    dir.y = clamp((cruise - s.y) / 1500, -0.3, 0.45);
    // weaker pilots aim worse: an error of up to about 450 m (easy) or 220 m (normal) for the whole sortie
    if (!b.raidOff) { const k = (1 - skill) * 450; b.raidOff = [(m.rnd() - 0.5) * 2 * k, (m.rnd() - 0.5) * 2 * k]; }
    const [ox, oz] = b.raidOff;
    b.ws = bombI; inp.ax = ax + ox; inp.ay = gy; inp.az = az + oz;
    b.bombCd -= dt;
    if (dh < 14000) {
      const f = predictFall((x, z) => m.w.heightAt(x, z), s.x, s.y, s.z, s.vx, s.vy, s.vz);
      const inBox = f.hit && onAirfieldBox(raid, f.x - ox, f.z - oz, -25);
      // one pass: the whole stick goes while the fall lands in the box, then the sortie is over and it heads home
      if (inBox && b.bombCd <= 0) { press(b, bombI); b.bombCd = 0.45; b.dropped = true; }
      else if (!inBox && b.dropped) { e.striker = false; m.strikeNext[e.team] = m.t + 90 + m.rnd() * 50; }
    }
    if (!b.raidWarned && dh < 10000) { b.raidWarned = true; m.event({ k: 'raid', team: raid.team, e: e.id }); }
  } else if (tgt && tgt.alive) {
    const tp = tgt.pos();
    const d = tp.distanceTo(pos);
    if (isAir(tgt.def.cls) || tgt.kind === 'drone') {
      const tof = d / (s.speed + 1000);
      tp.addScaledVector(tgt.vel(new Vector3()), tof);
      dir = tp.sub(pos).normalize();
    } else {
      // ground attack run: approach at altitude then dive
      if (d > 3500) { dir = new Vector3(tp.x - s.x, 0, tp.z - s.z).normalize(); dir.y = clamp((m.w.heightAt(tp.x, tp.z) + 1300 - s.y) / 1500, -0.3, 0.4); }
      else dir = tp.sub(pos).normalize();
    }
  } else if (R && (b.lookT ?? 0) > 0) {
    const k = e.id % 2 ? 0.8 : -0.8; dir = new Vector3(fwd.x + fwd.z * k, 0, fwd.z - fwd.x * k).normalize(); // a level turn, looking around
  } else {
    const zone = m.opts.mode === 'air' ? objectiveCap(m, e, 'land', true) : null;
    if (zone && (zone.owner !== e.team || zone.contested)) {
      // air capture: zones count only jets under 600 m, and a jet turns too wide to circle inside one, so come down
      // to about 300 m on the way in and fly straight passes through the middle: hold the heading across the zone and
      // out the far side, then turn back (a level turn, see below) for the next pass. Slower flying turns tighter.
      const dc = Math.hypot(zone.x - s.x, zone.z - s.z);
      if (dc < zone.r * 0.3) b.zonePass = true;
      else if (dc > zone.r * 1.15) b.zonePass = false;
      if (b.zonePass) dir = new Vector3(fwd.x, 0, fwd.z).normalize();
      else dir = new Vector3(zone.x - s.x, 0, zone.z - s.z).normalize();
      const want = Math.max(m.w.heightAt(zone.x, zone.z), 0) + 300 + clamp((dc - zone.r - 400) * 0.25, 0, 1100);
      dir.y = clamp((want - s.y) / 900, dc < zone.r + 2500 ? -0.55 : -0.3, 0.5);
      // about 200 m/s around the zone: near corner speed, so the turn back is tight without bleeding the jet slow
      if (dc < zone.r + 3000) { inp.ab = s.speed < 170; inp.throttle = s.speed > 235 ? 0.3 : 1; inp.brake = s.speed > 290; }
    } else {
      let [ox, oz] = zone ? [zone.x, zone.z] : objectivePoint(m, e, 'land');
      // nothing to fight: patrol, but not over the enemy base's laser air defence (wait for its aircraft to come out)
      // a point near the middle of the map, spread by jet, takes its place
      if (laserCover(m, e.team, ox, Math.max(m.w.heightAt(ox, oz), 0) + 1400, oz, 300)) {
        const a = (e.id % 6) * 1.047;
        [ox, oz] = [Math.sin(a) * 1200, Math.cos(a) * 1200];
      }
      dir = new Vector3(ox - s.x, 0, oz - s.z).normalize();
      dir.y = clamp((m.w.heightAt(ox, oz) + 1400 - s.y) / 1200, -0.3, 0.5);
    }
  }
  // keep out of the reach of enemy laser air defence (unless attacking it, or working a zone it covers): inside, or
  // within 600 m of it, turn away from the emitter, or climb out of reach when that is the shorter way
  if (!(capper && !(tgt && tgt.alive)) && !raid) {
    const cover = laserCover(m, e.team, s.x, s.y, s.z, 600);
    if (cover && cover.t.id !== tgt?.id) {
      const c = cover.t.s, dh = Math.hypot(s.x - c.x, s.z - c.z);
      const climbNeed = dh < cover.r + 600 ? Math.sqrt((cover.r + 600) ** 2 - dh * dh) - (s.y - c.y) : 0;
      const w = clamp((cover.r + 600 - cover.d) / 600, 0, 1);
      const away = new Vector3(s.x - c.x, 0, s.z - c.z).normalize();
      // climbing costs speed: only a fast jet a short climb from the edge of the beam's reach goes over it
      if (climbNeed < 600 && s.speed > (def.stall ?? 50) * 3.2 && s.y + climbNeed < 5500) { dir = dir.clone().setY(Math.max(dir.y, 0.25 * w)); }
      else { dir = dir.clone().multiplyScalar(1 - w).addScaledVector(away, w); dir.y = Math.max(dir.y, 0); }
    }
  }
  // radar rules, the better pilots: with the enemy on their own radar and a missile to send, they shoot back before
  // they turn away, but only for a few seconds and never with a missile already close
  let stand = false;
  if (R && skill >= PILOT.skilled && !raid) {
    const d = tgt && tgt.alive && isAir(tgt.def.cls) ? tgt.pos().distanceTo(pos) : 1e9;
    const armed = e.wpn.some((w) => w.ammo > 0 && w.slot.kind === 'missile' && w.slot.missile.targets === 'air' && (w.slot.missile.guidance === 'radar' ? d > 2200 && d < w.slot.missile.range : d < 3600));
    const by = R.core.locker(e.id), shot = m.miss.some((x) => x.target === e.id && !x.lost && R.hears(e, x));
    b.standT = shot ? (b.standT ?? 0) + dt : by ? (b.standT ?? 0) + dt / 2 : // a lock alone presses half as hard as a missile
      Math.max(0, (b.standT ?? 0) - dt);
    stand = armed && d < PILOT.standFarM && b.standT < PILOT.standS && R.pilots.fresh(e, tgt!.id) && !m.miss.some((x) => x.shooter === e.id && x.target === tgt!.id && !x.lost);
    // locked by somebody it has not found yet: turn to face where the receiver points
    if (by && !(tgt && tgt.alive) && b.standT < PILOT.standS && e.wpn.some((w) => w.ammo > 0 && w.slot.kind === 'missile' && w.slot.missile.targets === 'air')) { stand = true; const face = Math.atan2(fwd.x, fwd.z) - by.azDeg * (Math.PI / 180); dir = new Vector3(Math.sin(face), clamp(dir.y, -0.05, 0.1), Math.cos(face)); }
  }
  // evade incoming missiles: beam the threat and pop flares
  let threat = false;
  for (const ms of m.miss) {
    if (ms.target !== e.id || ms.lost) continue;
    const d = Math.hypot(ms.x - s.x, ms.y - s.y, ms.z - s.z);
    if (d > 4500 || (R && !R.hears(e, ms)) || (stand && d > PILOT.standM)) continue;
    threat = true;
    const los = new Vector3(s.x - ms.x, 0, s.z - ms.z).normalize();
    dir = new Vector3(-los.z, -0.15, los.x);
    if (dir.dot(fwd) < 0) dir.negate().setY(-0.15);
    b.flareCd -= dt;
    if (d < 2500 && b.flareCd <= 0 && m.rnd() < 0.4 + skill * 0.6) { m.entAction(e, 'flare'); b.flareCd = 1.1 - skill * 0.5; }
    break;
  }
  // radar rules, the better pilots: locked up from afar, turn side-on to that radar and go low until it loses the lock;
  // being searched with nobody near, come in low
  if (R) { b.beamCd = Math.max(0, (b.beamCd ?? 0) - dt); b.beamT = Math.max(0, (b.beamT ?? 0) - dt); }
  if (R && !threat && !raid && skill >= PILOT.skilled) {
    b.beamT ??= 0;
    const by = R.core.locker(e.id), ground = Math.max(0, m.w.heightAt(s.x, s.z)), near = tgt && tgt.alive ? Math.hypot(tgt.s.x - s.x, tgt.s.y - s.y, tgt.s.z - s.z) : 1e9;
    // the 200 km map: a lock from far outside every missile's reach is no reason to turn away yet (one from an unknown place is)
    const who = by && R.reach > 1 ? R.pilots.picture(e, by.id) : undefined, far = R.reach > 1 && (by ? !!who && who.pos().distanceTo(pos) > PILOT.farM : near > PILOT.farM);
    // the lock is broken: a moment more, then go looking for whoever it was, along the bearing the receiver gave
    if (b.beamT > 0 && by) { b.seekTo = Math.atan2(fwd.x, fwd.z) - by.azDeg * (Math.PI / 180); b.seekT = PILOT.brokeS + PILOT.seekS; }
    else if (b.beamT > PILOT.brokeS) b.beamT = PILOT.brokeS;
    b.seekT = Math.max(0, (b.seekT ?? 0) - dt); b.lowT = (b.lowT ?? PILOT.lowS) - dt; if (b.lowT < -PILOT.lowGapS) b.lowT = PILOT.lowS;
    if (b.beamT <= 0) b.beamTo = undefined;
    if (b.beamT <= 0 && b.seekT > 0 && !(tgt && tgt.alive)) dir = new Vector3(Math.sin(b.seekTo!), clamp((ground + 1500 - s.y) / 2500, 0, 0.3), Math.cos(b.seekTo!));
    const hide = b.seekT > PILOT.seekS - PILOT.stayS && near > PILOT.beamNearM; // stays low for a while after breaking the lock, then comes up

    if (by && !far && !stand && b.beamT <= 0 && !(b.beamCd! > 0) && near > PILOT.beamNearM && R.guiding(e) < 0 && !(e.lockProgress >= 1 && (e.wpn[b.ws]?.ammo ?? 0) > 0)) { b.beamT = PILOT.beamS; b.beamCd = PILOT.beamS + PILOT.beamGapS; b.beamSide = by.azDeg > 0 || (by.azDeg === 0 && e.id % 2 === 0) ? 90 : -90; }
    if (b.beamT > 0 && (by || b.beamTo !== undefined)) {
      // the radar goes on the wing tip it is nearer to; the heading is kept after the lock breaks, or it would turn straight back into it
      if (by) b.beamTo = Math.atan2(fwd.x, fwd.z) - (by.azDeg - b.beamSide!) * (Math.PI / 180);
      const a = b.beamTo!;
      dir = new Vector3(Math.sin(a), clamp((ground + PILOT.lowM - 90 - s.y) / 700, -0.5, 0.1), Math.cos(a));
    } else if (hide || (near > 4500 && near < 1e8 && !far && b.lowT > 0 && R.core.warned(e.id) > 0 && !capper)) dir = dir.clone().setY(Math.min(dir.y, clamp((ground + PILOT.lowM - s.y) / 1100, -0.35, 0.1)));
  }
  // bounds, then terrain and sea avoidance last, so turning back from the map edge can never fly the jet into the
  // ground or the water (the edge turn used to replace the climb command and spiral bots into the sea)
  // the jet's turn radius now (g limit, lift at this speed, pitch rate): a jet that turns wide (the MiG-31 needs about
  // 2 km at 300 m/s) must start turning back from the map edge, and pick its side of a turn, with that much room
  const st0 = def.stall ?? 50;
  const nTurn = Math.min(def.gmax ?? 8, Math.max(1, (s.speed / st0) ** 2 - 1));
  const rTurn = Math.max((s.speed * s.speed) / (nTurn * 9.81), s.speed / (def.pitchRate ?? 0.5));
  let edgeTurn = false;
  {
    const fh = Math.hypot(fwd.x, fwd.z) || 1, ahead = rTurn * 1.2 + 400;
    edgeTurn = !m.w.inBounds(s.x, s.z, 900) || !m.w.inBounds(s.x + (fwd.x / fh) * ahead, s.z + (fwd.z / fh) * ahead, 0);
    if (edgeTurn) dir = new Vector3(-s.x, 0.05, -s.z).normalize();
  }
  // low down, never reverse with a split-S (roll inverted and pull through): at combat speed the half loop drops well
  // over a kilometre, and bots flew into the ground turning back to a capture zone. A goal behind becomes a level turn
  // toward the side it lies on.
  if (agl < 2500 && !threat) {
    const fh = Math.hypot(fwd.x, fwd.z) || 1, fx = fwd.x / fh, fz = fwd.z / fh;
    const dh = Math.hypot(dir.x, dir.z);
    if (dh > 0.05 && (dir.x * fx + dir.z * fz) / dh < 0.15) {
      let side = (dir.x * fz - dir.z * fx) / dh;
      if (Math.abs(side) < 0.05) side = e.id % 2 ? 1 : -1;
      let sg = Math.sign(side);
      // turn the way whose circle stays further inside the map
      const reach = (k: number) => Math.max(Math.abs(s.x + fz * k * rTurn), Math.abs(s.z - fx * k * rTurn)) + rTurn;
      if (reach(sg) > m.w.half - 300 && reach(-sg) < reach(sg)) sg = -sg;
      dir = new Vector3(fz * sg + fx * 0.15, agl > 1000 ? Math.max(dir.y, -0.25) : Math.max(dir.y, 0.05), -fx * sg + fz * 0.15);
    }
  }
  // post-stall (only with the physics flight model): a jet that can fly well past the stall (thrust vectoring, or a
  // big alpha limit) and is slow, with an aircraft close by and well off its nose, switches the alpha limiter off and
  // swings its nose onto the target (the cobra or kulbit snap shot). It switches back once the shot is on, after a
  // few seconds (the manoeuvre bleeds speed), or when it gets low, slow or threatened, then waits before the next one.
  const pf = e.flight as PhysicsFlight | null;
  let pstOn = false;
  if (pf) {
    const pr = pf.profile, st = def.stall ?? 50;
    b.pstCd = Math.max(0, b.pstCd - dt);
    let want = false;
    if (tgt && tgt.alive && !threat && !edgeTurn && skill > 0.45 && pr.aPST > pr.aNorm + 0.35 && (isAir(tgt.def.cls) || tgt.kind === 'drone')) {
      const rel = tgt.pos().sub(pos), d = rel.length();
      const off = Math.acos(clamp(rel.dot(fwd) / Math.max(1, d), -1, 1));
      const safe = agl > 1100 + Math.max(0, -s.vy) * 5 && s.speed > st * 0.45;
      if (pf.pst) want = safe && b.pstT < 4.5 && off > 0.1 && d < 2200;
      else want = safe && b.pstCd <= 0 && d < 1500 && off > 0.55 && off < 2.5 && s.speed < pr.vPST * 1.3 && agl > 1500;
    }
    if ((e.eng?.surge ?? 0) > 0.6) want = false; // the engine is about to choke
    if (want) { b.pstT += dt; inp.ab = true; inp.throttle = 1; inp.brake = false; }
    else if (pf.pst) { b.pstT = 0; b.pstCd = 9 - skill * 4; }
    pf.pst = want; pstOn = want;
  }
  // energy: slow and nose-high, unload toward the horizon to regain speed instead of hanging near the stall
  { const st = def.stall ?? 50; if (!pstOn && s.speed < st * 1.6 && fwd.y > 0.2) { dir = new Vector3(fwd.x, 0, fwd.z).normalize(); dir.y = -0.15; } }
  // closing fast on an aircraft just ahead: the better pilots throttle back, and use the air brake when closing very
  // fast, instead of overshooting it
  if (tgt && tgt.alive && !threat && skill > 0.35 && (isAir(tgt.def.cls) || tgt.kind === 'drone')) {
    const rel = tgt.pos().sub(pos), d = rel.length();
    if (d < 900 && rel.dot(fwd) > d * 0.85 && s.speed > (def.stall ?? 50) * 1.8) {
      const closing = -tgt.vel(new Vector3()).sub(new Vector3(s.vx, s.vy, s.vz)).dot(rel) / Math.max(1, d);
      if (closing > 40) { inp.throttle = 0.3; inp.ab = false; inp.brake = closing > 80; }
    }
  }
  // highest ground under the next 4 s of flight, sampled inside the map (past the edge the lookup reads open sea,
  // which hid the rising ground of an edge ridge while the jet was turning back)
  // Buildings count too, sampled every half second (city towers reach 290 m; low-flying bots used to fly into them).
  let hAhead = Math.max(m.w.heightAt(s.x, s.z), m.w.buildingTopNear(s.x, s.z, 60), 0);
  // On the physics flight model the path turns up no faster than the g limit allows (a heavy jet at 280 m/s needs
  // about 4 s to go from level to a 30° climb), so it looks further ahead, by the time that pull-up takes.
  let look = 4;
  if (pf) {
    const nAv = Math.min(pf.profile.gmax, Math.max(1.2, (s.speed / st0) ** 2 * 0.85));
    look = clamp(4 + (0.5 * s.speed) / ((nAv - 1) * 9.81), 4, 8);
  }
  for (let k = 0.5; k <= look; k += 0.5) {
    const x = clamp(s.x + s.vx * k, -m.w.half, m.w.half), z = clamp(s.z + s.vz * k, -m.w.half, m.w.half);
    hAhead = Math.max(hAhead, m.w.heightAt(x, z), m.w.buildingTopNear(x, z, 60));
  }
  const terrainPull = s.y + s.vy * 3 < hAhead + 180 + (look - 4) * 40;
  // (the physics flight model turns its path no faster than its g limit allows, so it climbs out more steeply)
  if (terrainPull) { dir.y = Math.max(dir.y, pf ? 1.6 : 0.6); if (pf && pf.pst) { pf.pst = false; pstOn = false; b.pstT = 0; b.pstCd = 6; } }
  if (s.y - Math.max(m.w.heightAt(s.x, s.z), m.w.buildingTopNear(s.x, s.z, 60), 0) < 120) dir.y = Math.max(dir.y, 0.35);
  // the physics flight model has real gravity: at a 90° bank a jet that pulls its g limit still sinks, where the
  // classic model turned level on its side. Bias the goal up by the share of lift a level turn needs to hold the
  // aircraft up (tan of the bank for this load factor), so the autopilot banks short of the wings-vertical and turns
  // without losing height
  if (pf && !pstOn) {
    const fh = Math.hypot(fwd.x, fwd.z);
    if (fh > 0.5) {
      const dl = Math.hypot(dir.x, dir.y, dir.z) || 1;
      const lat = Math.abs((dir.x * -fwd.z + dir.z * fwd.x) / fh) / dl;
      const n = Math.min(pf.profile.gmax, Math.max(1.05, (s.speed / st0) ** 2 * 0.85));
      dir.y += Math.min(1.5, 1 / Math.sqrt(n * n - 1)) * lat * dl;
    }
  }
  dir.normalize();
  const ctl = airAutopilot(s, dir);
  const shake = (1 - skill) * 0.25;
  inp.pitch = clamp(ctl.pitch + (m.rnd() - 0.5) * shake, -1, 1); inp.roll = ctl.roll; inp.yaw = ctl.yaw;
  // energy: below corner speed (where the wing reaches the g limit) a full pull only bleeds speed, so the turn gets
  // slower rather than tighter, and bots ended up circling at 1.5 to 2 times their stall speed. Pull no harder than
  // the load the jet can hold in afterburner without slowing (less than that well below corner speed, to gain speed),
  // unless a shot is about to line up, a missile is coming, the ground or the map edge is close, or the jet is
  // inverted or steeply nose-up or down (where it needs the full pull to come back to the horizon)
  const corner = st0 * Math.sqrt((def.gmax ?? 8) + 1);
  const upright = upOf(s.q, new Vector3()).y > -0.3 && Math.abs(fwd.y) < 0.35; // wings level up to a steep bank
  if (!pstOn && !threat && !terrainPull && !edgeTurn && upright && agl > 500 + Math.max(0, -s.vy) * 4 && s.speed < corner) {
    const onNose = tgt && tgt.alive ? tgt.pos().sub(pos).normalize().dot(fwd) > 0.94 : false;
    if (!onNose) {
      const mods = e.physMods();
      const nS = sustainedLoad(def, s, mods.engine);
      const cap = Math.max(0.12, pitchForLoad(def, s, s.speed < corner * 0.8 ? 1 + (nS - 1) * 0.6 : nS, mods.control));
      if (inp.pitch > cap) inp.pitch = cap;
      inp.ab = true; inp.throttle = 1; inp.brake = false;
    }
  }
  // near the stall on the physics flight model the wing sits at its AoA limit and the jet mushes down, nose level, at
  // stall speed (an F-4E flew into the ground that way): ease the pull and go to full power until it flies again
  if (pf && !pstOn && s.speed < st0 * 1.3) {
    // (the stick commands the flight path, so near the stall only a push lowers the AoA; not close to the ground)
    const lim = agl > 250 ? (s.speed / st0 - 1.15) * 3 : 0.1 + Math.max(0, s.speed / st0 - 1) * 1.5;
    if (inp.pitch > lim) inp.pitch = lim;
    inp.ab = true; inp.throttle = 1; inp.brake = false;
  }
  // upside down or on a wing tip near the ground with the nose falling: roll the wings level first, then pull
  // (pulling while inverted only steepens the dive)
  const up = upOf(s.q, new Vector3());
  if ((up.y < 0 ? fwd.y < 0.1 : up.y < 0.3 && fwd.y < -0.3) && agl < 1200 + Math.max(0, -s.vy) * 6) {
    const bank = Math.atan2(-new Vector3(-1, 0, 0).applyQuaternion(s.q).y, up.y);
    inp.roll = clamp(-bank * 2.2, -1, 1); inp.yaw = 0;
    inp.pitch = up.y > 0 ? 0.4 : fwd.y < -0.3 ? -0.2 : 0;
  }
  // weapons
  if (!tgt || !tgt.alive || threat) { e.lockTarget = -1; return; }
  // not seen just now: nothing to shoot at, though the radar may keep trying to hold it
  if (R && !R.pilots.fresh(e, tgt.id)) { e.lockTarget = R.sees(e, tgt) ? tgt.id : -1; return; }
  const d = tgt.pos().distanceTo(pos);
  const tAir = isAir(tgt.def.cls) || tgt.kind === 'drone';
  const toT = tgt.pos().sub(pos).normalize();
  const offNose = Math.acos(clamp(toT.dot(fwd), -1, 1));
  e.lockTarget = tgt.id;
  const ir = slotIndex(e, (sl) => sl.kind === 'missile' && sl.missile.guidance === 'ir');
  const rad = slotIndex(e, (sl) => sl.kind === 'missile' && sl.missile.guidance === 'radar');
  const agm = slotIndex(e, (sl) => (sl.kind === 'missile' || sl.kind === 'bomb') && sl.missile.targets !== 'air');
  if (tAir) {
    if (d < 1100 && offNose < 0.06 + (1 - skill) * 0.04) press(b, 0), (b.trig |= 1); // guns: held
    let use = -1;
    // with the radar on, a target it cannot see (terrain, stealth, jamming, off the scan) is not one for a radar missile
    if (rad >= 0 && e.wpn[rad].ammo > 0 && d > 2200 && d < 8000 && (!m.radar || m.radar.sees(e, tgt))) use = rad;
    else if (ir >= 0 && e.wpn[ir].ammo > 0 && d < 3600) use = ir;
    if (use >= 0) {
      b.ws = use;
      if (e.lockProgress >= 1 && b.fireCd[use] <= 0 && !m.miss.some((ms) => ms.shooter === e.id && ms.target === tgt.id)) { press(b, use); b.fireCd[use] = 6 - skill * 3; }
    }
  } else if (agm >= 0 && e.wpn[agm].ammo > 0) {
    b.ws = agm;
    const sl = e.wpn[agm].slot as any;
    inp.ax = tgt.s.x; inp.ay = tgt.s.y; inp.az = tgt.s.z;
    if (d < (sl.kind === 'bomb' ? 3000 : 5000) && (e.lockProgress >= 1 || sl.kind === 'bomb') && b.fireCd[agm] <= 0) { press(b, agm); b.fireCd[agm] = 5; }
  } else if (d < 1000 && offNose < 0.05) b.trig |= 1;
}

// ---------------------------------------------------------------------------- ground vehicles
function groundBot(m: Match, e: Ent, b: Brain, dt: number, skill: number) {
  const s = e.s, def = e.def, inp = e.inp;
  const isLaser = def.cls === 'laser';
  // targets
  b.retarget -= dt;
  if (b.retarget <= 0) {
    b.retarget = 0.6 + (1 - skill) * 0.8;
    const piv = turretWorld(s, def);
    const filt = isLaser ? (t: Ent) => isAir(t.def.cls) || t.kind === 'drone' : (t: Ent) => !isAir(t.def.cls) && t.kind !== 'drone' && (!isNaval(t.def.cls) || def.cls === 'atgm');
    const list = enemies(m, e, filt, isLaser ? 3500 : def.cls === 'atgm' ? 3600 : m.opts.front ? 1300 : 2600);
    b.target = -1;
    for (const c of list) {
      if (!m.losBlocked(piv.x, piv.y, piv.z, c.t.s.x, c.t.s.y + 1.5, c.t.s.z)) { b.target = c.t.id; break; }
    }
  }
  const tgt = m.ents.get(b.target);
  // movement
  if (!b.wp || b.t % 5 < dt) b.wp = isLaser ? defensivePoint(m, e) : objectivePoint(m, e, 'land');
  // a period battle is decided at a few hundred metres: with nobody in sight most crews go looking for the nearest enemy
  let hunting = false;
  if (m.opts.front && !tgt && e.id % 4) {
    let best = 1600, at: Ent | null = null;
    for (const o of m.ents.values()) if (o.alive && o.team !== e.team && o.kind === 'veh') { const d = Math.hypot(o.s.x - s.x, o.s.z - s.z); if (d < best) { best = d; at = o; } }
    if (at) { hunting = true; if (b.t % 5 < dt || Math.hypot(b.wp[0] - s.x, b.wp[1] - s.z) < 60) b.wp = [at.s.x, at.s.z]; }
  }
  const [wx, wz] = b.wp;
  const dist = Math.hypot(wx - s.x, wz - s.z);
  const [rx, rz] = routeTo(m, e, b, wx, wz);
  // 离线房间：要穿隧道、过桥时先对正中线（mapFit.ts）
  const [sx, sz] = m.mapFit ? lanePoint(m.w, s.x, s.y, s.z, rx, rz) : [rx, rz];
  let { steer, diff } = steerTo(e, sx, sz);
  let throttle = Math.abs(diff) > 1.4 ? 0.25 : 1;
  const holdRadius = isLaser ? 120 : hunting ? 25 : 90;
  if (dist < holdRadius) throttle = 0;
  // 离线房间：单车道隧道里有对面来的车，在洞口外等它出来
  if (m.mapFit && m.w.tunnels.length && waitAtMouth(m.w, s.x, s.y, s.z, sx, sz, groundTraffic(m, e))) throttle = 0;
  if (tgt && tgt.alive && !isLaser) {
    const d = Math.hypot(tgt.s.x - s.x, tgt.s.z - s.z);
    if (d < 1600 && skill > 0.4) throttle = Math.min(throttle, def.cls === 'atgm' ? 0 : 0.35);
  }
  // water ahead (a planned route already keeps to land and bridges)
  const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
  if (!b.path && m.w.groundAt(s.x + fx * 25, s.z + fz * 25, s.y) < -1) { steer = 1; throttle = 0.4; }
  // stuck recovery: back off, then plan the route again from where the bot ends up
  if (throttle > 0.2 && Math.abs(s.speed) < 0.25 + 0.5 * throttle) b.stuck += dt; else b.stuck = Math.max(0, b.stuck - dt);
  if (b.stuck > 2.5) { b.reverse = 2.2; b.stuck = 0; b.steerBias = m.rnd() < 0.5 ? -1 : 1; b.replan = true; if (m.mapFit && inSpan(m.w, s.x, s.y, s.z)) b.steerBias = 0; } // 隧道里、桥上倒车不打方向，免得横过来
  if (b.reverse > 0) { b.reverse -= dt; throttle = -1; steer = b.steerBias; }
  inp.throttle = throttle; inp.steer = steer; inp.brake = throttle === 0;
  // aim & fire
  if (tgt && tgt.alive) {
    const piv = turretWorld(s, def);
    const tp = tgt.pos().add(new Vector3(0, isAir(tgt.def.cls) ? 0 : m.opts.front ? .7 : 1.4, 0));
    const d = tp.distanceTo(piv);
    const cannon = slotIndex(e, (sl) => sl.kind === 'cannon');
    const shell = cannon >= 0 ? (e.wpn[cannon].slot as any).shells[0] : null;
    const v = shell ? shell.vel : 1000;
    const tof = d / v;
    tp.addScaledVector(tgt.vel(new Vector3()), tof * (0.6 + skill * 0.4));
    if (!isLaser) tp.y += 0.5 * 9.81 * tof * tof * (m.opts.front ? 1.02 : 1.15);
    tp.addScaledVector(b.aimErr, d * 0.006);
    inp.ax = tp.x; inp.ay = tp.y; inp.az = tp.z;
    const gd = gunDir(s);
    const want = tp.clone().sub(piv).normalize();
    const aligned = Math.acos(clamp(gd.dot(want), -1, 1)) < 0.012 + (1 - skill) * 0.01;
    if (isLaser) {
      e.lockTarget = tgt.id;
      const L = e.laser!;
      if (aligned && !L.overheated && L.power > 0.15 && d < 3600) b.trig |= 1;
      // fall back to the MG for drones close by
    } else if (def.cls === 'atgm') {
      const ms = slotIndex(e, (sl) => sl.kind === 'missile');
      const spec = (e.wpn[ms]?.slot as any)?.missile as MissileSpec | undefined;
      const flying = m.miss.some((mm) => mm.shooter === e.id);
      if (spec && d > 350 && d < spec.range * 0.95 && !flying && e.wpn[ms].ready > 0 && b.fireCd[ms] <= 0) {
        if (spec.guidance === 'lockon') { b.ws = ms; e.lockTarget = tgt.id; if (e.lockProgress >= 1) { press(b, ms); b.fireCd[ms] = 3; } }
        else if (aligned) { press(b, ms); b.fireCd[ms] = 3; }
      }
      if (flying) { // keep the crosshair on target for SACLOS
        const exact = tgt.pos().add(new Vector3(0, 1.2, 0)).addScaledVector(b.aimErr, d * 0.002);
        inp.ax = exact.x; inp.ay = exact.y; inp.az = exact.z;
      }
      if (d < 1500 && aligned) b.trig |= 1; // autocannon
    } else if (cannon >= 0 && aligned) {
      const w = e.wpn[cannon];
      w.shell = tgt.def.cls === 'tank' ? 0 : 2;
      b.trig |= 1 << cannon;
    }
  } else {
    // look where we drive
    inp.ax = s.x + Math.sin(s.yaw) * 500; inp.ay = s.y + 3; inp.az = s.z + Math.cos(s.yaw) * 500;
    e.lockTarget = -1;
  }
  // self-preservation
  if (!b.smokeUsed && e.hp < e.maxHp * 0.5 && m.t - e.lastDamageTime < 1) { m.entAction(e, 'smoke'); b.smokeUsed = true; }
  b.repairCd -= dt;
  if (b.repairCd <= 0 && (e.mods.tracks <= 0 || e.mods.engine <= 0 || e.mods.gun <= 0)) { m.entAction(e, 'repair'); b.repairCd = 5; }
}

/** 别的地面车辆（给 waitAtMouth 用） */
function* groundTraffic(m: Match, e: Ent) {
  for (const o of m.ents.values()) if (o !== e && o.alive && o.kind === 'veh' && isGround(o.def.cls)) yield o.s;
}

function defensivePoint(m: Match, e: Ent): [number, number] {
  const own = m.caps.filter((c) => c.kind === 'land' && c.owner === e.team);
  if (own.length) { const c = own[e.id % own.length]; return [c.x + 60, c.z - 60]; }
  const sp = m.w.spawns[e.team].ground[0];
  const af = m.w.airfields[m.w.spawns[e.team].airfield];
  return af ? [(sp.x + af.x) / 2, (sp.z + af.z) / 2] : [sp.x, sp.z];
}

// ---------------------------------------------------------------------------- ships
function shipBot(m: Match, e: Ent, b: Brain, dt: number, skill: number) {
  const s = e.s, def = e.def, inp = e.inp;
  b.retarget -= dt;
  if (b.retarget <= 0) {
    b.retarget = 2;
    const ships = enemies(m, e, (t) => isNaval(t.def.cls), 11000);
    b.target = ships.length ? ships[0].t.id : -1;
    if (b.target < 0) {
      const ground = enemies(m, e, (t) => isGround(t.def.cls) && t.kind === 'veh', 7000);
      b.target = ground.length ? ground[0].t.id : -1;
    }
  }
  const tgt = m.ents.get(b.target);
  // navigation: make for the sea capture point while it is not ours or is contested (guns keep firing on the way:
  // turrets train on their own), circle inside it while capturing, otherwise fight at the class's stand-off range
  const seaCap = m.caps.find((c) => c.kind === 'sea' && (c.owner !== e.team || c.contested));
  if (seaCap) {
    const dc = Math.hypot(seaCap.x - s.x, seaCap.z - s.z);
    if (dc < seaCap.r * 0.75) {
      // orbit: aim a little ahead round a circle inside the zone, each ship on its own side
      const a = Math.atan2(s.x - seaCap.x, s.z - seaCap.z) + (e.id % 2 ? 0.7 : -0.7);
      b.wp = [seaCap.x + Math.sin(a) * seaCap.r * 0.55, seaCap.z + Math.cos(a) * seaCap.r * 0.55];
    } else b.wp = [seaCap.x + ((e.id * 37) % 200) - 100, seaCap.z + ((e.id * 53) % 200) - 100];
  } else if (!b.wp || b.t % 8 < dt) {
    if (tgt && isNaval(tgt.def.cls)) {
      const d = Math.hypot(tgt.s.x - s.x, tgt.s.z - s.z);
      // big guns stand off; frigates close in for torpedo and gun range
      const keep = def.cls === 'battleship' ? 6000 : def.cls === 'cruiser' ? 5500 : def.cls === 'frigate' ? 3800 : 4500;
      const ang = Math.atan2(s.x - tgt.s.x, s.z - tgt.s.z) + (d > keep ? 0 : 0.9);
      b.wp = [tgt.s.x + Math.sin(ang) * keep, tgt.s.z + Math.cos(ang) * keep];
    } else b.wp = objectivePoint(m, e, 'sea');
  }
  const [rx, rz] = routeTo(m, e, b, b.wp[0], b.wp[1], 'ship');
  let { steer } = steerTo(e, rx, rz);
  // land avoidance probes (only the near one while on a planned route, which already keeps off the coast)
  const L = def.shape.L as number;
  const probe = (a: number, dist: number) => m.w.heightAt(s.x + Math.sin(s.yaw + a) * dist, s.z + Math.cos(s.yaw + a) * dist);
  const lim = -(def.shape.draft as number) - 3;
  let land = false;
  if ((!b.path && probe(0, L * 0.6 + 250) > lim) || probe(0, L * 0.6 + 120) > lim) {
    const l = probe(0.6, L + 300), r = probe(-0.6, L + 300);
    steer = l < r ? -1 : 1; land = true;
  }
  // map edge: start the turn early and turn toward the middle of the map (always turning right used to run ships
  // along the edge, where they stalled against it); land close ahead still comes first unless the edge is closer
  if (!m.w.inBounds(s.x + Math.sin(s.yaw) * 900, s.z + Math.cos(s.yaw) * 900, 250) && (!land || !m.w.inBounds(s.x, s.z, 400))) {
    steer = steerTo(e, 0, 0).steer < 0 ? -1 : 1;
  }
  inp.steer = steer; inp.throttle = 1;
  // gunnery
  if (tgt && tgt.alive) {
    const d = Math.hypot(tgt.s.x - s.x, tgt.s.z - s.z);
    const bat = slotIndex(e, (sl) => sl.kind === 'battery' && !sl.secondary);
    const sec = slotIndex(e, (sl) => sl.kind === 'battery' && sl.secondary);
    const shell = bat >= 0 ? (e.wpn[bat].slot as any).shells[0] : null;
    const tof = shell ? d / (shell.vel * 0.8) : 5;
    const tp = tgt.pos().addScaledVector(tgt.vel(new Vector3()), tof * (0.5 + skill * 0.5));
    tp.addScaledVector(b.aimErr, 15 + d * 0.008);
    inp.ax = tp.x; inp.ay = Math.max(0, tgt.s.y); inp.az = tp.z;
    if (bat >= 0 && d < 9500) b.trig |= 1 << bat;
    if (sec >= 0 && d < 4500) b.trig |= 1 << sec;
    if (isNaval(tgt.def.cls)) {
      // torpedoes: lead the target by the run time and fire when it is inside the tubes' arc
      const tp = slotIndex(e, (sl) => sl.kind === 'torpedo');
      if (tp >= 0 && e.wpn[tp].ready > 0 && !e.wpn[tp].reloadUntil && b.fireCd[tp] <= 0) {
        const spec = (e.wpn[tp].slot as any).spec as MissileSpec;
        if (d < spec.range * 0.55) {
          const tgo = d / spec.speed;
          const lx = tgt.s.x + tgt.s.vx * tgo, lz = tgt.s.z + tgt.s.vz * tgo;
          const rel = Math.abs(wrapAngle(Math.atan2(lx - s.x, lz - s.z) - s.yaw));
          if (Math.abs(rel - Math.PI / 2) < 0.9) { inp.ax = lx; inp.az = lz; inp.ay = 0; press(b, tp); b.fireCd[tp] = 5 + (1 - skill) * 6; }
        }
      }
      const ashm = slotIndex(e, (sl) => sl.kind === 'missile' && sl.missile.guidance === 'ashm');
      if (ashm >= 0 && e.wpn[ashm].ammo > 0 && d < Math.min(11000, (e.wpn[ashm].slot as any).missile.range * 0.9) && b.fireCd[ashm] <= 0) {
        b.ws = ashm; e.lockTarget = tgt.id;
        if (e.lockProgress >= 1) { press(b, ashm); b.fireCd[ashm] = 14; }
      }
    }
  }
  // SAMs against aircraft
  const sam = slotIndex(e, (sl) => sl.kind === 'missile' && sl.missile.guidance === 'sam');
  if (sam >= 0 && e.wpn[sam].ammo > 0) {
    const air = enemies(m, e, (t) => isAir(t.def.cls), 9000);
    if (air.length && (b.ws === sam || b.fireCd[ashmIdx(e)] > 0 || !tgt)) {
      b.ws = sam; e.lockTarget = air[0].t.id;
      if (e.lockProgress >= 1 && b.fireCd[sam] <= 0 && !m.miss.some((mm) => mm.shooter === e.id && mm.target === air[0].t.id)) { press(b, sam); b.fireCd[sam] = 5; }
    } else if (!air.length && b.ws === sam) b.ws = 0;
  }
  // damage control: fires, flooding, and a knocked-out engine or turret drive (a ship whose engine was hit in the
  // opening salvo used to sit dead in the water for the rest of the battle)
  b.repairCd -= dt;
  if (b.repairCd <= 0 && (e.fire > 0 || e.flood.some((f) => f > 0.1) || e.mods.engine <= 0 || e.mods.turret <= 0)) { m.entAction(e, 'repair'); b.repairCd = 6; }
}
const ashmIdx = (e: Ent) => Math.max(0, e.wpn.findIndex((w) => w.slot.kind === 'missile' && w.slot.missile.guidance === 'ashm'));

// ---------------------------------------------------------------------------- drones & sites
const DRONE_BOMB = { id: 'dbomb', name: 'Drone munition', type: 'HE' as const, vel: 5, pen: 70, dmg: 300, radius: 8, drag: 0.0001 };

const _dr = new Vector3(), _du = new Vector3();
function droneBot(m: Match, e: Ent, b: Brain, dt: number) {
  const s = e.s, inp = e.inp;
  b.retarget -= dt;
  if (b.retarget <= 0) {
    b.retarget = 3;
    const g = enemies(m, e, (t) => isGround(t.def.cls) && t.kind === 'veh', 6000);
    b.target = g.length ? g[0].t.id : -1;
  }
  const tgt = m.ents.get(b.target);
  let tx: number, tz: number;
  if (tgt && tgt.alive) { tx = tgt.s.x; tz = tgt.s.z; } else { [tx, tz] = objectivePoint(m, e, 'land'); }
  const dh = Math.hypot(tx - s.x, tz - s.z);
  // orbit when close
  if (dh < 150) { const a = Math.atan2(s.x - tx, s.z - tz) + 0.9; tx = tx + Math.sin(a) * 160; tz = tz + Math.cos(a) * 160; }
  // hold height over the highest ground below and up to 12 s ahead, so a slow drone starts climbing well before a ridge
  let ground = Math.max(m.w.heightAt(s.x, s.z), 0);
  for (const k of [2, 4, 6, 9, 12]) ground = Math.max(ground, m.w.heightAt(s.x + s.vx * k, s.z + s.vz * k));
  const alt = ground + 220;
  const dir = new Vector3(tx - s.x, 0, tz - s.z).normalize(); dir.y = clamp((alt - s.y) / 200, -0.4, 0.5); dir.normalize();
  if (!m.w.inBounds(s.x, s.z, 300)) dir.set(-s.x, 0, -s.z).normalize();
  const c = airAutopilot(s, dir);
  // a slow drone is no fighter: keep the bank within about 50 degrees and never pull while past 90, so it turns in
  // gentle circles instead of looping or diving through a split-S into the ground
  const right = _dr.set(-1, 0, 0).applyQuaternion(s.q).y, upY = _du.set(0, 1, 0).applyQuaternion(s.q).y;
  const bank = Math.atan2(-right, upY), LIM = 0.87;
  if (bank > LIM) c.roll = Math.min(c.roll, -(bank - LIM) * 3);
  else if (bank < -LIM) c.roll = Math.max(c.roll, (-LIM - bank) * 3);
  if (Math.abs(bank) > Math.PI / 2) c.pitch = Math.min(c.pitch, 0);
  inp.pitch = c.pitch; inp.roll = clamp(c.roll, -1, 1); inp.yaw = c.yaw; inp.throttle = 0.9; inp.ab = false;
  b.bombCd -= dt;
  if (tgt && tgt.alive && b.bombCd <= 0) {
    // release when the ballistic fall would land near the target
    const fall = Math.sqrt(Math.max(0, 2 * (s.y - tgt.s.y) / 9.81));
    const ix = s.x + s.vx * fall, iz = s.z + s.vz * fall;
    if (Math.hypot(ix - tgt.s.x, iz - tgt.s.z) < 18) {
      m.spawnProjectile(e, e.pos().add(new Vector3(0, -1, 0)), new Vector3(0, -1, 0), DRONE_BOMB, 0, { vx: s.vx, vy: s.vy, vz: s.vz }, false, 1, true);
      b.bombCd = 9;
    }
  }
}

function siteBot(m: Match, e: Ent, b: Brain, dt: number) {
  const s = e.s, inp = e.inp;
  const L = e.laser!;
  const piv = turretWorld(s, e.def);
  b.retarget -= dt;
  if (b.retarget <= 0) {
    b.retarget = 0.4;
    // incoming guided weapons first, then drones and aircraft
    let best: { x: number; y: number; z: number; id: number; d: number; msl: boolean } | null = null;
    for (const ms of m.miss) {
      // falling bombs (no motor, small and cold) and torpedoes (under water) are not tracked; missiles and aircraft are
      if (ms.team === e.team || ms.spec.guidance === 'saclos' || ms.spec.guidance === 'gbu' || ms.spec.guidance === 'torp') continue;
      const d = Math.hypot(ms.x - piv.x, ms.y - piv.y, ms.z - piv.z);
      if (d < 3000 && (!best || d < best.d)) best = { x: ms.x, y: ms.y, z: ms.z, id: ms.id, d, msl: true };
    }
    if (!best) for (const t of m.ents.values()) {
      if (!t.alive || t.team === e.team || !(isAir(t.def.cls) || t.kind === 'drone')) continue;
      const d = Math.hypot(t.s.x - piv.x, t.s.y - piv.y, t.s.z - piv.z);
      if (d < 3200 && (!best || d < best.d) && !m.losBlocked(piv.x, piv.y, piv.z, t.s.x, t.s.y, t.s.z)) best = { x: t.s.x, y: t.s.y, z: t.s.z, id: t.id, d, msl: false };
    }
    b.target = best ? (best.msl ? -1000 - best.id : best.id) : -1;
  }
  let tx: number | null = null, ty = 0, tz = 0;
  if (b.target <= -1000) { const ms = m.miss.find((mm) => mm.id === -1000 - b.target); if (ms) { tx = ms.x; ty = ms.y; tz = ms.z; } }
  else { const t = m.ents.get(b.target); if (t && t.alive) { tx = t.s.x; ty = t.s.y; tz = t.s.z; e.lockTarget = t.id; } }
  if (tx === null) { inp.ax = s.x + 100; inp.ay = s.y + 60; inp.az = s.z; return; }
  inp.ax = tx; inp.ay = ty; inp.az = tz;
  const gd = gunDir(s);
  const want = new Vector3(tx - piv.x, ty - piv.y, tz - piv.z).normalize();
  // sites hold fire until the beam is on target and stop at 85% heat to avoid lockout
  if (Math.acos(clamp(gd.dot(want), -1, 1)) < 0.05 && !L.overheated && L.heat < 0.85 && L.power > 0.1) b.trig |= 1;
}

export const _unused = VEHICLES;
