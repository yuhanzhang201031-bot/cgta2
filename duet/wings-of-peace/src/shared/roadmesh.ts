// Road ribbon geometry shared by the renderer and the map checks.
// Roads are draped on the final terrain: every vertex takes the height of the heightfield under it, so a road
// can never hover over (or sink into) ground that was reshaped after the road was laid out. Bridge decks keep
// their own height. The ribbon is sampled every ~5 m along and ~4 m across, and cut along the folds of the 20 m
// terrain triangles it crosses (foldRibbon), so it follows the ground between vertices too.
import { lerp, smoothstep } from './noise';
import { CELL, GRID, HALF, Road, World, segParam } from './world';

export interface RoadRibbon { pos: number[]; uv: number[]; idx: number[]; drape: number[]; cols: number }

/** Height the road surface sits above the ground it is draped on. */
export const ROAD_LIFT = 0.1;

export function bridgeDeckAt(w: World, x: number, z: number): number | null {
  for (const b of w.bridges) {
    const p = segParam(x, z, b.x1, b.z1, b.x2, b.z2);
    if (p.t >= -0.01 && p.t <= 1.01 && p.d < b.width) return lerp(b.y1, b.y2, Math.min(1, Math.max(0, p.t)));
  }
  return null;
}

/** Floor height if the point is inside a tunnel bore. */
export function tunnelFloorAt(w: World, x: number, z: number): number | null {
  for (const t of w.tunnels) {
    const p = segParam(x, z, t.x1, t.z1, t.x2, t.z2);
    if (p.t >= 0 && p.t <= 1 && p.d < t.width / 2 + 1) return lerp(t.y1, t.y2, p.t);
  }
  return null;
}

export interface RoadJoin {
  /** Shared right-side offset, in half-widths. Matches both endpoint rows. */
  first?: [number, number];
  last?: [number, number];
}

/**
 * The two asphalt strips at a simple bend used to stop at different angles
 * and leave a wedge of exposed ground on one side and doubled asphalt on
 * the other. Match one topological continuation at a time. Never weld a
 * T-junction, change of material/width, bridge, or tunnel entrance.
 */
export function roadJoins(w: World): Map<Road, RoadJoin> {
  type End = { road: Road; first: boolean; x: number; z: number };
  const bins = new Map<string, End[]>(), joins = new Map<Road, RoadJoin>();
  for (const road of w.roads) if (road.pts.length > 1) for (const first of [true, false]) {
    const [x, z] = road.pts[first ? 0 : road.pts.length - 1];
    const key = x + ':' + z, e = { road, first, x, z };
    const a = bins.get(key);
    if (a) a.push(e); else bins.set(key, [e]);
  }
  for (const pair of bins.values()) {
    if (pair.length !== 2 || pair[0].first === pair[1].first) continue;
    const [end, start] = pair[0].first ? [pair[1], pair[0]] : pair;
    const a = end.road, b = start.road;
    if (a === b || a.deck || b.deck || a.width !== b.width || a.kind !== b.kind ||
      (a.kind !== 'road' && a.kind !== 'highway')) continue;
    const { x, z } = end;
    if (tunnelFloorAt(w, x, z) !== null) continue;
    const p = a.pts[a.pts.length - 2], q = b.pts[1];
    const ax = x - p[0], az = z - p[1], bx = q[0] - x, bz = q[1] - z;
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    // With shorter final spans the strip's averaged tangent can also include
    // the next turn. Leave those short end conditions untouched.
    if (la <= 5 || lb <= 5) continue;
    const match = (ax * bx + az * bz) / (la * lb);
    // A capped miter for bends of 2–80 degrees. No spikes at U-turns.
    if (match <= .1736 || match >= .99939) continue;
    const miter: [number, number] = [(az / la + bz / lb) / (1 + match), -(ax / la + bx / lb) / (1 + match)];
    const left = joins.get(a) ?? {}, right = joins.get(b) ?? {};
    left.last = right.first = miter;
    joins.set(a, left); joins.set(b, right);
  }
  return joins;
}

/** Keep the deck rigid and meet its cap without moving either centre line.
 * Only a single narrower paved approach onto a straight deck is eligible:
 * side streets, Y junctions, tunnel mouths and already square caps are left alone.
 * The end row uses the deck normal; the existing short easement blends it out. */
export function renderRoadJoins(w: World): Map<Road, RoadJoin> {
  const joins=roadJoins(w);
  for(const b of w.bridges){
    const len=Math.hypot(b.x2-b.x1,b.z2-b.z1);
    if(len<10)continue;
    for(const start of [true,false]){
      const x=start?b.x1:b.x2,z=start?b.z1:b.z2;
      const ends:{r:Road;first:boolean}[]=[];
      for(const r of w.roads)for(const first of [true,false]){
        const p=r.pts[first?0:r.pts.length-1];
        if(p&&p[0]===x&&p[1]===z)ends.push({r,first});
      }
      if(ends.length!==2||ends.filter(e=>e.r.deck).length!==1)continue;
      const {r,first}=ends.find(e=>!e.r.deck)!;
      if(r.pts.length<2||r.width>b.width||!['road','highway'].includes(r.kind)||tunnelFloorAt(w,x,z)!==null)continue;
      const q=r.pts[first?1:r.pts.length-2],dx=q[0]-x,dz=q[1]-z,l=Math.hypot(dx,dz);
      const sign=start?1:-1,tx=(b.x2-b.x1)*sign/len,tz=(b.z2-b.z1)*sign/len;
      if(l<5||-(dx*tx+dz*tz)/l<.85||Math.abs(dx*tz-dz*tx)/l<.005)continue;
      const e=joins.get(r)??{},orient=first?-1:1;
      e[first?'first':'last']=[tz*orient,-tx*orient];joins.set(r,e);
    }
  }
  return joins;
}

export function roadRibbon(w: World, rd: Road, join?: RoadJoin): RoadRibbon {
  // resample the centre line every ~5 m
  const src = rd.pts, pts: [number, number][] = [];
  for (let i = 0; i < src.length - 1; i++) {
    const [ax, az] = src[i], [bx, bz] = src[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 5));
    for (let k = 0; k < n; k++) pts.push([lerp(ax, bx, k / n), lerp(az, bz, k / n)]);
  }
  pts.push(src[src.length - 1]);
  const cols = Math.max(3, Math.ceil(rd.width / 4) + 1);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], drape: number[] = [];
  const hw = rd.width / 2;
  let acc = 0, length = 0;
  if (join?.last) for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i][0] - pts[i-1][0], pts[i][1] - pts[i-1][1]);
  const easement = Math.max(12, rd.width * 1.5);
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    // tangent averaged over a few samples so corners stay smooth
    const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    let rx = dz, rz = -dx;
    if (i > 0) acc += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
    if (join) {
      const start = join.first && acc <= Math.min(easement, join.last ? length * .5 : easement);
      const finish = join.last && (length - acc) <= Math.min(easement, join.first ? length * .5 : easement);
      const m = start ? join.first : finish ? join.last : undefined;
      if (m) {
        const t = 1 - smoothstep(0, join.first && join.last ? Math.min(easement, length * .5) : easement, start ? acc : length - acc);
        rx = lerp(rx, m[0], t); rz = lerp(rz, m[1], t);
      }
    }
    // only a bridge's own deck ribbon takes the deck height; a road passing under a bridge stays on the ground
    const deck = rd.deck ? bridgeDeckAt(w, x, z) ?? lerp(rd.ys![0], rd.ys![rd.ys!.length - 1], i / (pts.length - 1)) : tunnelFloorAt(w, x, z);
    for (let c = 0; c < cols; c++) {
      const f = c / (cols - 1), o = (f - 0.5) * 2 * hw;
      const vx = x + rx * o, vz = z + rz * o;
      const onDeck = deck !== null;
      const y = onDeck ? deck + 0.18 : w.heightAt(vx, vz) + ROAD_LIFT;
      pos.push(vx, y, vz); uv.push(f, acc / (rd.width * 2)); drape.push(onDeck ? 0 : 1);
    }
    if (i > 0) {
      const r0 = (i - 1) * cols, r1 = i * cols;
      // counter-clockwise seen from above, so the ribbon faces up (front faces, upward normals)
      for (let c = 0; c < cols - 1; c++) idx.push(r0 + c, r1 + c, r0 + c + 1, r0 + c + 1, r1 + c, r1 + c + 1);
    }
  }
  return foldRibbon(w, { pos, uv, idx, drape, cols });
}

const foldCache = new WeakMap<Float32Array, Float32Array>();
/** Per ground cell, the largest bend of the fold lines along its four edges and its diagonal, worked out the first
 *  time a road crosses the cell. A fold bends the same all along one cell edge, so the middle of the edge gives it. */
function cellFolds(w: World, bend: (gx: number, gz: number, a: number, b: number) => number) {
  let f = foldCache.get(w.heights);
  if (!f) { f = new Float32Array(GRID * GRID).fill(-1); foldCache.set(w.heights, f); }
  const c = f;
  return (ix: number, iz: number) => {
    const k = iz * GRID + ix;
    if (c[k] < 0) c[k] = Math.max(bend(ix + 0.5, iz + 0.5, 1, -1), bend(ix, iz + 0.5, 1, 0), bend(ix + 1, iz + 0.5, 1, 0), bend(ix + 0.5, iz, 0, 1), bend(ix + 0.5, iz + 1, 0, 1));
    return c[k];
  };
}

/** Bend in the ground (change of slope, rise per metre) that is worth following with the road mesh. */
export const FOLD_MIN = 0.03;

/**
 * Splits the draped ribbon along the folds of the terrain it crosses. The ground is a mesh of flat triangles (20 m
 * cells cut along one diagonal), so it bends only along the grid lines and diagonals. A ribbon triangle that spans
 * such a fold is straight where the ground is bent, and lay up to 1.8 m above or 3 m below a sharp fold on the
 * alpine map. Each ground triangle of the ribbon is cut along every grid line and diagonal it crosses where the
 * ground bends by more than FOLD_MIN (at 5 m spacing that leaves at most about 4 cm between road and ground), and
 * the new corners take the ground height. Bridge decks and tunnel floors are left as they are.
 */
function foldRibbon(w: World, rib: RoadRibbon): RoadRibbon {
  const { pos, uv, drape } = rib, out: number[] = [];
  const W = GRID + 1, H = w.heights;
  // ground height in grid units (the same triangles as World.heightAt)
  const hg = (gx: number, gz: number) => {
    const ix = Math.min(GRID - 1, Math.max(0, Math.floor(gx))), iz = Math.min(GRID - 1, Math.max(0, Math.floor(gz)));
    const fx = gx - ix, fz = gz - iz;
    const h00 = H[iz * W + ix], h10 = H[iz * W + ix + 1], h01 = H[(iz + 1) * W + ix], h11 = H[(iz + 1) * W + ix + 1];
    return fx > fz ? h00 + fx * (h10 - h00) + fz * (h11 - h10) : h00 + fz * (h01 - h00) + fx * (h11 - h01);
  };
  // fold lines in grid units: a * gx + b * gz = c, for gx = i, gz = j and gx - gz = k
  const FAM: [number, number][] = [[1, 0], [0, 1], [1, -1]];
  // change of slope across fold line (a, b) at a point on it, from the heights 0.4 m to either side
  const R = 0.4;
  const bend = (gx: number, gz: number, a: number, b: number) => {
    const l = Math.hypot(a, b), nx = (a / l) * (R / CELL), nz = (b / l) * (R / CELL);
    return Math.abs(hg(gx + nx, gz + nz) + hg(gx - nx, gz - nz) - 2 * hg(gx, gz)) / R;
  };
  // the strongest fold touching each ground cell (its four edges and its diagonal); a fold bends the same all along
  // one cell edge, so its middle gives the value
  const near = cellFolds(w, bend);
  const flatAround = (i0: number, i1: number, i2: number) => {
    const e = R / CELL + 1e-6;
    const gx0 = Math.min(pos[i0 * 3], pos[i1 * 3], pos[i2 * 3]), gx1 = Math.max(pos[i0 * 3], pos[i1 * 3], pos[i2 * 3]);
    const gz0 = Math.min(pos[i0 * 3 + 2], pos[i1 * 3 + 2], pos[i2 * 3 + 2]), gz1 = Math.max(pos[i0 * 3 + 2], pos[i1 * 3 + 2], pos[i2 * 3 + 2]);
    const x0 = Math.max(0, Math.floor((gx0 + HALF) / CELL - e)), x1 = Math.min(GRID - 1, Math.floor((gx1 + HALF) / CELL + e));
    const z0 = Math.max(0, Math.floor((gz0 + HALF) / CELL - e)), z1 = Math.min(GRID - 1, Math.floor((gz1 + HALF) / CELL + e));
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) if (near(ix, iz) > FOLD_MIN / 2) return false;
    return true;
  };
  type V = { gx: number; gz: number; u: number; v: number };
  const vert = (k: number): V => ({ gx: (pos[k * 3] + HALF) / CELL, gz: (pos[k * 3 + 2] + HALF) / CELL, u: uv[k * 2], v: uv[k * 2 + 1] });
  const add = (p: V) => {
    const n = pos.length / 3;
    pos.push(p.gx * CELL - HALF, hg(p.gx, p.gz) + ROAD_LIFT, p.gz * CELL - HALF); uv.push(p.u, p.v); drape.push(1);
    return n;
  };
  const mix = (p: V, q: V, t: number): V => ({ gx: lerp(p.gx, q.gx, t), gz: lerp(p.gz, q.gz, t), u: lerp(p.u, q.u, t), v: lerp(p.v, q.v, t) });
  // whether any fold line passes through the inside of the triangle (most do not: the quick test saves building
  // polygons for them)
  const crosses = (i0: number, i1: number, i2: number) => {
    const x0 = pos[i0 * 3], z0 = pos[i0 * 3 + 2], x1 = pos[i1 * 3], z1 = pos[i1 * 3 + 2], x2 = pos[i2 * 3], z2 = pos[i2 * 3 + 2];
    for (const [a, b] of FAM) {
      const v0 = (a * (x0 + HALF) + b * (z0 + HALF)) / CELL, v1 = (a * (x1 + HALF) + b * (z1 + HALF)) / CELL, v2 = (a * (x2 + HALF) + b * (z2 + HALF)) / CELL;
      if (Math.ceil(Math.min(v0, v1, v2) + 1e-6) <= Math.floor(Math.max(v0, v1, v2) - 1e-6)) return true;
    }
    return false;
  };
  for (let t = 0; t < rib.idx.length; t += 3) {
    const i0 = rib.idx[t], i1 = rib.idx[t + 1], i2 = rib.idx[t + 2];
    if (!drape[i0] || !drape[i1] || !drape[i2] || !crosses(i0, i1, i2) || flatAround(i0, i1, i2)) { out.push(i0, i1, i2); continue; }
    const tri = [i0, i1, i2];
    // the triangle as a convex polygon, split by each fold line that crosses it; ids are kept for its own corners
    const corners = tri.map((k) => ({ p: vert(k), id: k }));
    let polys: { p: V; id: number }[][] = [corners];
    for (const [a, b] of FAM) {
      const vals = corners.map((x) => a * x.p.gx + b * x.p.gz);
      const lo = Math.ceil(Math.min(...vals) + 1e-6), hi = Math.floor(Math.max(...vals) - 1e-6);
      for (let c = lo; c <= hi; c++) {
        const next: typeof polys = [];
        for (const poly of polys) {
          const d = poly.map((x) => a * x.p.gx + b * x.p.gz - c);
          if (Math.min(...d) > -1e-6 || Math.max(...d) < 1e-6) { next.push(poly); continue; }
          const A: typeof poly = [], B: typeof poly = [], cuts: V[] = [];
          for (let i = 0; i < poly.length; i++) {
            const x = poly[i], y = poly[(i + 1) % poly.length], dx = d[i], dy = d[(i + 1) % poly.length];
            // a corner on the line belongs to both halves
            if (Math.abs(dx) < 1e-9) { A.push(x); B.push(x); cuts.push(x.p); continue; }
            (dx > 0 ? A : B).push(x);
            if (Math.abs(dy) >= 1e-9 && (dx > 0) !== (dy > 0)) { const m = mix(x.p, y.p, dx / (dx - dy)); cuts.push(m); const e = { p: m, id: -1 }; A.push(e); B.push(e); }
          }
          // only where the ground really bends there
          if (cuts.length === 2 && A.length >= 3 && B.length >= 3 && Math.max(bend(cuts[0].gx, cuts[0].gz, a, b), bend(cuts[1].gx, cuts[1].gz, a, b)) > FOLD_MIN) next.push(A, B);
          else next.push(poly);
        }
        polys = next;
      }
    }
    if (polys.length === 1) { out.push(i0, i1, i2); continue; }
    for (const poly of polys) {
      const ids = poly.map((x) => (x.id >= 0 ? x.id : (x.id = add(x.p))));
      for (let i = 1; i + 1 < ids.length; i++) out.push(ids[0], ids[i], ids[i + 1]);
    }
  }
  rib.idx = out;
  return rib;
}
