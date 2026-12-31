// Missile penetration benchmark. Observes the simulation from outside (no hooks into the game code), so the same
// script runs unchanged against an older build and the current one.
//
// Fixed setup: Pacific map, open water found by a deterministic search, defender = Arleigh Burke-class destroyer
// stopped at heading 0, attacker = a ship or aircraft 9 km away, AI difficulty 'normal'. The defender's hit points are
// topped up every tick so every missile meets the same intact defence. Each run reseeds the match RNG with a
// recorded seed and fires one salvo; every missile is one trial and is logged on its own.
//
// Defence levels (same hull, air-defence fit changed in the editor slots):
//   low    : one Phalanx-style CIWS forward
//   medium : the ship's default fit (2 x Phalanx-style CIWS + ESSM-style VLS)
//   high   : the 'layered' preset (SeaRAM-style + Phalanx-style + 2 x ESSM-style VLS)
//
// Outcome of each missile (exactly one):
//   hit           : struck the defended ship (final hit)
//   intercepted   : destroyed by a gun, interceptor missile or laser of the defender
//   decoyed       : seeker pulled off by a decoy
//   track-lost    : lost its lock (gimbal limit, target reference gone)
//   range         : motor out / life exhausted before reaching the target
//   sea/terrain   : flew into the water or land without hitting anything
//   hit-other     : hit some other entity
//   unexpected    : removed without any detonation or reason (would be a defect)
//   timeout       : still flying when the run ended (would be a harness problem)
// Also per missile: entered the defence area (closer than AREA m), crossed the inner defence boundary (closer than
// INNER m to the defender's centre while intact), closest approach to the defender's hitboxes, and whether its path
// crossed a hitbox without a hit being scored (collision miss).
//
// usage: npx tsx scripts/missilebench.ts <out.json> [label] [--runs N] [--scen core|all]
import { writeFileSync } from 'fs';
import { Match, TICK_HZ } from '../src/shared/match';
import { RNG } from '../src/shared/noise';
import { VEHICLES } from '../src/shared/vehicles';

const args = process.argv.slice(2);
const out = args[0] ?? 'missilebench.json';
const label = args[1] && !args[1].startsWith('--') ? args[1] : 'run';
const opt = (k: string, d: string) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const RUNS = +opt('--runs', '30');
const SCEN = opt('--scen', 'core');
const HZ = +opt('--hz', String(TICK_HZ)); // simulation step rate (the game runs at TICK_HZ; other rates test frame-rate dependence)
const AREA = 8000, INNER = 300, DIST = 8500;
// tuning aid (current code only): --aids '{"lightAShM":{"ecm":0.4}}' patches class penetration aids before the run
if (args.includes('--aids')) {
  const { ROLES } = await import('../src/shared/missiles');
  const patch = JSON.parse(opt('--aids', '{}'));
  for (const [r, a] of Object.entries(patch)) (ROLES as any)[r].aids = { ...(ROLES as any)[r].aids, ...(a as any) };
}

const DEFENCE: Record<string, string[]> = {
  low: ['phalanx', 'none', 'none', 'none'],
  medium: ['phalanx', 'phalanx', 'msam', 'none'],
  high: ['searam', 'phalanx', 'msam', 'msam'],
  none: ['none', 'none', 'none', 'none'],
};
interface Scenario { id: string; core: boolean; atk: string; air: boolean; def: string; level: keyof typeof DEFENCE; pick: (s: any) => boolean; dist?: number; alt?: number }
const seaMissile = (s: any) => s.kind === 'missile' && s.missile.targets === 'sea';
const SCENARIOS: Scenario[] = [
  { id: 'harpoon-low', core: true, atk: 'burke', air: false, def: 'burke', level: 'low', pick: seaMissile },
  { id: 'harpoon-medium', core: true, atk: 'burke', air: false, def: 'burke', level: 'medium', pick: seaMissile },
  { id: 'harpoon-high', core: true, atk: 'burke', air: false, def: 'burke', level: 'high', pick: seaMissile },
  { id: 'yj18-medium', core: false, atk: 'type055', air: false, def: 'burke', level: 'medium', pick: seaMissile },
  { id: 'air-ashm-medium', core: false, atk: 'j16', air: true, def: 'burke', level: 'medium', pick: seaMissile },
  // air-to-surface stores against an undefended ship: checks that they strike and damage a ship at all
  { id: 'kd88-none', core: false, atk: 'j16', air: true, def: 'burke', level: 'none', pick: (s) => s.missile?.id === 'kd88', dist: 4000, alt: 500 },
  { id: 'gbu12-none', core: false, atk: 'f16c', air: true, def: 'burke', level: 'none', pick: (s) => s.missile?.id === 'gbu12', dist: 2500, alt: 1500 },
];

/** a defender position with open water over the whole attack fan (bearings within 80 degrees of north, out to 9.6 km) */
let WATER: { x: number; z: number } | null = null;
function openWater(m: Match) {
  if (WATER) return WATER;
  const w = m.w;
  for (let r = 0; r < 30000; r += 500) for (let a = 0; a < 6.28; a += 0.25) {
    const px = Math.sin(a) * r, pz = Math.cos(a) * r; let ok = true;
    for (let rr = 0; rr <= 9600 && ok; rr += 400) for (let b = -1.4; b <= 1.4 && ok; b += 0.1) if (w.heightAt(px + Math.sin(b) * rr, pz + Math.cos(b) * rr) > -20) ok = false;
    if (ok) return (WATER = { x: px, z: pz });
  }
  throw new Error('no open water');
}

/** distance from point p (in the defender's frame) to its hitbox set, and segment-vs-box crossing test */
function boxDist(def: any, p: number[]) {
  let best = 1e9;
  for (const hb of def.hitboxes) {
    let d2 = 0;
    for (let i = 0; i < 3; i++) { const e = Math.abs(p[i] - hb.c[i]) - hb.s[i] / 2; if (e > 0) d2 += e * e; }
    best = Math.min(best, Math.sqrt(d2));
  }
  return best;
}
function segCrossesBox(def: any, a: number[], b: number[]) {
  for (const hb of def.hitboxes) {
    let t0 = 0, t1 = 1, ok = true;
    for (let i = 0; i < 3 && ok; i++) {
      const lo = hb.c[i] - hb.s[i] / 2, hi = hb.c[i] + hb.s[i] / 2, d = b[i] - a[i];
      if (Math.abs(d) < 1e-9) { if (a[i] < lo || a[i] > hi) ok = false; continue; }
      let ta = (lo - a[i]) / d, tb = (hi - a[i]) / d; if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) ok = false;
    }
    if (ok) return true;
  }
  return false;
}

function runOnce(sc: Scenario, seed: number) {
  const ev: any[] = [];
  const m = new Match({ name: 'bench' + seed, map: 'pacific', mode: 'combined', objective: 'tdm', isPublic: false, maxPlayers: 4, teamSize: 1, bots: false, difficulty: 'normal', timeLimit: 900 } as any, (pid: number, msg: any) => { if (msg.t === 'snap' && pid === 1) ev.push(...msg.ev); });
  for (const e of [...m.ents.values()]) if (e.kind === 'site') m.ents.delete(e.id);
  (m as any).rng = new RNG(seed * 7919 + 13);
  const pa = m.addPlayer(1, 'D'), pb = m.addPlayer(2, 'A');
  pa.team = 0; pb.team = 1;
  const { x, z } = openWater(m);
  const a = m.spawnPlayer(pa, sc.def, 0, 'naval' as any, DEFENCE[sc.level])!;
  const defB = VEHICLES[sc.atk];
  const lo = Math.max(0, (defB.loadouts ?? []).findIndex((l) => l.weapons.some(sc.pick)));
  // the attacker carries no air defence of its own so nothing else joins in
  const b = m.spawnPlayer(pb, sc.atk, lo, (sc.air ? 'air' : 'naval') as any, (defB.adSlots ?? []).map(() => 'none'))!;
  // the seed sets the attack bearing relative to the defender's bow (within +-70 degrees) and the range (+-300 m)
  const g = new RNG(seed * 104729 + 7);
  const brg = g.range(-1.22, 1.22), dist = (sc.dist ?? DIST) + g.range(-300, 300);
  a.s.x = x; a.s.z = z; a.s.yaw = 0; a.s.q.set(0, 0, 0, 1); a.s.speed = 0;
  b.s.x = x + Math.sin(brg) * dist; b.s.z = z + Math.cos(brg) * dist; b.s.yaw = brg + Math.PI; b.s.q.setFromAxisAngle({ x: 0, y: 1, z: 0 } as any, brg + Math.PI);
  if (sc.air) { b.s.y = sc.alt ?? 900; b.s.speed = 230; }
  a.protectUntil = b.protectUntil = 0;
  a.hp = a.maxHp = 1e7;
  const kill0 = m.kill.bind(m);
  m.kill = (e: any, by: any, cause: any) => { if (e !== a) kill0(e, by, cause); };
  const step0 = m.step.bind(m);
  m.step = (dt: number) => { a.mods = { engine: 1, turret: 1, radar: 1 } as any; a.hp = 1e7; a.s.speed = 0; return step0(dt); };
  const wi = b.wpn.findIndex((w: any) => sc.pick(w.slot));
  if (wi < 0) throw new Error('no weapon for ' + sc.id);
  const recs = new Map<number, any>();
  const inv = a.s.q.clone().invert();
  const local = (px: number, py: number, pz: number) => { const v = { x: px - a.s.x, y: py - a.s.y, z: pz - a.s.z } as any; const q = inv; // rotate by inverse quaternion
    const ix = q.w * v.x + q.y * v.z - q.z * v.y, iy = q.w * v.y + q.z * v.x - q.x * v.z, iz = q.w * v.z + q.x * v.y - q.y * v.x, iw = -q.x * v.x - q.y * v.y - q.z * v.z;
    return [ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y, iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z, iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x]; };
  let fired = false;
  const limit = 120 * HZ;
  const icp = new Map<number, any>(); // the defender's interceptor missiles
  let i = 0;
  for (; i < limit; i++) {
    b.lockTarget = a.id; b.lockProgress = 1; pb.ws = wi;
    b.s.ax = a.s.x; b.s.ay = a.s.y + 5; b.s.az = a.s.z; // aim at the defender (aircraft launch toward their aim point)
    if (sc.air) b.s.y = sc.alt ?? 900;
    pb.trig = !fired && i > HZ ? 1 << wi : 0;
    if (pb.trig) fired = true;
    m.step(1 / HZ);
    const live = new Set<number>();
    for (const ms of (m as any).miss) {
      if (ms.shooter !== b.id || ms.spec.id !== (b.wpn[wi].slot as any).missile.id) continue;
      live.add(ms.id);
      let r = recs.get(ms.id);
      const lp = local(ms.x, ms.y, ms.z);
      if (!r) { r = { id: ms.id, spec: ms.spec.id, t0: m.t, minDist: 1e9, minBox: 1e9, entered: false, crossed: false, crossedBox: false, prev: lp, last: null, ended: false }; recs.set(ms.id, r); }
      const d = Math.hypot(ms.x - a.s.x, ms.y - a.s.y, ms.z - a.s.z);
      r.minDist = Math.min(r.minDist, d);
      r.minBox = Math.min(r.minBox, boxDist(a.def, lp));
      if (d < AREA) r.entered = true;
      if (d < INNER && ms.hp > 0) r.crossed = true;
      if (segCrossesBox(a.def, r.prev, lp)) r.crossedBox = true;
      r.prev = lp;
      r.last = { t: m.t, age: ms.age, hp: ms.hp, lost: ms.lost, decoyed: !!ms.decoyed, speed: ms.speed, y: ms.y, life: ms.spec.life, motor: ms.spec.motor, x: ms.x, z: ms.z };
    }
    for (const r of recs.values()) if (!r.ended && !live.has(r.id)) { r.ended = true; r.tEnd = m.t; }
    for (const ms of (m as any).miss) if (ms.shooter === a.id) {
      let q = icp.get(ms.id); if (!q) icp.set(ms.id, (q = { spec: ms.spec.id, minSep: 1e9, sweptMin: 1e9, passNoFuse: false, prev: null as any, prevTm: -1 }));
      const tg = (m as any).miss.find((x: any) => x.id === ms.tm);
      if (tg) {
        const rel = [tg.x - ms.x, tg.y - ms.y, tg.z - ms.z];
        q.minSep = Math.min(q.minSep, Math.hypot(rel[0], rel[1], rel[2]));
        if (q.prev && q.prevTm === ms.tm) {
          // closest approach between the two sampled ticks (straight-line motion of both within a tick)
          const d = [rel[0] - q.prev[0], rel[1] - q.prev[1], rel[2] - q.prev[2]], dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
          const t = dd > 1e-9 ? Math.max(0, Math.min(1, -(q.prev[0] * d[0] + q.prev[1] * d[1] + q.prev[2] * d[2]) / dd)) : 0;
          const sw = Math.hypot(q.prev[0] + d[0] * t, q.prev[1] + d[1] * t, q.prev[2] + d[2] * t);
          q.sweptMin = Math.min(q.sweptMin, sw);
          // still flying after a tick in which it passed within its own fuse radius of its target
          if (sw < ms.spec.radius * 1.1) q.passNoFuse = true;
        }
        q.prev = rel; q.prevTm = ms.tm;
      } else q.prev = null;
    }
    if (fired && i > 5 * HZ && [...recs.values()].every((r) => r.ended) && !(b.wpn[wi] as any).rip) break;
  }
  // flush the last snapshot's events
  for (let k = 0; k < 4; k++) m.step(1 / HZ);
  const booms = new Map<number, any>(), kills = new Map<number, any>();
  for (const e of ev) {
    if (e.k === 'boom' && e.mid !== undefined) booms.set(e.mid, e);
    if ((e.k === 'ciwskill' || e.k === 'laserkill') && e.mid !== undefined) kills.set(e.mid, e);
  }
  const hits = ev.filter((e) => e.k === 'hit' && e.s === 1 && e.by === b.id);
  // interceptors: fuse events (kill / miss) and those that ended without fusing even though they passed their target
  const fuse = new Set<number>(); for (const e of ev) if ((e.k === 'ciwskill' && e.sam) || e.k === 'sammiss') fuse.add(e.mid);
  const interceptors = { fired: icp.size, fuseKill: ev.filter((e) => e.k === 'ciwskill' && e.sam && e.by === a.id).length, fuseMiss: ev.filter((e) => e.k === 'sammiss' && e.by === a.id).length,
    passedWithinRadiusNoFuse: [...icp.values()].filter((q) => q.passNoFuse).length };
  const trials: any[] = [];
  for (const r of recs.values()) {
    const bm = booms.get(r.id), kl = kills.get(r.id), L = r.last;
    let outcome: string, how = '';
    const hit = bm && hits.find((h) => Math.abs(h.p[0] - bm.p[0]) < 0.6 && Math.abs(h.p[1] - bm.p[1]) < 0.6 && Math.abs(h.p[2] - bm.p[2]) < 0.6);
    if (!r.ended) outcome = 'timeout';
    else if (hit) outcome = hit.tgt === a.id ? 'hit' : 'hit-other';
    else if (kl) { outcome = 'intercepted'; how = kl.k === 'laserkill' ? 'laser' : kl.sam ? 'interceptor' : 'gun'; }
    else if (L && L.hp <= 0) { outcome = 'intercepted'; how = 'destroyed'; }
    else if (!bm) outcome = 'unexpected';
    else if (L && L.decoyed) outcome = 'decoyed';
    else if (L && L.lost) outcome = 'track-lost';
    else if (L && (L.age >= L.life - 0.1 || (L.speed < 90 && L.age > L.motor))) outcome = 'range';
    else outcome = 'sea/terrain';
    // a missile whose path went through the ship's hitboxes without a hit is a collision miss
    const collisionMiss = r.crossedBox && outcome !== 'hit' && outcome !== 'intercepted';
    trials.push({ scen: sc.id, level: sc.level, seed, brg: +(brg * 57.3).toFixed(1), dist: Math.round(dist), missile: r.spec, launchT: +r.t0.toFixed(2), flight: +((r.tEnd ?? m.t) - r.t0).toFixed(2), entered: r.entered, crossed: r.crossed, outcome, how, minDist: Math.round(r.minDist), minBox: +r.minBox.toFixed(1), collisionMiss, valid: true });
  }
  if (trials.length) trials[0].interceptors = interceptors;
  for (const _ of []) {
  }
  if (!trials.length) trials.push({ scen: sc.id, level: sc.level, seed, brg: +(brg * 57.3).toFixed(1), dist: Math.round(dist), valid: false, error: 'no missile launched' });
  return trials;
}

const all: any[] = [];
const t0 = Date.now();
for (const sc of SCENARIOS) {
  if (SCEN === 'core' && !sc.core) continue;
  if (SCEN !== 'core' && SCEN !== 'all' && !SCEN.split(',').includes(sc.id)) continue;
  for (let s = 1; s <= RUNS; s++) {
    try { all.push(...runOnce(sc, s)); }
    catch (e) { all.push({ scen: sc.id, level: sc.level, seed: s, valid: false, error: String(e).slice(0, 200) }); }
  }
  const T = all.filter((x) => x.scen === sc.id && x.valid);
  const n = T.length, c = (k: string) => T.filter((x) => x.outcome === k).length;
  const I = T.filter((x) => x.interceptors).map((x) => x.interceptors);
  const isum = (k: string) => I.reduce((q: number, x: any) => q + x[k], 0);
  console.log(`${sc.id.padEnd(16)} interceptors fired ${isum('fired')}  fuse kill ${isum('fuseKill')}  fuse miss ${isum('fuseMiss')}  passed inside fuse radius without fusing ${isum('passedWithinRadiusNoFuse')}`);
  console.log(`${sc.id.padEnd(16)} trials ${String(n).padStart(4)}  entered ${T.filter((x) => x.entered).length}  crossed ${T.filter((x) => x.crossed).length} (${(T.filter((x) => x.crossed).length / Math.max(1, n) * 100).toFixed(1)}%)  hits ${c('hit')} (${(c('hit') / Math.max(1, n) * 100).toFixed(1)}%)  intercepted ${c('intercepted')}  decoyed ${c('decoyed')}  track-lost ${c('track-lost')}  range ${c('range')}  sea ${c('sea/terrain')}  other ${c('hit-other')}  unexpected ${c('unexpected')}  timeout ${c('timeout')}  collision-miss ${T.filter((x) => x.collisionMiss).length}`);
}
writeFileSync(out, JSON.stringify({ label, date: new Date().toISOString(), hz: HZ, runsPerScenario: RUNS, area: AREA, inner: INNER, dist: DIST, defence: DEFENCE, trials: all }, null, 0));
console.log(`wrote ${all.length} records to ${out} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
