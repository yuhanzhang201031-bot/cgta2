import { RNG, smoothstep } from '../../shared/noise';
import { Surf, type World } from '../../shared/world';
import { Reserve } from '../street/grid';

type Grove = { x: number; z: number; radius: number };

function* streetEnds(w: World) {
  if (w.def.id !== 'metro') return;
  for (const road of w.roads) {
    if (road.kind !== 'street' || road.width !== 18 || road.deck || road.pts.length < 2) continue;
    const start = road.pts[0], end = road.pts[road.pts.length - 1];
    const span = Math.hypot(end[0] - start[0], end[1] - start[1]);
    if (span < 30) continue;
    for (const direction of [-1, 1]) {
      const [x, z] = direction < 0 ? start : end;
      const dx = direction * (end[0] - start[0]) / span;
      const dz = direction * (end[1] - start[1]) / span;
      yield { road, x, z, dx, dz };
    }
  }
}

// The same small chain of clearings drives the meadow mask and the trees.
// Derive both from the actual street ends, even when an end has been clipped.
export function metroGroves(w: World) {
  const groves: Grove[] = [];
  for (const { x, z, dx, dz } of streetEnds(w)) {
    const rng = new RNG(w.def.seed ^ Math.round(x * 31) ^ Math.round(z * 997));
    const reach = rng.int(1, 5);
    const drift = rng.range(-24, 24);
    for (let i = 0; i < reach; i++) {
      const along = 10 + i * 48, side = drift * i + rng.range(-33, 33);
      const radius = rng.range(52, 101) - i * 4;
      groves.push({ x: x + dx * along - dz * side, z: z + dz * along + dx * side, radius });
    }
  }
  return groves;
}

type Walk = { x: number; z: number; dx: number; dz: number; length: number; bend: number; end: number };

// A few short footpaths join the existing sidewalks to planted clearings.
// Reject a whole path if it would be cut off by another road or a building.
export function metroWalks(w: World) {
  const grid = new Reserve(w);
  const walks: Walk[] = [];
  for (const { road, x, z, dx, dz } of streetEnds(w)) {
    const rng = new RNG(w.def.seed ^ Math.round(x * 79) ^ Math.round(z * 47));
    if (rng.next() > .58) continue;
    const length = rng.range(44, 97), bend = rng.range(-38, 38);
    const walk = { x, z, dx, dz, length, bend, end: rng.range(5, 12) };
    let clear = true;
    for (let step = 0; step <= 12; step++) {
      const t = step / 12, side = bend * smoothstep(0, 1, t);
      const u = x + dx * t * length - dz * side, v = z + dz * t * length + dx * side;
      if (grid.paved(u, v, 15, road) || w.buildingTopNear(u, v, 16) !== -Infinity || w.heightAt(u, v) < 3) {
        clear = false;
        break;
      }
    }
    if (clear) walks.push(walk);
  }
  return walks;
}

// Distances are in metres and shared with the ornamental tree exclusion.
export function walkDistance(walk: Walk, x: number, z: number) {
  const u = x - walk.x, v = z - walk.z;
  const along = u * walk.dx + v * walk.dz, across = v * walk.dx - u * walk.dz;
  const side = walk.bend * smoothstep(0, walk.length, along);
  const path = Math.max(8 - along, along - walk.length, Math.abs(across - side) - 2.5);
  const clearing = Math.hypot(along - walk.length, across - walk.bend) - walk.end;
  return Math.min(path, clearing);
}

// Feed the existing D7 batches so each stand inherits its root shading,
// billboard transitions and low-quality thinning without extra draw passes.
export function metroPlantings(w: World, density: number) {
  const plants = [];
  const rng = new RNG(w.def.seed + 5371);
  const walks = metroWalks(w);
  const occupied = new Set<number>();
  const key = (x: number, z: number) => x * 4096 + z;
  for (const grove of metroGroves(w)) {
    const count = rng.int(5, 17), heading = rng.range(0, Math.PI * 2);
    const c = Math.cos(heading), s = Math.sin(heading);
    for (let i = 0; i < count; i++) {
      const a = rng.range(-.72, .72) * grove.radius, b = rng.range(-.29, .29) * grove.radius;
      const x = grove.x + c * a - s * b, z = grove.z + s * a + c * b;
      const size = rng.range(8, 15), yaw = rng.range(0, Math.PI * 2);
      const tint = rng.next(), kind = tint < .38 ? 0 : tint < .73 ? 2 : 3;
      if (rng.next() > density) continue;
      const y = w.heightAt(x, z), surface = w.surfAt(x, z);
      if (y < 3 || y > 16 || (surface !== Surf.Grass && surface !== Surf.Dirt && surface !== Surf.Urban)) continue;
      if (w.normalAt(x, z)[1] < .987) continue;
      if (walks.some(path => Math.abs(path.x - x) < 120 && Math.abs(path.z - z) < 120 && walkDistance(path, x, z) < 6)) continue;
      const u = Math.floor(x / 9), v = Math.floor(z / 9);
      if (occupied.has(key(u, v))) continue;
      for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) occupied.add(key(u + j, v + k));
      plants.push({ x, y: y - .3, z, size, kind, yaw, tint });
    }
  }
  return plants;
}
