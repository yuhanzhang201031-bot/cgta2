import { coatShell } from '../ext/e10-modern-ships/coat';
import { fitGlazing } from '../ext/e10-modern-ships/glazing';
import { shellSize } from './shell';
import { rememberMid } from './marinePack';
import { hullNumber } from './shipFinish';
import { Brushwork } from './studioBrush';
import { louvre, wallFace } from './louvre';
import { dockTrimMetal } from './boatyard';
import { hullTrim } from './plating';
import { sternMarginFinish, type DeckPlate } from './sternMarginFinish';
import { sternRollerFinish } from './sternRollerFinish';
// Artwork only. The final displayed shape of the 3D hulls is fitted separately
// from the unchanged game logic. The general arrangements of bridge, funnels and
// galleries are visual impressions from photographs, not technical drawings.
import * as THREE from 'three';
import { expeditionDeck } from './meridian';
import { Slot, TubeMount, VehicleDef } from '../../shared/vehicles';
import { AD_CHOICES, AD_SYSTEMS } from '../../shared/naval';
import { hullKeelY, hullX } from '../../shared/hull';
import { barrelLat, mountGeom } from '../../shared/physics';
import { MAT, M, Part, box, cylX, cylY, cylZ, loftZ, sphere, tr } from './kit';
import { ShipModel, adInstallation, hullGeometry, rod } from './models_naval';
import { BMAT, Ctx, block, ellipsePts, ladder, newCtx, poly, rail } from './models_bb';

type V2 = [number, number];
type Battery = Extract<Slot, { kind: 'battery' }>;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const PI = Math.PI;

const MM = {
  /** phased-array faces: a darker, slightly glossier grey than the paint */
  array: () => M('mod:array', () => new THREE.MeshStandardMaterial({ color: 0x4f555b, roughness: 0.45, metalness: 0.35 })),
  fdeck: () => M('mod:fdeck', () => new THREE.MeshStandardMaterial({ color: 0x3e4144, roughness: 0.92, metalness: 0.12 })),
  white: () => M('mod:paint-white', () => new THREE.MeshStandardMaterial({ color: 0xe6e6e0, roughness: 0.75, metalness: 0 })),
  yellow: () => M('mod:yellow', () => new THREE.MeshStandardMaterial({ color: 0xd9b52c, roughness: 0.75, metalness: 0 })),
  orange: () => M('mod:orange', () => new THREE.MeshStandardMaterial({ color: 0xd4652a, roughness: 0.7, metalness: 0 })),
  dish: () => M('mod:dish', () => new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide })),
  grille: () => M('mod:grille', () => new THREE.MeshStandardMaterial({ color: 0x1c1e20, roughness: 0.85, metalness: 0.3 })),
};

interface Roof { x0: number; x1: number; z0: number; z1: number; y: number }
type MC = Ctx & { roofs: Roof[] };
/** a deck house as built: plan, base, roof and wall slope */
interface HR { x: number; z0: number; z1: number; w: number; base: number; top: number; cf: number; cb: number; lean: number }

const KINDS = ['burke', 'type055', 'type45', 'atago', 'kirov', 'fremm'];
export function hasModernLayout(def: VehicleDef) { return KINDS.includes(def.shape.kind as string); }

// =========================================================================================== geometry kit
interface Ring { y: number; p: V2[] }
/** Flat-shaded solid from stacked convex rings (same vertex count), capped top and bottom. */
function solid(rs: Ring[]) {
  const vs: THREE.Vector3[] = [], faces: number[][] = [], n = rs[0].p.length;
  rs.forEach((r) => r.p.forEach(([x, z]) => vs.push(V(x, r.y, z))));
  for (let k = 0; k < rs.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push([k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i]); }
  faces.push(rs[0].p.map((_, i) => i), rs[rs.length - 1].p.map((_, i) => (rs.length - 1) * n + i));
  return poly(vs, faces);
}
/** six-point ring: narrow front edge, widest at zm, back corners */
const hexRing = (y: number, hwF: number, hwM: number, hwB: number, zf: number, zm: number, zb: number): Ring => ({ y, p: [[-hwF, zf], [hwF, zf], [hwM, zm], [hwB, zb], [-hwB, zb], [-hwM, zm]] });
/** octagonal plan points (chamfered rectangle), front at +z */
const octPts = (cx: number, cz: number, hw: number, hd: number, cf: number, cb: number): V2[] =>
  [[cx - hw + cf, cz + hd], [cx + hw - cf, cz + hd], [cx + hw, cz + hd - cf], [cx + hw, cz - hd + cb], [cx + hw - cb, cz - hd], [cx - hw + cb, cz - hd], [cx - hw, cz - hd + cb], [cx - hw, cz + hd - cf]];

/** Lathe along +z from [z, r] pairs. */
function latheZ(prof: [number, number][], seg: number) {
  const g = new THREE.LatheGeometry(prof.map(([z, r]) => new THREE.Vector2(Math.max(0.001, r), z)), seg);
  g.rotateX(PI / 2);
  return g;
}
/** Orient a geometry built facing +z: tilt its face up by `tilt`, turn it to bearing `ry`, move it to p. */
const orient = (g: THREE.BufferGeometry, x: number, y: number, z: number, ry: number, tilt = 0) => g.rotateX(-tilt).rotateY(ry).translate(x, y, z);

const deckMin = (c: MC, z0: number, z1: number) => { let m = Infinity; for (let k = 0; k <= 6; k++) m = Math.min(m, c.dy(z0 + ((z1 - z0) * k) / 6)); return m; };
const deckMax = (c: MC, z0: number, z1: number) => { let m = -Infinity; for (let k = 0; k <= 6; k++) m = Math.max(m, c.dy(z0 + ((z1 - z0) * k) / 6)); return m; };
/** Highest deck or roof under (x, z) that is not above y (what a mount standing at y rests on). */
function surfAt(c: MC, x: number, z: number, y: number) {
  let s = c.dy(z);
  for (const r of c.roofs) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 && r.y <= y + 0.05 && r.y > s) s = r.y;
  return s;
}
const railRing = (c: MC, pts: V2[], y: number, h = 1.0) => rail(c, pts, y, true, h);

// =========================================================================================== structures
interface HO { x?: number; base?: number; cf?: number; cb?: number; lean?: number; rail?: boolean; doors?: boolean; col?: number; roofCol?: number }
/** Deck house from z0 (aft) to z1 (forward), walls leaning in by `lean`, standing on the deck (or on `base`). */
function mh(c: MC, z0: number, z1: number, w: number, top: number, o: HO = {}): HR {
  const x = o.x ?? 0, onDeck = o.base === undefined, base = o.base ?? deckMin(c, z0, z1) - 0.3;
  const h = top - base, lean = o.lean ?? 0.06, cf = o.cf ?? 0, cb = o.cb ?? 0, d = z1 - z0, zc = (z0 + z1) / 2;
  c.p.add(c.camo, block(w, d, h, cf, cb, lean).translate(x, base, zc), o.col ?? 0xf0f0f0);
  const tw = w - 2 * h * lean, td = d - 2 * h * lean;
  c.roofs.push({ x0: x - tw / 2, x1: x + tw / 2, z0: zc - td / 2, z1: zc + td / 2, y: top });
  // roof: a slightly darker non-slip panel inset from the deck edge
  c.p.add(c.camo, block(tw - 0.4, td - 0.4, 0.05, Math.max(0, cf - 0.15), Math.max(0, cb - 0.15), 0).translate(x, top - 0.02, zc), o.roofCol ?? 0xb4b4b4);
  if (o.rail) railRing(c, octPts(x, zc, tw / 2 - 0.15, td / 2 - 0.15, Math.max(0, cf - 0.1), Math.max(0, cb - 0.1)), top);
  if (o.doors !== false && h > 2.4) {
    const a = Math.atan(lean);
    for (const zd of d > 9 ? [z0 + Math.min(3, d * 0.2), z1 - Math.min(4, d * 0.25)] : [zc]) {
      const fl = onDeck ? c.dy(zd) : base, yy = fl + 1.0, xw = w / 2 - (yy - base) * lean + 0.03;
      for (const sx of [-1, 1]) {
        c.dp.add(MAT.dark(), tr(box(0.05, 1.9, 0.85), 0, 0, 0, 0, 0, sx * a).translate(x + sx * xw, yy, zd));
        c.dp.add(BMAT.fit(), tr(box(0.07, 0.08, 0.3), 0, 0, 0).translate(x + sx * (xw + 0.03), yy, zd - 0.25)); // dog handle
      }
    }
  }
  return { x, z0, z1, w, base, top, cf, cb, lean };
}
/** Window band on the front face (and front chamfers) of a house at height y. */
function windows(c: MC, hr: HR, y: number, ph = 0.95, chamf = true) {
  if (fitGlazing(c, hr, y, ph, chamf)) return;
  const hgt = y - hr.base, hw = hr.w / 2 - hgt * hr.lean, zf = hr.z1 - hgt * hr.lean, a = Math.atan(hr.lean);
  const fw = hw - hr.cf, n = Math.max(1, Math.floor((2 * fw) / 1.1));
  for (let k = 0; k < n; k++) c.p.add(MAT.lens(), tr(box(0.9, ph, 0.06), 0, 0, 0, -a).translate(hr.x - ((n - 1) * 1.1) / 2 + k * 1.1, y, zf + 0.03));
  // Side returns, sloping frames and rain visors give every modern bridge
  // readable depth from a three-quarter view without changing its front.
  const z0=hr.z0+hgt*hr.lean+hr.cb+.54, z1=zf-hr.cf-.54;
  const count=Math.min(10,Math.floor((z1-z0)/1.24));
  if(count>=2) for(const sx of [-1,1]) {
    const step=(z1-z0)/count;
    for(let j=0;j<count;j++) {
      const z=z0+(j+.5)*step;
      c.dp.add(MAT.lens(),box(.09,ph,step*.76).rotateZ(sx*a).translate(hr.x+sx*(hw+.055),y,z));
      c.dp.add(c.camo,box(.23,.085,step*.96).translate(hr.x+sx*(hw-.47*ph*hr.lean+.09),y+ph*.57,z),0xe0e5ec);
    }
    c.dp.add(c.camo,box(.21,.11,z1-z0).translate(hr.x+sx*(hw+.09),y-ph*.61,(z0+z1)*.5),0x606b77);
  }
  if (chamf && hr.cf > 0.9) {
    const m = Math.max(1, Math.floor((hr.cf * 1.41) / 1.1));
    for (const sx of [-1, 1]) for (let k = 0; k < m; k++) {
      const u = (k - (m - 1) / 2) * 1.1 / 1.41;
      c.p.add(MAT.lens(), orient(box(0.9, ph, 0.06), hr.x + sx * (hw - hr.cf / 2 + u) + sx * 0.02, y, zf - hr.cf / 2 - u + 0.02, sx * PI / 4, Math.atan(1.41 * hr.lean)));
    }
  }
}
/** Point on a chamfered corner face of a house at height y, with its bearing and tilt. */
function corner(hr: HR, k: 'fl' | 'fr' | 'bl' | 'br', y: number) {
  const hgt = y - hr.base, hw = hr.w / 2 - hgt * hr.lean, front = k[0] === 'f', sx = k[1] === 'r' ? 1 : -1;
  const ch = front ? hr.cf : hr.cb, ze = front ? hr.z1 - hgt * hr.lean : hr.z0 + hgt * hr.lean;
  return { x: hr.x + sx * (hw - ch / 2), z: ze + (front ? -1 : 1) * ch / 2, ry: front ? sx * PI / 4 : sx * 3 * PI / 4, tilt: Math.atan(1.41 * hr.lean) };
}
/** Phased-array face (octagonal SPY-1 style or square) set into a chamfered corner of a house. */
function arrayFace(c: MC, hr: HR, k: 'fl' | 'fr' | 'bl' | 'br', y: number, size: number, shape: 'oct' | 'sq' = 'oct') {
  const p = corner(hr, k, y);
  const mk = (s: number, t: number) => shape === 'oct' ? cylZ(s / 2 / Math.cos(PI / 8), s / 2 / Math.cos(PI / 8), t, 8).rotateZ(PI / 8) : box(s, s, t);
  c.p.add(c.camo, orient(mk(size + 0.35, 0.16).translate(0, 0, 0.06), p.x, y, p.z, p.ry, p.tilt), 0xd0d0d0);
  c.p.add(MM.array(), orient(mk(size, 0.12).translate(0, 0, 0.16), p.x, y, p.z, p.ry, p.tilt));
}

/** Modern squat stack: tapered casing, dark top with exhaust pipes, louvres. */
function stack(c: MC, x: number, base: number, z: number, w: number, d: number, h: number, o: { cf?: number; cb?: number; lean?: number; pipes?: number; slope?: number } = {}) {
  const lean = o.lean ?? 0.06, cf = o.cf ?? 0.8, cb = o.cb ?? 0.8;
  c.p.add(c.camo, block(w, d, h, cf, cb, lean).translate(x, base, z), 0xececec);
  const tw = w - 2 * h * lean, td = d - 2 * h * lean, top = base + h;
  c.p.add(MAT.dark(), block(tw + 0.06 + 1.6 * lean, td + 0.06 + 1.6 * lean, 0.9, cf * 0.9, cb * 0.9, lean).translate(x, top - 0.8, z)); // soot band, 3 cm proud of the leaning casing
  c.p.add(MM.grille(), block(tw * 0.9, td * 0.9, 0.18, cf * 0.8, cb * 0.8, 0).translate(x, top + 0.05, z));
  const n = o.pipes ?? 3;
  for (let k = 0; k < n; k++) {
    const zz = z + (k - (n - 1) / 2) * (td * 0.6) / Math.max(1, n - 1) * (n > 1 ? 1 : 0);
    const r = Math.min(tw, td) * (n > 2 ? 0.16 : 0.22);
    c.p.add(MAT.dark(), tr(cylY(r, r, 1.3, 12), x, top + 0.6, zz));
    c.p.add(MAT.dark(), tr(cylY(r * 1.15, r * 1.15, 0.2, 12, true), x, top + 1.2, zz));
  }
  for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) {
    const yy = base + h * (0.45 + k * 0.16), xw = w / 2 - (yy - base) * lean + 0.02;
    c.dp.add(MM.grille(), tr(box(0.05, 0.55, td * 0.5), 0, 0, 0, 0, 0, sx * Math.atan(lean)).translate(x + sx * xw, yy, z));
    c.dp.add(dockTrimMetal,louvre(wallFace(sx,x+sx*(xw+.026),yy,z,lean),td*.5,.55,3));
  }
  c.roofs.push({ x0: x - tw / 2, x1: x + tw / 2, z0: z - td / 2, z1: z + td / 2, y: top });
  return top;
}

/** Platform plate with a rail. */
function plat(c: MC, x: number, y: number, z: number, w: number, d: number, railH = 1.0) {
  c.p.add(BMAT.fit(), tr(box(w, 0.18, d), x, y - 0.09, z));
  if (railH > 0) railRing(c, octPts(x, z, w / 2 - 0.1, d / 2 - 0.1, 0, 0), y, railH);
}
/**
 * Rotating navigation / surface-search radar (slotted waveguide) on a pedestal; spins in game. The antenna turns
 * above the height of a platform rail, so standing on a railed platform it sweeps clear over the rail.
 */
function navRadar(c: MC, x: number, y: number, z: number, len = 3.4) {
  c.p.add(BMAT.fit(), tr(cylY(0.22, 0.3, 1.0, 8), x, y + 0.5, z));
  const g = new THREE.Group(), p = new Part(0.2);
  p.add(BMAT.fit(), tr(box(0.55, 0.4, 0.6), 0, 1.2, -0.1));
  p.add(MAT.dark(), tr(box(len, 0.34, 0.2), 0, 1.55, 0.1));
  p.add(MAT.white(), tr(box(len - 0.1, 0.26, 0.04), 0, 1.55, 0.21));
  p.build(g); g.position.set(x, y, z); c.root.add(g); c.radars.push(g);
}
/** SATCOM / sensor radome on a short pedestal. */
function radome(c: MC, x: number, y: number, z: number, r: number, ped = 0.6) {
  c.p.add(BMAT.fit(), tr(cylY(r * 0.35, r * 0.45, ped, 10), x, y + ped / 2, z));
  c.p.add(MAT.radome(), tr(sphere(r, 14, 9), x, y + ped + r * 0.85, z));
}
/** Fire-control illuminator / tracker dish (SPG-62 style) on a pedestal, pointing along ry. */
function illum(c: MC, x: number, y: number, z: number, ry: number, r = 1.1, ped = 1.6) {
  c.p.add(c.camo, tr(cylY(0.45, 0.6, ped, 10), x, y + ped / 2, z), 0xe0e0e0);
  c.p.add(BMAT.fit(), orient(box(r * 1.6, 0.25, 0.4), x, y + ped + 0.1, z, ry));
  const dish = new THREE.SphereGeometry(r * 1.5, 14, 4, 0, PI * 2, 0, 0.72).rotateX(-PI / 2).translate(0, 0, r * 1.5 + 0.15);
  c.p.add(MM.dish(), orient(dish, x, y + ped + r * 0.9, z, ry, 0.15));
  c.p.add(BMAT.fit(), orient(box(0.4, 0.4, 0.6), x, y + ped + r * 0.9, z - 0.1 * Math.cos(ry), ry));
  c.dp.add(MAT.dark(), orient(cylZ(0.1, 0.1, 1.0, 6).translate(0, 0, 0.9), x, y + ped + r * 0.9, z, ry, 0.15));
}
/** Chaff / decoy launcher (Mk 36 SRBOC style): six fixed tubes on a base, angled outboard. */
function decoy(c: MC, x: number, y: number, z: number, ry: number) {
  c.dp.add(BMAT.fit(), orient(box(1.2, 0.5, 1.0).translate(0, 0.25, 0), x, y, z, ry));
  for (let k = 0; k < 6; k++) {
    const row = k % 3, col = Math.floor(k / 3), el = 0.75 + col * 0.3;
    const g = cylZ(0.14, 0.14, 1.2, 7).translate(0, 0, 0.6).rotateX(-el).translate((row - 1) * 0.36, 0.55, (col - 0.5) * 0.4);
    c.dp.add(MAT.gunmetal(), orient(g, x, y, z, ry));
  }
}
/** Navigation sidelights (red to port, green to starboard) and a searchlight on each bridge wing. */
function wingKit(c: MC, x: number, y: number, z: number) {
  c.dp.add(MAT.red(), tr(box(0.22, 0.3, 0.3), -x, y + 0.15, z)); c.dp.add(MAT.green(), tr(box(0.22, 0.3, 0.3), x, y + 0.15, z));
  for (const sx of [-1, 1]) { c.dp.add(BMAT.fit(), tr(cylY(0.1, 0.16, 0.6, 6), sx * (x - 0.6), y + 0.3, z - 0.6)); c.dp.add(MAT.dark(), tr(cylZ(0.3, 0.32, 0.5, 10), sx * (x - 0.6), y + 0.85, z - 0.6)); c.dp.add(BMAT.light(), tr(cylZ(0.27, 0.27, 0.03, 10), sx * (x - 0.6), y + 0.85, z - 0.33)); }
}
/** Mushroom ventilators and small deck boxes. */
function vents(c: MC, pts: [number, number, number][]) {
  for (const [x, y, z] of pts) { c.dp.add(c.camo, tr(cylY(0.18, 0.22, 0.7, 8), x, y + 0.35, z), 0xdddddd); c.dp.add(c.camo, tr(cylY(0.42, 0.3, 0.25, 8), x, y + 0.8, z), 0xd0d0d0); }
}
/** Whip antenna (optionally tilted outboard). */
const whip = (c: MC, x: number, y: number, z: number, h: number, lean = 0) => { c.dp.add(BMAT.fit(), tr(cylY(0.12, 0.16, 0.5, 6), x, y + 0.25, z)); rod(c.dp, BMAT.fit(), V(x, y + 0.4, z), V(x + lean * h, y + h, z), 0.04); };
/** Life-raft canisters on a rack, lying athwartships. */
function rafts(c: MC, x: number, y: number, z: number, n: number, step = 1.25) {
  for (let k = 0; k < n; k++) {
    const zz = z + (k - (n - 1) / 2) * step;
    c.dp.add(MM.white(), tr(cylX(0.42, 1.35, 10), x, y + 0.62, zz));
    for (const s of [-0.4, 0.4]) c.dp.add(MAT.dark(), tr(cylX(0.44, 0.07, 10), x + s, y + 0.62, zz));
  }
  c.dp.add(BMAT.fit(), tr(box(1.0, 0.2, n * step), x, y + 0.1, z));
}
/** Pair of mooring bitts on a base plate. */
function bitts(c: MC, x: number, y: number, z: number) {
  c.dp.add(MAT.dark(), tr(box(0.6, 0.08, 1.6), x, y + 0.04, z));
  for (const dz of [-0.45, 0.45]) { c.dp.add(MAT.dark(), tr(cylY(0.2, 0.22, 0.6, 8), x, y + 0.3, z + dz)); c.dp.add(MAT.dark(), tr(cylY(0.27, 0.27, 0.07, 8), x, y + 0.62, z + dz)); }
}
/** Closed fairlead / chock at the deck edge. */
function chock(c: MC, x: number, y: number, z: number) {
  c.dp.add(MAT.dark(), tr(box(0.35, 0.45, 1.0), x, y + 0.22, z));
  c.dp.add(MAT.gunmetal(), tr(box(0.4, 0.2, 0.55), x, y + 0.24, z));
}
/** Rigid inflatable boat in a single-arm davit (or on a cradle). */
function rhib(c: MC, x: number, y: number, z: number, len: number, davit = true) {
  const sx = Math.sign(x) || 1, w = len * 0.34, yb = y + 0.9;
  c.dp.add(MM.white(), tr(loftZ([[-len / 2, w * 0.4], [-len / 2 + 0.4, w * 0.48], [len * 0.1, w * 0.48], [len / 2 - 1.0, w * 0.34], [len / 2, 0.06]], 1, 0.5, 10), x, yb, z));
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * PI * 2, cz = Math.cos(a), sz = Math.sin(a);
    pts.push(V(x + sz * w * 0.47, yb + 0.15, z + (cz > 0 ? cz * len * 0.5 : cz * len * 0.47)));
  }
  c.dp.add(MAT.rubber(), new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 24, 0.24, 6, true));
  c.dp.add(MAT.gunmetal(), tr(box(0.8, 0.8, 0.7), x, yb + 0.5, z + 0.2)); // console
  c.dp.add(MAT.dark(), tr(box(0.55, 0.7, 0.6), x, yb + 0.4, z - len / 2 + 0.5)); // outboard / waterjet housing
  for (const dz of [-len * 0.28, len * 0.28]) c.dp.add(BMAT.fit(), tr(box(w * 0.7, 0.55, 0.25), x, y + 0.27, z + dz));
  if (davit) {
    const px = x - sx * (w / 2 + 0.55), h = 4.2;
    c.dp.add(BMAT.fit(), tr(cylY(0.2, 0.28, h, 8), px, y + h / 2, z));
    rod(c.dp, BMAT.fit(), V(px, y + h, z), V(x, y + h + 0.4, z), 0.16);
    rod(c.dp, MAT.dark(), V(x, y + h + 0.3, z), V(x, yb + 0.9, z), 0.03);
    c.dp.add(MAT.dark(), tr(box(0.4, 0.4, 0.4), px, y + 0.5, z + 0.4));
  }
}
/** Hangar doors (one or two roller doors) in the aft face of a hangar house. */
function hangarDoors(c: MC, hr: HR, n: number, floor: number) {
  const w = hr.w - 2 * (floor - hr.base) * hr.lean, dw = n === 1 ? w * 0.7 : w * 0.4, dh = (hr.top - floor) * 0.8, a = Math.atan(hr.lean);
  for (let k = 0; k < n; k++) {
    const x = hr.x + (n === 1 ? 0 : (k - 0.5) * w * 0.48);
    const zw = hr.z0 + (dh / 2) * hr.lean - 0.04;
    c.p.add(MAT.dark(), tr(box(dw + 0.5, dh + 0.3, 0.08), 0, 0, 0, a).translate(x, floor + dh / 2 + 0.05, zw + 0.01));
    c.p.add(MM.white(), tr(box(dw, dh, 0.1), 0, 0, 0, a).translate(x, floor + dh / 2, zw - 0.02));
    for (let r = 0; r < Math.floor(dh / 0.5); r++) c.dp.add(MAT.gunmetal(), tr(box(dw, 0.05, 0.05), 0, 0, 0, a).translate(x, floor + 0.3 + r * 0.5, zw - 0.08 + r * 0.5 * hr.lean));
  }
}
/** Flight deck: non-skid surface over the hull deck with deck-edge lines, line-up line, touchdown circle and grid. */
function flightDeck(c: MC, z0: number, z1: number, inset = 0.7) {
  const smoothMargin=['fremm','type055','burke','atago'].includes(c.def.id), deckPlates:DeckPlate[]=[];
  const L = z1 - z0, zt = z1 - L * 0.42;
  // a flat deck laid over the hull deck's slight droop towards the transom
  const step = 2, top = deckMax(c, z0, z1) + 0.04, bot = deckMin(c, z0, z1) - 0.06;
  for (let z = z0; z < z1 - 0.01; z += step) {
    const za = z, zb = Math.min(z1, z + step), zm = (za + zb) / 2;
    const hw = Math.min(c.hb(za, c.dy(za)), c.hb(zb, c.dy(zb))) - inset;
    c.p.add(MM.fdeck(), tr(box(hw * 2, top - bot, zb - za), 0, (top + bot) / 2, zm));
    if(smoothMargin)deckPlates.push({a:za,b:zb,half:hw});
    else for (const sx of [-1, 1]) c.p.add(MM.white(), tr(box(0.22, 0.02, zb - za), sx * (hw - 0.3), top + 0.01, zm)); // deck-edge line
    // Keep the approach dashes off the landing grid and shorten the last dash on tapered decks.
    if (Math.floor(z / 2) % 2 === 0 && (!smoothMargin || (Math.abs(zm - zt) > 3.85 && zm < z1 - 2.05)))
      c.p.add(MM.white(), tr(box(0.25, 0.02, (zb - za) * 0.6), 0, top + 0.01, zm));
  }
  if(smoothMargin)sternMarginFinish(c.p,deckPlates,top,c.camo,MM.white());
  c.roofs.push({ x0: -c.B / 2, x1: c.B / 2, z0, z1, y: top });
  if (c.def.nation === 'meridian') {
    expeditionDeck(c, z0, z1, top, MM.orange());
    return top;
  }
  const yt = top + 0.012;
  c.p.add(MM.yellow(), new THREE.RingGeometry(2.9, 3.2, 40).rotateX(-PI / 2).translate(0, yt, zt));
  c.p.add(MM.grille(), new THREE.CircleGeometry(1.3, 20).rotateX(-PI / 2).translate(0, yt - 0.004, zt)); // landing grid
  for (let k = -2; k <= 2; k++) { c.dp.add(MAT.gunmetal(), tr(box(2.4 * Math.sqrt(1 - (k / 2.6) ** 2), 0.02, 0.06), 0, yt + 0.01, zt + k * 0.45)); c.dp.add(MAT.gunmetal(), tr(box(0.06, 0.02, 2.4 * Math.sqrt(1 - (k / 2.6) ** 2)), k * 0.45, yt + 0.01, zt)); }
  c.p.add(MM.white(), tr(box(c.hb(z1 - 1.2, c.dy(z1)) * 1.6, 0.02, 0.3), 0, top + 0.01, z1 - 1.2)); // hangar / butt line
  c.p.add(MM.yellow(), tr(box(0.25, 0.02, L * 0.55), 1.6, top + 0.012, zt + L * 0.05)); // offset line-up
  // tie-down points
  for (let z = z0 + 2.5; z < z1 - 2; z += 2.6) for (let x = -4; x <= 4; x += 2.6) c.dp.add(MAT.dark(), tr(cylY(0.11, 0.11, 0.03, 6), x, top + 0.01, z));
  return top;
}
/** VLS field: raised deck plate with cell hatches; `skip` bays (|x| < sx, z0..z1) are left as blank plating. */
function vlsField(c: MC, x: number, zc: number, w: number, d: number, pitch = 0.82, skip: [number, number, number, number][] = [], round = false, roofY?: number) {
  const z0 = zc - d / 2, z1 = zc + d / 2;
  const top = (roofY ?? deckMax(c, z0, z1)) + 0.22, bot = (roofY ?? deckMin(c, z0, z1)) - 0.2;
  c.p.add(BMAT.steelDeck(), tr(box(w, top - bot, d), x, (top + bot) / 2, zc));
  c.p.add(MAT.dark(), tr(box(w + 0.12, 0.06, d + 0.12), x, top - 0.12, zc));
  const nx = Math.floor((w - 0.3) / pitch), nz = Math.floor((d - 0.3) / pitch);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const cx = x - ((nx - 1) * pitch) / 2 + i * pitch, cz = zc - ((nz - 1) * pitch) / 2 + j * pitch;
    if (skip.some(([sx0, sx1, sz0, sz1]) => cx > sx0 && cx < sx1 && cz > sz0 && cz < sz1)) continue;
    if (round) c.dp.add(MAT.gunmetal(), tr(cylY(pitch * 0.4, pitch * 0.4, 0.05, 10), cx, top + 0.02, cz));
    else c.dp.add(MAT.gunmetal(), tr(box(pitch * 0.82, 0.05, pitch * 0.82), cx, top + 0.02, cz));
    c.dp.add(MAT.dark(), tr(box(pitch * 0.12, 0.06, pitch * 0.12), cx + pitch * 0.25, top + 0.03, cz + pitch * 0.25));
  }
  // module seams every 4 x 2 cells and the exhaust uptake hatches
  for (let i = 4; i < nx; i += 4) c.p.add(MAT.dark(), tr(box(0.08, 0.04, d - 0.2), x - ((nx - 1) * pitch) / 2 + (i - 0.5) * pitch, top + 0.01, zc));
  for (let j = 2; j < nz; j += 2) c.p.add(MAT.dark(), tr(box(w - 0.2, 0.04, 0.08), x, top + 0.01, zc - ((nz - 1) * pitch) / 2 + (j - 0.5) * pitch));
  c.roofs.push({ x0: x - w / 2, x1: x + w / 2, z0, z1, y: top });
  return top;
}

// =========================================================================================== hull
function hullModern(c: MC, o: { bulwark: number; knuckle?: boolean; shafts?: number; transomDoor?: boolean }) {
  const { hf, L, B } = c;
  const { hull, deck, deckHeight,halfBreadth } = hullGeometry(hf, 112, 14);
  c.hb=halfBreadth;c.dy=deckHeight;c.root.userData.shell=shellSize(hull);
  const mid=hullGeometry(hf,44,10);
  rememberMid(hull,mid.hull);rememberMid(deck,mid.deck);
  coatShell(c, hull, mid.hull, o.bulwark, c.root.userData.shell.max);
  hullTrim(c);hullNumber(c);
  c.p.add(c.camo, hull);
  c.p.add(MAT.deck(false), deck);
  for (const sx of [-1, 1]) {
    // bilge keel
    const yb = hullKeelY(hf, 0.5) * 0.78, xb = hullX(hf, 0.5, yb);
    c.p.add(MAT.antifoul(), tr(box(0.18, 0.9, L * 0.3), sx * (xb + 0.3), yb, -L * 0.03, 0, 0, sx * 0.8));
    // knuckle / spray rail along the bow flare, deck-edge gutter strake and hull plating seams
    if (o.knuckle !== false) {
      let prev: THREE.Vector3 | null = null;
      for (let z = L * 0.12; z <= L * 0.47; z += L / 40) { const y = c.dy(z) - 1.5, v = V(sx * (c.hb(z, y) + 0.06), y, z); if (prev) rod(c.p, c.camo, prev, v, 0.12); prev = v; }
    }
    let prev: THREE.Vector3 | null = null;
    for (let z = -L * 0.48; z <= L * 0.46; z += L / 36) { const y = c.dy(z) - 0.15, v = V(sx * (c.hb(z, y) + 0.04), y, z); if (prev) rod(c.p, MAT.gunmetal(), prev, v, 0.1); prev = v; }
    for (const yy of [1.2, c.dy(0) * 0.55]) {
      let pv: THREE.Vector3 | null = null;
      for (let z = -L * 0.47; z <= L * 0.43; z += L / 24) { const v = V(sx * (c.hb(z, yy) + 0.015), yy, z); if (pv) rod(c.dp, MAT.dark(), pv, v, 0.02); pv = v; }
    }
  }
  // twin shafts on A-brackets, five-bladed screws (turn in game) and twin rudders
  const tP = 0.1, yS = hullKeelY(hf, 0.14) * 0.62, rP = Math.min(2.6, -yS * 0.62);
  for (const sx of [-1, 1]) {
    const x = sx * B * 0.2, zP = -L / 2 + L * tP, z1 = -L / 2 + L * 0.3, y1 = hullKeelY(hf, 0.3) * 0.88;
    rod(c.p, BMAT.bronze(), V(x, yS, zP + 0.6), V(x * 0.7, y1, z1), 0.28);
    for (const k of [0.25, 0.75]) { const z = zP + 2 + k * 6; rod(c.p, MAT.antifoul(), V(x, yS, z), V(x * 0.4, hullKeelY(hf, (z + L / 2) / L) * 0.55, z), 0.18); rod(c.p, MAT.antifoul(), V(x, yS, z), V(x * 1.4, hullKeelY(hf, (z + L / 2) / L) * 0.3, z), 0.18); }
    const prop = new Part(0.1);
    for (let k = 0; k < 5; k++) prop.add(BMAT.bronze(), tr(box(0.12, rP, rP * 0.45), 0, rP * 0.55, 0).rotateY(0.45).rotateZ((k / 5) * PI * 2));
    prop.add(BMAT.bronze(), tr(cylZ(rP * 0.28, rP * 0.16, rP * 0.5, 10), 0, 0, 0));
    const g = new THREE.Group(); prop.build(g, false); g.position.set(x, yS, zP); g.userData.role = 'screw'; c.root.add(g);
    c.p.add(MAT.antifoul(), tr(box(0.4, rP * 1.9, rP * 1.4), x, yS + rP * 0.45, zP - rP * 1.3));
  }
  // bow: forecastle bulwark from o.bulwark to the stem, a continuous plate following the deck edge and sheer
  for (const sx of [-1, 1]) {
    const pos: number[] = [], idx: number[] = [];
    const stem=c.root.userData.shell.max;const zs: number[] = []; for (let z = o.bulwark; z < stem - 1.2; z += 1.2) zs.push(z); zs.push(stem - .2);
    zs.forEach((z, i) => {
      const y = c.dy(z), x = c.hb(z, y), h = 1.0 + 0.25 * Math.max(0, (z - o.bulwark) / (L / 2 - o.bulwark));
      // outer bottom, outer top, inner top, inner bottom
      pos.push(sx * (x + 0.02), y - 0.05, z, sx * (x + 0.06), y + h, z, sx * (x - 0.06), y + h, z, sx * (x - 0.1), y - 0.05, z);
      if (i) { const a = (i - 1) * 4, b = i * 4; for (let k = 0; k < 3; k++) { const q = [a + k, b + k, b + k + 1, a + k + 1]; if (sx < 0) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const ng = g.toNonIndexed(); ng.computeVertexNormals();
    c.p.add(c.camo, ng, 0xe8e8e8);
    // freeing ports along its foot
    for (let z = o.bulwark + 2; z < L / 2 - 8; z += 4) { const y = c.dy(z); c.dp.add(MAT.dark(), tr(box(0.06, 0.25, 0.9), sx * (c.hb(z, y) + 0.05), y + 0.15, z)); }
  }
  // stern: transom details
  const zt = -L / 2 + 0.05, yt = c.dy(-L / 2);
  if (o.transomDoor && !('transomSlope' in hf)) c.p.add(MAT.dark(), tr(box(B * 0.3, 2.2, 0.1), 0, yt - 1.8, zt - 0.02));
  c.p.add(BMAT.fit(), tr(cylY(0.07, 0.1, 6, 6), 0, yt + 3, -L / 2 + 1.5)); // ensign staff
  c.p.add(BMAT.fit(), tr(cylY(0.07, 0.1, 4, 6), 0, c.dy(L / 2 - 1.5) + 2.0, L / 2 - 1.5)); // jack staff
}
/** Anchors in pockets, windlasses, chains, bitts and chocks on the forecastle. */
function groundTackle(c: MC, stemAnchor = false) {
  const { L } = c, za = L / 2 - L * (c.def.id==='sh_tico'?.054:.085), zw = L / 2 - L * 0.125;
  for (const sx of [-1, 1]) {
    const y = c.dy(za) - 2.2, x = c.hb(za, y);
    // anchor pocket and anchor (stockless) in it
    c.p.add(MAT.dark(), orient(box(1.5, 2.2, 0.15), sx * (x + 0.02), y, za, sx * PI / 2));
    c.p.add(MAT.gunmetal(), tr(box(0.3, 1.9, 0.4), sx * (x + 0.18), y + 0.1, za));
    c.p.add(MAT.gunmetal(), tr(box(0.32, 0.6, 1.5), sx * (x + 0.2), y - 0.8, za));
    // windlass, chain from the hawse to the windlass and down the spurling pipe
    const xw = sx * 1.8, yd = c.dy(zw);
    c.p.add(MAT.gunmetal(), tr(cylX(0.55, 0.8, 12), xw, yd + 0.6, zw));
    c.p.add(MAT.dark(), tr(box(1.2, 0.5, 1.4), xw - sx * 0.6, yd + 0.25, zw));
    const hx = sx * (c.hb(za, c.dy(za)) - 1.2);
    c.p.add(MAT.dark(), tr(cylY(0.45, 0.5, 0.25, 10), hx, c.dy(za) + 0.12, za));
    for (let k = 0; k <= 10; k++) { const u = k / 10, z = za + (zw - za) * u, xx = hx + (xw - hx) * u; c.dp.add(MAT.dark(), tr(box(0.2, 0.12, 0.45), xx, c.dy(z) + 0.08 + 0.4 * Math.sin(u * PI) * 0.3, z, 0, Math.atan2(xw - hx, zw - za))); }
    c.p.add(MAT.dark(), tr(cylY(0.35, 0.35, 0.15, 10), xw, yd + 0.07, zw - 1.6));
    // mooring bitts and chocks along the deck edge
    for (const z of [L / 2 - L * 0.16, L * 0.12, -L * 0.25]) { const yy = c.dy(z), xe = c.hb(z, yy); bitts(c, sx * (xe - 1.4), yy, z); chock(c, sx * (xe - 0.35), yy, z + 1.4); }
  }
  if (stemAnchor) { const z = L / 2 - L * 0.03, y = c.dy(z) - 1.6; c.p.add(MAT.gunmetal(), tr(box(0.4, 1.6, 0.6), 0, y, z + 0.1)); }
  // breakwater-free foredeck: ventilators and the forecastle hatch
  const hatchX = c.def.id === 'type055' ? -4.85 : -2.5;
  c.dp.add(MAT.dark(), tr(box(1.2, 0.12, 1.6), hatchX, c.dy(L * 0.3) + 0.06, L * 0.3));
}
/** Deck-edge guard rails and whip antennas; `skip` z-ranges are left without rails. */
function edgeRails(c: MC, zFrom: number, zTo: number, skip: [number, number][] = []) {
  for (const sx of [-1, 1]) {
    let pt: THREE.Vector3 | null = null, pm: THREE.Vector3 | null = null;
    for (let z = zFrom; z <= zTo; z += 2.2) {
      if (skip.some(([a, b]) => z > a && z < b)) { pt = pm = null; continue; }
      const y = c.dy(z), x = sx * (c.hb(z, y) - 0.2);
      c.dp.add(BMAT.fit(), tr(cylY(0.035, 0.035, 1.05, 4), x, y + 0.52, z));
      const t = V(x, y + 1.05, z), m = V(x, y + 0.55, z);
      if (pt && pm) { rod(c.dp, BMAT.fit(), pt, t, 0.03); rod(c.dp, BMAT.fit(), pm, m, 0.022); }
      pt = t; pm = m;
    }
  }
}

// =========================================================================================== guns
type GunKind = 'mk45' | 'hpj38' | 'mk8' | 'ak130' | 'sr76';
/** Front z of the shield's front edge at height y (rings stacked bottom up). */
function zfAt(rs: Ring[], y: number) {
  for (let k = 0; k < rs.length - 1; k++) if (y <= rs[k + 1].y) { const u = (y - rs[k].y) / (rs[k + 1].y - rs[k].y); return rs[k].p[0][1] + (rs[k + 1].p[0][1] - rs[k].p[0][1]) * Math.max(0, Math.min(1, u)); }
  return rs[rs.length - 1].p[0][1];
}
/** Shield outline per gun: [side margin, front, back, roof] from the GunSpec, shaped after each gun's house. */
function shieldRings(kind: GunKind, W: number, f: number, b: number, h: number): Ring[] {
  switch (kind) {
    case 'mk45': // Mk 45 Mod 4: long sloped glacis, chined sides, flat roof
      return [hexRing(0, W * 0.52, W, W * 0.93, f, f * 0.4, b), hexRing(h * 0.4, W * 0.5, W, W * 0.93, f * 0.84, f * 0.27, b), hexRing(h, W * 0.3, W * 0.68, W * 0.64, f * 0.1, -f * 0.3, b + 0.2)];
    case 'hpj38': // H/PJ-38: large angular stealth housing with a prow-shaped front
      return [hexRing(0, 0.5, W, W * 0.95, f, f * 0.3, b), hexRing(1.0, 0.5, W, W * 0.95, f * 0.9, f * 0.22, b), hexRing(h * 0.78, 0.42, W * 0.82, W * 0.8, f * 0.38, -0.2, b + 0.1), hexRing(h, 0.35, W * 0.66, W * 0.64, f * 0.12, -0.7, b + 0.3)];
    case 'mk8': // 4.5" Mk 8 Mod 1 'Kryten' shield: pointed pyramidal nose, faceted
      return [hexRing(0, 0.32, W, W * 0.94, f, f * 0.2, b), hexRing(1.1, 0.3, W, W * 0.94, f * 0.86, f * 0.12, b), hexRing(h, 0.18, W * 0.62, W * 0.6, f * 0.2, -0.5, b + 0.3)];
    case 'ak130': // AK-130: big box with a near-vertical front and a rear overhang
      return [hexRing(0, W * 0.9, W, W, f - 0.15, f - 0.9, b + 0.6), hexRing(0.5, W * 0.9, W, W, f, f - 0.8, b), hexRing(h, W * 0.84, W * 0.95, W * 0.95, f - 0.4, f - 1.1, b + 0.15)];
    case 'sr76': // 76/62 Super Rapid stealth cupola
      return [hexRing(0, 0.6, W, W * 0.9, f, 0.35, b), hexRing(0.7, 0.58, W, W * 0.9, f * 0.9, 0.25, b), hexRing(h * 0.8, 0.4, W * 0.75, W * 0.66, f * 0.42, -0.1, b + 0.25), hexRing(h, 0.26, W * 0.55, W * 0.5, f * 0.2, -0.3, b + 0.45)];
  }
}
/** Barrel profile [z, r] from the breech (behind the trunnion) to the muzzle at z = len. */
function barrelProfile(kind: GunKind, L: number, br: number, cal: number): [number, number][] {
  const rm = 0.85 * cal;
  switch (kind) {
    case 'mk45': return [[-br, 0.22], [-0.25, 0.22], [-0.15, 0.19], [1.1, 0.18], [1.35, 0.15], [L * 0.6, 0.125], [L - 0.35, rm], [L - 0.3, rm * 1.08], [L, rm * 1.05]];
    case 'hpj38': return [[-br, 0.25], [-0.25, 0.25], [-0.15, 0.2], [1.7, 0.19], [2.0, 0.155], [L * 0.6, 0.13], [L - 0.2, rm], [L, rm * 1.02]];
    case 'mk8': return [[-br, 0.21], [-0.2, 0.21], [-0.1, 0.17], [1.0, 0.165], [1.2, 0.135], [L * 0.6, 0.11], [L - 0.3, rm], [L - 0.25, rm * 1.1], [L, rm * 1.08]];
    case 'ak130': return [[-br, 0.26], [-0.3, 0.26], [-0.2, 0.22], [2.4, 0.21], [2.6, 0.165], [L * 0.6, 0.13], [L - 0.3, rm], [L - 0.25, rm * 1.12], [L, rm * 1.1]];
    case 'sr76': return [[-br, 0.15], [-0.1, 0.15], [0, 0.12], [0.8, 0.115], [0.95, 0.085], [1.7, 0.08], [1.78, 0.14], [2.4, 0.14], [2.48, 0.078], [L - 0.5, 0.068], [L - 0.48, 0.096], [L, 0.096]];
  }
}

/** One gun mount: yaw group at the mount centre, pitch group at the trunnion, each barrel its own recoiling group. */
function gunMount(c: MC, slot: Battery, wi: number, mi: number, kind: GunKind) {
  const m = slot.turrets[mi], gs = slot.gun!, g = mountGeom(c.def, slot, m), n = m.barrels;
  const lats = Array.from({ length: n }, (_, b) => barrelLat(g, n, b));
  const outer = Math.max(...lats.map(Math.abs)), [mg, hf, hbk, hh] = gs.house, W = outer + mg;
  const yaw = new THREE.Group(); yaw.position.set(m.x, m.y - 0.6, m.z); yaw.rotation.y = m.facing;
  const p = new Part(0.1);
  const rs = shieldRings(kind, W, hf, hbk, hh);
  p.add(c.camo, solid(rs), 0xf4f4f4);
  // gun-port slot up the face for each barrel, from just below the trunnion to the roof
  const sw = kind === 'ak130' ? 0.42 : kind === 'sr76' ? 0.16 : 0.22;
  const ys = [g.th - 0.4, ...rs.map((r) => r.y).filter((y) => y > g.th - 0.4)].map((y, i, a) => (i === a.length - 1 ? y - 0.03 : y)); // top just under the roof plane
  for (const lx of lats) p.add(MAT.dark(), solid(ys.map((y) => { const zf = zfAt(rs, y); return { y, p: [[lx - sw, zf + 0.025], [lx + sw, zf + 0.025], [lx + sw, zf - 0.3], [lx - sw, zf - 0.3]] as V2[] }; })));
  // per-gun fittings on the house
  const top = rs[rs.length - 1];
  const backZ = hbk, roofY = hh;
  p.add(MAT.dark(), tr(box(0.75, 1.5, 0.06), W * 0.3, 0.85, backZ + (kind === 'ak130' ? 0.14 : 0) - 0.03)); // rear access door
  if (kind === 'mk45') {
    for (const sx of [-1, 1]) { const r1 = rs[1]; rod(p, MAT.dark(), V(sx * (r1.p[2][0] + 0.01), r1.y, r1.p[2][1]), V(sx * (r1.p[3][0] + 0.01), r1.y, r1.p[3][1]), 0.025); }
    p.add(c.camo, tr(box(0.6, 0.12, 0.9), 0, roofY + 0.06, -1.2), 0xdddddd); // roof hatch
  } else if (kind === 'hpj38') {
    p.add(c.camo, tr(box(0.55, 0.5, 0.7), W * 0.45, roofY + 0.25, -1.4), 0xe8e8e8); // electro-optical sight
    p.add(MAT.lens(), tr(box(0.36, 0.26, 0.04), W * 0.45, roofY + 0.28, -1.03));
    for (const sx of [-1, 1]) { const r1 = rs[1]; rod(p, MAT.dark(), V(sx * (r1.p[2][0] + 0.01), r1.y, r1.p[2][1]), V(sx * (r1.p[3][0] + 0.01), r1.y, r1.p[3][1]), 0.025); }
  } else if (kind === 'mk8') {
    for (const sx of [-1, 1]) { const r1 = rs[1]; rod(p, MAT.dark(), V(sx * (r1.p[1][0] + 0.01), r1.y, r1.p[1][1]), V(sx * (r1.p[2][0] + 0.01), r1.y, r1.p[2][1]), 0.025); }
    p.add(c.camo, tr(box(0.7, 0.1, 0.8), 0, roofY + 0.05, -1.5), 0xdddddd);
  } else if (kind === 'ak130') {
    p.add(c.camo, tr(cylY(0.45, 0.5, 0.45, 10), -W * 0.45, roofY + 0.22, -1.6), 0xe6e6e6); // sighting cupola
    p.add(MAT.lens(), tr(box(0.4, 0.15, 0.04), -W * 0.45, roofY + 0.3, -1.13));
    for (const sx of [-1, 1]) { p.add(c.camo, tr(box(0.5, 0.35, 0.8), sx * W * 0.2, roofY + 0.17, -2.6), 0xdddddd); p.add(MAT.dark(), tr(box(0.06, 1.2, 0.7), sx * (W + 0.02), 1.2, -1.5)); }
    p.add(MAT.dark(), tr(box(W * 1.7, 0.05, 0.05), 0, roofY - 0.1, top.p[0][1] + 0.01));
  } else {
    p.add(c.camo, tr(box(0.45, 0.08, 0.6), 0, roofY + 0.04, -0.9), 0xdddddd);
    for (const sx of [-1, 1]) { const r1 = rs[1]; rod(p, MAT.dark(), V(sx * (r1.p[2][0] + 0.01), r1.y, r1.p[2][1]), V(sx * (r1.p[3][0] + 0.01), r1.y, r1.p[3][1]), 0.018); }
  }
  // rotating base ring under the house
  const rb = Math.min(W, hf, -hbk) * 0.95;
  p.add(c.camo, tr(cylY(rb, rb, 0.4, 24), 0, -0.2, 0), 0xc4c4c4);
  p.build(yaw);
  // fixed pedestal down to the deck and the training ring
  const deckY = c.dy(m.z), floor = m.y - 0.6;
  if (floor - 0.4 > deckY - 0.1) c.p.add(c.camo, tr(cylY(rb * 1.03, rb * 1.08, floor - 0.4 - deckY + 0.1, 24), m.x, (floor - 0.4 + deckY - 0.1) / 2, m.z), 0xdedede);
  c.p.add(MAT.dark(), tr(cylY(rb * 1.12, rb * 1.12, 0.06, 24), m.x, Math.max(deckY, floor - 0.42) + 0.03, m.z));
  // elevating mass: mantlet / shroud on the cradle (does not recoil), then the barrels
  const pitch = new THREE.Group(); pitch.position.set(0, g.th, g.fwd);
  const cp = new Part(0.1), face = zfAt(rs, g.th) - g.fwd;
  for (const lx of lats) {
    if (kind === 'mk45') cp.add(c.camo, tr(cylZ(0.29, 0.23, 1.1, 14), lx, 0, face + 0.05), 0xe6e6e6);
    else if (kind === 'hpj38') cp.add(c.camo, tr(cylZ(0.4, 0.25, 1.5, 14), lx, 0, face + 0.15), 0xe6e6e6);
    else if (kind === 'mk8') cp.add(c.camo, tr(box(0.6, 0.6, 0.7), lx, 0, face - 0.1), 0xe6e6e6);
    else if (kind === 'ak130') cp.add(c.camo, tr(box(0.8, 0.85, 0.7), lx, 0, face - 0.15), 0xe0e0e0);
    else cp.add(c.camo, tr(cylZ(0.24, 0.18, 0.8, 12), lx, 0, face + 0.05), 0xe6e6e6);
  }
  cp.build(pitch);
  const bl = (gs.cal / 1000) * gs.calib, br = bl - g.len;
  lats.forEach((lx, b) => {
    const bar = new THREE.Group(); bar.position.set(lx, 0, 0); bar.userData.role = `mbar:${wi}:${mi}:${b}`;
    const bg = new Part(0.1);
    bg.add(MAT.gunmetal(), latheZ(barrelProfile(kind, g.len, br, g.cal), 16));
    bg.add(MAT.dark(), tr(box(0.42, 0.42, 0.5), 0, 0, -br + 0.3)); // breech ring
    bg.add(MAT.dark(), tr(cylZ(g.cal / 2, g.cal / 2, 0.03, 12), 0, 0, g.len + 0.005)); // bore
    if (kind === 'sr76') for (let k = 0; k < 4; k++) bg.add(MAT.dark(), tr(cylZ(0.098, 0.098, 0.045, 10), 0, 0, g.len - 0.42 + k * 0.11)); // muzzle-brake ports
    bg.build(bar);
    pitch.add(bar);
  });
  yaw.add(pitch);
  c.root.add(yaw);
  return { yaw, pitch };
}

// =========================================================================================== launchers
/** Box / canister anti-ship missile launchers either side of the centre line, angled outboard. */
function canisterRacks(c: MC, at: [number, number, number], count: number, kind: 'harpoon' | 'exocet' | 'type90') {
  const per = Math.ceil(count / 2), len = kind === 'exocet' ? 5.6 : kind === 'type90' ? 5.4 : 4.6, dia = kind === 'harpoon' ? 0.72 : 0.85;
  const [ax, ay, az] = at, base = surfAt(c, ax, az, ay - 0.5);
  for (const sx of [-1, 1]) {
    const ry = sx * (PI / 2 - 0.55), cx = ax + sx * 2.3;
    const add = (mat: THREE.Material, g: THREE.BufferGeometry, col?: number) => c.p.add(mat, orient(g, cx, 0, az, ry), col);
    const rows = Math.ceil(per / 2);
    for (let k = 0; k < per; k++) {
      const col = k % 2, row = Math.floor(k / 2), lx = (col - 0.5) * (dia + 0.08), ly = ay - ((rows - 1) * (dia + 0.08)) / 2 + row * (dia + 0.08);
      const can = kind === 'harpoon' ? cylZ(dia / 2, dia / 2, len, 8).rotateZ(PI / 8) : box(dia, dia, len);
      add(MAT.gunmetal(), can.rotateX(-0.2).translate(lx, ly, 0));
      add(MAT.dark(), tr(box(dia * 0.9, dia * 0.9, 0.05), 0, 0, 0).translate(0, 0, len / 2 + 0.02).rotateX(-0.2).translate(lx, ly, 0));
      for (const dz of [-len * 0.3, len * 0.3]) add(BMAT.fit(), tr(box(dia + 0.12, dia + 0.12, 0.12), 0, 0, dz).rotateX(-0.2).translate(lx, ly, 0));
    }
    const h0 = ay - ((rows - 1) * (dia + 0.08)) / 2 - dia / 2 - base;
    for (const dz of [-len * 0.3, len * 0.3]) { const yy = h0 - dz * Math.sin(0.2); if (yy > 0.05) add(BMAT.fit(), tr(box(dia * 2.2, yy, 0.3), 0, base + yy / 2, dz)); }
  }
}
/** Trainable torpedo tube launcher (triple 324 mm, or twin 533 mm) pointing outboard. */
function torpTubes(c: MC, tb: TubeMount, heavy: boolean) {
  const deckY = surfAt(c, tb.x, tb.z, tb.y), r = heavy ? 0.32 : 0.2, len = heavy ? 6.5 : 3.3;
  const add = (mat: THREE.Material, g: THREE.BufferGeometry) => c.dp.add(mat, orient(g, tb.x, 0, tb.z, tb.facing));
  const offs: V2[] = heavy ? [[-0.38, 0], [0.38, 0]] : [[-0.24, 0], [0.24, 0], [0, 0.4]];
  for (const [ox, oy] of offs) {
    c.p.add(MAT.gunmetal(), orient(cylZ(r, r, len, 10).translate(ox, tb.y + oy, 0), tb.x, 0, tb.z, tb.facing));
    add(MAT.dark(), cylZ(r * 0.8, r * 0.8, 0.04, 10).translate(ox, tb.y + oy, len / 2 + 0.01));
    add(BMAT.fit(), cylZ(r * 1.15, r * 1.15, 0.12, 10).translate(ox, tb.y + oy, -len / 2 + 0.1));
  }
  const ped = tb.y - r - deckY;
  if (ped > 0.05) c.p.add(BMAT.fit(), tr(cylY(0.3, 0.42, ped, 10), tb.x, deckY + ped / 2, tb.z));
  add(BMAT.fit(), box(heavy ? 1.4 : 0.9, 0.12, 1.1).translate(0, tb.y - r - 0.06, 0));
}

// =========================================================================================== assembly
const GUN: Record<string, GunKind> = { burke: 'mk45', atago: 'mk45', type055: 'hpj38', type45: 'mk8', kirov: 'ak130', fremm: 'sr76' };
const ASHM_KIND: Record<string, 'harpoon' | 'exocet' | 'type90'> = { burke: 'harpoon', type45: 'harpoon', atago: 'type90', fremm: 'exocet' };

function finishModern(c: MC, bridge: THREE.Vector3): ShipModel {
  const def = c.def, kind = def.shape.kind as string, mounts: ShipModel['mounts'] = [];
  def.weapons.forEach((w: Slot, wi) => {
    const list: { yaw: THREE.Object3D; pitch: THREE.Object3D }[] = [];
    if (w.kind === 'battery') w.turrets.forEach((_, mi) => list.push(gunMount(c, w, wi, mi, GUN[kind])));
    else if (w.kind === 'missile' && w.at && !w.vls) canisterRacks(c, w.at, w.count, ASHM_KIND[kind] ?? 'harpoon');
    else if (w.kind === 'torpedo') for (const tb of w.tubes) torpTubes(c, tb, kind === 'kirov');
    else if (w.kind === 'ad') {
      for (const m of w.mounts) {
        const inst = adInstallation(w.sys, c.camo), top = Math.max(c.dy(m.z), m.y - 1.2);
        inst.root.position.set(m.x, top, m.z);
        if (inst.head) { inst.head.userData.role = `adhead:${m.slot}:${w.sys}`; inst.head.rotation.y = m.facing; }
        c.root.add(inst.root);
      }
    }
    mounts[wi] = list;
  });
  // selectable air-defence slots: every compatible system is built once and hidden; setAd() shows the fitted one
  // Overlay silhouettes from the older model library stood in bare air on
  // these revised reference shells (notably a tall cylinder in the middle
  // of 73's open terrace). These models have a dedicated cosmetic skyline.
  // Do not inherit the interchangeable ornamental stands from a different
  // visual family. Logical slots, saves and animation indices are untouched.
  const freeSkyline=['sh_tico','type055','sh_sejong','sh_sachsen','fremm'].includes(def.id);
  if (freeSkyline)c.root.userData.standaloneSkyline=def.id;
  if (!freeSkyline)(def.adSlots ?? []).forEach((sl, si) => {
    const baseY = c.dy(sl.z);
    const top = sl.size === 'V' ? Math.max(baseY, sl.y - 0.6) : sl.y - 1.2;
    if (sl.size !== 'V') {
      const sup = surfAt(c, sl.x, sl.z, top), r = sl.size === 'M' ? 1.7 : 1.4;
      if (top - sup > 0.12) c.p.add(c.camo, tr(cylY(r, r * 1.12, top - sup + 0.1, 16), sl.x, sup + (top - sup) / 2 - 0.05, sl.z), 0xe4e4e4);
      // mounting ring: a raised seating plate with a dark seam round it (reads as an empty seat when no system is fitted)
      c.p.add(c.camo, tr(cylY(r, r, 0.08, 20), sl.x, top + 0.0, sl.z), 0xbdbdbd);
      c.p.add(MAT.dark(), new THREE.RingGeometry(r, r + 0.12, 20).rotateX(-PI / 2).translate(sl.x, top + 0.042, sl.z));
    }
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
  const br = new THREE.Object3D(); br.position.copy(bridge); c.root.add(br);
  legacyGalleries(c);
  finishGalleryRails(c);
  c.p.build(c.root);
  const lod = new THREE.Group(); lod.userData.role = 'lod'; c.dp.build(lod); c.root.add(lod);
  return { root: c.root, mounts, radars: c.radars, bridge: br };
}

// Sleek low-polygon rails for all modern upper decks. The original model stored
// their outlines but never committed the deferred upper-level rails to the scene.
function finishGalleryRails(c:MC){
  const xyz:number[]=[],idx:number[]=[];
  const add=(x0:number,z0:number,x1:number,z1:number,lo:number,hi:number)=>{
    const q=xyz.length/3;xyz.push(x0,lo,z0,x1,lo,z1,x1,hi,z1,x0,hi,z0);
    idx.push(q,q+1,q+2,q+2,q+3,q,q,q+3,q+2,q+2,q+1,q);
  };
  for(const {pts,y,closed,h} of c.rails){
    for(let i=0;i<pts.length-(closed?0:1);i++){
      const [x,z]=pts[i],[a,b]=pts[(i+1)%pts.length],d=Math.hypot(a-x,b-z);
      if(d<.29)continue;
      const n=Math.max(1,Math.ceil(d/2.22)),dx=(a-x)/d,dz=(b-z)/d;
      for(const k of [.48,.93])add(x,z,a,b,y+h*k,y+h*k+.053);
      for(let j=0;j<n;j++){
        const ox=x+(a-x)*j/n,oz=z+(b-z)*j/n;
        add(ox-.037*dx,oz-.037*dz,ox+.037*dx,oz+.037*dz,y,y+h);
      }
    }
  }
  if(!idx.length)return;
  // Separate each face before baking normals: both windings need valid lighting.
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setIndex(idx);const r=g.toNonIndexed();r.computeVertexNormals();g.dispose();c.dp.add(BMAT.fit(),r);
  c.rails.length=0;
}

// =========================================================================================== Arleigh Burke Flight IIA
// 155 m x 20 m. Forward deckhouse with the four SPY-1D(V) faces on its chamfered corners, raked tripod mast,
// two squat stacks, twin hangars in the aft deckhouse, Mk 41 VLS fore and aft, flight deck at the stern.
function burke(c: MC) {
  hullModern(c, { bulwark: 56 });
  groundTackle(c, true);
  const D = c.dy(0), O1 = D + 2.8;
  vlsField(c, 0, 43, 6.8, 6.8, 0.82, [[-1.75, 1.75, 39.4, 46.6]]);
  // forward deckhouse (01 level), CIWS tower ahead of the bridge, array house, pilot house, mast house
  const A = mh(c, -12, 30.5, 15.2, O1, { cf: 3, cb: 0.6, lean: 0.06 });
  mh(c, 26.5, 32.8, 4.8, 14.8, { cf: 1.4, lean: 0.07, doors: false });
  const Bh = mh(c, 5, 27, 13.6, D + 8.6, { cf: 3.8, cb: 3.8, lean: 0.12, base: O1 - 0.05, doors: false });
  for (const k of ['fl', 'fr', 'bl', 'br'] as const) arrayFace(c, Bh, k, O1 + 2.9, 3.65);
  const Ch = mh(c, 8, 26.2, 12.2, D + 11.4, { cf: 2.6, cb: 1.6, lean: 0.06, base: D + 8.55, doors: false });
  windows(c, Ch, D + 10.5);
  for (const sx of [-1, 1]) { // enclosed bridge wings
    c.p.add(c.camo, block(1.8, 3.0, 2.8, 0.3, 0.3, 0.04).translate(sx * 6.6, D + 8.6, 23.6), 0xeeeeee);
    c.p.add(MAT.lens(), tr(box(0.06, 0.9, 2.2), sx * 7.5, D + 10.5, 23.6));
    c.p.add(MAT.lens(), tr(box(1.4, 0.9, 0.06), sx * 6.6, D + 10.5, 25.12));
    rod(c.p, BMAT.fit(), V(sx * 7.2, D + 8.6, 22.4), V(sx * 6.4, D + 6.2, 22.4), 0.1);
  }
  const Dh = mh(c, 8.5, 16.5, 6.2, D + 13.0, { cf: 0.8, cb: 0.8, lean: 0.05, base: D + 11.35, doors: false, rail: true });
  illum(c, 0, Ch.top, 23.2, 0, 1.0, 1.2);
  // raked tripod mast: main leg forward, two legs aft, platforms for the radars, yardarm and the masthead
  const mb = V(0, Dh.top, 15.2), mt = V(0, D + 33, 11);
  rod(c.p, BMAT.fit(), mb, mt, 0.36);
  for (const sx of [-1, 1]) rod(c.p, BMAT.fit(), V(sx * 2.6, Dh.top, 9.3), V(0, D + 27.5, 11.8), 0.28);
  plat(c, 0, D + 20.5, 13.6, 3.2, 3.0); radome(c, 0, D + 20.5, 14.6, 0.75, 0.3); // SPS-67 surface search
  c.p.add(BMAT.fit(), tr(box(10, 0.25, 0.3), 0, D + 25.5, 12.3)); // yardarm
  for (const sx of [-1, 1]) for (const ox of [2.4, 4.4]) c.dp.add(BMAT.fit(), tr(box(0.1, 1.6, 0.1), sx * ox, D + 24.6, 12.3));
  plat(c, 0, D + 27.5, 12.9, 2.6, 4.0); navRadar(c, 0, D + 27.5, 13.95, 3.0); // SPS-73, ahead of the main leg
  c.p.add(BMAT.fit(), tr(cylY(0.55, 0.55, 1.6, 10), mt.x, mt.y + 0.6, mt.z)); // TACAN
  c.dp.add(BMAT.fit(), tr(cylY(0.05, 0.08, 4, 6), mt.x, mt.y + 3.4, mt.z));
  // two squat stacks with exhaust pipes, harpoon well and torpedo recess between the deckhouses
  stack(c, 0, O1 - 0.05, -5, 5.0, 6.2, 8.0, { cf: 1.0, cb: 1.0, lean: 0.06, pipes: 3 });
  mh(c, -20, -12, 8, O1, { lean: 0.05 });
  const M2 = mh(c, -32.2, -25.4, 12, O1, { cb: 0.4, lean: 0.05 });
  stack(c, 0, M2.top - 0.05, -28.8, 5.0, 5.6, 8.0, { cf: 1.0, cb: 1.0, lean: 0.06, pipes: 3 });
  for (const sx of [-1, 1]) { decoy(c, sx * 6.3, O1, -10.5, sx * PI / 2); decoy(c, sx * 4.8, O1, -31.2, sx * PI / 2); rafts(c, sx * 6.6, O1, -6, 4); }
  // Flight IIA aft end: the 64-cell Mk 41 sits between the aft stack and the hangar, so the flight deck runs
  // straight into the twin hangar doors. Aft CIWS (slot a1) and the two aft illuminators stand on the hangar roof.
  vlsField(c, 0, -37, 6.8, 8.4, 0.82, [[-1.75, 1.75, -40.6, -33.4]]);
  const Hh = mh(c, -57, -41.8, 15, O1 + 3.8, { lean: 0.03, rail: true });
  hangarDoors(c, Hh, 2, c.dy(-57));
  for (const sx of [-1, 1]) { illum(c, sx * 4.2, Hh.top, -52.6, sx * 2.4, 1.0, 1.4); rafts(c, sx * 6.6, Hh.top, -48.5, 3); whip(c, sx * 7.0, Hh.top, -56, 8, sx * 0.08); }
  for (const sx of [-1, 1]) rhib(c, sx * 7.8, D, -28.8, 6.4);
  flightDeck(c, -77, -57.4);
  edgeRails(c, -76.5, 56);
  for (const sx of [-1, 1]) { whip(c, sx * 9.4, D, 2, 9, sx * 0.05); whip(c, sx * 9.4, D, -38, 9, sx * 0.05); }
  ladder(c, 4.5, O1, D + 8.6, 27, 0); ladder(c, 5.6, D, O1, -12.3, 0); ladder(c, -5.6, D, O1, -32.5, 0); ladder(c, 6.0, Hh.top - 3.8, Hh.top, -41.5, 0);
  wingKit(c, 7.3, D + 11.4, 23.6);
  vents(c, [[3, c.dy(60), 60], [-3, c.dy(60), 60], [5.5, O1, 2], [-5.5, O1, 2], [5.2, Hh.top, -44.2], [-5.2, Hh.top, -44.2]]);
  return finishModern(c, V(0, D + 10.6, 25.6));
}

// =========================================================================================== Atago
// 165 m x 21 m. A larger Aegis destroyer on the Burke pattern: taller bridge block and mast, 64-cell forward
// and 32-cell aft VLS, twin-door hangar, Type 90 SSM canisters amidships.
function atago(c: MC) {
  hullModern(c, { bulwark: 60 });
  groundTackle(c, true);
  const D = c.dy(0), O1 = D + 2.9;
  vlsField(c, 0, 46, 7.6, 9.4, 0.82, [[-1.75, 1.75, 42.4, 49.6]]);
  const A = mh(c, -12, 34.5, 15.8, O1, { cf: 3.2, cb: 0.6, lean: 0.06 });
  mh(c, 29.2, 35.0, 5.0, 15.8, { cf: 1.4, lean: 0.07, doors: false });
  const Bh = mh(c, 6, 30, 14.4, D + 9.4, { cf: 4.0, cb: 4.0, lean: 0.12, base: O1 - 0.05, doors: false });
  for (const k of ['fl', 'fr', 'bl', 'br'] as const) arrayFace(c, Bh, k, O1 + 3.2, 3.65);
  const Ch = mh(c, 6.6, 29.2, 12.8, D + 12.8, { cf: 2.8, cb: 1.6, lean: 0.06, base: D + 9.35, doors: false });
  windows(c, Ch, D + 11.8, 1.1);
  for (const sx of [-1, 1]) {
    c.p.add(c.camo, block(1.8, 3.2, 3.2, 0.3, 0.3, 0.04).translate(sx * 6.9, D + 9.4, 26.6), 0xeeeeee);
    c.p.add(MAT.lens(), tr(box(0.06, 1.1, 2.4), sx * 7.8, D + 11.8, 26.6));
    rod(c.p, BMAT.fit(), V(sx * 7.5, D + 9.4, 25.4), V(sx * 6.7, D + 7.0, 25.4), 0.1);
  }
  const Dh = mh(c, 7, 20, 8.4, D + 15.6, { cf: 1.2, cb: 1, lean: 0.05, base: D + 12.75, doors: false, rail: true });
  illum(c, 0, Ch.top, 26.0, 0, 1.0, 1.2);
  // mast: heavier tripod with an enclosed equipment platform (OPS-28 radome) and a tall topmast
  const mb = V(0, Dh.top, 17), mt = V(0, D + 40, 11.5);
  rod(c.p, BMAT.fit(), mb, mt, 0.4);
  for (const sx of [-1, 1]) rod(c.p, BMAT.fit(), V(sx * 3.0, Dh.top, 9.2), V(0, D + 30, 12.6), 0.3);
  c.p.add(c.camo, block(3.6, 3.2, 1.8, 0.6, 0.6, 0.05).translate(0, D + 22, 14.4), 0xeeeeee);
  radome(c, 0, D + 23.8, 14.6, 0.85, 0.3); // OPS-28
  c.p.add(BMAT.fit(), tr(box(11, 0.25, 0.3), 0, D + 27.5, 13.2));
  for (const sx of [-1, 1]) for (const ox of [2.6, 4.8]) c.dp.add(BMAT.fit(), tr(box(0.1, 1.6, 0.1), sx * ox, D + 26.6, 13.2));
  plat(c, 0, D + 30, 14.6, 2.8, 4.6); navRadar(c, 0, D + 30, 15.6, 3.2); // OPS-20, ahead of the main leg
  c.p.add(BMAT.fit(), tr(cylY(0.55, 0.55, 1.8, 10), mt.x, mt.y + 0.7, mt.z));
  c.dp.add(BMAT.fit(), tr(cylY(0.05, 0.08, 4, 6), mt.x, mt.y + 3.6, mt.z));
  stack(c, 0, O1 - 0.05, -4.5, 5.4, 6.8, 10.5, { cf: 1.2, cb: 1.2, lean: 0.05, pipes: 3 });
  mh(c, -26, -20, 8.4, O1, { lean: 0.05 });
  const M2 = mh(c, -34.4, -26, 12.4, O1, { cb: 0.4, lean: 0.05 });
  stack(c, 0, M2.top - 0.05, -30.2, 5.4, 6.2, 10.5, { cf: 1.2, cb: 1.2, lean: 0.05, pipes: 3 });
  for (const sx of [-1, 1]) { decoy(c, sx * 6.6, O1, -10.4, sx * PI / 2); rafts(c, sx * 6.9, O1, -5.5, 4); }
  const Hh = mh(c, -51, -34.4, 15.6, O1 + 4.0, { lean: 0.03, rail: true });
  hangarDoors(c, Hh, 2, c.dy(-51));
  mh(c, -44.6, -39.4, 4.2, 15.8, { lean: 0.04, base: Hh.top - 0.05, doors: false });
  for (const sx of [-1, 1]) { illum(c, sx * 4.2, Hh.top, -36.6, sx * 0.5, 1.0, 1.5); rafts(c, sx * 6.9, Hh.top, -46.5, 3); decoy(c, sx * 6.2, Hh.top, -38.4, sx * PI / 2); }
  mast3(c, 0, Hh.top, -49.2, 7);
  for (const sx of [-1, 1]) rhib(c, sx * 8.2, D, -30.2, 7);
  vlsField(c, 0, -58, 7.6, 9.4, 0.82, [[-1.75, 1.75, -61.4, -54.6]]);
  flightDeck(c, -82, -63.2);
  edgeRails(c, -81.5, 60);
  for (const sx of [-1, 1]) { whip(c, sx * 9.9, D, 4, 9, sx * 0.05); whip(c, sx * 9.9, D, -44, 9, sx * 0.05); }
  ladder(c, 4.8, O1, D + 9.4, 30.5, 0); ladder(c, 5.8, D, O1, -12.3, 0); ladder(c, -5.8, D, O1, -34.7, 0); ladder(c, 6.2, Hh.top - 4.0, Hh.top, -51.3, 0);
  wingKit(c, 7.6, D + 12.6, 26.6);
  vents(c, [[3, c.dy(66), 66], [-3, c.dy(66), 66], [5.8, O1, 2], [-5.8, O1, 2], [4.8, Hh.top, -48.5], [-4.8, Hh.top, -48.5]]);
  return finishModern(c, V(0, D + 11.8, 29.0));
}
/** Small pole mast (aft) with a yard and a whip. */
function mast3(c: MC, x: number, y: number, z: number, h: number) {
  rod(c.p, BMAT.fit(), V(x, y, z), V(x, y + h, z - 0.6), 0.2);
  c.p.add(BMAT.fit(), tr(box(4.5, 0.18, 0.2), x, y + h * 0.7, z - 0.4));
  c.dp.add(BMAT.fit(), tr(cylY(0.04, 0.06, 3, 5), x, y + h + 1.4, z - 0.6));
}

// =========================================================================================== Type 055
// 180 m x 22 m. Long continuous superstructure: forward block with the integrated mast carrying four large
// S-band faces and four X-band faces above, one broad stealthy funnel, aft deckhouse, aft VLS and hangar.
function type055(c: MC) {
  hullModern(c, { bulwark: 66 });
  groundTackle(c, true);
  const D = c.dy(0), O1 = D + 3.0;
  vlsField(c, 0, 51.6, 7.2, 12.6, 0.82, [[-1.75, 1.75, 51.2, 57.8]]);
  const A1 = mh(c, -20, 44, 19.15, O1, { cf: 4.65, cb: 0.5, lean: 0.1 });
  mh(c, -28, -20, 12, O1, { lean: 0.08 });
  mh(c, -44, -28, 18.75, O1, { cb: 0.8, lean: 0.1 });
  const Bh = mh(c, 2, 38.2, 16.55, D + 8.8, { cf: 3.6, cb: 0.8, lean: 0.1, base: O1 - 0.05, doors: false });
  const Ch = mh(c, 4, 31, 15.15, D + 12.0, { cf: 3.0, cb: 1.0, lean: 0.12, base: Bh.top - 0.05, doors: false });
  windows(c, Ch, D + 11.0, 1.1);
  // Exterior bridge overhang and a continuous sill, visible at normal chase distance.
  // Public exterior references, not mechanical plans:
  // https://eng.chinamil.com.cn/2025xb/M_251449/P_251468/16471251.html
  const w = Ch.w - 2 * (Ch.top - Ch.base) * Ch.lean;
  const d = Ch.z1 - Ch.z0 - 2 * (Ch.top - Ch.base) * Ch.lean;
  const z = (Ch.z0 + Ch.z1) / 2;
  c.p.add(c.camo, block(w + .52, d + .52, .20, Ch.cf, Ch.cb, .065)
    .translate(Ch.x, Ch.top - .18, z), 0xe7edf2);
  c.p.add(c.camo, block(w + .41, d + .42, .11, Ch.cf, Ch.cb, .065)
    .translate(Ch.x, Ch.top - 1.71, z), 0xa0aeb9);
  // integrated mast: big block with the four S-band faces, upper block with the X-band faces, sensor crown
  const M1 = mh(c, 4.4, 26, 13.2, D + 22.5, { cf: 4.6, cb: 4.6, lean: 0.13, base: Ch.top - 0.05, doors: false });
  for (const k of ['fl', 'fr', 'bl', 'br'] as const) arrayFace(c, M1, k, D + 17.0, 4.4, 'sq');
  const M2 = mh(c, 7.6, 22.4, 8.2, D + 29.0, { cf: 2.6, cb: 2.6, lean: 0.12, base: M1.top - 0.05, doors: false });
  for (const k of ['fl', 'fr', 'bl', 'br'] as const) arrayFace(c, M2, k, D + 25.6, 2.2, 'sq');
  c.p.add(c.camo, tr(cylY(1.6, 2.0, 2.4, 12), 0, M2.top + 1.2, 15), 0xe8e8e8);
  c.p.add(MAT.dark(), tr(cylY(1.62, 1.62, 0.5, 12, true), 0, M2.top + 1.8, 15));
  radome(c, 0, M2.top + 2.4, 15, 0.9, 0.8);
  c.dp.add(BMAT.fit(), tr(cylY(0.05, 0.09, 4.5, 6), 0, M2.top + 6.6, 15));
  // navigation radar on the forward edge of the lower mast block, its sweep clear of the upper block's face
  plat(c, 0, M1.top, 23.5, 3.0, 2.0); navRadar(c, 0, M1.top, 23.7, 2.6);
  for (const sx of [-1, 1]) { radome(c, sx * 3.2, M1.top, 10, 0.8, 0.4); c.dp.add(BMAT.fit(), tr(box(0.2, 2.4, 0.2), sx * 2.0, M1.top + 1.2, 16)); }
  // broad funnel with IR-suppressed exhausts
  const ft = stack(c, 0, O1 - 0.05, -6, 11, 12.5, 13, { cf: 3.2, cb: 2, lean: 0.12, pipes: 2 });
  void ft;
  for (const sx of [-1, 1]) { rhib(c, sx * 7.3, O1, -6, 7, true); decoy(c, sx * 7.6, O1, 2.4, sx * PI / 2); decoy(c, sx * 7.6, O1, -15, sx * PI / 2); }
  // aft deckhouse carrying slot m1, SATCOM domes and a pole mast
  const E = mh(c, -42.5, -30.5, 11.6, D + 9.8, { cf: 1, cb: 1.4, lean: 0.1, base: O1 - 0.05, doors: false, rail: true });
  for (const sx of [-1, 1]) radome(c, sx * 3.6, E.top, -32.2, 1.0, 0.5);
  mast3(c, 0, E.top, -31.5, 6);
  for (const sx of [-1, 1]) rafts(c, sx * 8.2, O1, -37, 4);
  vlsField(c, 0, -49.6, 7.2, 8.4, 0.82);
  const Hh = mh(c, -70, -54.2, 18.1, D + 7.4, { lean: 0.07, rail: true });
  hangarDoors(c, Hh, 2, c.dy(-70));
  for (const sx of [-1, 1]) { illum(c, sx * 5.6, Hh.top, -56.6, sx * 0.4, 0.9, 1.0); whip(c, sx * 7.6, Hh.top, -68, 8, sx * 0.06); }
  flightDeck(c, -89.5, -71);
  edgeRails(c, -89, 66);
  for (const sx of [-1, 1]) { whip(c, sx * 10.3, D, 30, 9, sx * 0.05); whip(c, sx * 10.3, D, -50, 9, sx * 0.05); }
  ladder(c, 6, O1, D + 8.8, 37, 0); ladder(c, 4.5, D, O1, -44.3, 0); ladder(c, 7.5, Hh.top - 7.4, Hh.top, -70.3, 0);
  wingKit(c, 6.5, D + 12.0, 26.0);
  vents(c, [[3.4, c.dy(74), 74], [-3.4, c.dy(74), 74], [7, O1, 18], [-7, O1, 18], [6.2, Hh.top, -64], [-6.2, Hh.top, -64]]);
  return finishModern(c, V(0, D + 11.0, 30.4));
}

// =========================================================================================== Type 45
// 152 m x 21 m. Tall slab-sided superstructure; the foremast tower carries the spinning SAMPSON radar, the aft
// mast the rotating S1850M; Sylver A50 VLS ahead of the bridge; Phalanx on sponsons beside the funnel.
function type45(c: MC) {
  hullModern(c, { bulwark: 54 });
  groundTackle(c, false);
  const D = c.dy(0), O1 = D + 3.0;
  vlsField(c, 0, 41.4, 7.0, 10, 0.86, [[-1.75, 1.75, 39.6, 46.4]]);
  const A = mh(c, -14, 34, 16.4, O1, { cf: 3.6, cb: 0.6, lean: 0.1 });
  const Bh = mh(c, 7, 33, 14.8, D + 7.3, { cf: 3.2, cb: 1, lean: 0.1, base: O1 - 0.05, doors: false });
  const Ch = mh(c, 9.5, 28.4, 13.6, D + 10.4, { cf: 3.0, cb: 1.2, lean: 0.12, base: Bh.top - 0.05, doors: false });
  windows(c, Ch, D + 9.5, 1.1);
  // foremast tower tapering up to the SAMPSON pedestal
  const T = mh(c, 9, 22, 9.4, D + 26.6, { cf: 1.6, cb: 1.6, lean: 0.1, base: Ch.top - 0.05, doors: false });
  for (const y of [D + 15.5, D + 21]) { const hw = 9.4 / 2 - (y - T.base) * 0.1 + 0.9; plat(c, 0, y, 15.5, hw * 2, 13 - 2 * (y - T.base) * 0.1 + 1.8, 0.9); }
  plat(c, 0, T.top, 15.5, 6.6, 7.2);
  c.p.add(c.camo, tr(cylY(1.1, 1.5, 1.6, 12), 0, T.top + 0.8, 15.5), 0xe8e8e8);
  {
    // SAMPSON: two back-to-back array faces inside a spherical radome, spinning
    const g = new THREE.Group(), p = new Part(0.2);
    p.add(MAT.white(), sphere(2.7, 22, 14));
    p.add(MAT.radome(), tr(cylY(2.72, 2.72, 0.3, 22, true), 0, 0, 0));
    for (const s of [-1, 1]) p.add(MAT.radome(), tr(cylZ(2.2, 2.2, 0.3, 18), 0, 0, s * 2.45));
    p.add(BMAT.fit(), tr(cylY(0.6, 0.8, 1.0, 10), 0, -2.6, 0));
    p.build(g); g.position.set(0, T.top + 4.4, 15.5); c.root.add(g); c.radars.push(g);
  }
  // navigation radars at the forward corners of the lower gallery, clear of the tower's chamfered faces; SATCOM
  // domes on brackets outboard of the upper gallery rail, clear of the tower sides
  for (const sx of [-1, 1]) {
    navRadar(c, sx * 4.4, D + 15.5, 21.6, 2.6);
    plat(c, sx * 4.95, D + 21, 12.5, 1.6, 1.6, 0); radome(c, sx * 5.25, D + 21, 12.5, 0.7, 0.3);
  }
  // funnel with the Phalanx sponsons (slots p1 / p2) either side
  stack(c, 0, O1 - 0.05, -8, 8, 10.4, 10.5, { cf: 2, cb: 2, lean: 0.08, pipes: 2 });
  for (const sx of [-1, 1]) mh(c, -12.1, -7.9, 3.6, 13.8, { x: sx * 6.0, lean: 0.05, base: O1 - 0.05, doors: false, rail: true });
  for (const sx of [-1, 1]) { rhib(c, sx * 6.4, O1, 2.2, 6.8); rafts(c, sx * 7.0, O1, -1.6, 3); decoy(c, sx * 7.0, O1, 5.4, sx * PI / 2); }
  // aft superstructure: S1850M mast and the hangar
  const E = mh(c, -46, -21.5, 15.4, O1 + 0.4, { cb: 0.6, lean: 0.06 });
  const Hh = mh(c, -46, -30, 14.6, D + 6.8, { lean: 0.04, base: E.top - 0.05, rail: true, doors: false });
  void Hh;
  const AM = mh(c, -29.5, -22.5, 6.4, D + 12.2, { cf: 0.8, cb: 0.8, lean: 0.07, base: E.top - 0.05, doors: false });
  plat(c, 0, AM.top, -26, 5.2, 6.0);
  {
    // S1850M: large slotted array with its back fairing, rotating
    const g = new THREE.Group(), p = new Part(0.2);
    p.add(BMAT.fit(), tr(cylY(0.45, 0.6, 1.7, 10), 0, 0.85, 0));
    p.add(MAT.dark(), tr(box(7.6, 1.6, 0.35), 0, 2.2, 0.2));
    p.add(c.camo, tr(box(7.4, 1.1, 0.7), 0, 2.2, -0.3), 0xdddddd);
    p.add(BMAT.fit(), tr(box(2.2, 0.5, 0.4), 0, 3.3, 0));
    p.build(g); g.position.set(0, AM.top, -26); c.root.add(g); c.radars.push(g);
  }
  // the hangar door faces the flight deck from the lower aft face
  hangarDoors(c, { x: 0, z0: -46, z1: -30, w: 15.4, base: E.base, top: D + 6.8, cf: 0, cb: 0, lean: 0.06 }, 1, c.dy(-46));
  for (const sx of [-1, 1]) { rafts(c, sx * 6.8, D + 6.8, -40, 4); whip(c, sx * 6.6, D + 6.8, -45, 8, sx * 0.06); }
  flightDeck(c, -75.5, -46.4);
  edgeRails(c, -75, 54);
  ladder(c, 5.6, O1, D + 7.3, 31, 0); ladder(c, 5.8, D, O1, -14.3, 0); ladder(c, -5.8, D, O1, -14.3, 0); ladder(c, 5.8, O1 + 0.4, D + 6.8, -30.2, 0);
  wingKit(c, 6.2, D + 10.4, 24.4);
  vents(c, [[3, c.dy(62), 62], [-3, c.dy(62), 62], [6.8, O1, 12], [-6.8, O1, 12], [5.5, D + 6.8, -44.5], [-5.5, D + 6.8, -44.5]]);
  return finishModern(c, V(0, D + 9.5, 28.2));
}

// =========================================================================================== Kirov
// 252 m x 28.5 m. Long forecastle with flush hatches over the 20 Granit tubes and the S-300F revolver launchers,
// massive superstructure with a pyramid foremast (Top Pair, rotating) and an aft tower (Top Plate, rotating)
// that also carries the exhausts, Kashtan positions at the corners, AK-130 aft, hangar under the quarterdeck.
function kirov(c: MC) {
  hullModern(c, { bulwark: 92, transomDoor: true });
  groundTackle(c, true);
  const D = c.dy(0), O1 = D + 3.0;
  // Granit hatches: four rows of five raised flush hatches angled forward
  {
    const top = deckMax(c, 31, 53) + 0.35, bot = deckMin(c, 31, 53) - 0.2;
    c.p.add(BMAT.steelDeck(), tr(box(15.6, top - bot, 22.4), 0, (top + bot) / 2, 42));
    for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) {
      const x = -6 + k * 3, z = 34.2 + r * 5.2;
      c.p.add(MAT.gunmetal(), tr(box(2.6, 0.08, 4.4), x, top + 0.04, z));
      c.dp.add(MAT.dark(), tr(box(2.7, 0.06, 0.08), x, top + 0.07, z + 2.2));
      c.dp.add(MAT.dark(), tr(box(0.08, 0.06, 4.4), x + 1.35, top + 0.07, z));
      c.dp.add(MAT.dark(), tr(box(0.25, 0.1, 0.5), x, top + 0.09, z - 1.6));
    }
    c.roofs.push({ x0: -7.8, x1: 7.8, z0: 30.8, z1: 53.2, y: top });
  }
  // S-300F: six revolver launcher hatches on the forecastle
  for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) {
    const x = -4.6 + k * 4.6, z = 61 + r * 5.4, y = c.dy(z);
    c.p.add(BMAT.steelDeck(), tr(cylY(1.9, 2.0, 0.3, 20), x, y + 0.1, z));
    c.p.add(MAT.gunmetal(), tr(cylY(1.6, 1.6, 0.1, 20), x, y + 0.27, z));
    c.dp.add(MAT.dark(), tr(cylY(0.35, 0.35, 0.12, 8), x, y + 0.3, z));
  }
  // RBU-12000 anti-submarine rocket launcher on the bow
  {
    const z = 97, y = c.dy(z);
    c.p.add(c.camo, tr(cylY(1.2, 1.4, 0.8, 14), 0, y + 0.4, z), 0xe6e6e6);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * PI * 2; c.p.add(MAT.gunmetal(), tr(cylZ(0.15, 0.15, 2.0, 6), Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0).rotateX(-0.6).translate(0, y + 1.8, z + 0.3)); }
    c.p.add(BMAT.fit(), tr(box(1.4, 1.0, 1.2), 0, y + 1.1, z - 0.3));
  }
  // superstructure: long 01 deckhouse, forward block (02/03 levels), bridge, pyramid foremast
  mh(c, -54, 30, 21.6, O1, { cf: 3.2, cb: 1.5, lean: 0.06 });
  const Bh = mh(c, 2, 28.5, 19.4, D + 6.6, { cf: 2.6, cb: 1, lean: 0.06, base: O1 - 0.05, doors: false });
  const Ch = mh(c, 5, 27.6, 17.4, D + 9.8, { cf: 2.4, cb: 1, lean: 0.06, base: Bh.top - 0.05, doors: false, rail: true });
  void Ch;
  const Dh = mh(c, 9, 22.6, 13, D + 13.0, { cf: 2.2, cb: 1, lean: 0.06, base: D + 9.75, doors: false });
  windows(c, Dh, D + 12.0, 1.1);
  for (const sx of [-1, 1]) { c.p.add(c.camo, block(2.0, 3.2, 3.2, 0.3, 0.3, 0.04).translate(sx * 7.1, D + 9.8, 19.6), 0xeeeeee); c.p.add(MAT.lens(), tr(box(0.06, 1.0, 2.4), sx * 8.1, D + 12.0, 19.6)); }
  const FM = mh(c, 8, 19.5, 9.6, D + 32, { cf: 1.2, cb: 1.2, lean: 0.085, base: D + 12.95, doors: false });
  for (const y of [D + 19, D + 25.5]) { const k = (y - FM.base) * 0.085; plat(c, 0, y, 13.75, 9.6 - 2 * k + 2.2, 11.5 - 2 * k + 2.2, 0.9); }
  for (const sx of [-1, 1]) { illum(c, sx * 4.6, D + 19, 18.2, sx * 0.4, 1.0, 0.6); radome(c, sx * 4.4, D + 25.5, 10.6, 0.9, 0.3); }
  // navigation radar on a sponson ahead of the gallery, its sweep clear of the mast's sloping front
  plat(c, 0, D + 25.5, 20.3, 2.4, 2.0, 0.9); navRadar(c, 0, D + 25.5, 20.0, 3.0);
  {
    // Top Pair: two large back-to-back air-search antennas, rotating
    const g = new THREE.Group(), p = new Part(0.2);
    p.add(BMAT.fit(), tr(cylY(0.7, 0.9, 2.0, 10), 0, 1.0, 0));
    for (const s of [-1, 1]) {
      p.add(MAT.dark(), tr(box(7.4, 3.6, 0.25), 0, 3.6, s * 1.0));
      for (let k = 0; k < 8; k++) p.add(BMAT.fit(), tr(box(0.08, 3.6, 0.5), -3.4 + k * 0.97, 3.6, s * 1.25));
      p.add(BMAT.fit(), tr(box(7.6, 0.15, 0.5), 0, 5.45, s * 1.0)); p.add(BMAT.fit(), tr(box(7.6, 0.15, 0.5), 0, 1.75, s * 1.0));
    }
    p.add(BMAT.fit(), tr(box(1.4, 3.4, 1.8), 0, 3.6, 0));
    p.build(g); g.position.set(0, FM.top, 13.75); c.root.add(g); c.radars.push(g);
  }
  // Top Dome (S-300F fire control) behind the bridge block, Pop Group domes
  c.p.add(c.camo, tr(cylY(2.6, 2.8, 2.4, 18), 0, Bh.top + 1.2, 4.6), 0xe6e6e6);
  c.p.add(MAT.radome(), tr(new THREE.SphereGeometry(2.6, 18, 8, 0, PI * 2, 0, PI / 2), 0, Bh.top + 2.4, 4.6));
  for (const sx of [-1, 1]) radome(c, sx * 6.6, Bh.top, 6.4, 1.1, 0.8);
  // aft tower (main mast) carrying the exhaust uptakes and Top Plate
  const AT = mh(c, -27, -10, 12.4, D + 24, { cf: 2, cb: 2, lean: 0.07, base: O1 - 0.05, doors: false });
  for (const sx of [-1, 1]) { c.p.add(MAT.dark(), tr(box(0.1, 3.2, 6), sx * (12.4 / 2 - 14.5 * 0.07 + 0.02), D + 16.5, -18.5, 0, 0, sx * 0.07)); c.p.add(MM.grille(), tr(box(0.1, 1.2, 6.5), sx * (12.4 / 2 - 6 * 0.07 + 0.02), D + 9, -18.5, 0, 0, sx * 0.07)); }
  c.p.add(MAT.dark(), tr(box(6, 0.4, 6), 0, AT.top + 0.15, -21));
  for (const dz of [-1.2, 1.2]) c.p.add(MAT.dark(), tr(cylY(1.0, 1.0, 1.6, 12), 0, AT.top + 0.8, -21 + dz));
  plat(c, 0, AT.top, -14.2, 6.4, 4.4);
  const AM = mh(c, -16, -12.4, 2.6, AT.top + 3.0, { lean: 0.04, base: AT.top - 0.05, doors: false });
  {
    // Top Plate: back-to-back planar arrays on a turntable, rotating
    const g = new THREE.Group(), p = new Part(0.2);
    p.add(BMAT.fit(), tr(cylY(0.6, 0.8, 1.0, 10), 0, 0.5, 0));
    for (const s of [-1, 1]) p.add(MAT.dark(), tr(box(5.6, 2.6, 0.3), 0, 2.4, s * 0.55).rotateX(s * 0.12));
    p.add(BMAT.fit(), tr(box(1.2, 2.2, 1.0), 0, 2.4, 0));
    p.build(g); g.position.set(0, AM.top, -14.2); c.root.add(g); c.radars.push(g);
  }
  for (const sx of [-1, 1]) { radome(c, sx * 4.2, D + 17, -25, 1.3, 0.6); plat(c, sx * 4.2, D + 17, -25, 3.4, 3.4); }
  c.p.add(c.camo, block(12, 8, 3.8, 1, 1, 0.06).translate(0, D + 16.9 - 3.8, -25), 0xeeeeee);
  // aft block with the Kashtan positions (a1 / a2), MR-184 fire control for the AK-130, boats
  const E = mh(c, -52, -34.5, 19, D + 6.8, { cf: 1, cb: 1.6, lean: 0.06, base: O1 - 0.05, rail: true, doors: false });
  void E;
  illum(c, 0, D + 6.8, -38, PI, 1.3, 1.4); // MR-184 for the AK-130
  radome(c, 0, D + 6.8, -43.5, 1.2, 0.8);
  for (const sx of [-1, 1]) {
    for (const z of [-3.2, -30]) rhib(c, sx * 9.3, O1, z, 8.2);
    rafts(c, sx * 9.8, O1, -42, 3); rafts(c, sx * 9.8, O1, 25, 3);
    decoy(c, sx * 8.6, Bh.top, 24, sx * 0.8); decoy(c, sx * 9.7, O1, -50, sx * PI / 2);
  }
  // quarterdeck: helicopter deck over the hangar with its lift, stern
  vlsField(c, 0, -72, 7.2, 7.6, 0.9, [[-1.75, 1.75, -75.4, -68.6]], true);
  flightDeck(c, -124.5, -102);
  c.p.add(MAT.dark(), tr(box(7.4, 0.04, 11.6), 0, c.dy(-109) + 0.07, -109));
  c.p.add(MM.fdeck(), tr(box(7.0, 0.04, 11.2), 0, c.dy(-109) + 0.09, -109));
  edgeRails(c, -125, 92);
  for (const sx of [-1, 1]) { whip(c, sx * 13.6, D, 8, 11, sx * 0.06); whip(c, sx * 13.6, D, -80, 11, sx * 0.06); }
  ladder(c, 9.4, O1, D + 6.6, 26, 0); ladder(c, 7.5, D, O1, -54.3, 0); ladder(c, -7.5, D, O1, -54.3, 0); ladder(c, 8.5, O1, D + 6.8, -52.2, 0);
  wingKit(c, 8.1, D + 13.0, 19.6);
  vents(c, [[4, c.dy(80), 80], [-4, c.dy(80), 80], [9.5, O1, 14], [-9.5, O1, 14], [5, D + 6.8, -50.5], [-5, D + 6.8, -50.5], [6, c.dy(-90), -90], [-6, c.dy(-90), -90]]);
  return finishModern(c, V(0, D + 12.0, 22.0));
}

// =========================================================================================== FREMM
// 142 m x 19.7 m. Smooth stealthy superstructure, one pyramidal integrated mast with the Herakles / EMPAR radar
// on top (rotating), 76 mm Super Rapid forward, Sylver VLS behind it, Exocet amidships, large hangar.
function fremm(c: MC) {
  hullModern(c, { bulwark: 50 });
  groundTackle(c, false);
  const D = c.dy(0), O1 = D + 2.8;
  vlsField(c, 0, 38, 6.8, 7.4, 0.82, [[-1.75, 1.75, 34.6, 41.4]]);
  const A = mh(c, 2, 31, 15, O1, { cf: 3.8, cb: 1.2, lean: 0.13 });
  const Bh = mh(c, 6, 28.2, 13.2, D + 5.6, { cf: 3.2, cb: 1, lean: 0.13, base: O1 - 0.05, doors: false });
  windows(c, Bh, D + 4.7, 1.0);
  const Ch = mh(c, 8, 25.4, 11.4, D + 7.8, { cf: 2.6, cb: 1, lean: 0.13, base: Bh.top - 0.05, doors: false });
  void Ch;
  // pyramidal integrated mast with ESM / IFF panels, Herakles on top
  const T = mh(c, 8.4, 20.2, 9.8, D + 21.5, { cf: 1.6, cb: 1.6, lean: 0.16, base: Ch.top - 0.05, doors: false });
  for (const k of ['fl', 'fr', 'bl', 'br'] as const) arrayFace(c, T, k, D + 13, 1.3, 'sq');
  plat(c, 0, T.top, 14.3, 4.6, 5.2);
  c.p.add(c.camo, tr(cylY(0.9, 1.2, 1.2, 12), 0, T.top + 0.6, 14.3), 0xe8e8e8);
  {
    // Herakles multifunction radar: single planar face with a back fairing, rotating
    const g = new THREE.Group(), p = new Part(0.2);
    p.add(BMAT.fit(), tr(cylY(0.5, 0.6, 1.2, 10), 0, 0.6, 0));
    p.add(MAT.dark(), tr(box(2.6, 2.6, 0.3), 0, 2.2, 0.35).rotateX(-0.25));
    p.add(c.camo, tr(box(2.48, 2.3, 0.9), 0, 2.15, -0.3), 0xe0e0e0); // fairing a little inside the array face (equal widths flickered)
    p.add(MAT.radome(), tr(cylY(0.5, 0.5, 0.6, 10), 0, 3.7, -0.2));
    p.add(BMAT.fit(), tr(cylY(0.04, 0.07, 2.4, 6), 0, 5.2, -0.2)); // whip on the radome
    p.build(g); g.position.set(0, T.top + 1.2, 14.3); c.root.add(g); c.radars.push(g);
  }
  // navigation radars on platforms at the mast's forward corners, standing out from the sloping chamfer faces
  for (const sx of [-1, 1]) { plat(c, sx * 3.6, D + 15.6, 18.6, 2.4, 2.4, 0); navRadar(c, sx * 4.0, D + 15.6, 19.0, 2.4); }
  radome(c, 0, Bh.top, 9.4, 0.8, 0.4);
  // Exocet well amidships, then the funnel block, torpedo recess and hangar
  for (const sx of [-1, 1]) { rhib(c, sx * 7.4, D, -3.8, 6.6); }
  const B1 = mh(c, -15.2, -8, 12.4, O1, { cb: 0.4, cf: 1.2, lean: 0.13 });
  stack(c, 0, B1.top - 0.05, -11.6, 7.4, 6.4, 4.2, { cf: 1.8, cb: 1.0, lean: 0.16, pipes: 2 });
  mh(c, -21, -15.2, 9.4, O1, { lean: 0.1 });
  const B2 = mh(c, -26.2, -21, 12.4, O1, { lean: 0.13 });
  void B2;
  const Hh = mh(c, -41.5, -26, 14.6, D + 5.3, { lean: 0.06, cf: 1.0, rail: true });
  hangarDoors(c, Hh, 1, c.dy(-41.5));
  for (const sx of [-1, 1]) { decoy(c, sx * 5.0, O1, -24, sx * PI / 2); rafts(c, sx * 5.8, Hh.top, -36, 3); whip(c, sx * 6.4, Hh.top, -40.5, 7, sx * 0.08); }
  mast3(c, 0, Hh.top, -38.8, 5);
  flightDeck(c, -70.5, -42);
  edgeRails(c, -70, 50);
  ladder(c, 5.0, D, O1, 31.4, 0); ladder(c, 4.5, D, O1, -8.3, 0); ladder(c, -4.5, D, O1, 1.7, 0); ladder(c, 5.8, Hh.top - 5.3, Hh.top, -41.8, 0);
  wingKit(c, 6.0, D + 5.6, 23.6);
  vents(c, [[2.8, c.dy(54), 54], [-2.8, c.dy(54), 54], [5.6, O1, 4.4], [-5.6, O1, 4.4], [4.6, Hh.top, -39], [-4.6, Hh.top, -39]]);
  return finishModern(c, V(0, D + 4.7, 27.6));
}

const BUILD: Record<string, (c: MC) => ShipModel> = { burke, atago, type055, type45, kirov, fremm };

// Dockyard: original, display-only outline study. The silhouette was blocked out
// from three public photographs. u is the horizontal fraction of the pictured
// shell, aft to bow. No equipment, collision or simulation data is read from it.
function coastSilhouette(c:MC):ShipModel {
  const {p,dp,B,L,camo,def}=c;
  const tico=def.id==='sh_tico', de=def.id==='sh_sachsen';
  hullModern(c,{bulwark:L*(de?.291:.335),knuckle:false,transomDoor:true});
  const Z=(u:number)=>c.root.userData.shell.min+u*c.root.userData.shell.length;
  const dy=c.dy, D=dy(0);
  const dark=MM.grille(), steel=BMAT.fit(), offwhite=MM.white(), orange=MM.orange();
  groundTackle(c);
  edgeRails(c,-L*.485,L*(de?.293:.335));
  const slab=(x:number,y:number,z:number,w:number,h:number,d:number,mat:THREE.Material,near=false,col?:number)=>{
    (near?dp:p).add(mat,tr(box(w,h,d),x,y,z),col);
  };
  // Outlines intentionally stay generic: opaque blocks, bridge glass, access
  // walkways, funnel silhouettes and relief, not equipment reconstructions.
  const house=(a:number,b:number,k:number,top:number,base?:number,lean=.04,clip=.09,rail=false,doors=true)=>{
    const w=B*k, d=Z(b)-Z(a), bh=base??Math.min(dy(Z(a)),dy(Z(b)))-.36;
    const margin=Math.max(.06,Math.min((d-2*(top-bh)*Math.max(0,lean))*.33,(w-2*(top-bh)*Math.max(0,lean))*.33));
    return mh(c,Z(a),Z(b),w,top,{base,cf:Math.min(margin,w*clip),cb:Math.min(margin,w*clip*.67),lean,rail,doors});
  };
  const rim=(h:HR,thick=.23,n=.24)=>{
    const dep=h.top-h.base,shrink=h.lean*dep;
    const w=h.w-2*shrink+2*n,d=h.z1-h.z0-2*shrink+2*n;
    p.add(camo,tr(block(w,d,thick,h.cf,h.cb,.012),h.x,h.top-.038,(h.z0+h.z1)/2),0xc9d7df);
    dp.add(steel,tr(block(w-.04,d-.04,.074,h.cf,h.cb,.015),h.x,h.top-.109,(h.z0+h.z1)/2));
  };
  const ports=(h:HR,y:number,z:number,n:number,gap:number,w=.70,ph=.57)=>{
    for(const sx of [-1,1]){
      const x=sx*(h.w/2-h.lean*(y-h.base)+.022);
      for(let j=0;j<n;j++){
        const pos=z+(j-(n-1)/2)*gap;
        dp.add(steel,box(.066,ph+.22,w+.22).rotateZ(sx*Math.atan(h.lean)).translate(x,y,pos));
        dp.add(MAT.lens(),box(.077,ph,w).rotateZ(sx*Math.atan(h.lean)).translate(x+sx*.038,y,pos));
      }
    }
  };
  const shutter=(h:HR,u:number,mid:number,w:number,ht:number,n=7)=>{
    for(const s of [-1,1]){
      const z=Z(u),x=s*(h.w/2-h.lean*(mid-h.base)+.036);
      const theta=s*Math.atan(h.lean);
      p.add(steel,box(.085,ht+.23,w+.22).rotateZ(theta).translate(x,mid,z));
      p.add(dark,box(.077,ht,w).rotateZ(theta).translate(x+s*.05,mid,z));
      dp.add(dockTrimMetal,louvre(wallFace(s,x+s*.091,mid,z,h.lean),w,ht,n-1));
    }
  };
  const drum=(x:number,u:number,y:number,r:number)=>{
    p.add(steel,cylY(.61*r,.67*r,.46*r,8).translate(x,y+.23*r,Z(u)));
    p.add(offwhite,sphere(r,10,7).scale(1,1.04,1).translate(x,y+1.23*r,Z(u)));
    dp.add(steel,cylY(r*1.01,r*1.01,r*.065,12,true).translate(x,y+1.31*r,Z(u)));
  };
  const uptake=(u:number,w:number,d:number,base:number,cap:number,k:number)=>{
    const z=Z(u),h=cap-base-.82, face=w/2-k*h;
    p.add(camo,block(w,d,h,1.0,.77,k).translate(0,base,z),0xdbdfe2);
    const capD=d-2*k*h,capW=w-2*k*h;
    p.add(dark,block(capW+.28,capD+.20,1.01,.58,.48,-.033).translate(0,cap-.99,z));
    dp.add(steel,block(capW+.48,capD+.46,.12,.62,.53,0).translate(0,cap-.94,z));
    for(const s of [-1,1]){
      const side={x:0,z0:z-d/2,z1:z+d/2,w,base,top:base+h,cf:1,cb:.77,lean:k};
      if(s<0)shutter(side,u,base+h*.41,Math.max(1.1,capD*.49),Math.min(2.23,h*.48));
      p.add(dark,cylY(.98,1.09,.95,9).scale(1,1,1.7).translate(s*face*.51,cap+.26,z));
      dp.add(steel,cylY(1.03,1.03,.093,9).scale(1,1,1.7).translate(s*face*.51,cap+.705,z));
    }
  };
  // Light, open side trusses. These replace the old monolithic crossed sticks.
  const truss=(u:number,base:number,top:number,depth:number,lean=0)=>{
    const z=Z(u),h=top-base;
    const pt=(sx:number,sz:number,t:number)=>V(sx*(1.45*(1-t)+.20),base+h*t,z+lean*t+sz*(depth*(1-t)+.22));
    for(const a of [-1,1])for(const b of [-1,1]){
      rod(p,camo,pt(a,b,0),pt(a,b,1),.155);
      for(let i=0;i<6;i++){
        const v=i/6,w=(i+1)/6;
        rod(dp,steel,pt(a,b,v),pt(-a,b,w),.064);
        rod(dp,steel,pt(a,b,v),pt(a,-b,w),.054);
        if(i>0&&b===1)rod(dp,steel,pt(a,b,v),pt(a,-b,v),.058);
      }
    }
    for(const i of [.65,.85,1]){
      const y=base+h*i,w=i===1?2.16:i>.76?6.55:9.15;
      slab(0,y,z+i*lean,w,.255,1.81,camo);
      for(const s of [-1,1])rod(dp,steel,V(s*w*.48,y-.07,z+i*lean),V(s*.67,y-1.53,z+i*lean),.084);
    }
    p.add(camo,cylY(.105,.22,4.75,7).translate(0,top+2.34,z+lean));
    dp.add(offwhite,cylY(.18,.18,.63,7).translate(0,top+4.65,z+lean));
    for(let i=0;i<3;i++)slab(0,top+1.2+i*1.1,z+lean,.98+.26*i,.087,.15,steel,true);
  };
  const terrace=(u:number,y:number,w:number,d:number,brace=true)=>{
    const z=Z(u);
    p.add(camo,block(w,d,.26,.46,.46,0).translate(0,y-.23,z),0xd0d6dc);
    for(const a of [-1,1]){
      for(const b of [-1,1]){
        const x=a*(w*.5-.22),t=z+b*(d*.5-.24);
        if(brace)rod(dp,steel,V(x,y-.25,t),V(a*w*.13,y-1.83,z),.086);
        slab(x,y+.37,t,.059,.8,.059,steel,true);
      }
      for(const ht of [.38,.76])slab(0,y+ht,z+a*(d*.5-.22),w-.4,.051,.056,steel,true);
    }
  };
  // Stern hangar, shutter seams, rescue rings, stairs, deck lights and roof
  // vents give a physical scale in the chase view as well as the hangar.
  const aft=de?.166:tico?.318:.135, front=de?.334:tico?.432:.348;
  const height=de?10.40:tico?14.04:11.59;
  const hangar=house(aft,front,de?.839:tico?.735:.873,height,undefined,tico?.036:.069,.052,true);
  const hangarFloor=dy(Z(aft));
  hangarDoors(c,hangar,de?2:tico?1:2,hangarFloor);
  rim(hangar,.18,.085);
  const deckA=tico?.142:.014;
  const landing=flightDeck(c,Z(deckA),Z(tico?aft:de?.154:.123)-.35,.62);
  for(const s of [-1,1]){
    const wing=hangar.w*.5-(height-hangar.base)*hangar.lean;
    if(!de&&!tico){
      const x=(hangar.w*.5-.18)*s;
      for(const u of [.181,.221,.259]){
        slab(x,8.16,Z(u),.172,1.41,3.91,dark);
        for(let j=-1;j<=1;j++)slab(x+s*.102,8.19,Z(u)+j*1.29,.116,1.48,.135,camo,true);
        slab(x+s*.193,8.88,Z(u),.645,.18,4.24,camo,true,0xd6e0e4);
      }
    }
    rafts(c,s*(wing-1.0),height+.19,Z(aft+.028),3,1.20);
    const gy=(height+hangarFloor)*.5,z=Z(aft+.046);
    const ring = new THREE.TorusGeometry(.422,.093,5,14).rotateY(PI/2);
    const xx=s*(hangar.w*.5-(gy-hangar.base)*hangar.lean+.136);
    dp.add(orange,ring.translate(xx,gy,z));
    for(const k of [-1,1])slab(xx+s*.073,gy+k*.43,z,.13,.12,.22,offwhite,true);
    const ladderZ=Z(aft+.013),ledge=height-hangarFloor+.12;
    for(const k of [-1,1])rod(dp,steel,V(s*(hangar.w/2+.10),hangarFloor,ladderZ+k*.32),
        V(s*(wing+.10),height+.52,ladderZ+k*.32),.039);
    for(let j=.28;j<ledge+.39;j+=.36)slab(s*(hangar.w/2-hangar.lean*j+.116),hangarFloor+j,ladderZ,.085,.05,.635,steel,true);
    for(const u of [aft+.022,aft+.038]){
      slab(s*B*.168,height+.27,Z(u),1.55,.44,1.68,camo,true);
      for(let j=-2;j<=2;j++)slab(s*B*.168,height+.50,Z(u)+.27*j,1.24,.052,.145,dark,true);
    }
    for(let j=0;j<8;j++){
      const pos=Z(deckA+(aft-deckA)*(.06+.116*j));
      slab(s*(c.hb(pos,dy(pos))-.84),landing+.133,pos,.16,.16,.30,MAT.glow(),true);
    }
  }
  // shutter already emits port AND starboard. Keep clear of the three
  // lower windows; never place a second grille in the same depth plane.
  if(!tico)shutter(hangar,de?.253:.281,9.86,.91,1.25,5);
  let br:HR;
  if(tico){
    // Long, low aft step, forward face well back from the bow and a taller
    // open after crown. Preserve a visible gap between upper blocks.
    house(.308,.692,.865,8.08,undefined,.018,.055,false);
    const belt=house(.379,.686,.802,11.96,8.01,.025,.06,true);
    const upper=house(.507,.686,.756,14.94,11.90,.017,.047,true);
    const frontHouse=house(.626,.692,.732,18.38,8.04,.026,.088,false,false);
    br=house(.626,.683,.788,20.18,18.34,.042,.108,true,false);
    windows(c,br,br.top-.86,.93);rim(br,.20,.28);
    // Leave the middle gallery (.511–.591) and its roof uninterrupted.
    // Move the ports above the upper gallery instead of through its lintel.
    ports(upper,14.23,Z(.568),8,1.61,.68,.58);
    shutter(belt,.630,9.98,7.8,1.81,6);
    shutter(belt,.482,10.02,5.63,1.85,6);
    ports(frontHouse,15.83,Z(.674),2,1.03,.51,.45);
    // Faceted mantles trim the broad plain faces.
    for(const s of [-1,1]){
      const wall=frontHouse.w/2-(16.22-frontHouse.base)*frontHouse.lean;
      p.add(camo,new THREE.CylinderGeometry(2.02,2.02,.17,8).rotateZ(PI/2).rotateX(PI/8).translate(s*(wall+.048),16.22,Z(.658)),0xd3d4d3);
      slab(s*B*.375,14.76,Z(.586),.88,.24,Z(.628)-Z(.535),camo,true,0xe2e5e7);

      drum(s*B*.196,.635,20.58,1.12);
      rhib(c,s*(B*.422),D+.10,Z(.454),6.2,true);
      whip(c,s*B*.243,14.20,Z(.365),4.9,s*.130);
    }
    ports(hangar,11.92,Z(.342),3,1.34);
    const a=house(.330,.410,.648,17.4,14.02,.048,.064,true,false);
    windows(c,a,16.15,.68,false);rim(a,.16,.10);
    uptake(.387,.42*B,6.5,17.32,21.43,.084);
    uptake(.567,.43*B,7.0,14.88,22.27,.071);
    house(.438,.502,.56,13.04,11.83,.027,.12,false,false);
    truss(.460,12.98,36.40,2.31,2.53);
    truss(.601,14.93,30.66,1.45,.29);
    // Bridge shadows, the long break under the side galleries, and an
    // open shelter beneath the after house. All painted glass is inset.
    const bridgeCrown=house(.624,.655,.332,21.87,20.15,.043,.155,false,false);
    const quay=house(.288,.356,.762,8.92,undefined,.059,.072,false,false);
    rim(quay,.16,.16);
    const cloud=house(.512,.541,.431,16.05,14.87,.19,.1,false,false);
    rim(cloud,.14,.12);
    const panes=new Brushwork();
    for(const s of [-1,1]){
      const x=B*.435*s;
      for(const [u0,u1,y,w] of [[.293,.322,7.22,1.75],[.359,.45,7.22,1.75],[.511,.591,9.16,1.69],[.538,.653,12.85,1.49]]){
        const z0=Z(u0),z1=Z(u1),z=(z0+z1)*.5;
        const v=y<8?x:y<10?s*(belt.w*.5+.036):s*(upper.w*.5+.035);
        slab(v,y,z,.113,w,z1-z0,dark,u0===.293);
        // Inset glazing behind the stanchions, below the overhang.
        // Reserve the bottom of each bay for a darker inner sill.
        const at=(t:number,h:number,r:number)=>V(v+r*s,y+h*w,z-s*t);
        slab(v+.39*s,y+w*.53,z,1.47,.163,z1-z0+.23,camo,u0===.293,0xe2e4e8);
        slab(v+.32*s,y-w*.5,z,1.25,.113,z1-z0+.12,camo,true,0xb5bec3);
        const n=Math.ceil((z1-z0)/2.2);
        for(let i=0;i<=n;i++){
          const at=z0+i/n*(z1-z0);
          slab(v+.152*s,y,at,.201,w+.13,.117,camo,true);
          if(i%2===0)rod(dp,steel,V(v+.16*s,y-.4,at),V(v+s*.87,y+w*.46,at),.068);
        }
        const pitch=(z1-z0)/n;
        for(let i=0;i<n;i++){
          const a=(i-n*.5)*pitch+.053,b=a+pitch-.106;
          panes.quad(at(a,-.32,.092),at(b,-.32,.092),at(b,.39,.092),at(a,.39,.092),0x4a6876,0x112837);
          panes.quad(at(a,.036,.101),at(b,.13,.101),at(b,.19,.101),at(a,.115,.101),0x455e6d,0x344b58);
          panes.quad(at(a,-.36,.155),at(b,-.36,.155),at(b,-.31,.119),at(a,-.31,.119),0x445466,0x8196a4);
        }
      }
      const z0=Z(.638);
      slab(s*B*.377,17.81,z0,.076,.31,4.49,steel,true);
      for(let j=-1;j<=1;j++)slab(s*B*.379,17.81,z0+j*1.18,.129,.39,.124,offwhite,true);
      // Narrow fore and aft catwalks with visible open undersides.
      for(const [u,y,w] of [[.411,16.94,5.2],[.609,18.15,4.8],[.351,17.23,5.6]]){
        const z=Z(u),v=s*B*.345;
        slab(v,y,z,1.24,.14,w,camo,false,0xdcdeda);
        for(const k of [-1,0,1])slab(v+s*.52,y+.42,z+k*w*.48,.08,.88,.087,steel,true);
        slab(v+s*.52,y+.84,z,.088,.079,w,steel,true);
      }
      // Cropped, asymmetric signal terraces make both masts legible in profile.
      for(const [u,ht,w,pitch] of [[.439,24.67,8.58,.462],[.614,28.11,3.86,.601],[.477,34.39,3.95,.469]]){
        const z=Z(u),x=s*(ht>31?1.22:1.91);
        slab(0,ht,z,Math.abs(x)*2+.1,.25,w,camo);
        slab(x,ht+.76,z,.086,.07,w,steel,true);
        for(const q of [-1,0,1])slab(x,ht+.38,z+q*w*.46,.063,.74,.07,steel,true);
        rod(p,steel,V(x*.29,ht-3.82,Z(pitch)),V(x*.83,ht-.075,z+(u<.5?-.41:.41)*w),.117);
      }
    }
    dp.add(dockTrimMetal,panes.geometry());
    // Small stepped quarterdeck and a scalloped parapet rather than a
    // conspicuous isolated column on the stern.
    const step=house(.104,.150,.64,6.34,3.74,.038,.16,false,false);
    rim(step,.17,.05);
    for(const s of [-1,1]){
      const v=s*B*.28;
      slab(v,5.35,Z(.11),.34,.29,3.07,dark,true);
      for(const x of [0,1,2])slab(v+s*.39,4.46+.41*x,Z(.092+.003*x),1.99,.17,.68,camo,true);
    }
    rim(bridgeCrown,.16,.11);drum(0,.348,17.66,1.48);
    for(const u of [.345,.52,.587])for(const s of [-1,1])
      slab(s*B*.287,13.44,Z(u),.25,1.07,.89,steel,true);
  }else if(de){
    // Angular forward crown; the broad cap above the after house stays
    // separate in profile. Only opaque decorative masses are modelled.
    const waist=house(.376,.641,.954,10.77,undefined,.064,.055);
    for(const side of [-1,1]){
      const wx=side*(hangar.w*.5-.154);
      slab(wx,8.23,Z(.211),.182,2.14,6.71,dark);
      for(const j of [-2,-1,0,1,2])slab(wx+.126*side,8.23,Z(.211)+j*1.47,.195,2.19,.114,camo,true);
      slab(wx+.213*side,9.31,Z(.211),.79,.167,7.07,camo,true);
      slab(wx+.175*side,7.21,Z(.211),.847,.134,7.17,camo,true);
    }
    const lower=house(.564,.752,.84,11.80,undefined,.098,.09);
    br=house(.558,.680,.802,14.34,11.75,.001,.111,true,false);
    windows(c,br,13.37,1.04);rim(br,.20,.23);
    ports(lower,10.21,Z(.693),3,1.02,.65,.69);
    house(.518,.608,.625,12.04,10.59,.14,.16,false,false);
    house(.522,.608,.627,22.41,11.71,.19,.18,false,false);
    const z=Z(.569);
    const ring=(y:number,w:number,d:number)=>({y,p:octPts(0,z,w/2,d/2,w*.159,w*.159)});
    p.add(camo,solid([ring(21.76,6.88,6.67),ring(23.66,9.67,8.85),ring(29.49,6.04,5.96)]),0xe2e7ed);
    p.add(steel,block(6.52,6.34,.35,.82,.82,.035).translate(0,29.47,z));
    for(const s of [-1,1]){
      const q=box(.16,3.66,3.73).rotateZ(s*.291).translate(s*3.793,26.52,z+.30);
      p.add(camo,q,0xb6c0c8);
      dp.add(BMAT.boat(),cylX(1.12,.18,12).rotateZ(s*.291).translate(s*3.892,26.58,z+.30));
      // Long, shadowed boat recesses and an exposed stern service gallery.
      const x=s*(waist.w*.5-.06);
      slab(x,8.62,Z(.464),.28,2.14,15.37,dark);
      for(const u of [.428,.5])slab(x+s*.156,8.66,Z(u),.15,2.37,.19,camo,true,0xe0e1e2);
      slab(x+s*.131,7.84,Z(.464),.24,.32,13.72,steel,true);
      slab(x+s*.184,8.60,Z(.460),.107,.50,6.70,BMAT.fit(),true);
      drum(s*B*.235,.604,14.54,.91);
      slab(s*B*.417,10.56,Z(.356),.22,.19,7.53,steel,true);
      rhib(c,s*B*.331,D+.20,Z(.356),5.78,false);
    }
    terrace(.569,29.86,6.6,6.3,false);
    p.add(camo,cylY(.159,.39,5.53,8).translate(0,32.53,z));
    dp.add(offwhite,cylY(.28,.28,1.26,8).translate(0,35.09,z));
    terrace(.569,31.51,4.15,1.37);
    for(const s of [-1,1])drum(s*1.89,.572,29.95,.64);
    uptake(.412,.46*B,9.68,10.55,16.95,.091);
    house(.437,.464,.166,20.78,10.73,.053,.105,false,false);
    p.add(steel,cylY(.072,.125,9.8,6).translate(0,24.42,Z(.45)));
    terrace(.450,23.29,4.95,1.78);
    house(.272,.328,.384,18.65,10.35,.154,.148,false,false);
    terrace(.301,18.87,6.77,5.91,false);
    p.add(dark,block(7.5,4.6,2.82,.32,.32,-.043).rotateX(-.17).translate(0,18.89,Z(.300)));
    shutter(hangar,.288,8.81,3.68,1.42,5);
  }else{
    const waist=house(.456,.696,.942,13.88,undefined,.145,.130);
    const tower=house(.568,.701,.813,19.38,13.84,.194,.123,false,false);
    br=house(.585,.690,.734,21.01,19.31,.022,.115,true,false);
    windows(c,br,20.19,1.02);rim(br,.21,.37);
    house(.577,.615,.414,23.35,21.01,.128,.147,false,false);
    const crownZ=Z(.603),k=Z(.586)-crownZ;
    // A broad base leads to thin platforms and a short stub at the top,
    // instead of a wedge that stayed as thick all the way up.
    const level=(y:number,w:number,d:number,f:number)=>({y,p:octPts(0,crownZ+f*k,w/2,d/2,w*.18,w*.18)});
    p.add(camo,solid([level(22.61,4.9,6.5,0),level(35.09,2.72,3.98,.49),level(43.20,1.57,1.86,.88)]),0xdedfe0);
    // A few sharply shaded open decks break the tall, previously
    // featureless shaft into a stepped mast, as seen in broadside.
    for(const [u,ht,w]of [[.606,25.1,6.6],[.593,32.26,6.65],[.585,38.06,6.09]]){
      const z=Z(u);
      slab(0,ht,z,w,.246,w*.89,camo);
      for(const sx of [-1,1]){
        rod(p,steel,V(sx*.613,ht-2.41,z),V(sx*w*.46,ht-.061,z+w*.377),.093);
        rod(p,steel,V(sx*.59,ht-2.41,z),V(sx*w*.46,ht-.061,z-w*.377),.093);
        for(const j of [-1,0,1])slab(sx*w*.47,ht+.34,z+j*w*.421,.091,.78,.098,steel,true);
        slab(sx*w*.47,ht+.72,z,.092,.086,w*.853,steel,true);
      }
    }
    terrace(.600,28.55,8.69,5.45);terrace(.594,34.99,10.61,8.87);terrace(.590,40.06,8.11,5.57);terrace(.586,43.24,4.21,4.90);
    p.add(steel,cylY(.112,.243,8.27,7).translate(0,47.28,Z(.586)));
    for(let i=0;i<3;i++)slab(0,45.04+i*1.91,Z(.586),2.78-i*.38,.13,.23,camo,true);
    dp.add(offwhite,sphere(.26,7,5).translate(0,51.49,Z(.586)));
    for(const sx of [-1,1]){
      const x=(tower.w/2-tower.lean*(16.52-tower.base)+.043)*sx;
      p.add(camo,cylX(2.65,.153,8).rotateX(PI/8).rotateZ(sx*.192).translate(x,16.52,Z(.636)),0xf2eddf);
      // Wing seats and recessed service doors.
      slab(sx*B*.386,17.62,Z(.588),2.09,.33,3.66,camo);
      slab(sx*B*.401,18.09,Z(.581),1.62,.72,2.91,steel,true);
      const u=Z(.494);
      dp.add(steel,box(.097,4.69,8.94).rotateZ(sx*.142).translate(sx*(waist.w/2-.386),10.83,u));
      dp.add(camo,box(.119,4.42,8.63).rotateZ(sx*.142).translate(sx*(waist.w/2-.329),10.83,u),0xc5c4b9);
      drum(sx*B*.244,.664,21.20,1.24);
      drum(sx*B*.286,.619,21.22,.78);
      whip(c,sx*B*.296,13.93,Z(sx<0?.471:.510),18.4,-sx*.07);
    }
    const a=house(.313,.454,.831,14.33,undefined,.15,.09);
    house(.344,.407,.692,17.93,14.30,.132,.08,false,false);
    uptake(.422,.544*B,11.69,14.10,22.35,.15);
    uptake(.527,.511*B,12.01,13.78,22.41,.15);
    shutter(waist,.537,11.34,2.07,2.11,8);
    shutter(a,.360,10.45,2.32,2.35,8);
    ports(a,12.04,Z(.388),4,1.18,.64,.46);
  }
  // Decorative service fittings. The rigging is a pair of crossed ribbons:
  // a thin cable remains legible from several angles without a tubular mesh.
  const lineData:number[]=[];
  const rope=(a:THREE.Vector3,b:THREE.Vector3,sag=.58,w=.034)=>{
    const v=b.clone().sub(a).normalize();
    const r=v.clone().cross(new THREE.Vector3(1,0,0));
    if(r.lengthSq()<.01)r.set(0,0,1);
    r.setLength(w);
    const t=v.clone().cross(r).setLength(w);
    const steps=sag===0?1:7;
    let prev=a;
    for(let j=1;j<=steps;j++){
      const k=j/steps,q=a.clone().lerp(b,k);q.y-=sag*4*k*(1-k);
      for(const u of [r,t]){
        const l=prev.clone().sub(u),m=prev.clone().add(u),n=q.clone().add(u),o=q.clone().sub(u);
        for(const pt of [l,m,n,l,n,o,n,m,l,o,n,l])lineData.push(pt.x,pt.y,pt.z);
      }
      prev=q;
    }
  };
  const bridgeDeck=(u:number,w:number,len:number,y:number)=>{
    const z=Z(u);
    slab(0,y-.11,z,w,.21,len,steel,true);
    for(const s of [-1,1]){
      for(const k of [-1,1])rope(V(k*(w*.5-.18),y+.82,z+len*.48*s),V(k*(w*.5-.18),y+.82,z-len*.48*s),0);
      for(const k of [-1,0,1])slab(s*(w*.5-.18),y+.39,z+k*len*.48,.075,.80,.075,camo,true);
      for(const h of [.39,.82])slab(0,y+h,z+len*.48*s,w-.31,.064,.071,steel,true);
      slab(s*.63*w*.5,y+.28,z,.82,.62,.96,camo,true,0xe6e0d8);
      slab(s*.63*w*.5,y+.56,z,.91,.091,.99,steel,true);
    }
  };
  const roundedCab=(u:number,y:number,scale:number)=>{
    const z=Z(u);
    dp.add(steel,cylY(.52*scale,.68*scale,1.3*scale,9).translate(0,y+.65*scale,z));
    dp.add(camo,sphere(.59*scale,9,5).scale(1,.57,1).translate(0,y+1.31*scale,z));
    slab(0,y+1.1*scale,z,.95*scale,.14*scale,1.41*scale,dark,true);
  };
  // Paired boat-deck rails, vents, stern bollards, access hatches.
  for(const s of [-1,1]){
    const u=tico?.035:de?.11:.078;
    const x=s*(B*.245),y=tico?dy(Z(u)):landing;
    const z=Z(u);
    for(let i=-1;i<=1;i+=2){
      const v=Z(.042)+.61*i;
      const roof=tico?dy(v):landing;
      dp.add(steel,cylY(.196,.241,.54,8).translate(x,roof+.27,v));
      dp.add(MAT.gunmetal(),cylY(.28,.28,.125,8).translate(x,roof+.53,v));
    }
    if(tico){
      const v=Z(.086),a=dy(v)+.35;
      slab(0,a,v,.54*B,.74,4.0,camo,true,0xf4f1ef);
      slab(s*.16*B,a+.45,v,2.6,.24,2.72,steel,true);
      for(let i=0;i<4;i++)slab(s*.16*B,a+.60,v+(i-1.5)*.49,2.47,.06,.34,camo,true);
    }
    // Sheltered stair winds into the hangar's forward service passage.
    const v=Z(de?.329:tico?.328:.302),a=dy(v);
    const edge=s*(B*.431);
    for(let j=0;j<11;j++)slab(edge,a+.20+j*.256,v+.28*j,1.14,.095,.34,steel,true);
    for(const dx of [-.53,.53])rope(V(edge+dx,a+1.04,v),V(edge+dx,a+3.69,v+2.8),0,.051);
    slab(edge,a+2.69,v+3.45,1.14,.23,1.49,camo,true);
    for(const k of [0,5,10])slab(edge+s*.53,a+.62+k*.256,v+.28*k,.071,.92,.07,steel,true);
    const pillarAt=Z(de?.384:tico?.462:.455);
    slab(s*B*.312,dy(pillarAt)+.48,pillarAt,1.8,.91,1.63,camo,true,0xababac);
    slab(s*B*.312,dy(pillarAt)+.98,pillarAt,1.97,.13,1.72,steel,true);
  }
  if(tico){
    // Light upper platforms give the lattice its stepped side silhouette.
    bridgeDeck(.445,6.96,8.29,25.47);
    bridgeDeck(.468,7.13,3.44,30.98);
    bridgeDeck(.608,6.85,4.26,27.82);
    roundedCab(.425,25.52,1.63); roundedCab(.618,27.98,1.33);
    slab(0,22.45,Z(.624),2.59,2.21,3.53,camo);drum(0,.621,23.37,1.52);
    slab(0,31.86,Z(.478),1.27,1.22,2.02,camo);drum(0,.482,32.36,.86);
    for(const s of [-1,1]){
      rod(dp,steel,V(s*1.08,19.51,Z(.458)),V(s*3.0,25.44,Z(.426)),.107);
      rod(dp,steel,V(s*1.11,23.95,Z(.465)),V(s*2.76,25.44,Z(.438)),.076);
      rope(V(s*1.24,35.85,Z(.475)),V(s*1.6,30.29,Z(.603)),.93);
      rope(V(s*3.02,25.41,Z(.425)),V(s*B*.216,17.64,Z(.362)),.52);
      rope(V(s*2.22,27.68,Z(.602)),V(s*B*.305,20.56,Z(.677)),.44);
      for(const u of [.550,.572])whip(c,s*B*.134,22.84,Z(u),5.31,s*.07);
      const x=s*B*.422, z=Z(.47);
      slab(x,9.87,z,1.09,.22,15.49,steel,true);
      for(let j=0;j<9;j++)slab(x+s*.46,10.34,z+(j-4)*1.84,.072,.98,.073,steel,true);
      for(const y of [10.24,10.78])slab(x+s*.46,y,z,.075,.067,14.88,camo,true);
      rafts(c,s*B*.277,15.14,Z(.506),4,1.16);
      for(const u of [.329,.397,.553,.628])slab(s*B*.393,12.33,Z(u),.37,.51,.69,camo,true);
      dp.add(orange,new THREE.TorusGeometry(.42,.098,5,12).rotateY(PI/2).translate(x+s*.52,10.38,z-3.22));
    }
    // Section plate on the stepped aft deck, and twin vent hoods.
    house(.278,.329,.588,7.92,undefined,.098,.09,true,false);
    for(const s of [-1,1]){
      slab(s*B*.145,8.40,Z(.296),2.42,1.23,3.46,camo,true);
      slab(s*B*.145,9.06,Z(.296),2.63,.19,3.71,steel,true);
      for(const k of [-1,0,1])slab(s*B*.145,8.39+k*.21,Z(.284),1.94,.098,.15,dark,true);
    }
  }else if(de){
    bridgeDeck(.598,5.15,4.63,17.98);
    bridgeDeck(.456,4.54,3.06,21.13);
    roundedCab(.377,10.81,1.04);
    for(const s of [-1,1]){
      rope(V(s*2.2,23.46,Z(.565)),V(s*1.29,21.26,Z(.443)),.36);
      rope(V(s*1.4,21.02,Z(.45)),V(s*B*.245,10.77,Z(.338)),.61);
      rope(V(s*1.52,20.95,Z(.445)),V(s*B*.256,10.76,Z(.217)),.92);
      whip(c,s*B*.273,10.57,Z(.201),5.48,s*.14);
      rafts(c,s*B*.267,10.53,Z(.233),3,1.18);
      for(let j=0;j<4;j++)slab(s*B*.303,11.53,Z(.505)+j*.85,.79,1.79,.61,camo,true);
      const z=Z(.242);
      slab(s*B*.331,10.93,z,2.07,.88,1.38,camo,false);
      drum(s*B*.331,.244,11.38,.74);
    }
  }else{
    bridgeDeck(.614,7.91,5.42,23.57);
    bridgeDeck(.604,10.57,7.57,29.73);
    roundedCab(.628,29.84,1.28);roundedCab(.566,35.18,1.17);
    for(const s of [-1,1]){
      const o=V(s*4.11,29.95,Z(.603));
      rope(o,V(s*B*.260,21.42,Z(.672)),.28);
      rope(V(s*4.24,35.04,Z(.593)),V(s*B*.234,21.27,Z(.634)),.29);
      rope(V(s*2.17,42.99,Z(.586)),V(s*B*.199,14.06,Z(.535)),.49);
      const edge=s*B*.296;
      slab(edge,10.7,Z(.45),2.61,.34,4.26,camo,true);
      for(const k of [-1,0,1])slab(edge,11.51,Z(.45)+k*1.33,.119,1.27,.124,steel,true);
      for(let k=0;k<3;k++)slab(edge+s*.73,11.02+k*.28,Z(.45),.098,.062,3.84,steel,true);
      rafts(c,s*B*.286,14.44,Z(.368),4,1.26);
      slab(s*B*.363,11.42,Z(.201),.53,.38,9.85,steel,true);
      for(const u of [.172,.208,.221,.237]){
        const y=11.34;
        slab(s*B*.366,y+.85,Z(u),.134,1.44,.16,steel,true);
      }
      slab(s*1.87,23.41,Z(.627),2.11,1.26,3.66,camo);drum(s*1.87,.633,24.01,1.12);
    }
  }
  if(lineData.length){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(lineData,3));
    g.computeVertexNormals();dp.add(MAT.gunmetal(),g);
  }
  return finishModern(c,V(0,br.top-.86,br.z1-.42));
}

/**
 * More exterior studies, independent of the original vehicle definitions.
 * The Chinese photograph is taken from above and from an angle. Correct the
 * overall lateral silhouette, not a pixel-for-pixel tracing of its perspective.
 * The French photograph shows a narrow pole, NOT a second broad deck house.
 */
function coastalGallery(c:MC):ShipModel {
  const fr=c.def.id==='fremm';
  const {B,L,p,dp,camo}=c;
  hullModern(c,{bulwark:L*(fr?.332:.348),knuckle:!fr,transomDoor:true});
  groundTackle(c,!fr);
  edgeRails(c,-L*.473,L*(fr?.325:.338));
  const z=(u:number)=>c.root.userData.shell.min+u*c.root.userData.shell.length;
  // The gallery shells bypass the legacy builders. Restore the visible plating
  // here, keeping deck art independent of ammo counts and simulation mounts.
  if (fr) vlsField(c, 0, 38, 4.06, 4.06, .9);  // four by four
  else vlsField(c, 0, 51.6, 7.68, 7.68, .9);  // eight by eight
  const steel=BMAT.fit(), dark=MM.grille(),white=MM.white();
  const wall=(a:number,b:number,w:number,y:number,base?:number,slope=.085,ch=.07,rail=false)=>{
    const width=w*B, d=z(b)-z(a);
    const clip=Math.min(ch*width,d*.22);
    return mh(c,z(a),z(b),width,y,{base,cf:clip,cb:clip*.7,lean:slope,doors:false,rail});
  };
  const panel=(h:HR,u:number,cy:number,w:number,ht:number,kind:'vent'|'window'|'service')=>{
    const k=Math.atan(h.lean);
    for(const side of [-1,1]){
      const add=(offset:number,v:number,dy:number,sz:number,sy:number,mat:THREE.Material,near=true,col?:number)=>{
        const x=side*(h.w*.5-(cy+dy-h.base)*h.lean+offset);
        (near?dp:p).add(mat,box(.072,sy,sz).rotateZ(side*k).translate(x,cy+dy,z(u)+v),col);
      };
      const glass=kind==='window',grille=kind==='vent';
      add(.018,0,0,w+.26,ht+.23,steel);
      add(.061,0,0,w,ht,glass?MAT.lens():dark,w<1.8);
      if(glass){
        const count=Math.round(w/1.23);
        for(let i=1;i<count;i++)add(.103,w*(i/count-.5),0,.098,ht+.09,camo,true,0xe6eaeb);
      }else if(grille){
        const x=side*(h.w*.5-(cy-h.base)*h.lean+.100);
        dp.add(dockTrimMetal,louvre(wallFace(side,x,cy,z(u),h.lean),w,ht,6));
      }else{
        add(.108,0,.06,w-.165,ht-.23,camo,true,0x717b81);
        add(.146,0,-.31*ht,w-.24,.18,steel);
        for(const t of [-.44,.44])add(.165,w*t,.02,.088,ht-.06,camo,true,0xd6dada);
      }
    }
  };
  const fascia=(h:HR,w=.28)=>{
    const e=(h.top-h.base)*h.lean;
    const cap=(offset:number,ht:number,distance:number,mat:THREE.Material,near=false,col?:number)=>{
      const body=block(h.w-2*e+distance,h.z1-h.z0-2*e+distance,ht,h.cf,h.cb,.01);
      (near?dp:p).add(mat,body.translate(0,h.top+offset,(h.z1+h.z0)*.5),col);
    };
    cap(-.215,.14,w,steel,true);cap(-.076,.15,w+.09,camo,false,0xe3e6e8);
  };
  const line=(x0:number,y0:number,t0:number,x1:number,y1:number,t1:number,rad=.032)=>{
    rod(dp,steel,V(x0,y0,z(t0)),V(x1,y1,z(t1)),rad);
  };
  const trail=fr?.162:.129,hangar=wall(trail,fr?.379:.303,fr?.888:.886,fr?14.52:12.21,undefined,fr?.114:.087,.06,false);
  const floor=c.dy(z(trail));
  if(fr) hangarDoors(c,hangar,1,floor);
  else sternRollerFinish(p,dp,hangar,floor,camo);
  const aft=flightDeck(c,z(.012),z(trail)-.42,.57);
  fascia(hangar,.15);
  const central=fr?
    wall(.276,.658,.93,14.71,undefined,.127,.05):
    wall(.334,.617,.935,12.69,undefined,.098,.05);
  const bridge=fr?
    wall(.594,.694,.852,16.57,undefined,.166,.13):
    wall(.551,.677,.82,19.85,undefined,.228,.139);
  const glassY=bridge.top-1.34;
  windows(c,bridge,glassY,1.17);fascia(bridge,.51);
  panel(bridge,fr?.634:.603,glassY,fr?6.9:8.53,1.16,'window');
  for(const side of [-1,1]){
    const sx=side*(hangar.w*.5-(hangar.top-hangar.base)*hangar.lean+.11);
    const stair=.022+trail;
    for(const off of [-.39,.39]){
      const x=side*(hangar.w*.5+.03);
      rod(dp,steel,V(x,floor,z(stair)+off),V(sx,hangar.top+.51,z(stair)+off),.044);
    }
    for(let i=.26;i<hangar.top-floor;i+=.357){
      const x=side*(hangar.w*.5-(i+floor-hangar.base)*hangar.lean+.087);
      dp.add(steel,box(.093,.058,.78).translate(x,floor+i,z(stair)));
    }
    const gy=(floor+hangar.top)*.5;
    const edge=side*(hangar.w*.5-(gy-hangar.base)*hangar.lean+.09);
    dp.add(MM.orange(),new THREE.TorusGeometry(.428,.107,5,12).rotateY(PI/2).translate(edge,gy,z(trail+.04)));
    for(let i=0;!fr&&i<8;i++){
      const uz=.024+i*(trail-.042)/7;
      const x=side*(c.hb(z(uz),aft)-.92);
      dp.add(white,box(.19,.092,.29).translate(x,aft+.086,z(uz)));
    }
    rafts(c,side*B*.29,hangar.top+.18,z(trail+.062),3,1.22);
    whip(c,side*B*.25,hangar.top,z(trail+.098),fr?7.84:5.68,side*.12);
    const k=bridge.w*.5-(glassY-bridge.base)*bridge.lean;
    const x=side*k,v=z(fr?.623:.599);
    dp.add(steel,box(1.12,.19,4.27).translate(x,glassY-.93,v));
    for(const u of [-1.88,0,1.88]){
      dp.add(camo,box(.083,.89,.082).translate(x+.50*side,glassY-.48,v+u),0xc7cace);
      rod(dp,steel,V(x+.46*side,glassY-1,v+u),V(x-.50*side,glassY-2.01,v+u),.066);
    }
    dp.add(white,box(.074,.06,4.10).translate(x+.50*side,glassY-.027,v));
  }
  if(fr){
    // One continuous faceted skirt and a recessed dark gallery. The mast is
    // centred further aft than in the former generic ship artwork.
    const raised=wall(.519,.619,.672,21.78,14.67,.238,.116);
    const roof=wall(.553,.589,.253,25.91,21.72,.237,.12);
    fascia(raised,.16);fascia(roof,.09);
    panel(central,.357,9.91,10.17,4.43,'service');
    panel(central,.471,12.24,1.52,1.12,'vent');
    panel(central,.545,11.77,6.37,.68,'window');
    panel(hangar,.241,10.35,3.42,1.52,'vent');
    const uptake=wall(.306,.396,.547,19.68,14.45,.126,.113);
    fascia(uptake);
    p.add(dark,block(.47*B,11.36,.81,1.08,.76,.075).translate(0,19.68,z(.351)));
    panel(uptake,.336,17.33,2.98,1.85,'vent');
    panel(uptake,.377,17.74,2.24,1.23,'vent');
    const mast=wall(.425,.468,.258,26.29,14.65,.103,.131);
    fascia(mast,.13);
    p.add(steel,cylY(.98,1.46,6.22,8).translate(0,29.34,z(.446)));
    p.add(camo,cylY(.105,.37,16.77,7).translate(0,40.63,z(.444)),0xededed);
    dp.add(white,cylY(.139,.144,.77,6).translate(0,49.26,z(.444)));
    for(const [y,w,d] of [[26.96,6.84,4.12],[30.89,5.68,2.88],[32.28,4.57,2.12],[37.04,4.57,.19],[42.78,2.09,.12]]){
      p.add(camo,block(w,d,.217,.086,.084,.032).translate(0,y,z(.445)),0xdadada);
      for(const s of [-1,1])rod(dp,steel,V(.16*s,y-1.72,z(.445)),V(s*w*.42,y-.02,z(.445)),.061);
    }
    for(const s of [-1,1]){
      line(s*1.83,30.9,.445,s*3.77,19.68,.327);
      line(s*.23,42.72,.444,s*2.28,30.98,.445);
      line(s*1.72,30.96,.445,s*2.63,21.78,.541);
      const off=s*B*.226;
      dp.add(camo,cylY(.6,.86,3.31,7).translate(off,16.38,z(.404)));
      dp.add(white,sphere(.71,8,5).translate(off,18.13,z(.404)));
    }
  }else{
    // A long central slab and a tapered crown replace the old picket line
    // of disconnected boxes. The silhouette is an impression, not a scan.
    const waist=wall(.391,.606,.86,17.98,10.92,.147,.067);
    const trunk=wall(.439,.541,.663,18.66,17.89,.038,.098);
    const pedestal=wall(.508,.616,.611,21.49,17.93,.166,.115);
    fascia(trunk,.16);fascia(pedestal,.19);
    const cap=wall(.551,.602,.419,30.84,21.42,.211,.135);
    fascia(cap,.16);
    p.add(camo,cylY(.40,.80,5.69,7).translate(0,33.53,z(.576)));
    p.add(white,cylY(.109,.26,2.4,6).translate(0,37.51,z(.576)));
    dp.add(steel,box(5.02,.162,.24).translate(0,33.10,z(.576)));
    const after=wall(.247,.304,.474,15.54,12.15,.195,.095);
    wall(.271,.295,.195,18.84,15.49,.213,.14);
    panel(central,.365,9.34,6.98,2.23,'vent');
    panel(central,.418,10.33,5.24,1.1,'window');
    // Fit inside the strip above the shoulder: the former lower slats
    // crossed the shoulder mesh and disappeared when viewed broadside.
    panel(waist,.456,16.64,5.22,1.11,'window');
    panel(waist,.417,16.64,2.27,1.61,'vent');
    panel(waist,.501,16.64,6.16,1.58,'vent');
    panel(hangar,.225,9.07,6.21,1.73,'vent');
    // Long flush shoulder beneath the angled glass bridge. The previous
    // vertical cylinder broke the smooth leading edge of that silhouette.
    const shoulder=wall(.398,.619,.928,15.39,8.6,.126,.128);
    const pilothouse=wall(.572,.648,.79,17.18,12.81,.159,.131);
    const nose=wall(.649,.703,.54,10.01,undefined,.185,.185);
    fascia(nose,.15);
    const brow=wall(.616,.65,.51,20.82,19.82,.135,.12);
    fascia(brow,.11);
    panel(shoulder,.436,13.66,6.62,1.59,'vent');
    panel(shoulder,.546,14.57,4.77,.91,'window');
    panel(pilothouse,.608,15.91,3.61,.64,'window');
    const notch=wall(.307,.369,.78,10.1,undefined,.088,.069);
    panel(notch,.341,8.9,4.68,1.22,'service');
    const awning=wall(.296,.357,.714,10.29,10.06,.044,.064,true);
    fascia(awning,.12);fascia(after,.16);
    // The aft bank sits on the raised gallery between the two deckhouses.
    // Keep the twelve-by-four panel clear of both walls and the side rails.
    vlsField(c, 0, z(.319), 10.68, 3.88, .85, [], false, awning.top);
    for(const s of [-1,1]){
      const x=s*B*.284;
      // A very shallow roof lip with a charcoal shadow line; the glass
      // stays narrow and wraps over the clipped bridge corners.
      const corner=s*(bridge.w*.5-(glassY-bridge.base)*bridge.lean+.172);
      const z1=z(.617);
      p.add(MAT.lens(),box(.274,1.16,12.68).rotateZ(s*.176).translate(corner,glassY,z1));
      for(let j=-5;j<=5;j++)dp.add(camo,box(.164,1.38,.134).rotateZ(s*.176).translate(corner+s*.14,glassY,z1+j*1.218),0xeaecee);
      dp.add(steel,box(.218,.157,13.62).translate(corner,glassY-.68,z1));
      dp.add(camo,box(.49,.116,13.74).translate(corner,glassY+.676,z1),0xe9ebeb);

      for(const y of [24.34,27.86]){
         const extent=cap.w*.5-(y-cap.base)*cap.lean;
         dp.add(camo,box(.135,.115,3.85).translate(s*(extent+.061),y,z(.574)),0x898e95);
      }
      for(const [u,ht,r] of [[.556,21.39,.5],[.514,21.39,.36],[.214,12.17,.59],[.421,18.04,.52]]){
         p.add(steel,cylY(r*.67,r*.8,r*.97,7).translate(s*B*.158,ht+r*.48,z(u)));
         p.add(white,sphere(r,8,5).translate(s*B*.158,ht+r*1.46,z(u)));
      }
      const z0=z(.377);
      p.add(camo,block(5.59,9.8,2.58,.67,.37,.076).translate(x,12.60,z0),0xf3f3f3);
      dp.add(steel,cylY(.074,.129,7.4,6).translate(x,18.71,z0));
      dp.add(white,cylY(.12,.13,.47,6).translate(x,22.44,z0));
      p.add(camo,cylY(.11,.22,11.6,6).translate(s*B*.13,21.01,z(.277)));
      line(s*B*.13,26.78,.277,s*B*.20,11.86,.191);
      line(s*B*.13,26.78,.277,s*B*.285,15.17,.375);
      line(s*.18,36.11,.576,s*2.02,30.86,.569);
      for(let j=0;j<3;j++)dp.add(steel,box(.10,1.02,.72).translate(x+s*2.72,13.84,z0+(j-1)*1.09));
    }
  }
  return finishModern(c,V(0,glassY,z(fr?.68:.654)));
}


/**
 * Additional service galleries for the four legacy modern hulls. These are
 * scenery on the visible shell alone, appended after the parent's assembled
 * parts and independent from the room, player state and network.
 */
function legacyGalleries(c:MC){
  const {def,B,L,p,dp,camo}=c;
  const shape=def.id;
  if(!['sh_tico','sh_sejong','burke','atago','type45','kirov'].includes(shape))return;
  const big=shape==='kirov',brit=shape==='type45',jp=shape==='atago';
  const dark=MM.grille(),steel=BMAT.fit(),paint=MM.white();
  const z=(u:number)=>c.root.userData.shell.min+c.root.userData.shell.length*u;
  const ribbon=(x0:number,y0:number,z0:number,x1:number,y1:number,z1:number,r=.038)=>{
    rod(dp,steel,V(x0,y0,z0),V(x1,y1,z1),r);
  };
  const wing=(a:number,b:number,x:number,w:number,y:number,h:number,slope=.076)=>{
    const d=b-a,s=block(w,d,h,.21*w,.14*w,slope).translate(x,y,(a+b)*.5);
    p.add(camo,s,0xe1e5e9);
    p.add(steel,block(w-2*slope*h+.14,d-2*slope*h+.14,.113,.21*w,.14*w,.02).translate(x,y+h-.08,(a+b)*.5));
  };
  const passage=(x:number,y:number,a:number,b:number,portals:number)=>{
    const dz=b-a,zc=(a+b)*.5;
    const s=Math.sign(x);
    const sl=(e:number,k:number,t:number,w:number,h:number,d:number,mat:THREE.Material,col?:number)=>{
      dp.add(mat,box(w,h,d).translate(x+s*e,y+k,zc+t),col);
    };
    sl(.15,1.06,0,.125,1.91,dz,dark);
    sl(.39,.093,0,.82,.173,dz+.22,camo,0xdfe0dd);
    sl(.27,2.06,0,.77,.145,dz+.22,camo,0xefeff3);
    for(let i=0;i<=portals;i++){
      const t=(i/portals-.5)*dz;
      sl(.36,1.04,t,.47,1.98,.167,camo,0xd9dce2);
      sl(.78,.59,t,.068,1.04,.066,steel);
      if(i===portals)break;
      const mid=t+dz/portals*.5;
      if(i%3===0){
        sl(.21,1.017,mid,.12,1.82,.92,camo,0xaaa9ab);
        sl(.29,1.36,mid,.062,.43,.64,MAT.lens());sl(.33,.98,mid+.19,.085,.065,.25,paint);
      }else{
        sl(.23,.92,mid,.144,1.29,dz/portals-.22,camo,0x838993);
        sl(.32,1.43,mid,.062,.56,dz/portals-.57,MAT.lens());
      }
    }
    for(const ht of [.64,1.12])sl(.8,ht,0,.056,.049,dz,steel);
    dp.add(MM.orange(),new THREE.TorusGeometry(.415,.096,5,12).rotateY(PI/2).translate(x+s*.92,y+1.07,zc+dz*.247));
  };
  const vent=(x:number,y:number,zc:number,w:number,h:number,lean=0)=>{
    const s=Math.sign(x);
    p.add(dark,box(.128,h,w).rotateZ(s*Math.atan(lean)).translate(x,y,zc));
    dp.add(dockTrimMetal,louvre(wallFace(s,x+s*.066,y,zc,lean),w,h,6));
  };
  if(shape==='sh_tico'||shape==='sh_sejong'){
    const us=shape==='sh_tico';
    const base=us?c.dy(z(.201)):11.52;
    const a=us?.186:.218,b=us?.221:.254;
    // A small aft utility cabin, at the base of the exposed service column.
    wing(z(a),z(b),0,us?5.3:4.68,base,us?2.78:1.76);
    for(const s of [-1,1]){
      vent(s*(us?2.56:2.27),base+(us?1.60:1.01),z((a+b)*.5),us?3.9:3.04,us?1.43:.94,.076);
      if(us){
        const e=z(.187);
        for(const side of [-1,1])ribbon(s*2.08,base,e+side*.332,s*2.08,base+3.28,e+side*.332,.046);
        for(let i=0;i<10;i++)dp.add(steel,box(.083,.061,.70).translate(s*2.08,base+.29*i,e));
      }
    }
    if(us){
      const d=z(.732),y=c.dy(d)-.18;
      wing(d-2.79,d+5.85,0,6.34,y,.77,.064);
    }
    return;
  }
  const d=c.dy(0);
  if(big){
    // Stacked bridge wings, dark glazing, the lower stepped tiers and
    // open-ended maintenance balconies distinguish this from a flat block.
    wing(-42.1,23.6,0,B*.794,d-.36,4.09);
    wing(-32.6,6.6,0,B*.586,d+3.57,3.12,.063);
    for(const sx of [-1,1]){
      passage(sx*B*.394,d+.36,-24.3,6.18,10);
      wing(-6.17,19.37,sx*8.41,4.64,d+3.61,4.04);
      passage(sx*10.64,d+5.25,-3.97,15.11,7);
      wing(-44.72,-29.16,sx*7.72,3.65,d+4.13,3.95);
      vent(sx*9.41,d+6.43,-37.04,6.43,2.56,.076);
      vent(sx*6.2,d+10.48,-18.23,9.07,3.44);
      for(let i=0;i<3;i++){
        const h=d+12.68+i*3.12,w=6.7-i*.91;
        p.add(camo,block(w,6.69,.26,.48,.34,.014).translate(sx*(4.95-i*.54),h,13.85),0xd9dddf);
        for(const t of [-1,1])ribbon(sx*(5.06-i*.51+w*.42),h,13.85+2.4*t,sx*(3.12-i*.46),h-2.67,13.85+.88*t,.096);
      }
      ribbon(sx*2.94,d+29.75,12.52,sx*2.74,d+24.11,-14.12);
      ribbon(sx*2.73,d+23.8,-16.52,sx*6.63,d+8.02,-39.09);
      ribbon(sx*2.21,d+30.69,12.26,sx*5.41,d+13.07,20.71);
      for(const off of [-25.23,-22.1,-18.91])dp.add(steel,cylY(.154,.25,3.83,7).translate(sx*5.83,d+18.03,off));
    }
  }else if(brit){
    wing(-43.58,28.91,0,18.53,d-.55,3.66,.118);
    wing(-43.4,-24.62,0,16.02,d+2.99,3.55,.122);
    for(const sx of [-1,1]){
      vent(sx*9.04,d+1.62,-31.68,7.87,1.73,.118);
      passage(sx*8.97,d+.39,-14.89,-4.72,3);
      const x=sx*B*.319;
      wing(-20.06,-12.84,x,2.97,d+2.86,3.58,.132);
      vent(x+sx*1.26,d+4.82,-16.61,3.38,1.36,.132);
      ribbon(sx*3.05,d+21.14,13.53,sx*3.25,d+13.61,-9.37);
      ribbon(sx*2.87,d+12.84,-26.11,sx*4.28,d+6.91,-42.1);
      rhib(c,sx*B*.363,d+3.14,1.26,6.32,false);
    }
  }else{
    // Distinct central deck widths and windows for the two flared hulls.
    wing(jp?-37.5:-32.32,jp?31.87:26.1,0,B*(jp?.793:.831),d-.18,3.27,.055);
    for(const sx of [-1,1]){
      const side=sx*B*(jp?.394:.406);
      passage(side,d+.42,jp?-25.72:-24.26,jp?-11.63:-9.03,5);
      wing(jp?-13.11:-10.04,jp?9.33:6.19,sx*4.52,4.66,d+3.03,2.32,.069);
      vent(sx*6.78,d+4.37,-4.98,jp?7.12:6.41,1.42,.069);
      // Anchor on the sloped wall rather than the narrower rail line.
      vent(sx*(B*(jp?.793:.831)*.5-.055*1.8+.028),d+1.62,jp?7.43:5.49,6.68,1.74,.055);
      const w=jp?5.21:4.74,mast=jp?13.19:12.61;
      const stage=jp?d+23.04:d+19.21;
      for(let i=0;i<3;i++){
        const y=stage+4.37*i,span=w*(1-.15*i);
        if(sx===1)p.add(camo,box(2*span,.16,2.76).translate(0,y,mast-i*.27),0xdfdee0);
        for(const offset of [-1,1])ribbon(sx*span*.92,y-.09,mast+offset-i*.27,sx*.65,y-3.08,mast+.41*offset-i*.27,.085);
      }
      const high=stage+8.36;
      ribbon(sx*2.43,high,mast,sx*1.41,d+(jp?12.81:10.63),-28.42);
      ribbon(sx*1.33,high,mast,sx*4.99,d+(jp?12.69:11.22),jp?25.73:22.7);
      ribbon(sx*3.91,stage,mast,sx*4.01,d+5.39,-4.78);
      const z0=jp?-49.47:-55.35;
      for(const a of [-.31,.31])ribbon(sx*7.62,d+.1,z0+a,sx*7.49,d+7.29,z0+a,.051);
      for(let j=0;j<21;j++)dp.add(steel,box(.081,.065,.70).translate(sx*(7.62-j*.006),d+j*.351,z0));
    }
  }
}


export function buildModern(def: VehicleDef): ShipModel {
  const c = newCtx(def) as MC;
  c.roofs = [];
  if (['sh_tico','sh_sejong','sh_sachsen'].includes(def.id)) return coastSilhouette(c);
  if (def.id==='fremm'||def.id==='type055') return coastalGallery(c);
  // a finer UV scale on the hull part (the camouflage texture repeats every 33 m)
  return BUILD[def.shape.kind as string](c);
}

void ellipsePts;
