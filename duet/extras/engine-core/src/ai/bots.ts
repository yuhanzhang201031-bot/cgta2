// Bot behaviour for every vehicle class plus drones and fixed laser sites, ported from V165 ai.ts onto the new
// entity and state (same decisions and numbers). A bot writes its entity's controls, triggers and lock target.
import { clamp, forwardOf, upOf, vnorm, vset, wrapAngle, type Vec3 } from '../core/math.ts';
import type { MissileSpec, Slot, VClass } from '../content/schema.ts';
import type { Entity } from '../sim/entity.ts';
import type { PlayerRT, SimState, ZoneRT } from '../sim/state.ts';
import { airAutopilot, bankOf, pitchForLoad, sustainedLoad } from '../movement/airAssist.ts';
import { gunDir, turretWorld } from '../combat/aiming.ts';
import { entAction, losBlocked, spawnProjectile } from '../combat/weapons.ts';
import { requestRepair } from '../service/repair.ts';
import { findGroundPath, findShipPath } from './nav.ts';
import { MODE_CLASSES } from '../rules/spawn.ts';

interface Brain {
  kind: string; trig: number; ws: number; t: number;
  target: number; retarget: number; wp: [number, number] | null;
  stuck: number; reverse: number; steerBias: number;
  aimErr: Vec3; aimErrT: number; fireCd: number[]; flareCd: number; smokeUsed: boolean; repairCd: number;
  holdT: number; bombCd: number;
  path: number[] | null; pathI: number; pathGoal: [number, number] | null; pathFrom: [number, number]; pathT: number; replan: boolean;
  capper: boolean; zonePass: boolean;
}
const newBrain = (kind: string): Brain => ({ kind, trig: 0, ws: 1, t: 0, target: -1, retarget: 0, wp: null, stuck: 0, reverse: 0, steerBias: 0, aimErr: { x: 0, y: 0, z: 0 }, aimErrT: 0, fireCd: new Array(12).fill(0), flareCd: 0, smokeUsed: false, repairCd: 0, holdT: 0, bombCd: 0, path: null, pathI: 0, pathGoal: null, pathFrom: [0, 0], pathT: -99, replan: false, capper: false, zonePass: false });

const CLASS_WEIGHT: Record<string, Partial<Record<VClass, number>>> = {
  air: { jet: 1 },
  ground: { tank: 0.68, atgm: 0.24, laser: 0.08 },
  naval: { battleship: 0.34, cruiser: 0.12, destroyer: 0.36, frigate: 0.18 },
  combined: { jet: 0.3, tank: 0.33, atgm: 0.11, laser: 0.05, battleship: 0.08, cruiser: 0.03, destroyer: 0.07, frigate: 0.03 },
};

/** Vehicle a bot takes next (V165 pickBotVehicle). */
export function pickBotVehicle(s: SimState, p: PlayerRT): string | null {
  const r = s.rnd('ai');
  const w: Partial<Record<VClass, number>> = { ...CLASS_WEIGHT[s.mode] };
  const team = s.list.filter((e) => e.alive && e.team === p.team && e.kind === 'veh');
  const count = (c: string) => team.filter((e) => e.def.cls === c).length;
  if (s.mode === 'combined') {
    if (count('battleship') + count('cruiser') + count('destroyer') + count('frigate') >= 3) { w.battleship = 0; w.cruiser = 0; w.destroyer = 0; w.frigate = 0; }
    if (count('laser') >= 1) w.laser = 0;
  }
  let total = 0; for (const k in w) total += w[k as VClass]!;
  let x = r.next() * total, cls: VClass = 'tank';
  for (const k in w) { x -= w[k as VClass]!; if (x <= 0) { cls = k as VClass; break; } }
  const list = s.content.selectable().filter((v) => v.cls === cls && MODE_CLASSES[s.mode].includes(v.cls));
  if (!list.length) return null;
  return list[Math.floor(r.next() * list.length)].id;
}

export function updateBot(s: SimState, e: Entity, p: PlayerRT | null, dt: number) {
  if (!e.brain || e.brain.t === undefined) e.brain = newBrain(e.brain?.kind ?? e.kind);
  const b = e.brain as Brain, r = s.rnd('ai');
  b.t += dt;
  b.trig = 0;
  for (let i = 0; i < b.fireCd.length; i++) b.fireCd[i] -= dt;
  const skill = p?.skill ?? 0.6;
  b.aimErrT -= dt;
  if (b.aimErrT <= 0) { b.aimErrT = 1.2 + r.next() * 1.5; vset(b.aimErr, (r.next() - 0.5) * 2 * (1 - skill), (r.next() - 0.5) * 2 * (1 - skill), (r.next() - 0.5) * 2 * (1 - skill)); }
  if (e.kind === 'site') siteBot(s, e, b, dt);
  else if (e.kind === 'drone') droneBot(s, e, b, dt);
  else if (e.isAir) jetBot(s, e, b, dt, skill);
  else if (e.isGround) groundBot(s, e, b, dt, skill);
  else shipBot(s, e, b, dt, skill);
  e.trig = b.trig; e.ws = b.ws;
}

// ------------------------------------------------------------------ helpers
const P = (e: Entity) => e.body.p;
function enemies(s: SimState, e: Entity, filter: (t: Entity) => boolean, maxDist: number) {
  const out: { t: Entity; d: number }[] = [];
  const A = P(e);
  for (const t of s.list) {
    if (!t.alive || t.team === e.team || !filter(t)) continue;
    const d = Math.hypot(t.body.p.x - A.x, t.body.p.y - A.y, t.body.p.z - A.z);
    if (d < maxDist) out.push({ t, d });
  }
  out.sort((a, c) => a.d - c.d || a.t.id - c.t.id);
  return out;
}
function laserCover(s: SimState, team: number, x: number, y: number, z: number, pad = 0) {
  let best: { t: Entity; d: number; r: number } | null = null;
  for (const t of s.list) {
    if (!t.alive || t.team === team || !t.laser) continue;
    const ls = t.slots.find((w) => w.kind === 'laser') as { range?: number } | undefined;
    const r = ls?.range ?? 3300;
    const d = Math.hypot(t.body.p.x - x, t.body.p.y - y, t.body.p.z - z);
    if (d < r + pad && (!best || d - r < best.d - best.r)) best = { t, d, r };
  }
  return best;
}
const slotIndex = (e: Entity, pred: (s: Slot) => boolean) => e.wpn.findIndex((w) => pred(w.slot));
const press = (b: Brain, i: number) => { if (i >= 0) b.trig |= 1 << i; };
function steerTo(e: Entity, x: number, z: number) {
  const diff = wrapAngle(Math.atan2(x - e.body.p.x, z - e.body.p.z) - e.body.yaw);
  return { steer: clamp(-diff * 2.2, -1, 1), diff };
}
const lastSearch = new WeakMap<SimState, number>();
const ROUTE = {
  ground: { near: 30, stray: 40, moved: 30, share: 0.15, age: 15, reach: 10, find: findGroundPath },
  ship: { near: 300, stray: 250, moved: 200, share: 0.2, age: 20, reach: 90, find: findShipPath },
};
const segD = (px: number, pz: number, ax: number, az: number, bx: number, bz: number) => {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = ((px - ax) * dx + (pz - az) * dz) / l2;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
};
function routeTo(s: SimState, e: Entity, b: Brain, gx: number, gz: number, kind: 'ground' | 'ship' = 'ground'): [number, number] {
  const p = P(e), R = ROUTE[kind];
  const dGoal = Math.hypot(gx - p.x, gz - p.z);
  if (dGoal < R.near) return [gx, gz];
  let off = 0;
  if (b.path) {
    const i = b.pathI, Pp = b.path;
    const ax = i > 0 ? Pp[2 * i - 2] : b.pathFrom[0], az = i > 0 ? Pp[2 * i - 1] : b.pathFrom[1];
    off = segD(p.x, p.z, ax, az, Pp[2 * i], Pp[2 * i + 1]);
  }
  const moved = b.pathGoal ? Math.hypot(gx - b.pathGoal[0], gz - b.pathGoal[1]) : Infinity;
  const stale = !b.path || b.replan || off > R.stray || moved > Math.max(R.moved, dGoal * R.share) || b.t - b.pathT > R.age;
  if (stale && b.t - b.pathT > 1.5 && lastSearch.get(s) !== s.t) {
    lastSearch.set(s, s.t);
    b.path = R.find(s.terrain, p.x, p.z, gx, gz);
    b.pathI = 0; b.pathGoal = [gx, gz]; b.pathFrom = [p.x, p.z]; b.replan = false;
    b.pathT = b.path ? b.t : b.t + 6;
  }
  const Pp = b.path;
  if (!Pp) return [gx, gz];
  const last = Pp.length / 2 - 1;
  while (b.pathI < last && Math.hypot(Pp[2 * b.pathI] - p.x, Pp[2 * b.pathI + 1] - p.z) < R.reach) b.pathI++;
  return b.pathI === last ? [gx, gz] : [Pp[2 * b.pathI], Pp[2 * b.pathI + 1]];
}
function objectiveCap(s: SimState, e: Entity, kind: 'land' | 'sea', air = false): ZoneRT | null {
  const caps = s.zones.filter((c) => c.kind === kind);
  if (!caps.length) return null;
  const want = caps.filter((c) => c.owner !== e.team);
  const list = want.length ? want : caps;
  const key = (c: ZoneRT) => Math.hypot(c.x - P(e).x, c.z - P(e).z) * (1 + ((e.id * 7 + c.id.charCodeAt(0)) % 5) * 0.12) +
    (air && laserCover(s, e.team, c.x, Math.max(s.terrain.heightAt(c.x, c.z), 0) + 300, c.z) ? 6000 : 0);
  return list.reduce((a, c) => (key(c) < key(a) ? c : a));
}
function objectivePoint(s: SimState, e: Entity, kind: 'land' | 'sea'): [number, number] {
  const cap = objectiveCap(s, e, kind);
  if (cap) return [cap.x, cap.z];
  // no zones (deathmatch): the enemy's strategic structures with the strategic rules on, else toward the enemy side
  const strat = s.structures.find((st) => st.strategic && st.team === 1 - e.team && !st.collapsed);
  if (strat && kind === 'land') { const d = s.terrain.structures()[strat.id]; return [d.x, d.z]; }
  const other = s.terrain.spawns(1 - e.team);
  const sp = kind === 'sea' ? other.naval[0] : other.ground[0];
  const mid = s.terrain.captures().find((c) => c.kind === kind);
  if (mid && Math.hypot(mid.x - P(e).x, mid.z - P(e).z) > 400) return [mid.x, mid.z];
  return sp ? [sp.x, sp.z] : [0, 0];
}

// ------------------------------------------------------------------ jets
const _fwd: Vec3 = { x: 0, y: 0, z: 0 }, _up: Vec3 = { x: 0, y: 0, z: 0 }, _dir: Vec3 = { x: 0, y: 0, z: 0 }, _tp: Vec3 = { x: 0, y: 0, z: 0 };
const _mob = { engine: 1, tracks: 1, turret: 1, control: 1, flood: 0 };
function jetBot(s: SimState, e: Entity, b: Brain, dt: number, skill: number) {
  const bd = e.body, def = e.def, inp = e.ctl, W = s.terrain, HALF = W.size / 2, pos = bd.p;
  const fwd = forwardOf(bd.q, _fwd);
  const agl = pos.y - W.heightAt(pos.x, pos.z);
  inp.throttle = 1; inp.ab = bd.speed < def.maxSpeed * 0.92; inp.brake = false;
  inp.ax = pos.x + fwd.x * 2000; inp.ay = pos.y + fwd.y * 2000; inp.az = pos.z + fwd.z * 2000;
  if (bd.onGround) { inp.pitch = bd.speed > (def.stall ?? 50) * 1.25 ? 0.7 : 0; inp.roll = 0; inp.yaw = 0; inp.steer = 0; inp.ab = true; return; }
  if (e.drive.gear && agl > 40) inp.gear = false;
  b.retarget -= dt;
  const strike = e.wpn.some((w) => w.slot.kind === 'bomb' || (w.slot.kind === 'missile' && w.slot.missile.targets !== 'air'));
  if (b.retarget <= 0 && s.mode === 'air') {
    const jets = s.list.filter((o) => o.alive && o.kind === 'veh' && o.team === e.team && o.isAir).map((o) => o.id).sort((a, c) => a - c);
    b.capper = s.zones.length > 0 && jets.indexOf(e.id) % 2 === 0 && s.zones.some((c) => c.owner !== e.team || c.contested);
  }
  const capper = b.capper && s.mode === 'air';
  if (b.retarget <= 0) {
    b.retarget = 1.5;
    const air = enemies(s, e, (t) => (t.isAir || t.kind === 'drone') && !laserCover(s, e.team, t.body.p.x, t.body.p.y, t.body.p.z, 300), capper ? 1500 : 7500);
    if (air.length) b.target = air[0].t.id;
    else if (strike) { const g = enemies(s, e, (t) => !t.isAir && t.kind !== 'drone', 9000); b.target = g.length ? g[0].t.id : -1; }
    else b.target = -1;
  }
  let tgt = s.get(b.target);
  if (capper && tgt && tgt.alive) {
    const rx = tgt.body.p.x - pos.x, ry = tgt.body.p.y - pos.y, rz = tgt.body.p.z - pos.z, rd = Math.hypot(rx, ry, rz);
    if (rd > 1800 || rx * fwd.x + ry * fwd.y + rz * fwd.z < rd * 0.8 || ry > 250) { b.target = -1; tgt = undefined; }
  }
  const dir = _dir;
  if (tgt && tgt.alive) {
    const T = tgt.body.p, d = Math.hypot(T.x - pos.x, T.y - pos.y, T.z - pos.z);
    if (tgt.isAir || tgt.kind === 'drone') {
      const tof = d / (bd.speed + 1000), v = tgt.body.v;
      vnorm(dir, vset(dir, T.x + v.x * tof - pos.x, T.y + v.y * tof - pos.y, T.z + v.z * tof - pos.z));
    } else if (d > 3500) { vnorm(dir, vset(dir, T.x - pos.x, 0, T.z - pos.z)); dir.y = clamp((W.heightAt(T.x, T.z) + 1300 - pos.y) / 1500, -0.3, 0.4); }
    else vnorm(dir, vset(dir, T.x - pos.x, T.y - pos.y, T.z - pos.z));
  } else {
    const zone = s.mode === 'air' ? objectiveCap(s, e, 'land', true) : null;
    if (zone && (zone.owner !== e.team || zone.contested)) {
      const dc = Math.hypot(zone.x - pos.x, zone.z - pos.z);
      if (dc < zone.r * 0.3) b.zonePass = true; else if (dc > zone.r * 1.15) b.zonePass = false;
      if (b.zonePass) vnorm(dir, vset(dir, fwd.x, 0, fwd.z)); else vnorm(dir, vset(dir, zone.x - pos.x, 0, zone.z - pos.z));
      const want = Math.max(W.heightAt(zone.x, zone.z), 0) + 300 + clamp((dc - zone.r - 400) * 0.25, 0, 1100);
      dir.y = clamp((want - pos.y) / 900, dc < zone.r + 2500 ? -0.55 : -0.3, 0.5);
      if (dc < zone.r + 3000) { inp.ab = bd.speed < 170; inp.throttle = bd.speed > 235 ? 0.3 : 1; inp.brake = bd.speed > 290; }
    } else {
      let [ox, oz] = zone ? [zone.x, zone.z] : objectivePoint(s, e, 'land');
      if (laserCover(s, e.team, ox, Math.max(W.heightAt(ox, oz), 0) + 1400, oz, 300)) { const a = (e.id % 6) * 1.047; [ox, oz] = [Math.sin(a) * 1200, Math.cos(a) * 1200]; }
      vnorm(dir, vset(dir, ox - pos.x, 0, oz - pos.z));
      dir.y = clamp((W.heightAt(ox, oz) + 1400 - pos.y) / 1200, -0.3, 0.5);
    }
  }
  if (!(capper && !(tgt && tgt.alive))) {
    const cover = laserCover(s, e.team, pos.x, pos.y, pos.z, 600);
    if (cover && cover.t !== tgt) {
      const c = cover.t.body.p, dh = Math.hypot(pos.x - c.x, pos.z - c.z);
      const climbNeed = dh < cover.r + 600 ? Math.sqrt((cover.r + 600) ** 2 - dh * dh) - (pos.y - c.y) : 0;
      const w = clamp((cover.r + 600 - cover.d) / 600, 0, 1);
      if (climbNeed < 600 && bd.speed > (def.stall ?? 50) * 3.2 && pos.y + climbNeed < 5500) dir.y = Math.max(dir.y, 0.25 * w);
      else {
        let ax = pos.x - c.x, az = pos.z - c.z; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
        vset(dir, dir.x * (1 - w) + ax * w, Math.max(dir.y * (1 - w), 0), dir.z * (1 - w) + az * w);
      }
    }
  }
  let threat = false;
  for (const ms of s.miss) {
    if (ms.target !== e.id || ms.lost) continue;
    const d = Math.hypot(ms.x - pos.x, ms.y - pos.y, ms.z - pos.z);
    if (d > 4500) continue;
    threat = true;
    let lx = pos.x - ms.x, lz = pos.z - ms.z; const ll = Math.hypot(lx, lz) || 1; lx /= ll; lz /= ll;
    vset(dir, -lz, -0.15, lx);
    if (dir.x * fwd.x + dir.y * fwd.y + dir.z * fwd.z < 0) vset(dir, lz, -0.15, -lx);
    b.flareCd -= dt;
    if (d < 2500 && b.flareCd <= 0 && s.rnd('ai').next() < 0.4 + skill * 0.6) { entAction(s, e, 'flare'); b.flareCd = 1.1 - skill * 0.5; }
    break;
  }
  const st0 = def.stall ?? 50;
  const nTurn = Math.min(def.gmax ?? 8, Math.max(1, (bd.speed / st0) ** 2 - 1));
  const rTurn = Math.max((bd.speed * bd.speed) / (nTurn * 9.81), bd.speed / (def.pitchRate ?? 0.5));
  let edgeTurn = false;
  {
    const fh = Math.hypot(fwd.x, fwd.z) || 1, ahead = rTurn * 1.2 + 400;
    edgeTurn = !W.inBounds(pos.x, pos.z, 900) || !W.inBounds(pos.x + (fwd.x / fh) * ahead, pos.z + (fwd.z / fh) * ahead, 0);
    if (edgeTurn) vnorm(dir, vset(dir, -pos.x, 0.05, -pos.z));
  }
  if (agl < 2500 && !threat) {
    const fh = Math.hypot(fwd.x, fwd.z) || 1, fx = fwd.x / fh, fz = fwd.z / fh, dh = Math.hypot(dir.x, dir.z);
    if (dh > 0.05 && (dir.x * fx + dir.z * fz) / dh < 0.15) {
      let side = (dir.x * fz - dir.z * fx) / dh;
      if (Math.abs(side) < 0.05) side = e.id % 2 ? 1 : -1;
      let sg = Math.sign(side);
      const reach = (k: number) => Math.max(Math.abs(pos.x + fz * k * rTurn), Math.abs(pos.z - fx * k * rTurn)) + rTurn;
      if (reach(sg) > HALF - 300 && reach(-sg) < reach(sg)) sg = -sg;
      vset(dir, fz * sg + fx * 0.15, agl > 1000 ? Math.max(dir.y, -0.25) : Math.max(dir.y, 0.05), -fx * sg + fz * 0.15);
    }
  }
  if (bd.speed < st0 * 1.6 && fwd.y > 0.2) { vnorm(dir, vset(dir, fwd.x, 0, fwd.z)); dir.y = -0.15; }
  if (tgt && tgt.alive && !threat && skill > 0.35 && (tgt.isAir || tgt.kind === 'drone')) {
    const T = tgt.body.p, rx = T.x - pos.x, ry = T.y - pos.y, rz = T.z - pos.z, d = Math.hypot(rx, ry, rz);
    if (d < 900 && rx * fwd.x + ry * fwd.y + rz * fwd.z > d * 0.85 && bd.speed > st0 * 1.8) {
      const tv = tgt.body.v, v = bd.v;
      const closing = -((tv.x - v.x) * rx + (tv.y - v.y) * ry + (tv.z - v.z) * rz) / Math.max(1, d);
      if (closing > 40) { inp.throttle = 0.3; inp.ab = false; inp.brake = closing > 80; }
    }
  }
  let hAhead = Math.max(W.heightAt(pos.x, pos.z), W.structureTopNear(pos.x, pos.z, 60), 0);
  for (let k = 0.5; k <= 4; k += 0.5) {
    const x = clamp(pos.x + bd.v.x * k, -HALF, HALF), z = clamp(pos.z + bd.v.z * k, -HALF, HALF);
    hAhead = Math.max(hAhead, W.heightAt(x, z), W.structureTopNear(x, z, 60));
  }
  const terrainPull = pos.y + bd.v.y * 3 < hAhead + 180;
  if (terrainPull) dir.y = Math.max(dir.y, 0.6);
  if (pos.y - Math.max(W.heightAt(pos.x, pos.z), W.structureTopNear(pos.x, pos.z, 60), 0) < 120) dir.y = Math.max(dir.y, 0.35);
  vnorm(dir, dir);
  const ctl = airAutopilot(bd, dir);
  const shake = (1 - skill) * 0.25;
  inp.pitch = clamp(ctl.pitch + (s.rnd('ai').next() - 0.5) * shake, -1, 1); inp.roll = ctl.roll; inp.yaw = ctl.yaw;
  const corner = st0 * Math.sqrt((def.gmax ?? 8) + 1);
  const upright = upOf(bd.q, _up).y > -0.3 && Math.abs(fwd.y) < 0.35;
  if (!threat && !terrainPull && !edgeTurn && upright && agl > 500 + Math.max(0, -bd.v.y) * 4 && bd.speed < corner) {
    let onNose = false;
    if (tgt && tgt.alive) { const T = tgt.body.p; vnorm(_tp, vset(_tp, T.x - pos.x, T.y - pos.y, T.z - pos.z)); onNose = _tp.x * fwd.x + _tp.y * fwd.y + _tp.z * fwd.z > 0.94; }
    if (!onNose) {
      const mods = e.mobility(_mob);
      const nS = sustainedLoad(def, bd, mods.engine);
      const cap = Math.max(0.12, pitchForLoad(def, bd, e.drive.thr, bd.speed < corner * 0.8 ? 1 + (nS - 1) * 0.6 : nS, mods.control));
      if (inp.pitch > cap) inp.pitch = cap;
      inp.ab = true; inp.throttle = 1; inp.brake = false;
    }
  }
  const up = upOf(bd.q, _up);
  if ((up.y < 0 ? fwd.y < 0.1 : up.y < 0.3 && fwd.y < -0.3) && agl < 1200 + Math.max(0, -bd.v.y) * 6) {
    inp.roll = clamp(-bankOf(bd) * 2.2, -1, 1); inp.yaw = 0;
    inp.pitch = up.y > 0 ? 0.4 : fwd.y < -0.3 ? -0.2 : 0;
  }
  if (!tgt || !tgt.alive || threat) { e.lock.target = -1; return; }
  const T = tgt.body.p, d = Math.hypot(T.x - pos.x, T.y - pos.y, T.z - pos.z);
  const tAir = tgt.isAir || tgt.kind === 'drone';
  vnorm(_tp, vset(_tp, T.x - pos.x, T.y - pos.y, T.z - pos.z));
  const offNose = Math.acos(clamp(_tp.x * fwd.x + _tp.y * fwd.y + _tp.z * fwd.z, -1, 1));
  e.lock.target = tgt.id;
  const ir = slotIndex(e, (sl) => sl.kind === 'missile' && sl.missile.guidance === 'ir');
  const rad = slotIndex(e, (sl) => sl.kind === 'missile' && sl.missile.guidance === 'radar');
  const agm = slotIndex(e, (sl) => (sl.kind === 'missile' || sl.kind === 'bomb') && sl.missile.targets !== 'air');
  if (tAir) {
    if (d < 1100 && offNose < 0.06 + (1 - skill) * 0.04) b.trig |= 1;
    let use = -1;
    if (rad >= 0 && e.wpn[rad].ammo > 0 && d > 2200 && d < 8000) use = rad;
    else if (ir >= 0 && e.wpn[ir].ammo > 0 && d < 3600) use = ir;
    if (use >= 0) {
      b.ws = use;
      if (e.lock.progress >= 1 && b.fireCd[use] <= 0 && !s.miss.some((ms) => ms.shooter === e.id && ms.target === tgt!.id)) { press(b, use); b.fireCd[use] = 6 - skill * 3; }
    }
  } else if (agm >= 0 && e.wpn[agm].ammo > 0) {
    b.ws = agm;
    const sl = e.wpn[agm].slot;
    inp.ax = T.x; inp.ay = T.y; inp.az = T.z;
    if (d < (sl.kind === 'bomb' ? 3000 : 5000) && (e.lock.progress >= 1 || sl.kind === 'bomb') && b.fireCd[agm] <= 0) { press(b, agm); b.fireCd[agm] = 5; }
  } else if (d < 1000 && offNose < 0.05) b.trig |= 1;
}

// ------------------------------------------------------------------ ground vehicles
const _piv: Vec3 = { x: 0, y: 0, z: 0 }, _gd: Vec3 = { x: 0, y: 0, z: 0 }, _want: Vec3 = { x: 0, y: 0, z: 0 };
function groundBot(s: SimState, e: Entity, b: Brain, dt: number, skill: number) {
  const bd = e.body, def = e.def, inp = e.ctl, pos = bd.p;
  const isLaser = def.cls === 'laser';
  b.retarget -= dt;
  if (b.retarget <= 0) {
    b.retarget = 0.6 + (1 - skill) * 0.8;
    const piv = turretWorld(e, _piv);
    const filt = isLaser ? (t: Entity) => t.isAir || t.kind === 'drone' : (t: Entity) => !t.isAir && t.kind !== 'drone' && (!t.isNaval || def.cls === 'atgm');
    const list = enemies(s, e, filt, isLaser ? 3500 : def.cls === 'atgm' ? 3600 : 2600);
    b.target = -1;
    for (const c of list) if (!losBlocked(s, piv.x, piv.y, piv.z, c.t.body.p.x, c.t.body.p.y + 1.5, c.t.body.p.z)) { b.target = c.t.id; break; }
  }
  const tgt = s.get(b.target);
  if (!b.wp || b.t % 5 < dt) b.wp = isLaser ? defensivePoint(s, e) : objectivePoint(s, e, 'land');
  const [wx, wz] = b.wp;
  const dist = Math.hypot(wx - pos.x, wz - pos.z);
  const [sx, sz] = routeTo(s, e, b, wx, wz);
  let { steer, diff } = steerTo(e, sx, sz);
  let throttle = Math.abs(diff) > 1.4 ? 0.25 : 1;
  if (dist < (isLaser ? 120 : 90)) throttle = 0;
  if (tgt && tgt.alive && !isLaser) {
    const d = Math.hypot(tgt.body.p.x - pos.x, tgt.body.p.z - pos.z);
    if (d < 1600 && skill > 0.4) throttle = Math.min(throttle, def.cls === 'atgm' ? 0 : 0.35);
  }
  const fx = Math.sin(bd.yaw), fz = Math.cos(bd.yaw);
  if (!b.path && s.terrain.groundAt(pos.x + fx * 25, pos.z + fz * 25, pos.y) < -1) { steer = 1; throttle = 0.4; }
  if (throttle > 0.2 && Math.abs(bd.speed) < 0.25 + 0.5 * throttle) b.stuck += dt; else b.stuck = Math.max(0, b.stuck - dt);
  if (b.stuck > 2.5) { b.reverse = 2.2; b.stuck = 0; b.steerBias = s.rnd('ai').next() < 0.5 ? -1 : 1; b.replan = true; }
  if (b.reverse > 0) { b.reverse -= dt; throttle = -1; steer = b.steerBias; }
  inp.throttle = throttle; inp.steer = steer; inp.brake = throttle === 0;
  if (tgt && tgt.alive) {
    const piv = turretWorld(e, _piv), T = tgt.body.p;
    const tp = vset(_tp, T.x, T.y + (tgt.isAir ? 0 : 1.4), T.z);
    const d = Math.hypot(tp.x - piv.x, tp.y - piv.y, tp.z - piv.z);
    const cannon = slotIndex(e, (sl) => sl.kind === 'cannon');
    const cs = cannon >= 0 ? e.wpn[cannon].slot : null;
    const v = cs && cs.kind === 'cannon' ? cs.shells[0].vel : 1000;
    const tof = d / v, k = tof * (0.6 + skill * 0.4), tv = tgt.body.v;
    tp.x += tv.x * k; tp.y += tv.y * k; tp.z += tv.z * k;
    if (!isLaser) tp.y += 0.5 * 9.81 * tof * tof * 1.15;
    tp.x += b.aimErr.x * d * 0.006; tp.y += b.aimErr.y * d * 0.006; tp.z += b.aimErr.z * d * 0.006;
    inp.ax = tp.x; inp.ay = tp.y; inp.az = tp.z;
    const gd = gunDir(e, _gd), want = vnorm(_want, vset(_want, tp.x - piv.x, tp.y - piv.y, tp.z - piv.z));
    const aligned = Math.acos(clamp(gd.x * want.x + gd.y * want.y + gd.z * want.z, -1, 1)) < 0.012 + (1 - skill) * 0.01;
    if (isLaser) {
      e.lock.target = tgt.id;
      const L = e.laser!;
      if (aligned && !L.overheated && L.power > 0.15 && d < 3600) b.trig |= 1;
    } else if (def.cls === 'atgm') {
      const ms = slotIndex(e, (sl) => sl.kind === 'missile');
      const msl = e.wpn[ms]?.slot;
      const spec = msl && msl.kind === 'missile' ? msl.missile : undefined;
      const flying = s.miss.some((mm) => mm.shooter === e.id);
      if (spec && d > 350 && d < spec.range * 0.95 && !flying && e.wpn[ms].ready > 0 && b.fireCd[ms] <= 0) {
        if (spec.guidance === 'lockon') { b.ws = ms; e.lock.target = tgt.id; if (e.lock.progress >= 1) { press(b, ms); b.fireCd[ms] = 3; } }
        else if (aligned) { press(b, ms); b.fireCd[ms] = 3; }
      }
      if (flying) { inp.ax = T.x + b.aimErr.x * d * 0.002; inp.ay = T.y + 1.2 + b.aimErr.y * d * 0.002; inp.az = T.z + b.aimErr.z * d * 0.002; }
      if (d < 1500 && aligned) b.trig |= 1;
    } else if (cannon >= 0 && aligned) {
      const w = e.wpn[cannon];
      w.shell = tgt.def.cls === 'tank' ? 0 : 2;
      b.trig |= 1 << cannon;
    }
  } else {
    inp.ax = pos.x + Math.sin(bd.yaw) * 500; inp.ay = pos.y + 3; inp.az = pos.z + Math.cos(bd.yaw) * 500;
    e.lock.target = -1;
  }
  if (!b.smokeUsed && e.hp < e.maxHp * 0.5 && s.t - e.lastDamageT < 1) { entAction(s, e, 'smoke'); b.smokeUsed = true; }
  b.repairCd -= dt;
  if (b.repairCd <= 0 && (e.mods.tracks <= 0 || e.mods.engine <= 0 || e.mods.gun <= 0)) { requestRepair(s, e); b.repairCd = 5; }
}
function defensivePoint(s: SimState, e: Entity): [number, number] {
  const own = s.zones.filter((c) => c.kind === 'land' && c.owner === e.team);
  if (own.length) { const c = own[e.id % own.length]; return [c.x + 60, c.z - 60]; }
  const sp = s.terrain.spawns(e.team).ground[0];
  const af = s.terrain.airfields()[s.terrain.spawns(e.team).airfield];
  return af ? [(sp.x + af.x) / 2, (sp.z + af.z) / 2] : [sp.x, sp.z];
}

// ------------------------------------------------------------------ ships
function shipBot(s: SimState, e: Entity, b: Brain, dt: number, skill: number) {
  const bd = e.body, def = e.def, inp = e.ctl, pos = bd.p, W = s.terrain;
  b.retarget -= dt;
  if (b.retarget <= 0) {
    b.retarget = 2;
    const ships = enemies(s, e, (t) => t.isNaval, 11000);
    b.target = ships.length ? ships[0].t.id : -1;
    if (b.target < 0) { const g = enemies(s, e, (t) => t.isGround && t.kind === 'veh', 7000); b.target = g.length ? g[0].t.id : -1; }
  }
  const tgt = s.get(b.target);
  const seaCap = s.zones.find((c) => c.kind === 'sea' && (c.owner !== e.team || c.contested));
  if (seaCap) {
    const dc = Math.hypot(seaCap.x - pos.x, seaCap.z - pos.z);
    if (dc < seaCap.r * 0.75) { const a = Math.atan2(pos.x - seaCap.x, pos.z - seaCap.z) + (e.id % 2 ? 0.7 : -0.7); b.wp = [seaCap.x + Math.sin(a) * seaCap.r * 0.55, seaCap.z + Math.cos(a) * seaCap.r * 0.55]; }
    else b.wp = [seaCap.x + ((e.id * 37) % 200) - 100, seaCap.z + ((e.id * 53) % 200) - 100];
  } else if (!b.wp || b.t % 8 < dt) {
    if (tgt && tgt.isNaval) {
      const T = tgt.body.p, d = Math.hypot(T.x - pos.x, T.z - pos.z);
      const keep = def.cls === 'battleship' ? 6000 : def.cls === 'cruiser' ? 5500 : def.cls === 'frigate' ? 3800 : 4500;
      const ang = Math.atan2(pos.x - T.x, pos.z - T.z) + (d > keep ? 0 : 0.9);
      b.wp = [T.x + Math.sin(ang) * keep, T.z + Math.cos(ang) * keep];
    } else b.wp = objectivePoint(s, e, 'sea');
  }
  const [rx, rz] = routeTo(s, e, b, b.wp[0], b.wp[1], 'ship');
  let { steer } = steerTo(e, rx, rz);
  const L = def.shape.L as number;
  const probe = (a: number, dist: number) => W.heightAt(pos.x + Math.sin(bd.yaw + a) * dist, pos.z + Math.cos(bd.yaw + a) * dist);
  const lim = -(def.shape.draft as number) - 3;
  let land = false;
  if ((!b.path && probe(0, L * 0.6 + 250) > lim) || probe(0, L * 0.6 + 120) > lim) { steer = probe(0.6, L + 300) < probe(-0.6, L + 300) ? -1 : 1; land = true; }
  if (!W.inBounds(pos.x + Math.sin(bd.yaw) * 900, pos.z + Math.cos(bd.yaw) * 900, 250) && (!land || !W.inBounds(pos.x, pos.z, 400))) steer = steerTo(e, 0, 0).steer < 0 ? -1 : 1;
  inp.steer = steer; inp.throttle = 1;
  if (tgt && tgt.alive) {
    const T = tgt.body.p, tv = tgt.body.v, d = Math.hypot(T.x - pos.x, T.z - pos.z);
    const bat = slotIndex(e, (sl) => sl.kind === 'battery' && !sl.secondary);
    const sec = slotIndex(e, (sl) => sl.kind === 'battery' && !!sl.secondary);
    const bs = bat >= 0 ? e.wpn[bat].slot : null;
    const tof = bs && bs.kind === 'battery' ? d / (bs.shells[0].vel * 0.8) : 5;
    const k = tof * (0.5 + skill * 0.5), err = 15 + d * 0.008;
    inp.ax = T.x + tv.x * k + b.aimErr.x * err; inp.ay = Math.max(0, T.y); inp.az = T.z + tv.z * k + b.aimErr.z * err;
    if (bat >= 0 && d < 9500) b.trig |= 1 << bat;
    if (sec >= 0 && d < 4500) b.trig |= 1 << sec;
    if (tgt.isNaval) {
      const tp = slotIndex(e, (sl) => sl.kind === 'torpedo');
      if (tp >= 0 && e.wpn[tp].ready > 0 && !e.wpn[tp].reloadUntil && b.fireCd[tp] <= 0) {
        const ts = e.wpn[tp].slot;
        const spec = (ts.kind === 'torpedo' ? ts.spec : null) as MissileSpec;
        if (d < spec.range * 0.55) {
          const tgo = d / spec.speed, lx = T.x + tv.x * tgo, lz = T.z + tv.z * tgo;
          const rel = Math.abs(wrapAngle(Math.atan2(lx - pos.x, lz - pos.z) - bd.yaw));
          if (Math.abs(rel - Math.PI / 2) < 0.9) { inp.ax = lx; inp.az = lz; inp.ay = 0; press(b, tp); b.fireCd[tp] = 5 + (1 - skill) * 6; }
        }
      }
      const ashm = slotIndex(e, (sl) => sl.kind === 'missile' && sl.missile.guidance === 'ashm');
      if (ashm >= 0 && e.wpn[ashm].ammo > 0) {
        const as = e.wpn[ashm].slot;
        if (as.kind === 'missile' && d < Math.min(11000, as.missile.range * 0.9) && b.fireCd[ashm] <= 0) {
          b.ws = ashm; e.lock.target = tgt.id;
          if (e.lock.progress >= 1) { press(b, ashm); b.fireCd[ashm] = 14; }
        }
      }
    }
  }
  const sam = slotIndex(e, (sl) => sl.kind === 'missile' && sl.missile.guidance === 'sam');
  if (sam >= 0 && e.wpn[sam].ammo > 0) {
    const air = enemies(s, e, (t) => t.isAir, 9000);
    const ai = Math.max(0, e.wpn.findIndex((w) => w.slot.kind === 'missile' && w.slot.missile.guidance === 'ashm'));
    if (air.length && (b.ws === sam || b.fireCd[ai] > 0 || !tgt)) {
      b.ws = sam; e.lock.target = air[0].t.id;
      if (e.lock.progress >= 1 && b.fireCd[sam] <= 0 && !s.miss.some((mm) => mm.shooter === e.id && mm.target === air[0].t.id)) { press(b, sam); b.fireCd[sam] = 5; }
    } else if (!air.length && b.ws === sam) b.ws = 0;
  }
  b.repairCd -= dt;
  if (b.repairCd <= 0 && (e.fire > 0 || e.flood.some((f) => f > 0.1) || e.mods.engine <= 0 || e.mods.turret <= 0)) { requestRepair(s, e); b.repairCd = 6; }
}

// ------------------------------------------------------------------ drones & sites
export const DRONE_BOMB = { id: 'dbomb', name: 'Drone munition', type: 'HE' as const, vel: 5, pen: 70, dmg: 300, radius: 8, drag: 0.0001 };
const _o: Vec3 = { x: 0, y: 0, z: 0 }, _down: Vec3 = { x: 0, y: -1, z: 0 };
function droneBot(s: SimState, e: Entity, b: Brain, dt: number) {
  const bd = e.body, inp = e.ctl, pos = bd.p, W = s.terrain;
  b.retarget -= dt;
  if (b.retarget <= 0) { b.retarget = 3; const g = enemies(s, e, (t) => t.isGround && t.kind === 'veh', 6000); b.target = g.length ? g[0].t.id : -1; }
  const tgt = s.get(b.target);
  let tx: number, tz: number;
  if (tgt && tgt.alive) { tx = tgt.body.p.x; tz = tgt.body.p.z; } else [tx, tz] = objectivePoint(s, e, 'land');
  if (Math.hypot(tx - pos.x, tz - pos.z) < 150) { const a = Math.atan2(pos.x - tx, pos.z - tz) + 0.9; tx += Math.sin(a) * 160; tz += Math.cos(a) * 160; }
  let ground = Math.max(W.heightAt(pos.x, pos.z), 0);
  for (const k of [2, 4, 6, 9, 12]) ground = Math.max(ground, W.heightAt(pos.x + bd.v.x * k, pos.z + bd.v.z * k));
  const dir = vnorm(_dir, vset(_dir, tx - pos.x, 0, tz - pos.z)); dir.y = clamp((ground + 220 - pos.y) / 200, -0.4, 0.5); vnorm(dir, dir);
  if (!W.inBounds(pos.x, pos.z, 300)) vnorm(dir, vset(dir, -pos.x, 0, -pos.z));
  const c = airAutopilot(bd, dir);
  const bank = bankOf(bd), LIM = 0.87;
  if (bank > LIM) c.roll = Math.min(c.roll, -(bank - LIM) * 3); else if (bank < -LIM) c.roll = Math.max(c.roll, (-LIM - bank) * 3);
  if (Math.abs(bank) > Math.PI / 2) c.pitch = Math.min(c.pitch, 0);
  inp.pitch = c.pitch; inp.roll = clamp(c.roll, -1, 1); inp.yaw = c.yaw; inp.throttle = 0.9; inp.ab = false;
  b.bombCd -= dt;
  if (tgt && tgt.alive && b.bombCd <= 0) {
    const fall = Math.sqrt(Math.max(0, (2 * (pos.y - tgt.body.p.y)) / 9.81));
    if (Math.hypot(pos.x + bd.v.x * fall - tgt.body.p.x, pos.z + bd.v.z * fall - tgt.body.p.z) < 18) {
      spawnProjectile(s, e, vset(_o, pos.x, pos.y - 1, pos.z), _down, DRONE_BOMB, 0, bd.v, false, 1, true);
      b.bombCd = 9;
    }
  }
}
function siteBot(s: SimState, e: Entity, b: Brain, dt: number) {
  const inp = e.ctl, L = e.laser!, piv = turretWorld(e, _piv), pos = e.body.p;
  b.retarget -= dt;
  if (b.retarget <= 0) {
    b.retarget = 0.4;
    let best: { id: number; d: number; msl: boolean } | null = null;
    for (const ms of s.miss) {
      if (ms.team === e.team || ms.spec.guidance === 'saclos') continue;
      const d = Math.hypot(ms.x - piv.x, ms.y - piv.y, ms.z - piv.z);
      if (d < 3000 && (!best || d < best.d)) best = { id: ms.id, d, msl: true };
    }
    if (!best) for (const t of s.list) {
      if (!t.alive || t.team === e.team || !(t.isAir || t.kind === 'drone')) continue;
      const T = t.body.p, d = Math.hypot(T.x - piv.x, T.y - piv.y, T.z - piv.z);
      if (d < 3200 && (!best || d < best.d) && !losBlocked(s, piv.x, piv.y, piv.z, T.x, T.y, T.z)) best = { id: t.id, d, msl: false };
    }
    b.target = best ? (best.msl ? -1000 - best.id : best.id) : -1;
  }
  let tx: number | null = null, ty = 0, tz = 0;
  if (b.target <= -1000) { const ms = s.miss.find((mm) => mm.id === -1000 - b.target); if (ms) { tx = ms.x; ty = ms.y; tz = ms.z; } }
  else { const t = s.get(b.target); if (t && t.alive) { tx = t.body.p.x; ty = t.body.p.y; tz = t.body.p.z; e.lock.target = t.id; } }
  if (tx === null) { inp.ax = pos.x + 100; inp.ay = pos.y + 60; inp.az = pos.z; return; }
  inp.ax = tx; inp.ay = ty; inp.az = tz;
  const gd = gunDir(e, _gd), want = vnorm(_want, vset(_want, tx - piv.x, ty - piv.y, tz - piv.z));
  if (Math.acos(clamp(gd.x * want.x + gd.y * want.y + gd.z * want.z, -1, 1)) < 0.05 && !L.overheated && L.heat < 0.85 && L.power > 0.1) b.trig |= 1;
}
