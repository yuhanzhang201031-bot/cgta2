// Route driving on every map with the real ground physics (stepGround, the same code the server runs at 40 Hz):
// for each team's first ground spawn and every land capture point, plan a route on a 10 m grid (prefers roads,
// avoids buildings, boulders, water, grades over 1:2 and side slopes over 0.6), then drive it with a simple steering controller.
// At the spawn each vehicle first reverses and pivots, so reversing and turning in place are exercised too.
// Records arrival, time, average speed, how often it got stuck (no progress for 12 s; it then backs off and
// tries again) and the steepest grade driven.  usage: npx tsx scripts/routedrive.ts [out.json] [map,map]
import { writeFileSync } from 'fs';
import { MAPS } from '../src/shared/maps';
import { buildWorld, HALF, Surf, World } from '../src/shared/world';
import { VEHICLES, VehicleDef } from '../src/shared/vehicles';
import { hullCapsule, newInput, newState, settleGround, stepGround, PhysState } from '../src/shared/physics';

const [out, only] = process.argv.slice(2);
const DRIVERS = ['chally2', 'wheeled_atgm'].filter((id) => VEHICLES[id]).map((id) => VEHICLES[id]);
const S = 10, N = Math.floor((HALF * 2) / S), MAX_GRADE = 0.5, MAX_SLOPE = 0.6, DT = 1 / 40;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function grid(w: World, r: number) {
  const h = new Float32Array(N * N), ok = new Uint8Array(N * N), road = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -HALF + (i + 0.5) * S, z = -HALF + (j + 0.5) * S, k = j * N + i, y = w.groundAt(x, z);
    h[k] = y;
    // side slopes count too: a hull cannot run along a 45-degree hillside even when the route itself climbs gently
    // on a bridge deck or pier only the grade along the move counts (the deck edge is not a slope)
    const deck = y > w.heightAt(x, z) + 0.5;
    const sx = deck ? 0 : (w.groundAt(x + 3, z) - w.groundAt(x - 3, z)) / 6, sz = deck ? 0 : (w.groundAt(x, z + 3) - w.groundAt(x, z - 3)) / 6;
    ok[k] = w.inBounds(x, z, 60) && y > -1 && Math.hypot(sx, sz) <= MAX_SLOPE && w.circleClear(x, y + 0.3, z, r + 3) ? 1 : 0;
    const sf = w.surfAt(x, z); road[k] = sf === Surf.Road || sf === Surf.Urban || sf === Surf.Runway ? 1 : 0;
  }
  return { h, ok, road };
}
const cellOf = (x: number, z: number) => Math.floor((z + HALF) / S) * N + Math.floor((x + HALF) / S);
const posOf = (k: number) => ({ x: -HALF + ((k % N) + 0.5) * S, z: -HALF + (Math.floor(k / N) + 0.5) * S });

/** A* on the grid; cost per metre 1 on roads, 2.2 off road, more on slopes. */
function plan(g: ReturnType<typeof grid>, w: World, from: { x: number; z: number }, to: { x: number; z: number }, tunnels: Map<number, number[]>) {
  const start = cellOf(from.x, from.z), goal = cellOf(to.x, to.z);
  const gs = new Float32Array(N * N).fill(Infinity), came = new Int32Array(N * N).fill(-1), closed = new Uint8Array(N * N);
  // binary heap of [f, k]
  const heap: number[] = [], hf: number[] = [];
  const push = (k: number, f: number) => { heap.push(k); hf.push(f); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= hf[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; [hf[p], hf[i]] = [hf[i], hf[p]]; i = p; } };
  const pop = () => { const k = heap[0]; const lk = heap.pop()!, lf = hf.pop()!; if (heap.length) { heap[0] = lk; hf[0] = lf; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && hf[l] < hf[m]) m = l; if (r < heap.length && hf[r] < hf[m]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; [hf[m], hf[i]] = [hf[i], hf[m]]; i = m; } } return k; };
  const hEst = (k: number) => { const a = posOf(k), b = posOf(goal); return Math.hypot(a.x - b.x, a.z - b.z); };
  gs[start] = 0; push(start, hEst(start));
  const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  while (heap.length) {
    const k = pop(); if (closed[k]) continue; closed[k] = 1;
    if (k === goal) break;
    const i = k % N, j = (k / N) | 0;
    const nbs: [number, number][] = [];
    for (const [di, dj, c] of D) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue; nbs.push([jj * N + ii, c * S]); }
    for (const t of tunnels.get(k) ?? []) { const a = posOf(k), b = posOf(t); nbs.push([t, Math.hypot(a.x - b.x, a.z - b.z)]); }
    for (const [t, len] of nbs) {
      if (!g.ok[t] || closed[t]) continue;
      const tun = tunnels.get(k)?.includes(t);
      const grade = tun ? 0 : Math.abs(g.h[t] - g.h[k]) / len;
      if (grade > MAX_GRADE) continue;
      const c = len * (g.road[t] ? 1 : 2.2) * (1 + grade * 4);
      const ng = gs[k] + c;
      if (ng < gs[t]) { gs[t] = ng; came[t] = k; push(t, ng + hEst(t)); }
    }
  }
  if (came[goal] < 0 && goal !== start) return null;
  const path: { x: number; z: number }[] = [];
  for (let k = goal; k >= 0; k = came[k]) { path.push(posOf(k)); if (k === start) break; }
  path.reverse();
  return path;
}

interface Run { stuckAt?: number[][]; steepAt?: number[]; arrived: boolean; time: number; dist: number; avgSpeed: number; stuck: number; maxGrade: number; reverseM: number; pivotDeg: number; endGap: number }
function drive(w: World, def: VehicleDef, from: { x: number; z: number; heading: number }, path: { x: number; z: number }[], goal: { x: number; z: number; r: number }): Run {
  const s: PhysState = newState(def, from.x, w.groundAt(from.x, from.z) + 1, from.z, from.heading);
  settleGround(s, def, w);
  const inp = newInput();
  const L = def.hitboxes[0].s[2];
  let t = 0;
  // reverse for 4 s, then pivot towards the route
  const x0 = s.x, z0 = s.z;
  inp.throttle = -1; for (let k = 0; k < 160; k++) stepGround(s, inp, def, DT, w);
  const reverseM = Math.hypot(s.x - x0, s.z - z0) * (Math.sin(s.yaw) * (s.x - x0) + Math.cos(s.yaw) * (s.z - z0) < 0 ? 1 : -1);
  const y0 = s.yaw; let turned = 0, prevYaw = s.yaw;
  inp.throttle = 0; inp.steer = 1; for (let k = 0; k < 120; k++) { stepGround(s, inp, def, DT, w); turned += Math.abs(wrap(s.yaw - prevYaw)); prevYaw = s.yaw; }
  void y0;
  const stuckAt: number[][] = []; let steepAt: number[] = []; let idx = 0, dist = 0, stuck = 0, maxGrade = 0, lastProg = 0, lastPos = { x: s.x, z: s.z }, backoff = 0, px = s.x, pz = s.z;
  const limit = 120 + (path.length * S) / 2.5;
  while (t < limit) {
    // lookahead point 15 m along the route
    while (idx < path.length - 1 && Math.hypot(path[idx].x - s.x, path[idx].z - s.z) < 15) idx++;
    const tg = path[idx];
    if (Math.hypot(goal.x - s.x, goal.z - s.z) < goal.r * 0.6) return { arrived: true, time: +t.toFixed(1), dist: Math.round(dist), avgSpeed: +(dist / t).toFixed(1), stuck, maxGrade: +maxGrade.toFixed(2), reverseM: +reverseM.toFixed(1), pivotDeg: Math.round((turned * 180) / Math.PI), endGap: 0, stuckAt, steepAt };
    const want = Math.atan2(tg.x - s.x, tg.z - s.z), err = wrap(want - s.yaw);
    if (backoff > 0) { backoff -= DT; inp.throttle = -1; inp.steer = Math.sign(err) || 1; }
    else { inp.steer = -Math.max(-1, Math.min(1, err * 2.2)); inp.throttle = Math.abs(err) > 1.1 ? 0 : Math.abs(err) > 0.5 ? 0.5 : 1; }
    stepGround(s, inp, def, DT, w);
    t += DT; dist += Math.hypot(s.x - px, s.z - pz); px = s.x; pz = s.z;
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
    const gr = Math.abs(w.groundAt(s.x + fx * L * 0.5, s.z + fz * L * 0.5, s.y + 2) - w.groundAt(s.x - fx * L * 0.5, s.z - fz * L * 0.5, s.y + 2)) / L;
    if (gr > maxGrade) { maxGrade = gr; steepAt = [Math.round(s.x), Math.round(s.z)]; }
    if (t - lastProg > 12) {
      if (Math.hypot(s.x - lastPos.x, s.z - lastPos.z) < 6) { stuck++; backoff = 3; stuckAt.push([Math.round(s.x), Math.round(s.z)]); }
      lastProg = t; lastPos = { x: s.x, z: s.z };
    }
  }
  return { arrived: false, time: +t.toFixed(1), dist: Math.round(dist), avgSpeed: +(dist / t).toFixed(1), stuck, maxGrade: +maxGrade.toFixed(2), reverseM: +reverseM.toFixed(1), pivotDeg: Math.round((turned * 180) / Math.PI), endGap: Math.round(Math.hypot(goal.x - s.x, goal.z - s.z)), stuckAt, steepAt };
}

const report: any[] = [];
for (const m of MAPS) {
  if (only && !only.split(',').includes(m.id)) continue;
  const w = buildWorld(m, true);
  const tunnels = new Map<number, number[]>();
  for (const tn of w.tunnels) { const a = cellOf(tn.x1, tn.z1), b = cellOf(tn.x2, tn.z2); (tunnels.get(a) ?? tunnels.set(a, []).get(a)!).push(b); (tunnels.get(b) ?? tunnels.set(b, []).get(b)!).push(a); }
  for (const def of DRIVERS) {
    const g = grid(w, hullCapsule(def).r);
    for (let team = 0; team < 2; team++) {
      const sp = w.spawns[team].ground[0];
      for (const c of w.captures.filter((c) => c.kind === 'land')) {
        const path = plan(g, w, sp, c, tunnels);
        const r: any = { map: m.id, vehicle: def.id, team, capture: c.id, routeM: path ? path.length * S : null };
        if (!path) { r.arrived = false; r.note = 'no route found'; }
        else Object.assign(r, drive(w, def, sp, path, c));
        report.push(r);
        console.log(`${m.id} ${def.id} t${team} -> ${c.id}: ${r.arrived ? 'ARRIVED' : 'FAILED'} route ${r.routeM} m, ${r.time} s, ${r.avgSpeed} m/s, stuck ${r.stuck}, max grade ${r.maxGrade}, reverse ${r.reverseM} m, pivot ${r.pivotDeg} deg${r.stuckAt?.length ? ' stuck at ' + JSON.stringify(r.stuckAt) : ''} steep at ${JSON.stringify(r.steepAt)}${r.endGap ? ', ' + r.endGap + ' m short' : ''}${r.note ? ' ' + r.note : ''}`);
      }
    }
  }
}
const ok = report.filter((r) => r.arrived).length;
console.log(`\n${ok}/${report.length} routes driven to the capture point`);
if (out) writeFileSync(out, JSON.stringify(report, null, 1));
