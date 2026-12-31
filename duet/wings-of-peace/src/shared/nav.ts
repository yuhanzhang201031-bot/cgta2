// Navigation for bots. A grid over the map marks where a vehicle cannot go; each cell is worked out the first time a
// search reaches it. There are two layers: for ground vehicles (closed: buildings, solid boulders, deep water, the
// map edge; tunnels and bridges open) and for ships (closed: water too shallow for a battleship's hull, piers and the
// map edge). An A* search over a layer gives a path that keeps to streets, gaps, bridges and tunnels, does not climb
// what a tank cannot and stays off coasts, and the path is then pulled straight wherever there is room.
import { World, HALF, WORLD_SIZE, segParam } from './world';

/** Metres per grid cell. */
export const NAV_CELL = 8;
const N = Math.ceil(WORLD_SIZE / NAV_CELL);
/** A cell is passable when its centre has this much room to the nearest wall or boulder (half a hull plus a margin). */
const CLEAR = 3.4;
/** Cells with less room than this cost more, so paths keep to the middle of streets. */
const ROOMY = 8;
/** Ships: water at least this deep under the hull's footprint (deeper than any draft), and cells this close to it cost more. */
const SHIP_DEPTH = 12, SHIP_CLEAR = 45, SHIP_ROOMY = 160;
const FREE = 1, TIGHT = 2, BLOCKED = 3, TUNNEL = 4; // 0: not worked out yet
const COST = [0, 1, 2.2, 0, 1];
export type NavKind = 'ground' | 'ship';
/** Steepest grade between neighbouring cells a path may take (stepGround stops a tank at about 1.1). */
const MAX_GRADE = 0.9;
const H_WEIGHT = 1.6; // weighted A*: a little longer paths for far fewer cells searched

/**
 * One navigation layer: cell states, the height a vehicle stands at in each cell, and routes already found to a goal
 * cell (capture points are fixed, so many bots head for the same few: a later search to that goal stops as soon as
 * it reaches a cell on one of them and follows it from there).
 */
interface Route { cells: number[]; at: Map<number, number> }
interface Layer { kind: NavKind; cell: number; ox: number; oz: number; grid: Uint8Array; hgt: Float32Array; routes: Map<number, Route[]>; /** routes found with a gentler grade limit (mapFit.ts) */ gentle?: Map<number, Route[]> }
const layers = new WeakMap<World, Partial<Record<NavKind, Layer>>>();
/** 坦克格子的中心（mapFit.ts fitGroundNav 设置） */
export const groundCentre = new WeakMap<World, [number, number]>();
const ROUTES_PER_GOAL = 8, ROUTE_MIN_CELLS = 40;
function layerOf(w: World, kind: NavKind): Layer {
  let all = layers.get(w);
  if (!all) layers.set(w, (all = {}));
  // 坦克的格子可以另有中心（mapFit.ts fitGroundNav，离线房间的大地图），没有就用地图给的中心
  const cell = w.half > HALF && kind === 'ship' ? NAV_CELL * 3 : NAV_CELL, [cx, cz] = (kind === 'ground' && groundCentre.get(w)) || w.navCentre;
  return (all[kind] ??= { kind, cell, ox: cx - N * cell / 2, oz: cz - N * cell / 2, grid: new Uint8Array(N * N), hgt: new Float32Array(N * N), routes: new Map() });
}

function classify(w: World, kind: NavKind, x: number, z: number): number {
  if (kind === 'ship') {
    if (!w.inBounds(x, z, 250) || w.heightAt(x, z) > -SHIP_DEPTH || w.pierAt(x, z, SHIP_CLEAR)) return BLOCKED;
    let roomy = true;
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4, c = Math.cos(a), sn = Math.sin(a);
      if (w.heightAt(x + c * SHIP_CLEAR, z + sn * SHIP_CLEAR) > -SHIP_DEPTH) return BLOCKED;
      if (roomy && w.heightAt(x + c * SHIP_ROOMY, z + sn * SHIP_ROOMY) > -SHIP_DEPTH) roomy = false;
    }
    return roomy ? FREE : TIGHT;
  }
  if (!w.inBounds(x, z, 40)) return BLOCKED;
  for (const t of w.tunnels) {
    const p = segParam(x, z, t.x1, t.z1, t.x2, t.z2);
    if (p.t >= 0 && p.t <= 1 && p.d < t.width / 2) return TUNNEL;
  }
  const g = w.groundAt(x, z);
  if (g < -1.2) return BLOCKED;
  if (!w.circleClear(x, g + 0.3, z, CLEAR)) return BLOCKED;
  return w.circleClear(x, g + 0.3, z, ROOMY) ? FREE : TIGHT;
}

function state(w: World, L: Layer, ix: number, iz: number): number {
  if (ix < 0 || iz < 0 || ix >= N || iz >= N) return BLOCKED;
  const i = iz * N + ix;
  let v = L.grid[i];
  if (!v) {
    L.grid[i] = v = classify(w, L.kind, cxOf(L, ix), czOf(L, iz));
    if (L.kind === 'ground') L.hgt[i] = cellY(w, L, v, ix, iz);
  }
  return v;
}

/** Height a tank stands at in a cell: the tunnel floor in a tunnel, else the ground, bridge deck or pier. */
function cellY(w: World, L: Layer, st: number, ix: number, iz: number): number {
  const x = cxOf(L, ix), z = czOf(L, iz);
  if (st === TUNNEL) for (const t of w.tunnels) {
    const p = segParam(x, z, t.x1, t.z1, t.x2, t.z2);
    if (p.t >= 0 && p.t <= 1 && p.d < t.width / 2) return t.y1 + (t.y2 - t.y1) * p.t;
  }
  return w.groundAt(x, z);
}

const clampCell = (v: number) => Math.max(0, Math.min(N - 1, Math.floor(v)));
const xCell = (L: Layer, x: number) => clampCell((x - L.ox) / L.cell), zCell = (L: Layer, z: number) => clampCell((z - L.oz) / L.cell);
const cxOf = (L: Layer, i: number) => L.ox + (i + 0.5) * L.cell, czOf = (L: Layer, i: number) => L.oz + (i + 0.5) * L.cell;

/** Can a ground vehicle (or a ship) be at (x, z), as far as the grid knows? */
export function navPassable(w: World, x: number, z: number, kind: NavKind = 'ground'): boolean {
  const L = layerOf(w, kind);
  return state(w, L, xCell(L, x), zCell(L, z)) !== BLOCKED;
}

/** The nearest passable cell to (ix, iz) within `rings` cells, or -1. */
function nearestOpen(w: World, L: Layer, ix: number, iz: number, rings: number): number {
  if (state(w, L, ix, iz) !== BLOCKED) return iz * N + ix;
  for (let r = 1; r <= rings; r++) {
    let best = -1, bd = Infinity;
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const x = ix + dx, z = iz + dz;
      if (state(w, L, x, z) === BLOCKED) continue;
      const d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = z * N + x; }
    }
    if (best >= 0) return best;
  }
  return -1;
}

/**
 * A straight line between two points crosses only roomy open cells and (on the ground) climbs no more than a 1 in 3
 * grade between samples, so a pulled-straight path never shaves a wall or a coast or cuts across a steep slope the
 * search went round.
 */
function roomyLine(w: World, L: Layer, ax: number, az: number, bx: number, bz: number): boolean {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / (L.cell * 0.5)), step = d / n;
  const ground = L.kind === 'ground';
  let py = ground ? w.groundAt(ax, az) : 0;
  for (let k = 1; k <= n; k++) {
    const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    if (k < n && state(w, L, xCell(L, x), zCell(L, z)) !== FREE) return false;
    if (!ground) continue;
    const y = w.groundAt(x, z);
    if (Math.abs(y - py) > step * 0.33) return false;
    py = y;
  }
  return true;
}

// search scratch, shared by every world (one search runs at a time)
let gScore: Float32Array | null = null, parent: Int32Array, stamp: Uint32Array;
let run = 0;
let heapK = new Float64Array(4096), heapV = new Int32Array(4096), heapN = 0;
function push(k: number, v: number) {
  if (heapN === heapK.length) {
    const nk = new Float64Array(heapN * 2), nv = new Int32Array(heapN * 2);
    nk.set(heapK); nv.set(heapV); heapK = nk; heapV = nv;
  }
  let i = heapN++;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (heapK[p] <= k) break;
    heapK[i] = heapK[p]; heapV[i] = heapV[p]; i = p;
  }
  heapK[i] = k; heapV[i] = v;
}
function pop(): number {
  const top = heapV[0], k = heapK[--heapN], v = heapV[heapN];
  let i = 0;
  for (;;) {
    let c = 2 * i + 1;
    if (c >= heapN) break;
    if (c + 1 < heapN && heapK[c + 1] < heapK[c]) c++;
    if (heapK[c] >= k) break;
    heapK[i] = heapK[c]; heapV[i] = heapV[c]; i = c;
  }
  heapK[i] = k; heapV[i] = v;
  return top;
}

const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];

/** Search statistics, for tests and benchmarks. */
export const navStats = { searches: 0, expanded: 0, failed: 0, ms: 0, worstMs: 0 };

/**
 * A drivable path from (sx, sz) to (gx, gz) as [x, z] pairs, the start left out and the goal last (moved to the
 * nearest open spot when it is inside a building). Null when no path is found within `budget` cells searched: by
 * default a few thousand plus 120 per cell of straight-line distance, at most 60 000, so a goal that cannot be
 * reached (a walled-in yard, the far side of the water) costs little when it is near.
 * Climbing costs time the way it does in stepGround (a tank's speed falls by 1.8 times the grade), so paths go
 * round hills a tank would crawl over.
 */
export function findGroundPath(w: World, sx: number, sz: number, gx: number, gz: number, budget?: number, maxGrade = MAX_GRADE): number[] | null {
  return timed(w, 'ground', sx, sz, gx, gz, budget, maxGrade);
}

/** A ship's route from (sx, sz) to (gx, gz) through water deep enough for any hull, kept off coasts where it can be. */
export function findShipPath(w: World, sx: number, sz: number, gx: number, gz: number, budget?: number): number[] | null {
  return timed(w, 'ship', sx, sz, gx, gz, budget);
}

function timed(w: World, kind: NavKind, sx: number, sz: number, gx: number, gz: number, budget = 3000 + 120 * Math.hypot(gx - sx, gz - sz) / NAV_CELL, maxGrade = MAX_GRADE) {
  const t0 = performance.now();
  try { return search(w, layerOf(w, kind), sx, sz, gx, gz, Math.min(budget, 60000), maxGrade); } finally {
    const ms = performance.now() - t0;
    navStats.ms += ms; navStats.worstMs = Math.max(navStats.worstMs, ms);
  }
}

function search(w: World, L: Layer, sx: number, sz: number, gx: number, gz: number, budget: number, maxGrade = MAX_GRADE): number[] | null {
  const hgt = L.hgt, ship = L.kind === 'ship';
  navStats.searches++;
  const start = nearestOpen(w, L, xCell(L, sx), zCell(L, sz), ship ? 12 : 3);
  const goal = nearestOpen(w, L, xCell(L, gx), zCell(L, gz), ship ? 60 : 8);
  if (start < 0 || goal < 0) { navStats.failed++; return null; }
  if (!gScore) { gScore = new Float32Array(N * N); parent = new Int32Array(N * N); stamp = new Uint32Array(N * N); }
  run += 2;
  if (run > 0xfffffff0) { stamp.fill(0); run = 2; }
  const OPEN = run, CLOSED = run + 1;
  const gix = goal % N, giz = (goal / N) | 0;
  const h = (ix: number, iz: number) => {
    const ax = Math.abs(ix - gix), az = Math.abs(iz - giz);
    return (Math.max(ax, az) + 0.4142 * Math.min(ax, az)) * H_WEIGHT;
  };
  heapN = 0;
  gScore[start] = 0; parent[start] = -1; stamp[start] = OPEN;
  push(h(start % N, (start / N) | 0), start);
  const byGoal = maxGrade === MAX_GRADE ? L.routes : (L.gentle ??= new Map());
  const known = byGoal.get(goal);
  let found = false, expanded = 0, end = goal, join: Route | null = null, joinAt = 0;
  while (heapN > 0) {
    const cur = pop();
    if (stamp[cur] === CLOSED) continue;
    stamp[cur] = CLOSED;
    if (cur === goal) { found = true; break; }
    if (known) for (const r of known) {
      const k = r.at.get(cur);
      if (k !== undefined) { join = r; joinAt = k; end = cur; break; }
    }
    if (join) { found = true; break; }
    if (++expanded > budget) break;
    const cx = cur % N, cz = (cur / N) | 0, cg = gScore[cur];
    const cy = hgt[cur];
    for (let k = 0; k < 8; k++) {
      const nx = cx + DX[k], nz = cz + DZ[k];
      const st = state(w, L, nx, nz);
      if (st === BLOCKED) continue;
      // no squeezing diagonally between two blocked cells
      if (k >= 4 && (state(w, L, cx + DX[k], cz) === BLOCKED || state(w, L, cx, cz + DZ[k]) === BLOCKED)) continue;
      const ni = nz * N + nx;
      if (stamp[ni] === CLOSED) continue;
      const len = k >= 4 ? 1.4142 : 1;
      const grade = (hgt[ni] - cy) / (len * L.cell);
      if (Math.abs(grade) > maxGrade) continue;
      const ng = cg + len * COST[st] / Math.max(0.1, 1 - 1.8 * Math.max(0, grade));
      if (stamp[ni] === OPEN && gScore[ni] <= ng) continue;
      gScore[ni] = ng; parent[ni] = cur; stamp[ni] = OPEN;
      push(ng + h(nx, nz), ni);
    }
  }
  navStats.expanded += expanded;
  if (!found) { navStats.failed++; return null; }
  // cells from start to goal (or to where it met a known route, then along that route)
  const cells: number[] = [];
  for (let c = end; c >= 0; c = parent[c]) { cells.push(c); if (c === start) break; }
  cells.reverse();
  if (join) for (let k = joinAt + 1; k < join.cells.length; k++) cells.push(join.cells[k]);
  else if (cells.length >= ROUTE_MIN_CELLS) {
    const list = byGoal.get(goal) ?? [];
    list.push({ cells, at: new Map(cells.map((c, k) => [c, k])) });
    if (list.length > ROUTES_PER_GOAL) list.shift();
    byGoal.set(goal, list);
  }
  // pull straight: from each anchor, skip ahead (up to 40 cells, 150 at sea) while the line stays in roomy cells
  const out: number[] = [];
  let ax = sx, az = sz, i = 0;
  const px = (c: number) => cxOf(L, c % N), pz = (c: number) => czOf(L, (c / N) | 0), reach = ship ? 150 : 40;
  while (i < cells.length - 1) {
    let j = i + 1;
    while (j + 1 < cells.length && j - i < reach && roomyLine(w, L, ax, az, px(cells[j + 1]), pz(cells[j + 1]))) j++;
    ax = px(cells[j]); az = pz(cells[j]);
    out.push(ax, az);
    i = j;
  }
  // end on the goal itself when it is open, else on the open cell found next to it
  const goalOpen = state(w, L, xCell(L, gx), zCell(L, gz)) !== BLOCKED;
  if (out.length) out.length -= 2;
  if (goalOpen) out.push(gx, gz); else out.push(px(goal), pz(goal));
  return out;
}

/**
 * 大地图（mapFit.ts，离线房间）：一块细地块刚读进来时，里面的房子之前没算进格子，忘掉这块地上的格子和经过它的路线，
 * 坦克下次找路就会绕开房子。联机房间不调用这个。
 */
export function forgetGroundArea(w: World, x0: number, z0: number, size: number) {
  const L = layers.get(w)?.ground;
  if (!L) return;
  const ix0 = Math.floor((x0 - L.ox) / L.cell), iz0 = Math.floor((z0 - L.oz) / L.cell);
  const ix1 = Math.floor((x0 + size - L.ox) / L.cell), iz1 = Math.floor((z0 + size - L.oz) / L.cell);
  if (ix1 < 0 || iz1 < 0 || ix0 >= N || iz0 >= N) return;
  const ax = Math.max(0, ix0), bx = Math.min(N - 1, ix1), az = Math.max(0, iz0), bz = Math.min(N - 1, iz1);
  for (let iz = az; iz <= bz; iz++) L.grid.fill(0, iz * N + ax, iz * N + bx + 1);
  const inside = (c: number) => { const x = c % N, z = (c / N) | 0; return x >= ax && x <= bx && z >= az && z <= bz; };
  for (const byGoal of [L.routes, L.gentle]) if (byGoal) for (const [g, rs] of byGoal) {
    const keep = rs.filter((r) => !r.cells.some(inside));
    if (keep.length) byGoal.set(g, keep); else byGoal.delete(g);
  }
}
