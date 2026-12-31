import { shellSize, visibleForm } from './shell';
import { rememberMid } from './marinePack';
import { hullNumber } from './shipFinish';
import { hullTrim } from './plating';
import { bridge as e11Bridge } from '../ext/e11-battleships/bridge';
import { finishHull as e11Finish } from '../ext/e11-battleships/hull';
import { teak as e11Teak } from '../ext/e11-battleships/deck';
// Battleship models: a fine lofted hull (visual proportions are fitted separately from gameplay) with belt, bilge keels,
// shafts, screws and rudders; planked decks; layered superstructures with bridges, conning towers, directors,
// funnels, masts and radars; boats on davits, cranes and catapults; light AA; and gun houses whose barrels
// recoil individually. Fine fittings (rails, ladders, portholes, AA guns, boats) live in the detail group.
import * as THREE from 'three';
import { Slot, VehicleDef } from '../../shared/vehicles';
import { AD_CHOICES, AD_SYSTEMS } from '../../shared/naval';
import { HullForm, hullDeckY, hullForm, hullKeelY, hullX } from '../../shared/hull';
import { barrelLat, mountGeom } from '../../shared/physics';
import { MAT, M, Part, box, cylX, cylY, cylZ, loftZ, sphere, tr } from './kit';
import { ShipModel, adInstallation, fittings, hullGeometry, rod, vls } from './models_naval';
import { skinMaterial } from './skins';

type V2 = [number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const BMAT = {
  planks: () => M('bb:planks', () => new THREE.MeshStandardMaterial({ map: plankTexture(), roughness: 0.82, metalness: 0, color: 0xffffff })),
  steelDeck: () => M('bb:steeldeck', () => new THREE.MeshStandardMaterial({ color: 0x55595c, roughness: 0.7, metalness: 0.45 })),
  bronze: () => M('bb:bronze', () => new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.35, metalness: 0.9 })),
  boat: () => M('bb:boat', () => new THREE.MeshStandardMaterial({ color: 0xd9d6cc, roughness: 0.55, metalness: 0.05 })),
  light: () => M('bb:searchlight', () => new THREE.MeshStandardMaterial({ color: 0x9fb0bf, roughness: 0.1, metalness: 0.6, emissive: 0x334455, emissiveIntensity: 0.4 })),
  /** painted steel fittings (rails, rangefinders, gun shields): matte paint, not bare polished metal */
  fit: () => M('bb:fit', () => new THREE.MeshStandardMaterial({ color: 0x60666b, roughness: 0.62, metalness: 0.3, envMapIntensity: 0.7 })),
  shield: () => M('bb:shield', () => new THREE.MeshStandardMaterial({ color: 0x6e7378, roughness: 0.55, metalness: 0.6, side: THREE.DoubleSide })),
};

/** Teak planking: narrow planks running fore and aft with caulked seams and staggered butt joints. */
function plankTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const N = 24, pw = S / N, seg = S / 2.2;
  g.fillStyle = 'rgb(140,118,86)'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < N; i++) {
    const off = rnd() * S;
    // staggered butt joints; each plank segment wraps round the tile so the texture repeats seamlessly
    for (let k = -3; k < 3; k++) {
      const y0 = off + k * seg;
      if (y0 > S || y0 + seg < 0) continue;
      const v = 0.86 + rnd() * 0.22;
      g.fillStyle = `rgb(${Math.round(150 * v)},${Math.round(126 * v)},${Math.round(92 * v)})`;
      g.fillRect(i * pw, y0, pw, seg);
      g.fillStyle = 'rgba(30,22,14,0.55)'; g.fillRect(i * pw, y0, pw, 1.2);
    }
    g.fillStyle = 'rgba(28,22,16,0.6)'; g.fillRect(i * pw, 0, 1.3, S); // caulking seam
  }
  // weathering streaks
  for (let k = 0; k < 400; k++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,250,235' : '40,32,24'},${0.03 + rnd() * 0.05})`; g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 6, 10 + rnd() * 60); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  // the hull Part projects deck UVs at 0.03/m: planks ~0.15 m wide (24 per 3.6 m), butt joints ~6 m apart
  t.repeat.set(1 / (3.6 * 0.03), 1 / (13 * 0.03));
  return t;
}

/** Flat-shaded polyhedron from vertices and (convex, CCW from outside) faces. */
function poly(vs: THREE.Vector3[], faces: number[][]) {
  const pos: number[] = [];
  // convex solid: orient every face outward from the centroid, whatever order its corners were listed in
  const cen = new THREE.Vector3(); for (const v of vs) cen.add(v); cen.divideScalar(vs.length);
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fc = new THREE.Vector3();
  for (const f0 of faces) {
    fc.set(0, 0, 0); for (const k of f0) fc.add(vs[k]); fc.divideScalar(f0.length);
    let nx = 0, ny = 0, nz = 0;
    for (let i = 1; i < f0.length - 1; i++) { e1.subVectors(vs[f0[i]], vs[f0[0]]); e2.subVectors(vs[f0[i + 1]], vs[f0[0]]); e1.cross(e2); nx += e1.x; ny += e1.y; nz += e1.z; }
    const f = nx * (fc.x - cen.x) + ny * (fc.y - cen.y) + nz * (fc.z - cen.z) < 0 ? [...f0].reverse() : f0;
    for (let i = 1; i < f.length - 1; i++) for (const k of [f[0], f[i], f[i + 1]]) pos.push(vs[k].x, vs[k].y, vs[k].z);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

/** A deck-house block: plan w x d with chamfered front (cf) and back (cb) corners, walls leaning in by `lean`. */
function block(w: number, d: number, h: number, cf = 0, cb = 0, lean = 0.03) {
  const ring = (ww: number, dd: number, y: number, k: number) => {
    const hw = ww / 2, hd = dd / 2, a = cf * k, b = cb * k;
    return [V(-hw + a, y, hd), V(hw - a, y, hd), V(hw, y, hd - a), V(hw, y, -hd + b), V(hw - b, y, -hd), V(-hw + b, y, -hd), V(-hw, y, -hd + b), V(-hw, y, hd - a)];
  };
  const lo = ring(w, d, 0, 1), hi = ring(w - 2 * h * lean, d - 2 * h * lean, h, 1);
  const vs = [...lo, ...hi];
  const faces: number[][] = [];
  for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; faces.push([i, j, 8 + j, 8 + i]); }
  faces.push([8, 9, 10, 11, 12, 13, 14, 15], [0, 1, 2, 3, 4, 5, 6, 7]);
  // zero chamfers leave degenerate (zero-area) wall quads, which poly() drops harmlessly
  return poly(vs, faces);
}

/** Floor space a turning director needs: its largest radius in 10 cm height bands, from y0 up (world heights). */
interface Keep { x: number; z: number; y0: number; prof: Float32Array }
interface Ctx {
  def: VehicleDef; hf: HullForm; L: number; B: number;
  p: Part; dp: Part; camo: THREE.Material; root: THREE.Group;
  dy: (z: number) => number; hb: (z: number, y: number) => number;
  radars: THREE.Object3D[]; dirs: THREE.Object3D[];
  bridge?: THREE.Vector3; radarAt?: THREE.Vector3;
  /** rails are laid last (finishShip), clipped where a director turns, so no rail runs through a rotating part */
  rails: { pts: V2[]; y: number; closed: boolean; h: number }[]; keep: Keep[];
  /** roofs and platform tops (plan rectangle and height): a gun or AD mount standing on one needs no column */
  supports: { x0: number; x1: number; z0: number; z1: number; y: number }[];
}

// ------------------------------------------------------------------------------------------ fittings
function rail(c: Ctx, pts: V2[], y: number, closed = true, h = 1.0) {
  // drop repeated corners (a zero chamfer), which would give zero-length edges
  const p = pts.filter((q, i) => { const r = pts[(i + pts.length - 1) % pts.length]; return i === 0 && !closed ? true : Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-3; });
  c.rails.push({ pts: p, y, closed, h });
}
/** Largest radius of a director within a height band, 0 when it does not reach that band. */
function keepR(k: Keep, ya: number, yb: number) {
  let r = 0;
  const i0 = Math.max(0, Math.floor((ya - k.y0) / 0.1)), i1 = Math.min(k.prof.length - 1, Math.floor((yb - k.y0) / 0.1));
  for (let i = i0; i <= i1; i++) r = Math.max(r, k.prof[i]);
  return r;
}
/** Lay the deferred rails: stanchions about every 1.8 m with top and middle rods, cut back where a director turns. */
function flushRails(c: Ctx) {
  const stanchion = (x: number, y: number, z: number, h: number) => c.dp.add(BMAT.fit(), tr(cylY(0.035, 0.035, h, 4), x, y + h / 2, z));
  for (const r of c.rails) {
    const { pts, y, h } = r, n = pts.length;
    const keeps = c.keep.map((k) => ({ k, R: keepR(k, y - 0.05, y + h + 0.05) })).filter((q) => q.R > 0);
    for (let i = 0; i < (r.closed ? n : n - 1); i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % n];
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
      if (len < 1e-3) continue;
      // parts of the edge inside a director's swept circle (plus 15 cm), as [t0, t1] on the edge
      const cut: [number, number][] = [];
      for (const { k, R } of keeps) {
        const fx = x0 - k.x, fz = z0 - k.z, a = len * len, b = 2 * (fx * dx + fz * dz), cc = fx * fx + fz * fz - (R + 0.15) ** 2, disc = b * b - 4 * a * cc;
        if (disc <= 0) continue;
        const t0 = Math.max(0, (-b - Math.sqrt(disc)) / (2 * a)), t1 = Math.min(1, (-b + Math.sqrt(disc)) / (2 * a));
        if (t0 < t1) cut.push([t0, t1]);
      }
      const last = !r.closed && i === n - 2;
      if (!cut.length) {
        const k = Math.max(1, Math.round(len / 1.8));
        for (let s = 0; s < k + (last ? 1 : 0); s++) { const u = s / k; stanchion(x0 + dx * u, y, z0 + dz * u, h); }
        rod(c.dp, BMAT.fit(), V(x0, y + h, z0), V(x1, y + h, z1), 0.03);
        rod(c.dp, BMAT.fit(), V(x0, y + h * 0.5, z0), V(x1, y + h * 0.5, z1), 0.022);
        continue;
      }
      cut.sort((p, q) => p[0] - q[0]);
      const keep: [number, number][] = []; let t = 0;
      for (const [a, b] of cut) { if (a > t) keep.push([t, a]); t = Math.max(t, b); }
      if (t < 1) keep.push([t, 1]);
      for (const [a, b] of keep) {
        const L = (b - a) * len;
        if (L < 0.25) continue;
        const k = Math.max(1, Math.round(L / 1.8)), end = b < 1 - 1e-6 || last;
        for (let s = 0; s < k + (end ? 1 : 0); s++) { const u = a + ((b - a) * s) / k; stanchion(x0 + dx * u, y, z0 + dz * u, h); }
        rod(c.dp, BMAT.fit(), V(x0 + dx * a, y + h, z0 + dz * a), V(x0 + dx * b, y + h, z0 + dz * b), 0.03);
        rod(c.dp, BMAT.fit(), V(x0 + dx * a, y + h * 0.5, z0 + dz * a), V(x0 + dx * b, y + h * 0.5, z0 + dz * b), 0.022);
      }
    }
  }
  c.rails = [];
}
const rectPts = (x: number, z: number, w: number, d: number, inset = 0.15): V2[] => { const a = w / 2 - inset, b = d / 2 - inset; return [[x - a, z + b], [x + a, z + b], [x + a, z - b], [x - a, z - b]]; };
/** Rectangle of half sizes a x b with the front (+z) corners cut by cf and the back corners by cb. */
const octPts = (x: number, z: number, a: number, b: number, cf: number, cb: number): V2[] =>
  [[x - a + cf, z + b], [x + a - cf, z + b], [x + a, z + b - cf], [x + a, z - b + cb], [x + a - cb, z - b], [x - a + cb, z - b], [x - a, z - b + cb], [x - a, z + b - cf]];

function ladder(c: Ctx, x: number, y0: number, y1: number, z: number, ry = 0) {
  const h = y1 - y0, g: THREE.BufferGeometry[] = [];
  for (const sx of [-0.25, 0.25]) g.push(tr(cylY(0.03, 0.03, h, 4), sx, h / 2, 0));
  for (let k = 0.3; k < h; k += 0.32) g.push(tr(cylX(0.02, 0.5, 4), 0, k, 0));
  for (const gg of g) c.dp.add(BMAT.fit(), gg.rotateY(ry).translate(x, y0, z));
}

function portholes(c: Ctx, x: number, y: number, z0: number, z1: number, step = 2.2) {
  for (let z = z0; z <= z1; z += step) c.dp.add(MAT.dark(), tr(cylX(0.18, 0.06, 8), x, y, z));
}

/** Deck house with roof plate, window band, doors, portholes and roof rails. Returns the roof height. */
function house(c: Ctx, x: number, y: number, z: number, w: number, d: number, h: number, o: { cf?: number; cb?: number; win?: boolean; ports?: boolean; rail?: boolean; lean?: number; roof?: boolean } = {}) {
  c.p.add(c.camo, block(w, d, h, o.cf ?? 0, o.cb ?? 0, o.lean ?? 0.02).translate(x, y, z), 0xffffff);
  const top = y + h, hl0 = h * (o.lean ?? 0.02);
  c.supports.push({ x0: x - w / 2 + hl0, x1: x + w / 2 - hl0, z0: z - d / 2 + hl0, z1: z + d / 2 - hl0, y: top });
  if (o.roof !== false) c.p.add(c.camo, block(w + 0.5 - 2 * h * (o.lean ?? 0.02), d + 0.5 - 2 * h * (o.lean ?? 0.02), 0.22, (o.cf ?? 0) * 0.9, (o.cb ?? 0) * 0.9, 0).translate(x, top - 0.02, z), 0xd8d8d8);
  if (o.win) {
    e11Bridge(c, x, top, z, w, d, h, o.cf ?? 0, o.cb ?? 0, o.lean ?? 0.02);
    const n = Math.max(2, Math.floor((w - 2 * (o.cf ?? 0)) / 1.15));
    for (let k = 0; k < n; k++) c.p.add(MAT.lens(), tr(box(0.75, 0.75, 0.06), x - (n - 1) * 0.575 + k * 1.15, top - 0.95, z + d / 2 - h * (o.lean ?? 0.02) + 0.02));
    for (const sx of [-1, 1]) for (let k = 0; k < Math.floor((d - (o.cf ?? 0)) / 2.4); k++) c.p.add(MAT.lens(), tr(box(0.06, 0.7, 0.9), x + sx * (w / 2 - h * (o.lean ?? 0.02) + 0.02), top - 0.95, z + d / 2 - (o.cf ?? 0) - 1.2 - k * 2.4));
  }
  if (o.ports !== false && h > 2.2) for (const sx of [-1, 1]) portholes(c, x + sx * (w / 2 + 0.02), y + h * 0.55, z - d / 2 + 1.5, z + d / 2 - 1.5 - (o.cf ?? 0));
  if (h > 2.2) for (const sx of [-1, 1]) c.dp.add(MAT.dark(), tr(box(0.08, 1.9, 0.9), x + sx * (w / 2 + 0.02), y + 0.95, z - d * 0.3));
  if (o.rail !== false) {
    // the rail follows the roof plate, chamfered corners included, 25 cm in from its edge (the plate's chamfer is
    // 0.9 x the wall's, and the walls lean in by h * lean)
    const hl = h * (o.lean ?? 0.02), cut = (k: number) => Math.max(0, 0.9 * k + 2 * hl - 0.55);
    rail(c, octPts(x, z, w / 2 - 0.2, d / 2 - 0.2, cut(o.cf ?? 0), cut(o.cb ?? 0)), top + 0.2);
  }
  return top;
}

/**
 * Armoured conning tower: thick cylinder with a vision-slit band, roof and a rangefinder hood with periscopes.
 * `bare` leaves the roof clear for a director (or a director's house) standing on it.
 */
function conningTower(c: Ctx, x: number, y: number, z: number, r: number, h: number, bare = false) {
  c.p.add(c.camo, tr(cylY(r * 0.97, r, h, 28), x, y + h / 2, z), 0xf2f2f2);
  c.p.add(MAT.dark(), tr(cylY(r * 1.005, r * 1.005, 0.32, 28, true), x, y + h - 0.75, z));
  c.p.add(c.camo, tr(cylY(r * 1.03, r * 1.03, 0.35, 28), x, y + h + 0.1, z), 0xe0e0e0);
  if (!bare) {
    c.p.add(c.camo, tr(cylX(0.45, r * 2.4, 12), x, y + h + 0.75, z - r * 0.2), 0xeeeeee);
    for (const sx of [-1, 1]) c.p.add(MAT.dark(), tr(cylX(0.3, 0.1, 10), x + sx * r * 1.22, y + h + 0.75, z - r * 0.2));
    for (const sx of [-0.5, 0.5]) c.dp.add(BMAT.fit(), tr(cylY(0.12, 0.12, 0.9, 6), x + sx * r, y + h + 0.6, z + r * 0.5));
  }
  return y + h + 0.3;
}

/** Elliptical raked funnel with apron, black cap band, grating, steam pipes and a whistle platform. */
function funnel(c: Ctx, x: number, y: number, z: number, w: number, d: number, h: number, rake = 0.1, cap: 'band' | 'hood' | 'none' = 'band') {
  const seg = 28;
  const g = cylY(1, 1, h, seg, false); g.scale(w / 2, 1, d / 2);
  const pp = g.attributes.position; for (let i = 0; i < pp.count; i++) pp.setZ(i, pp.getZ(i) - (pp.getY(i) + h / 2) * rake);
  g.computeVertexNormals();
  c.p.add(c.camo, tr(g, x, y + h / 2, z), 0xffffff);
  // apron where it meets the deck house
  c.p.add(c.camo, tr(cylY(1, 1.12, 1.4, seg).scale(w / 2 * 1.05, 1, d / 2 * 1.08), x, y + 0.7, z), 0xeeeeee);
  const tz = z - h * rake;
  if (cap !== 'none') c.p.add(MAT.dark(), tr(cylY(1, 1, 1.6, seg, true).scale(w / 2 * 1.01, 1, d / 2 * 1.01), x, y + h - 0.8, tz + rake * 0.8));
  c.p.add(MAT.dark(), tr(cylY(1, 1, 0.3, seg).scale(w / 2 * 0.97, 1, d / 2 * 0.97), x, y + h - 0.3, tz + 0.3 * rake));
  if (cap === 'hood') {
    // raked cowl over the uptake (Bismarck/Littorio style): a thin sloping cap on four short struts
    c.p.add(c.camo, tr(box(w * 0.98, 0.3, d * 0.9), 0, 0, 0).rotateX(-0.12).translate(x, y + h + 1.1, tz - d * 0.06), 0xdddddd);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.p.add(BMAT.fit(), tr(box(0.25, 1.1, 0.25), x + sx * w * 0.38, y + h + 0.5, tz + sz * d * 0.35));
  }
  for (let k = -2; k <= 2; k++) c.dp.add(BMAT.fit(), tr(box(w * 0.9, 0.1, 0.1), x, y + h + 0.02, tz + k * d * 0.17));
  for (const sx of [-1, 1]) c.p.add(BMAT.fit(), tr(cylY(0.22, 0.22, h + 1.2, 8), x + sx * w * 0.18, y + (h + 1.2) / 2, z - d / 2 - 0.3 - h * rake * 0.5));
  // whistle / searchlight gallery part way up
  c.dp.add(BMAT.fit(), tr(cylY(1, 1, 0.12, seg).scale(w / 2 + 1.0, 1, d / 2 + 1.0), x, y + h * 0.55, z - h * 0.55 * rake));
  rail(c, ellipsePts(x, z - h * 0.55 * rake, w / 2 + 0.9, d / 2 + 0.9, 14), y + h * 0.55 + 0.06);
}
const ellipsePts = (x: number, z: number, a: number, b: number, n: number): V2[] => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2; return [x + Math.sin(t) * a, z + Math.cos(t) * b] as V2; });

/**
 * Tripod or pole mast with yards, a top platform and a starfish. With `radar` the mast carries the air-search radar:
 * the pole stops 2 m above the platform (or at 85% of the height without one) where the radar's column starts
 * (finishShip), so no pole or masthead light runs up through the turning head.
 */
function mast(c: Ctx, x: number, y: number, z: number, h: number, o: { tripod?: boolean; yards?: number; plat?: number; lean?: number; radar?: boolean } = {}) {
  const lean = o.lean ?? 0.06;
  const top = V(x, y + h, z - h * lean);
  const ry = o.plat ? y + h * 0.8 + 2 : y + h * 0.85, end = o.radar ? V(x, ry, z - (ry - y) * lean) : top;
  rod(c.p, BMAT.fit(), V(x, y, z), end, 0.42);
  if (o.radar) c.radarAt = end.clone();
  if (o.tripod) for (const sx of [-1, 1]) rod(c.p, BMAT.fit(), V(x + sx * h * 0.16, y, z - h * 0.22), V(x, y + h * 0.78, z - h * lean * 0.78), 0.3);
  const yards = o.yards ?? 2;
  for (let k = 0; k < yards; k++) {
    const yy = y + h * (0.62 + k * 0.16), zz = z - h * lean * (0.62 + k * 0.16), len = h * (0.5 - k * 0.12);
    c.p.add(BMAT.fit(), tr(cylX(0.13, len, 6), x, yy, zz));
    for (const sx of [-1, 1]) rod(c.dp, MAT.dark(), V(x + sx * len / 2, yy, zz), V(x + sx * len * 0.35, y + 0.2, z - 6), 0.02); // signal halyards
  }
  if (o.plat) {
    c.p.add(BMAT.fit(), tr(cylY(o.plat, o.plat, 0.2, 16), top.x, y + h * 0.8, z - h * lean * 0.8));
    rail(c, ellipsePts(top.x, z - h * lean * 0.8, o.plat - 0.1, o.plat - 0.1, 12), y + h * 0.8 + 0.1, true, 0.9);
  }
  if (!o.radar) c.dp.add(MAT.red(), tr(sphere(0.18, 6, 4), top.x, top.y + 0.2, top.z));
  return end;
}

/** Main-battery director: rotates with the guns. Styles follow each navy's equipment. */
function director(c: Ctx, x: number, y: number, z: number, s: number, style: 'us' | 'de' | 'uk' | 'jp' | 'fr' | 'it') {
  const g = new THREE.Group(); g.position.set(x, y, z); g.userData.role = 'dir:' + c.dirs.length;
  const p = new Part(0.1);
  if (style === 'us') {
    p.add(c.camo, block(3.6 * s, 4.4 * s, 2.6 * s, 0.8 * s, 0.3 * s), 0xffffff);
    p.add(c.camo, tr(cylX(0.42 * s, 7.6 * s, 12), 0, 1.6 * s, -0.6 * s), 0xeeeeee);
    for (const sx of [-1, 1]) p.add(MAT.dark(), tr(cylX(0.32 * s, 0.1, 10), sx * 3.82 * s, 1.6 * s, -0.6 * s));
    // fire-control radar antenna on the roof
    p.add(MAT.dark(), tr(box(3.2 * s, 1.0 * s, 0.25 * s), 0, 3.4 * s, 0.6 * s));
    p.add(BMAT.fit(), tr(box(0.2 * s, 0.9 * s, 0.2 * s), 0, 2.9 * s, 0.3 * s));
  } else if (style === 'de' || style === 'fr') {
    p.add(c.camo, tr(cylY(2.3 * s, 2.5 * s, 2.4 * s, 22), 0, 1.2 * s, 0), 0xffffff);
    p.add(c.camo, tr(sphere(2.3 * s, 22, 10, ).scale(1, 0.55, 1), 0, 2.4 * s, 0), 0xffffff);
    p.add(c.camo, tr(box((style === 'de' ? 10.5 : 8) * s, 0.9 * s, 1.0 * s), 0, 1.8 * s, -0.4 * s), 0xeeeeee);
    for (const sx of [-1, 1]) p.add(MAT.dark(), tr(box(0.12, 0.6 * s, 0.7 * s), sx * (style === 'de' ? 5.27 : 4.02) * s, 1.8 * s, -0.4 * s));
    if (style === 'de') p.add(MAT.dark(), tr(box(2.6 * s, 1.6 * s, 0.2 * s), 0, 3.6 * s, 0.6 * s)); // FuMO mattress
  } else if (style === 'uk') {
    p.add(c.camo, block(4.2 * s, 4.6 * s, 2.6 * s, 0.6 * s, 0.6 * s), 0xffffff);
    p.add(c.camo, tr(cylX(0.38 * s, 4.6 * s, 12), 0, 2.2 * s, -1 * s), 0xeeeeee); // 15 ft rangefinder
    for (let k = 0; k < 2; k++) p.add(BMAT.fit(), tr(box(3.6 * s, 0.12 * s, 0.12 * s), 0, 3.2 * s + k * 0.5 * s, 0.8 * s)); // Type 284 yagi bars
    for (let k = 0; k < 6; k++) p.add(BMAT.fit(), tr(box(0.06 * s, 0.9 * s, 0.06 * s), -1.5 * s + k * 0.6 * s, 3.45 * s, 0.85 * s));
    for (const sx of [-1, 1]) p.add(BMAT.fit(), tr(box(0.14 * s, 1.0 * s, 0.14 * s), sx * 1.2 * s, 3.05 * s, 0.8 * s)); // array posts on the roof
  } else if (style === 'jp') {
    p.add(c.camo, tr(cylY(2.6 * s, 2.8 * s, 2.2 * s, 20), 0, 1.1 * s, 0), 0xffffff);
    p.add(c.camo, tr(box(15 * s, 1.1 * s, 1.3 * s), 0, 2.0 * s, -0.4 * s), 0xeeeeee); // the 15 m rangefinder
    for (const sx of [-1, 1]) p.add(c.camo, tr(box(1.2 * s, 1.6 * s, 1.6 * s), sx * 7.6 * s, 2.0 * s, -0.4 * s), 0xe6e6e6);
    p.add(c.camo, tr(box(3.8 * s, 1.4 * s, 3.4 * s), 0, 3.1 * s, 0.4 * s), 0xffffff);
  } else {
    // Italian: stacked cylindrical director towers with rangefinder arms
    p.add(c.camo, tr(cylY(2.2 * s, 2.4 * s, 2.0 * s, 20), 0, 1.0 * s, 0), 0xffffff);
    p.add(c.camo, tr(box(7.2 * s, 0.8 * s, 0.9 * s), 0, 1.6 * s, -0.3 * s), 0xeeeeee);
    p.add(c.camo, tr(cylY(1.6 * s, 1.8 * s, 1.6 * s, 18), 0, 2.8 * s, 0.2 * s), 0xffffff);
    p.add(c.camo, tr(box(5.6 * s, 0.7 * s, 0.8 * s), 0, 3.2 * s, 0.1 * s), 0xeeeeee);
  }
  p.build(g);
  c.root.add(g); c.dirs.push(g);
  c.p.add(c.camo, tr(cylY(1.2 * s, 1.5 * s, 0.6, 14), x, y - 0.3, z), 0xe8e8e8);
  // the circle it sweeps, band by band, so rails of the level it stands on stop short of it (flushRails)
  const prof = new Float32Array(Math.ceil(8 * s / 0.1) + 1);
  g.traverse((o) => {
    const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
    const pos = mesh.geometry.getAttribute('position'), idx = mesh.geometry.getIndex(), n = idx ? idx.count : pos.count;
    for (let t = 0; t < n; t += 3) {
      let y0 = Infinity, y1 = -Infinity, r = 0;
      for (let k = 0; k < 3; k++) { const v = idx ? idx.getX(t + k) : t + k, py = pos.getY(v); y0 = Math.min(y0, py); y1 = Math.max(y1, py); r = Math.max(r, Math.hypot(pos.getX(v), pos.getZ(v))); }
      for (let i = Math.max(0, Math.floor(y0 / 0.1)); i <= Math.min(prof.length - 1, Math.floor(y1 / 0.1)); i++) prof[i] = Math.max(prof[i], r);
    }
  });
  c.keep.push({ x, z, y0: y, prof });
  return y + 3 * s;
}

/** Searchlight platform with n lights. */
function searchlights(c: Ctx, x: number, y: number, z: number, r: number, n: number) {
  c.p.add(BMAT.fit(), tr(cylY(r, r, 0.2, 18), x, y, z));
  rail(c, ellipsePts(x, z, r - 0.1, r - 0.1, 12), y + 0.1, true, 0.9);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + 0.4, lx = x + Math.sin(a) * r * 0.6, lz = z + Math.cos(a) * r * 0.6;
    c.dp.add(BMAT.fit(), tr(cylY(0.15, 0.25, 0.7, 6), lx, y + 0.45, lz));
    c.dp.add(MAT.dark(), tr(cylZ(0.55, 0.6, 0.9, 12), lx, y + 1.25, lz).rotateY(0));
    c.dp.add(BMAT.light(), tr(cylZ(0.5, 0.5, 0.05, 12), lx, y + 1.25, lz + 0.47));
  }
}

/** Ship's boats on chocks, under quadrant davits when `davits`. */
function boats(c: Ctx, x: number, y: number, z: number, n: number, len = 9, davits = true, step = 0) {
  const sx = Math.sign(x) || 1, w = len * 0.27;
  for (let k = 0; k < n; k++) {
    const zz = z + (k - (n - 1) / 2) * (step || len + 2);
    const hull = loftZ([[-len / 2, 0.25], [-len / 2 + 0.8, w / 2 * 0.85], [len * 0.1, w / 2], [len / 2 - 1.2, w / 2 * 0.8], [len / 2, 0.08]], 1, 0.55, 14);
    c.dp.add(BMAT.boat(), tr(hull, x, y + w * 0.3 + 0.5, zz));
    c.dp.add(MAT.canvas(), tr(box(w * 0.85, 0.3, len * 0.8), x, y + w * 0.3 + 0.5 + w * 0.25, zz));
    for (const dz of [-len * 0.3, len * 0.3]) c.dp.add(BMAT.fit(), tr(box(w * 0.9, 0.5, 0.3), x, y + 0.25, zz + dz));
    if (davits) for (const dz of [-len * 0.42, len * 0.42]) {
      const base = V(x - sx * w * 0.6, y, zz + dz);
      const pts: THREE.Vector3[] = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; pts.push(V(base.x + sx * Math.sin(a) * w * 0.9, y + w * 0.9 + Math.cos(a) * w * 0.9 - w * 0.9 + 0.2 + Math.sin(a) * w * 0.6, base.z)); }
      c.dp.add(BMAT.fit(), new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.12, 5, false));
    }
  }
}

function crane(c: Ctx, x: number, y: number, z: number, h: number, jib: number, ry: number) {
  c.p.add(c.camo, tr(cylY(0.7, 0.9, h, 12), x, y + h / 2, z), 0xffffff);
  c.p.add(c.camo, tr(box(1.6, 1.4, 1.8), x, y + h, z), 0xeeeeee);
  const a = V(x, y + h + 0.3, z), b = V(x + Math.sin(ry) * jib * 0.9, y + h + jib * 0.45, z + Math.cos(ry) * jib * 0.9);
  rod(c.p, BMAT.fit(), a, b, 0.32);
  rod(c.dp, MAT.dark(), b, V(b.x, y + h * 0.6, b.z), 0.04);
  c.dp.add(MAT.dark(), tr(box(0.4, 0.5, 0.3), b.x, y + h * 0.6 - 0.25, b.z));
}

/** Catapult with a floatplane on the cradle. */
function catapult(c: Ctx, x: number, y: number, z: number, len: number, ry: number, plane = true) {
  const add = (mat: THREE.Material, g: THREE.BufferGeometry, color?: number) => c.dp.add(mat, g.rotateY(ry).translate(x, y, z), color);
  add(BMAT.fit(), tr(box(1.3, 0.5, len), 0, 0.25, 0));
  for (let k = 0; k < 8; k++) add(MAT.dark(), tr(box(1.5, 0.08, 0.08), 0, 0.52, -len / 2 + (k + 0.5) * (len / 8)));
  add(BMAT.fit(), tr(cylY(1.6, 1.9, 0.9, 16), 0, -0.2, -len * 0.2));
  if (!plane) return;
  const py = 2.1;
  add(MAT.white(), tr(loftZ([[-4.4, 0.08], [-3, 0.35], [-0.5, 0.62], [1.6, 0.6], [2.6, 0.45]], 1, 1, 10), 0, py, 0.3));
  add(MAT.white(), tr(box(11.5, 0.16, 1.7), 0, py + 0.35, 0.6));
  add(MAT.white(), tr(box(3.6, 0.1, 0.9), 0, py + 0.25, -3.9));
  add(MAT.white(), tr(box(0.1, 1.3, 1.0), 0, py + 0.8, -4.0));
  add(MAT.white(), tr(loftZ([[-2.4, 0.1], [-1, 0.42], [1.8, 0.42], [2.8, 0.15]], 1, 0.9, 10), 0, py - 1.6, 0.4));
  for (const dz of [-0.3, 1.2]) add(BMAT.fit(), tr(box(0.12, 1.3, 0.12), 0, py - 0.9, dz));
  for (const sx of [-1, 1]) add(MAT.white(), tr(loftZ([[-0.5, 0.05], [0, 0.25], [0.6, 0.05]], 1, 0.7, 8), sx * 4.6, py - 0.9, 0.7));
  add(MAT.dark(), tr(cylZ(0.15, 0.15, 0.3, 8), 0, py, 2.9));
  add(MAT.dark(), tr(box(2.6, 0.12, 0.08), 0, py, 3.05));
  add(MAT.lens(), tr(box(0.9, 0.5, 1.6), 0, py + 0.65, 0.3));
}

/** Decorative light AA: quad 40 mm in a tub, single 20 mm behind a shield, or Japanese triple 25 mm. */
function lightAA(c: Ctx, kind: 'quad40' | 'twin40' | 'single20' | 'triple25' | 'pom' | 'flak', x: number, y: number, z: number, ry = 0) {
  const add = (mat: THREE.Material, g: THREE.BufferGeometry, col?: number) => c.dp.add(mat, g.rotateY(ry).translate(x, y, z), col);
  if (kind === 'single20') {
    add(BMAT.fit(), tr(cylY(0.12, 0.2, 1.1, 6), 0, 0.55, 0));
    add(BMAT.shield(), tr(box(1.0, 0.9, 0.04), 0, 1.4, 0.25).rotateX(-0.15));
    add(MAT.dark(), tr(cylZ(0.05, 0.04, 2.2, 6), 0, 1.25, 0.9).rotateX(-0.3));
    add(MAT.dark(), tr(cylY(0.22, 0.22, 0.18, 10), 0, 1.5, 0.1));
    return;
  }
  const r = kind === 'quad40' ? 2.4 : kind === 'twin40' || kind === 'pom' ? 2.0 : kind === 'flak' ? 2.2 : 1.8;
  add(BMAT.fit(), tr(cylY(r, r, 1.0, 18, true), 0, 0.5, 0)); // tub wall
  add(c.camo, tr(cylY(r, r, 0.1, 18), 0, 0.02, 0), 0xdddddd);
  add(MAT.gunmetal(), tr(box(1.6, 0.8, 1.4), 0, 0.9, 0));
  add(MAT.gunmetal(), tr(box(1.2, 0.5, 1.0), 0, 1.4, 0.35).rotateX(-0.25)); // cradle carrying the barrels
  const n = kind === 'quad40' ? 4 : kind === 'twin40' || kind === 'flak' ? 2 : kind === 'pom' ? 4 : 3;
  for (let k = 0; k < n; k++) {
    const bx = (k - (n - 1) / 2) * (kind === 'quad40' ? 0.38 : 0.32);
    const bl = kind === 'pom' ? 1.6 : 2.6;
    add(MAT.dark(), tr(cylZ(0.07, 0.06, bl, 6), bx, 1.4, 0.4 + bl / 2).rotateX(-0.25));
    add(MAT.dark(), tr(cylZ(0.1, 0.1, 0.35, 6), bx, 1.4, 0.4 + bl - 0.1).rotateX(-0.25)); // flash hider on the muzzle
  }
  if (kind !== 'triple25') add(BMAT.shield(), tr(box(2.0, 0.9, 0.05), 0, 1.5, 0.75).rotateX(-0.1));
}

// ------------------------------------------------------------------------------------------ hull
function hullAndDeck(c: Ctx) {
  const { hf, L, B } = c;
  const { hull, deck, deckHeight,halfBreadth } = hullGeometry(hf, 144, 17);
  c.hb=halfBreadth;c.dy=deckHeight;c.root.userData.shell=shellSize(hull);
  const mid=hullGeometry(hf,56,10);
  rememberMid(hull,mid.hull);rememberMid(deck,mid.deck);
  hullTrim(c);hullNumber(c);
  e11Finish(c);
  c.p.add(c.camo, hull);
  c.p.add(e11Teak(c, BMAT.planks), deck);
  // armour belt: a slight step along the waterline over the citadel
  for (const sx of [-1, 1]) {
    const pos: number[] = [], idx: number[] = [];
    const N = 50, y0 = -2.2, y1 = 2.6;
    for (let i = 0; i <= N; i++) {
      const t = 0.22 + (i / N) * 0.52, z = -L / 2 + t * L;
      for (const y of [y0, y1]) pos.push(sx * (hullX(hf, t, y) + 0.22), y, z);
    }
    for (let i = 0; i < N; i++) { const a = i * 2; if (sx > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const col = new Float32Array(pos.length); for (let i = 0; i < pos.length / 3; i++) { const y = pos[i * 3 + 1]; const v = y < -0.4 ? [0.42, 0.14, 0.13] : y < 0.4 ? [0.1, 0.1, 0.1] : [1, 1, 1]; col.set(v, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    c.p.add(c.camo, g);
    // bilge keel
    const bz0 = -L * 0.18, bz1 = L * 0.2;
    const yb = hullKeelY(hf, 0.5) * 0.72, xb = hullX(hf, 0.5, yb);
    c.p.add(MAT.antifoul(), tr(box(0.25, 1.4, bz1 - bz0), sx * (xb + 0.5), yb, (bz0 + bz1) / 2, 0, 0, sx * 0.7));
  }
  // shafts, screws and twin rudders under the stern
  const tS = 0.1, yS = hullKeelY(hf, 0.16) * 0.6;
  for (const sx of [-1, -0.38, 0.38, 1]) {
    const x = sx * B * 0.28, z0 = -L / 2 + L * tS, z1 = -L / 2 + L * 0.3;
    rod(c.p, BMAT.bronze(), V(x, yS, z0), V(x * 0.9, yS * 0.9, z1), 0.35);
    const prop = new Part(0.1);
    for (let k = 0; k < 4; k++) prop.add(BMAT.bronze(), tr(box(0.25, 2.4, 0.9), 0, 1.3, 0).rotateY(0.5).rotateZ((k / 4) * Math.PI * 2));
    prop.add(BMAT.bronze(), tr(cylZ(0.5, 0.35, 1.2, 10), 0, 0, 0));
    const g = new THREE.Group(); prop.build(g, false); g.position.set(x, yS, z0 - 0.6); g.userData.role = 'screw'; c.root.add(g);
  }
  for (const sx of [-1, 1]) c.p.add(MAT.antifoul(), tr(box(0.5, 6, 5), sx * B * 0.12, yS + 0.5, -L / 2 + L * 0.045));
}

/** Anchors in their hawse pipes, cables to the capstans, jack and ensign staffs, breakwater. */
function groundTackle(c: Ctx, breakwater: number | null) {
  const { L, B } = c, zb = L / 2 - L * 0.06;
  for (const sx of [-1, 1]) {
    const t = (zb + L / 2) / L, y = c.dy(zb) - 2.4, x = hullX(c.hf, t, y);
    const a = new Part(0.1);
    a.add(MAT.dark(), tr(box(0.35, 2.6, 0.5), 0, -0.6, 0));
    a.add(MAT.dark(), tr(box(0.3, 0.5, 2.4), 0, -1.9, 0).rotateX(0));
    for (const sz of [-1, 1]) a.add(MAT.dark(), tr(box(0.32, 1.2, 0.9), 0, -1.5, sz * 1.0).rotateX(sz * 0.6));
    const g = new THREE.Group(); a.build(g); g.position.set(sx * (x + 0.15), y, zb); g.rotation.y = sx * 0.12; c.root.add(g);
    c.p.add(MAT.dark(), tr(cylX(0.55, 0.6, 10), sx * (x - 0.1), y + 0.6, zb));
    const cz = zb - 10;
    c.p.add(MAT.gunmetal(), tr(cylY(0.7, 0.85, 0.7, 12), sx * B * 0.07, c.dy(cz) + 0.35, cz));
    // chain lying on the deck from the hawse to the capstan
    for (let k = 0; k <= 14; k++) { const u = k / 14; c.dp.add(MAT.dark(), tr(box(0.22, 0.12, 0.5), sx * (B * 0.12 * (1 - u) + B * 0.07 * u), c.dy(zb - 10 * u) + 0.07, zb - 10 * u)); }
  }
  c.p.add(BMAT.fit(), tr(cylY(0.08, 0.12, 6, 6), 0, c.dy(L / 2 - 2) + 3, L / 2 - 2));
  c.p.add(BMAT.fit(), tr(cylY(0.08, 0.12, 7, 6), 0, c.dy(-L / 2 + 2) + 3.5, -L / 2 + 2));
  if (breakwater !== null) {
    const z = breakwater, w = c.hb(z, c.dy(z)) * 1.5;
    c.p.add(c.camo, poly([V(-w / 2, 0, -0.6), V(0, 0, 3), V(w / 2, 0, -0.6), V(-w / 2, 1.5, -0.8), V(0, 1.5, 2.6), V(w / 2, 1.5, -0.8)], [[0, 3, 4, 1], [1, 4, 5, 2], [2, 5, 3, 0]]).translate(0, c.dy(z), z), 0xffffff);
  }
  // deck fittings: bollards and vents along the foredeck
  for (const sx of [-1, 1]) for (const z of [L * 0.42, L * 0.33, -L * 0.36, -L * 0.44]) {
    const x = sx * (c.hb(z, c.dy(z)) - 1.4);
    c.dp.add(MAT.dark(), tr(cylY(0.3, 0.3, 0.7, 8), x, c.dy(z) + 0.35, z)); c.dp.add(MAT.dark(), tr(cylY(0.3, 0.3, 0.7, 8), x, c.dy(z) + 0.35, z + 0.9));
  }
  for (const z of [L * 0.37, -L * 0.4]) for (const sx of [-1, 1]) c.dp.add(c.camo, tr(cylY(0.4, 0.4, 1.4, 10), sx * 3, c.dy(z) + 0.7, z), 0xdddddd);
}

// ------------------------------------------------------------------------------------------ gun houses
type Style = 'us' | 'jp' | 'de' | 'uk' | 'fr' | 'it';
/**
 * How a nation's gun houses are shaped (approximate, from photographs and plans):
 *  - face: how far the front plate leans back per metre of height; nose: plan width at the front as a share of
 *    the full width; chamfer: cut-off front corners (m); roofSlope: the roof's front plate falling to the face
 *  - rf: rangefinder: 'ears' (hoods projecting from the rear sides), 'long' (a long rangefinder right across the
 *    back), 'hood' (a box hood on the rear roof) or 'none'
 */
interface HouseLook { face: number; nose: number; chamfer: number; roofSlope: number; rf: 'ears' | 'long' | 'hood' | 'none'; rearRound: number }
const MAIN_LOOK: Record<Style, HouseLook> = {
  // Iowa / South Dakota / Montana: strongly sloped face plate, flat roof, rangefinder ears at the rear sides
  us: { face: 0.62, nose: 0.86, chamfer: 0.9, roofSlope: 0, rf: 'ears', rearRound: 1.2 },
  // Yamato: steep face, smooth sides, the 15 m rangefinder right across the back
  jp: { face: 0.42, nose: 0.82, chamfer: 1.4, roofSlope: 0.12, rf: 'long', rearRound: 1.6 },
  // Bismarck / H-39: angular, narrow nose with a sloped front roof plate, rangefinder ears near the back
  de: { face: 0.3, nose: 0.7, chamfer: 0.5, roofSlope: 0.32, rf: 'ears', rearRound: 0.3 },
  // King George V / Vanguard: slab-sided, near-vertical face, rangefinder hood on the rear roof
  uk: { face: 0.18, nose: 0.92, chamfer: 1.0, roofSlope: 0.08, rf: 'hood', rearRound: 0.4 },
  // Richelieu: wide angular quadruple house, sloped face and front roof, long rangefinder at the back
  fr: { face: 0.5, nose: 0.8, chamfer: 1.2, roofSlope: 0.18, rf: 'long', rearRound: 0.6 },
  // Littorio: sloped face, rounded front corners, long rangefinder at the back
  it: { face: 0.48, nose: 0.78, chamfer: 1.6, roofSlope: 0.1, rf: 'long', rearRound: 1.0 },
};
const SEC_LOOK: Record<Style, HouseLook> = {
  us: { face: 0.55, nose: 0.86, chamfer: 0.35, roofSlope: 0.1, rf: 'none', rearRound: 0.5 },
  jp: { face: 0.5, nose: 0.75, chamfer: 0.6, roofSlope: 0.12, rf: 'ears', rearRound: 0.6 },
  de: { face: 0.32, nose: 0.72, chamfer: 0.3, roofSlope: 0.3, rf: 'none', rearRound: 0.2 },
  uk: { face: 0.28, nose: 0.88, chamfer: 0.4, roofSlope: 0.25, rf: 'none', rearRound: 0.3 },
  fr: { face: 0.45, nose: 0.78, chamfer: 0.5, roofSlope: 0.15, rf: 'ears', rearRound: 0.4 },
  it: { face: 0.45, nose: 0.78, chamfer: 0.6, roofSlope: 0.12, rf: 'ears', rearRound: 0.5 },
};

/** Solid lofted between a plan outline at y0 and another at y1 (same corner count, listed in order; caps may be concave). */
function loftPrism(lo: V2[], hi: V2[], y0: number, y1: number) {
  const pos: number[] = [], n = lo.length;
  let cx = 0, cz = 0; for (const [x, z] of lo) { cx += x / n; cz += z / n; }
  const tri = (a: number[], b: number[], c2: number[], want: THREE.Vector3) => {
    const e1 = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), e2 = V(c2[0] - a[0], c2[1] - a[1], c2[2] - a[2]);
    if (e1.cross(e2).dot(want) < 0) pos.push(...a, ...c2, ...b); else pos.push(...a, ...b, ...c2);
  };
  for (const [ring, y, up] of [[lo, y0, -1], [hi, y1, 1]] as const) {
    const pts = ring.map(([x, z]) => new THREE.Vector2(x, z));
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pts, [])) tri([ring[i][0], y, ring[i][1]], [ring[j][0], y, ring[j][1]], [ring[k][0], y, ring[k][1]], V(0, up, 0));
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = [lo[i][0], y0, lo[i][1]], b = [lo[j][0], y0, lo[j][1]], c2 = [hi[j][0], y1, hi[j][1]], d = [hi[i][0], y1, hi[i][1]];
    const out = V((lo[i][0] + lo[j][0]) / 2 - cx, 0, (lo[i][1] + lo[j][1]) / 2 - cz);
    tri(a, b, c2, out); tri(a, c2, d, out);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

/** Gun-house plan: narrowed nose with chamfered front corners and rounded-off rear corners (clockwise from front left). */
function housePlan(w: number, zf: number, zb: number, lk: HouseLook): V2[] {
  const wf = w * lk.nose, c = Math.min(lk.chamfer, (zf - zb) * 0.2), r = Math.min(lk.rearRound, w * 0.3);
  return [[-wf + c * 0.6, zf], [wf - c * 0.6, zf], [w, zf - c - (w - wf) * 1.2], [w, zb + r], [w - r, zb], [-w + r, zb], [-w, zb + r], [-w, zf - c - (w - wf) * 1.2]];
}

/** Barrel along +z from the trunnion: breech ring behind, a tapering chase and a slight muzzle swell. */
function barrelGeo(cal: number, len: number, swell: boolean, seg: number) {
  const rb = cal * 1.55, rm = cal * 0.85, back = len * 0.19;
  const prof: [number, number][] = [[-back, rb * 0.92], [-back + 0.05, rb], [len * 0.06, rb], [len * 0.1, rb * 0.86], [len * 0.4, rm * 1.22], [len * 0.9, rm]];
  if (swell) prof.push([len * 0.955, rm * 0.98], [len * 0.975, rm * 1.1], [len, rm * 1.08]); else prof.push([len, rm]);
  return latheZ(prof, seg);
}

/**
 * Gun house on the battery's real gun data (GunSpec): bore axes, trunnion and barrel length come from the shared
 * mount geometry, so the muzzles the server fires from are the muzzles drawn here, and every barrel is its own
 * group so it recoils on its own. Main and secondary mounts use the same builder with different proportions.
 */
function gunMount(c: Ctx, slot: Extract<Slot, { kind: 'battery' }>, wi: number, mi: number, style: Style) {
  const m = slot.turrets[mi], g = mountGeom(c.def, slot, m), main = !slot.secondary;
  const lk = main ? MAIN_LOOK[style] : SEC_LOOK[style];
  const gs = slot.gun ?? { house: [main ? 3.2 : 1.4, 6.6 * m.scale, -6.8 * m.scale, 3.9 * m.scale] as [number, number, number, number] };
  const n = m.barrels, lats = Array.from({ length: n }, (_, b) => barrelLat(g, n, b));
  const outer = Math.max(0, ...lats.map(Math.abs));
  const [margin, zf, zb, h] = gs.house, w = outer + margin;
  // floor of the gun house: main mounts carry the trunnion at the mount height, secondaries sit 0.6 m below it
  const floor = main ? m.y - g.th : m.y - 0.6;
  const yaw = new THREE.Group(); yaw.position.set(m.x, floor, m.z); yaw.rotation.y = m.facing;
  const p = new Part(main ? 0.08 : 0.15), cal = g.cal;
  const lo = housePlan(w, zf, zb, lk);
  // the face plate leans back (the front corners follow it part way) and a front roof plate falls toward it
  const lean = (pts: V2[], d: number): V2[] => pts.map(([x, z], i) => [x * (1 - d * 0.004), z - d * (i < 2 ? 1 : i === 2 || i === 7 ? 0.55 : 0)]);
  const roofF = h * (1 - lk.roofSlope), topF = zf - roofF * lk.face;
  const mid = lean(lo, roofF * lk.face);
  p.add(c.camo, loftPrism(lo, mid, 0, roofF), 0xffffff);
  const top = lk.roofSlope > 0 ? lean(mid, (h - roofF) * 3.2) : mid.map(([x, z]) => [x * 0.997, z] as V2);
  p.add(c.camo, loftPrism(mid, top, roofF, h), 0xf4f4f4);
  // roof seam along the face plate and the roof's armour joints
  p.add(MAT.dark(), tr(box(w * lk.nose * 1.9, 0.05, 0.05), 0, roofF - 0.02, zf - roofF * lk.face + 0.03));
  for (const zj of [zb * 0.35, zb * 0.7]) p.add(MAT.dark(), tr(box(w * 1.9, 0.03, 0.04), 0, h + 0.005, zj));
  // embrasures: a dark slot in the face for each barrel, tall enough for the guns to elevate
  const faceAt = (y: number) => zf - y * lk.face;
  for (const x of lats) {
    const sh = Math.min(h * 0.62, cal * 6), y = g.th;
    const sg = box(cal * 3.0, sh, 0.12); sg.rotateX(Math.atan(lk.face));
    p.add(MAT.dark(), tr(sg, x, y, faceAt(y) + 0.04));
  }
  const dsc = main ? 1 : 0.45;
  // sighting hoods on the front of the roof, roof hatches and ventilators
  for (const sx of [-1, 1]) {
    const hz = top[0][1] - 1.0 * dsc;
    p.add(c.camo, block(1.0 * dsc, 1.5 * dsc, 0.55 * dsc, 0.35 * dsc, 0).translate(sx * w * 0.6, h, hz), 0xeeeeee);
    p.add(MAT.lens(), tr(box(0.6 * dsc, 0.2 * dsc, 0.04), sx * w * 0.6, h + 0.3 * dsc, hz + 0.76 * dsc));
    p.add(BMAT.fit(), tr(cylY(0.42 * dsc, 0.46 * dsc, 0.14, 12), sx * w * 0.42, h + 0.07, zb * 0.4));
  }
  if (main) for (let k = -1; k <= 1; k += 2) p.add(BMAT.fit(), tr(cylY(0.3, 0.12, 0.55, 8), k * w * 0.18, h + 0.27, zb * 0.62));
  // rangefinder
  const rfLen = main ? w * 2 + 3.2 : w * 2 + 1.2, rfR = main ? 0.55 : 0.28, rfZ = zb + (main ? 2.4 : 1.1);
  if (lk.rf === 'long') {
    p.add(c.camo, tr(box(w * 1.6, 0.9 * rfR * 2, 1.2 * rfR * 2), 0, h + rfR, rfZ), 0xeeeeee);
    p.add(c.camo, tr(cylX(rfR, rfLen, 14), 0, h + rfR * 1.3, rfZ), 0xeeeeee);
    for (const sx of [-1, 1]) p.add(MAT.dark(), tr(cylX(rfR * 0.75, 0.05, 12), sx * (rfLen / 2 + 0.01), h + rfR * 1.3, rfZ));
  } else if (lk.rf === 'ears') {
    for (const sx of [-1, 1]) {
      p.add(c.camo, tr(cylX(rfR * 1.15, 1.6 * (main ? 1 : 0.6), 14), sx * (w + 0.55 * (main ? 1 : 0.6)), h * 0.72, rfZ), 0xeeeeee);
      p.add(MAT.dark(), tr(cylX(rfR * 0.8, 0.05, 12), sx * (w + 1.36 * (main ? 1 : 0.6)), h * 0.72, rfZ));
    }
  } else if (lk.rf === 'hood') {
    p.add(c.camo, block(w * 1.2, 2.2, 0.9, 0.5, 0.2).translate(0, h, rfZ + 0.6), 0xeeeeee);
    for (const sx of [-1, 1]) p.add(MAT.dark(), tr(cylX(0.32, 0.05, 10), sx * w * 0.61, h + 0.5, rfZ + 0.6));
  }
  // rear door, grab rungs and the overhang lip
  p.add(MAT.dark(), tr(box(1.2 * dsc + 0.3, 1.9 * dsc + 0.2, 0.06), 0, 1.1 * dsc + 0.1, zb - 0.02));
  for (let k = 0; k < (main ? 5 : 3); k++) p.add(BMAT.fit(), tr(box(0.8 * dsc, 0.05, 0.1), w * 0.5, 0.5 + k * 0.55 * dsc, zb - 0.08));
  // turntable skirt where the house meets the barbette
  const bR = main ? Math.min(w, (zf - zb) / 2) * 0.86 : Math.min(w, (zf - zb) / 2) * 0.82;
  p.add(c.camo, tr(cylY(bR * 1.02, bR * 1.02, 0.3, 32), 0, 0.05, 0), 0xdddddd);
  p.build(yaw);
  // barbette or pedestal down to the deck (or to the superstructure deck under a superfiring mount)
  const deckY = c.dy(m.z), bh = floor - deckY + 0.3;
  if (bh > 0.35) {
    if (Math.abs(m.x) + bR <= c.hb(m.z, deckY) - 0.2 || bh < 2.6) c.p.add(c.camo, tr(cylY(bR, bR * 1.03, bh, 32), m.x, deckY + bh / 2 - 0.3, m.z), 0xf0f0f0);
    else c.p.add(c.camo, tr(cylY(bR, bR * 0.35, 2.4, 24), m.x, floor - 1.2, m.z), 0xf0f0f0); // sponson past the hull side
  }
  c.p.add(BMAT.fit(), tr(cylY(bR * 1.05, bR * 1.05, 0.12, 32), m.x, floor - 0.04, m.z));
  // guns: each barrel its own group (recoil), on the trunnion line
  const pitch = new THREE.Group(); pitch.position.set(0, g.th, g.fwd);
  const bp = new Part(0.1), face = faceAt(g.th) - g.fwd;
  for (let b = 0; b < n; b++) {
    const x = lats[b];
    // canvas blast bag sealing the embrasure round the barrel
    bp.add(MAT.canvas(), tr(cylZ(cal * 1.9, cal * 1.5, Math.max(0.5, cal * 3), 14), x, 0, face + Math.max(0.25, cal * 1.5) - 0.1), 0xffffff);
    const bar = new THREE.Group(); bar.position.set(x, 0, 0); bar.userData.role = `mbar:${wi}:${mi}:${b}`;
    const bg = new Part(0.1);
    bg.add(MAT.gunmetal(), barrelGeo(cal, g.len, main && style !== 'us', main ? 20 : 12));
    bg.add(MAT.dark(), tr(cylZ(cal * 0.5, cal * 0.5, 0.04, 12), 0, 0, g.len + 0.01));
    bg.build(bar);
    pitch.add(bar);
  }
  bp.build(pitch);
  yaw.add(pitch);
  c.root.add(yaw);
  return { yaw, pitch };
}

/** Lathe along +z from [z, r] pairs (independent of kit.loftZ's orientation). */
function latheZ(prof: [number, number][], seg: number) {
  // LatheGeometry turns about +y; a +90 degree turn about x carries +y onto +z, so profile z runs forward (toward the muzzle)
  const g = new THREE.LatheGeometry(prof.map(([z, r]) => new THREE.Vector2(Math.max(0.001, r), z)), seg);
  g.rotateX(Math.PI / 2);
  return g;
}

export { BMAT, block, poly, house, conningTower, funnel, mast, director, searchlights, boats, crane, catapult, lightAA, hullAndDeck, groundTackle, gunMount, ladder, rail, rectPts, ellipsePts };
export type { Ctx };

/**
 * Air-search radar heads (rotating): US SK-2 parabolic dish, British Type 281 paired Yagi arrays, Japanese Type 21
 * and German FuMO mattress arrays, Italian EC-3 Gufo small mattress, French DEM-style frame. Sizes approximate.
 */
function airRadar(rp: Part, style: Style) {
  const pedestal = () => { rp.add(BMAT.fit(), tr(cylY(0.2, 0.2, 1, 6), 0, -1, 0)); rp.add(BMAT.fit(), tr(cylY(0.45, 0.55, 0.4, 10), 0, -1.6, 0)); };
  if (style === 'us') {
    // SK-2: a 5 m dish of open mesh carried ahead of the turning pedestal on a yoke, opening forward toward the feed
    // on its tripod. The dish sits clear of the pedestal and the column below, so its lower rim never cuts them.
    const DZ = 0.65, rimZ = DZ + 2.6 * 2.6 * 0.09;
    const dish = new THREE.LatheGeometry(Array.from({ length: 7 }, (_, i) => { const r = (i / 6) * 2.6; return new THREE.Vector2(Math.max(0.01, r), r * r * 0.09); }), 20);
    dish.rotateX(Math.PI / 2).translate(0, 0.4, DZ); // the bowl opens toward +z
    // a thin shell: drawn from both sides
    const back = dish.clone(), bi = back.getIndex()!, bn = back.getAttribute('normal');
    for (let i = 0; i < bi.count; i += 3) { const t = bi.getX(i + 1); bi.setX(i + 1, bi.getX(i + 2)); bi.setX(i + 2, t); }
    for (let i = 0; i < bn.count; i++) bn.setXYZ(i, -bn.getX(i), -bn.getY(i), -bn.getZ(i));
    rp.add(MAT.dark(), dish); rp.add(MAT.dark(), back);
    rp.add(BMAT.fit(), tr(new THREE.TorusGeometry(2.6, 0.06, 4, 28), 0, 0.4, rimZ));
    for (const a of [0, 2.1, 4.2]) rod(rp, MAT.wire(), V(Math.sin(a) * 2.3, 0.4 + Math.cos(a) * 2.3, DZ + 2.3 * 2.3 * 0.09), V(0, 0.4, rimZ + 1.6), 0.035);
    rp.add(BMAT.fit(), tr(cylZ(0.18, 0.12, 0.5, 8), 0, 0.4, rimZ + 1.7));
    // yoke against the back of the dish, and the arm from the pedestal head forward to it
    rp.add(BMAT.fit(), tr(box(0.25, 2.2, 0.25), 0, -0.4, DZ - 0.135));
    rp.add(BMAT.fit(), tr(box(0.3, 0.3, 0.62), 0, -0.65, 0.2));
    pedestal();
  } else if (style === 'uk') {
    // Type 281: two Yagi arrays (cross-boom with dipole elements) side by side on a short yard
    rp.add(BMAT.fit(), tr(box(6.4, 0.16, 0.16), 0, 0, 0));
    rp.add(BMAT.fit(), tr(box(0.24, 0.62, 0.24), 0, -0.3, 0)); // yard post down into the turning pedestal
    for (const sx of [-1, 1]) {
      rp.add(BMAT.fit(), tr(box(0.1, 0.1, 3.2), sx * 2.4, 0, 1.2));
      for (let k = 0; k < 5; k++) rp.add(MAT.wire(), tr(box(2.1 - k * 0.18, 0.05, 0.05), sx * 2.4, 0, 0.1 + k * 0.62));
      for (let k = 0; k < 5; k++) rp.add(MAT.wire(), tr(box(0.05, 1.6 - k * 0.12, 0.05), sx * 2.4, 0, 0.1 + k * 0.62));
    }
    pedestal();
  } else if (style === 'it') {
    // EC-3 Gufo: a small square mattress
    rp.add(MAT.dark(), box(2.4, 2.4, 0.1));
    for (let k = 0; k <= 4; k++) { rp.add(BMAT.fit(), tr(box(2.5, 0.06, 0.14), 0, -1.2 + k * 0.6, 0)); rp.add(BMAT.fit(), tr(box(0.06, 2.5, 0.14), -1.2 + k * 0.6, 0, 0)); }
    pedestal();
  } else {
    // mattress array: German FuMO, Japanese Type 21 (taller), French frame
    const W = style === 'jp' ? 4.2 : 5, Hh = style === 'jp' ? 2.6 : 1.8;
    rp.add(MAT.dark(), box(W, Hh, 0.1));
    for (const [w, h, x, y] of [[W + 0.2, 0.12, 0, Hh / 2 + 0.02], [W + 0.2, 0.12, 0, -Hh / 2 - 0.02], [0.12, Hh + 0.16, W / 2 + 0.1, 0], [0.12, Hh + 0.16, -W / 2 - 0.1, 0]] as const) rp.add(BMAT.fit(), tr(box(w, h, 0.16), x, y, 0));
    const cols = style === 'jp' ? 5 : 6;
    for (let k = 0; k < cols; k++) rp.add(BMAT.fit(), tr(box(0.06, Hh, 0.35), -W / 2 + 0.4 + k * ((W - 0.8) / (cols - 1)), 0, 0.2));
    for (let k = 1; k < (style === 'jp' ? 4 : 3); k++) rp.add(BMAT.fit(), tr(box(W, 0.05, 0.3), 0, -Hh / 2 + (k * Hh) / (style === 'jp' ? 4 : 3), 0.2));
    pedestal();
  }
}

export function newCtx(def: VehicleDef): Ctx {
  const hf = visibleForm(def);
  const L = hf.L, B = hf.B;
  const camo = skinMaterial(def, 'factory');
  const ctx: Ctx = {
    def, hf, L, B, p: new Part(0.03), dp: new Part(0.05), camo, root: new THREE.Group(),
    dy: (z: number) => hullDeckY(hf, (z + L / 2) / L), hb: (z: number, y: number) => hullX(hf, Math.min(0.999, Math.max(0, (z + L / 2) / L)), y),
    radars: [], dirs: [], rails: [], keep: [], supports: [],
  };
  return ctx;
}

/**
 * Column under a raised gun tub or mount. Over the deck it runs down to the deck; a mount that stands out past the
 * hull side sits on a short tapered sponson bracket instead of a column hanging down outside the hull.
 */
function pedestal(c: Ctx, x: number, z: number, top: number, rTop: number, rBot: number) {
  const deck = c.dy(z), inboard = Math.abs(x) + Math.max(rTop, rBot) <= c.hb(z, deck) - 0.3;
  if (inboard) { c.p.add(c.camo, tr(cylY(rTop, rBot, top - deck, 12), x, deck + (top - deck) / 2, z), 0xe8e8e8); return; }
  const h = Math.min(2.4, top - deck);
  c.p.add(c.camo, tr(cylY(rTop, 0.25, h, 12), x, top - h / 2, z), 0xe8e8e8);
  // bracket back to the hull or deck house side
  const sx = Math.sign(x) || 1, inner = Math.min(Math.abs(x), c.hb(z, deck) - 0.2), len = Math.max(0.3, Math.abs(x) - inner);
  c.p.add(c.camo, tr(box(len + 0.6, 0.35, 0.6), sx * (inner + len / 2 - 0.3), top - h * 0.6, z), 0xe0e0e0);
}

/** True when a roof or platform top at this height is under (x, z): the mount stands on it and needs no column. */
const supported = (c: Ctx, x: number, z: number, y: number) => c.supports.some((s) => Math.abs(s.y - y) < 0.2 && x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1);

/** Common tail of every battleship build: guns, AD slots, fixed AA, rails and assembly. */
export function finishShip(c: Ctx, style: 'us' | 'jp' | 'de' | 'uk' | 'fr' | 'it'): ShipModel {
  const def = c.def, mounts: ShipModel['mounts'] = [];
  def.weapons.forEach((w: Slot, wi) => {
    const list: { yaw: THREE.Object3D; pitch: THREE.Object3D }[] = [];
    if (w.kind === 'battery') {
      w.turrets.forEach((_, mi) => list.push(gunMount(c, w, wi, mi, style)));
    } else if (w.kind === 'ad') {
      for (const m of w.mounts) {
        const inst = adInstallation(w.sys, c.camo);
        const top = Math.max(c.dy(m.z), m.y - 1.2);
        // gun tub on a pedestal when it stands clear of the deck
        if (top - c.dy(m.z) > 0.8 && !supported(c, m.x, m.z, top)) pedestal(c, m.x, m.z, top, 1.3, 1.45);
        c.p.add(BMAT.fit(), tr(cylY(2.2, 2.2, 0.9, 16, true), m.x, top + 0.45, m.z));
        inst.root.position.set(m.x, top, m.z);
        if (inst.head) { inst.head.userData.role = `adhead:${m.slot}:${w.sys}`; inst.head.rotation.y = m.facing; }
        c.root.add(inst.root);
      }
    } else if (w.kind === 'missile' && w.at) {
      // armoured box launchers
      const [x, y, z] = w.at;
      for (const sx of [-1, 1]) { c.p.add(c.camo, tr(box(2.6, 2.2, 7), x + sx * 1.6, y - 0.9, z), 0xe6e6e6); c.p.add(MAT.dark(), tr(box(2.2, 1.8, 0.06), x + sx * 1.6, y - 0.9, z + 3.52)); }
    }
    mounts[wi] = list;
  });
  (def.adSlots ?? []).forEach((sl, si) => {
    const baseY = c.dy(sl.z);
    const top = sl.size === 'V' ? Math.max(baseY, sl.y - 0.6) : sl.y - 1.2;
    if (sl.size !== 'V' && top - baseY > 0.6 && !supported(c, sl.x, sl.z, top)) pedestal(c, sl.x, sl.z, top, 1.5, 1.8);
    for (const sys of AD_CHOICES) {
      if (!AD_SYSTEMS[sys].fits.includes(sl.size)) continue;
      const inst = adInstallation(sys, c.camo);
      inst.root.position.set(sl.x, top, sl.z);
      inst.root.userData.role = `adv:${si}:${sys}`;
      inst.root.visible = false;
      if (inst.head) { inst.head.userData.role = `adhead:${si}:${sys}`; inst.head.rotation.y = sl.facing; }
      c.root.add(inst.root);
    }
  });
  fittings(c.p, c.dp, def, c.dy, c.hb, c.L, c.B, false);
  // rotating air-search radar, by nation (approximate wartime fits)
  const rot = new THREE.Group(), rp = new Part(0.2);
  airRadar(rp, style);
  rp.build(rot);
  const ra = c.radarAt ?? V(0, c.dy(0) + 30, 0), headY = ra.y + 2.4;
  // the head turns on a short pedestal 2.4 m above the top of its mast (or a director's roof)
  rot.position.set(ra.x, headY, ra.z); c.root.add(rot); c.radars.push(rot);
  const host = c.dirs.find((d) => Math.hypot(d.position.x - ra.x, d.position.z - ra.z) < 0.6 && d.position.y < ra.y);
  if (host) {
    // on a director's roof: the column turns with the director, about the same axis, up into the radar's pedestal
    const cp = new Part(0.1), y0 = 1.0, y1 = headY - 1.5 - host.position.y;
    cp.add(BMAT.fit(), tr(cylY(0.3, 0.4, y1 - y0, 10), ra.x - host.position.x, (y0 + y1) / 2, ra.z - host.position.z));
    cp.build(host);
  } else {
    // fixed column from the end of the mast pole up into the turning pedestal so the head never floats
    c.p.add(BMAT.fit(), tr(cylY(0.3, 0.4, headY - 1.5 - (ra.y - 2.3), 10), ra.x, (ra.y - 2.3 + headY - 1.5) / 2, ra.z));
  }
  const br = c.bridge ?? V(0, c.dy(20) + 20, 30);
  const bridge = new THREE.Object3D(); bridge.position.copy(br); c.root.add(bridge);
  flushRails(c);
  c.p.build(c.root);
  const lod = new THREE.Group(); lod.userData.role = 'lod'; c.dp.build(lod); c.root.add(lod);
  // far LOD: simple hull silhouette shown at range (the main hull stays, fine parts hide)
  return { root: c.root, mounts, radars: c.radars, bridge };
}

void vls; void ladder; void cylX;
