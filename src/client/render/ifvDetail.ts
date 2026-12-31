// Detailed exteriors for the two tracked ATGM carriers (M3A3 Bradley, BMP-2M Berezhok) and the 8x8's
// Spike launcher. Everything stays inside the vehicle's hit boxes (hull W x H x L from y = 0.45, turret
// tW x tH x tL above the turret ring) so what you see is still what the shells hit.
// Axes as in the rest of the game: +z forward, +y up, +x is the vehicle's LEFT.
// Big armour faces go in `body` (always drawn); bolts, periscopes, grilles and small fittings go in
// `near` (only inside the detail distance), so the cost at range stays close to the old model.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { MAT, Part, box, cylX, cylY, cylZ, tr } from './kit';

type V3 = [number, number, number];
/** Faceted armour block: convex hull of the given corners (flat-shaded faces). */
export function hullOf(pts: V3[]) {
  return new ConvexGeometry(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
}
/** Side silhouette (z, y) extruded between x0 and x1: a block whose faces all run straight across. */
function sideBlock(zy: [number, number][], x0: number, x1: number) {
  const pts: V3[] = [];
  for (const [z, y] of zy) pts.push([x0, y, z], [x1, y, z]);
  return hullOf(pts);
}
/** Block with a different width at its bottom and top (sloped sides), silhouette given in (z, y). */
function taperBlock(zy: [number, number][], xBot: number, xTop: number, yBot: number, yTop: number) {
  const pts: V3[] = [];
  for (const [z, y] of zy) { const t = (y - yBot) / Math.max(1e-6, yTop - yBot); const x = xBot + (xTop - xBot) * t; pts.push([x, y, z], [-x, y, z]); }
  return hullOf(pts);
}
const bolt = (p: Part, x: number, y: number, z: number, axis: 'x' | 'y' | 'z', r = 0.022, l = 0.03) => {
  const g = axis === 'x' ? cylX(r, l, 6) : axis === 'y' ? cylY(r, r, l, 6) : cylZ(r, r, l, 6);
  p.add(MAT.gunmetal(), tr(g, x, y, z));
};
/** Smoke grenade cluster: a base and n short tubes fanned upward and outward. */
function smokeCluster(p: Part, camo: THREE.Material, x: number, y: number, z: number, side: number, n = 4) {
  p.add(camo, tr(box(0.18, 0.12, 0.46), x, y, z), 0xe6e6e6);
  for (let i = 0; i < n; i++) {
    const g = cylZ(0.042, 0.048, 0.26, 8);
    g.rotateX(-0.55 - (i % 2) * 0.15); g.rotateY(side * (0.35 + 0.08 * i));
    p.add(MAT.dark(), tr(g, x + side * 0.02, y + 0.12, z + 0.16 - i * 0.1));
  }
}
function periscopeHead(p: Part, x: number, y: number, z: number, ry: number) {
  p.add(MAT.gunmetal(), tr(box(0.16, 0.09, 0.1).rotateY(ry), x, y, z));
  p.add(MAT.lens(), tr(box(0.13, 0.05, 0.012).rotateY(ry), x + Math.sin(ry) * 0.052, y + 0.005, z + Math.cos(ry) * 0.052));
}
function hatch(p: Part, near: Part, camo: THREE.Material, x: number, y: number, z: number, r: number, hinge = 0) {
  p.add(camo, tr(cylY(r + 0.06, r + 0.08, 0.06, 18), x, y + 0.03, z), 0xdcdcdc);
  p.add(camo, tr(cylY(r, r + 0.01, 0.05, 18), x, y + 0.085, z), 0xf4f4f4);
  near.add(MAT.gunmetal(), tr(box(r * 0.9, 0.04, 0.05), x, y + 0.12, z + r * 0.35));
  near.add(MAT.gunmetal(), tr(cylX(0.03, r * 0.5, 6), x, y + 0.1, z + (hinge || -r * 0.85)));
}
/** Grille: frame and n slats lying on a plane tilted by rx about x. */
function grille(p: Part, near: Part, w: number, l: number, n: number, x: number, y: number, z: number, rx: number) {
  p.add(MAT.dark(), tr(box(w, 0.03, l).rotateX(rx), x, y, z));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n - 0.5;
    near.add(MAT.gunmetal(), tr(box(w * 0.94, 0.035, 0.035).rotateX(rx), x, y + Math.sin(-rx) * t * l + 0.02, z + Math.cos(rx) * t * l));
  }
}
function lamp(p: Part, near: Part, x: number, y: number, z: number, side: number) {
  near.add(MAT.gunmetal(), tr(box(0.22, 0.2, 0.06), x, y, z));
  p.add(MAT.lens(), tr(cylZ(0.065, 0.065, 0.04, 10), x, y + 0.02, z + 0.04));
  // guard
  near.add(MAT.gunmetal(), tr(box(0.03, 0.26, 0.2), x + side * 0.12, y, z + 0.08));
  near.add(MAT.gunmetal(), tr(box(0.26, 0.03, 0.2), x, y + 0.13, z + 0.08));
}
function towEye(near: Part, x: number, y: number, z: number) {
  near.add(MAT.gunmetal(), tr(box(0.08, 0.16, 0.18), x, y, z));
  near.add(MAT.gunmetal(), tr(new THREE.TorusGeometry(0.07, 0.022, 5, 10).rotateY(Math.PI / 2), x, y - 0.02, z + 0.12));
}
function whip(near: Part, x: number, y: number, z: number, h: number) {
  near.add(MAT.gunmetal(), tr(cylY(0.05, 0.06, 0.12, 8), x, y + 0.06, z));
  near.add(MAT.dark(), tr(cylY(0.006, 0.012, h, 4), x, y + 0.12 + h / 2, z));
}

export interface IfvDims { W: number; H: number; L: number; tW: number; tH: number; tL: number }
export interface IfvTurret { gun: THREE.Group; launcher: THREE.Group; muzzleZ: number }

// =============================================================================================== M3A3 Bradley
/**
 * Bradley hull (6.5 x 3.6 m over the side armour, roof 2.35 m): long sloped glacis, flat roof with the
 * driver's hatch front left and the engine deck front right, vertical sides carrying two rows of bolted
 * armour tiles (A3 with BUSK), short skirts over the upper run of the track, rear ramp with its door.
 */
export function bradleyHull(body: Part, near: Part, camo: THREE.Material, d: IfvDims) {
  const { W, H, L } = d, b = 0.45, top = b + H, hl = L / 2;
  const tw = Math.min(0.75, W * 0.2), xin = W / 2 - tw - 0.02; // inner face of the tracks
  const xs = W / 2 - 0.08; // hull side line (the tiles stand proud of it, flush with W)
  // lower hull between the tracks: nose plate, belly, rear
  body.add(camo, sideBlock([[-hl + 0.1, b + 0.1], [hl - 0.75, b], [hl - 0.1, b + 0.62], [-hl + 0.05, b + 0.62]], -xin, xin), 0xd4d4d4);
  // upper hull over the full width: glacis, roof, rear ramp line
  const g0: [number, number] = [hl, b + 0.72], g1: [number, number] = [hl - 1.35, top - 0.02];
  body.add(camo, sideBlock([[hl - 0.25, b + 0.55], g0, g1, [-hl + 0.22, top - 0.02], [-hl, top - 0.32], [-hl, b + 0.55]], -xs, xs), 0xffffff);
  // glacis armour applique (slightly proud, lighter) and the lower nose plate
  const gl = Math.hypot(g1[0] - g0[0], g1[1] - g0[1]), ga = Math.atan2(g1[1] - g0[1], g0[0] - g1[0]);
  body.add(camo, tr(box(W - 0.5, 0.06, gl * 0.82).rotateX(ga), 0, (g0[1] + g1[1]) / 2 + 0.03, (g0[0] + g1[0]) / 2 + 0.02), 0xf0f0f0);
  for (let k = 0; k < 4; k++) for (const sx of [-1, 1]) {
    const t = 0.2 + k * 0.2, z = g0[0] + (g1[0] - g0[0]) * t, y = g0[1] + (g1[1] - g0[1]) * t + 0.07;
    bolt(near, sx * (W / 2 - 0.32), y, z, 'y');
  }
  // roof plate seams and the turret ring collar
  body.add(camo, tr(cylY(1.12, 1.18, 0.08, 28), 0, top + 0.02, -0.2), 0xdedede);
  near.add(MAT.dark(), tr(box(W - 0.3, 0.012, 0.02), 0, top - 0.005, 1.0));
  near.add(MAT.dark(), tr(box(W - 0.3, 0.012, 0.02), 0, top - 0.005, -1.45));
  // driver's hatch (front left, +x) with four periscopes in an arc, engine deck grilles front right
  hatch(body, near, camo, 0.95, top - 0.02, 1.62, 0.3);
  for (let k = 0; k < 4; k++) { const a = -0.75 + k * 0.5; periscopeHead(near, 0.95 + Math.sin(a) * 0.42, top + 0.06, 1.62 + Math.cos(a) * 0.42, a); }
  grille(body, near, 0.9, 0.7, 9, -0.85, top + 0.0, 1.55, 0);
  grille(body, near, 0.55, 0.45, 6, -0.85, top + 0.0, 0.85, 0);
  // exhaust outlet on the right side front with its louvred cover
  near.add(MAT.dark(), tr(box(0.06, 0.32, 0.55), -xs - 0.02, top - 0.42, 1.65));
  for (let k = 0; k < 4; k++) near.add(MAT.gunmetal(), tr(box(0.07, 0.03, 0.52), -xs - 0.04, top - 0.55 + k * 0.085, 1.65));
  // rear cargo hatch (large, hinged at the back) and the troop compartment periscopes
  body.add(camo, tr(box(1.25, 0.07, 1.0), 0.15, top + 0.02, -2.25), 0xe2e2e2);
  near.add(MAT.gunmetal(), tr(cylX(0.035, 1.1, 6), 0.15, top + 0.06, -2.78));
  for (let k = 0; k < 3; k++) near.add(MAT.gunmetal(), tr(box(0.08, 0.03, 0.9), -0.35 + k * 0.5, top + 0.065, -2.25));
  for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) periscopeHead(near, sx * (xs - 0.25), top + 0.04, -1.8 - k * 0.7, sx > 0 ? Math.PI / 2 : -Math.PI / 2);
  // side armour: two rows of bolted tiles over the hull side, a third (smaller) row on the A3 skirts
  const tz0 = -hl + 0.35, tz1 = hl - 0.55, cols = 6, cw = (tz1 - tz0) / cols;
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 - 0.04);
    for (let r = 0; r < 2; r++) {
      const y0 = b + 0.78 + r * 0.56, h = 0.52;
      for (let c = 0; c < cols; c++) {
        const z = tz0 + (c + 0.5) * cw;
        body.add(camo, tr(box(0.08, h, cw - 0.04), x, y0 + h / 2, z), r ? 0xf4f4f4 : 0xebebeb);
        for (const bz of [-cw * 0.34, cw * 0.34]) bolt(near, x + sx * 0.045, y0 + h - 0.07, z + bz, 'x', 0.018, 0.03);
      }
    }
    // short skirts over the top of the road wheels (track still shows below), raked front section
    for (let c = 0; c < cols; c++) {
      const g = box(0.06, 0.36, cw - 0.03);
      if (c === cols - 1) { const pp = g.attributes.position; for (let i = 0; i < pp.count; i++) if (pp.getZ(i) > 0 && pp.getY(i) < 0) pp.setZ(i, pp.getZ(i) - 0.28); g.computeVertexNormals(); }
      body.add(camo, tr(g, sx * (W / 2 - 0.03), b + 0.6, tz0 + (c + 0.5) * cw), 0xe0e0e0);
      bolt(near, sx * (W / 2 + 0.005), b + 0.74, tz0 + (c + 0.5) * cw, 'x', 0.02, 0.03);
    }
    // front track guard: the glacis flank over the sprocket
    body.add(camo, tr(box(tw - 0.04, 0.05, 0.55).rotateX(0.3), sx * (W / 2 - tw / 2 - 0.04), b + 0.62, hl - 0.18), 0xe8e8e8);
    // headlight clusters on the glacis corners, tow eyes on the nose
    lamp(body, near, sx * (W / 2 - 0.35), b + 0.86, hl - 0.05, sx);
    towEye(near, sx * 0.62, b + 0.35, hl - 0.3);
    // stowage boxes and rear lights on the rear corners
    body.add(camo, tr(box(0.45, 0.42, 0.32), sx * (W / 2 - 0.35), b + 1.0, -hl - 0.1), 0xe4e4e4);
    near.add(MAT.red(), tr(box(0.12, 0.08, 0.03), sx * (W / 2 - 0.35), b + 1.3, -hl - 0.27));
  }
  // rear ramp with its door, hinges and the tow pintle
  body.add(camo, tr(box(W * 0.56, H * 0.78, 0.1), 0, b + 0.2 + H * 0.39, -hl - 0.03), 0xf2f2f2);
  near.add(MAT.dark(), tr(box(0.62, 1.05, 0.02), 0.3, b + 0.82, -hl - 0.085));
  near.add(MAT.gunmetal(), tr(box(0.05, 0.12, 0.05), 0.08, b + 0.82, -hl - 0.1));
  for (const sx of [-1, 1]) near.add(MAT.gunmetal(), tr(cylX(0.06, 0.25, 8), sx * 0.7, b + 0.24, -hl - 0.06));
  towEye(near, 0, b + 0.2, -hl - 0.12);
  // antenna bases and whips on the rear roof
  whip(near, 1.25, top, -2.9, 2.4); whip(near, -1.25, top, -2.9, 1.9);
}

/**
 * Bradley turret: faceted two-man turret with the 25 mm M242 in a mantlet, the coaxial MG to its right,
 * the twin TOW launcher folded against the left side, the gunner's sight head and the raised commander's
 * independent viewer, bolted armour tiles, smoke clusters and the rear bustle rack.
 */
export function bradleyTurret(t: Part, near: Part, camo: THREE.Material, d: IfvDims): IfvTurret {
  const { tW, tH, tL } = d, hw = tW / 2, hl = tL / 2;
  // body: sloped cheeks, sides leaning in, flat roof
  const lo = 0.06, hi = tH;
  t.add(camo, hullOf([
    [hw - 0.15, lo, hl - 0.05], [-hw + 0.15, lo, hl - 0.05], [hw, lo, hl - 0.6], [-hw, lo, hl - 0.6], [hw, lo, -hl + 0.15], [-hw, lo, -hl + 0.15],
    [hw - 0.4, hi, hl - 0.45], [-hw + 0.4, hi, hl - 0.45], [hw - 0.12, hi, hl - 0.85], [-hw + 0.12, hi, hl - 0.85], [hw - 0.12, hi, -hl + 0.3], [-hw + 0.12, hi, -hl + 0.3],
  ]), 0xffffff);
  // armour tiles on the cheeks and sides
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const z = hl - 1.05 - k * 0.55;
      t.add(camo, tr(box(0.07, tH * 0.62, 0.5).rotateZ(-sx * 0.08), sx * (hw - 0.02), tH * 0.42, z), 0xeeeeee);
      for (const by of [0.15, tH * 0.68]) bolt(near, sx * (hw + 0.02), by, z, 'x', 0.022, 0.03);
    }
    const cheek = new THREE.Vector3(sx * (hw - 0.07), tH * 0.42, hl - 0.33);
    t.add(camo, tr(box(0.07, tH * 0.6, 0.62).rotateY(sx * 0.42), cheek.x, cheek.y, cheek.z), 0xf2f2f2);
    smokeCluster(near, camo, sx * (hw - 0.32), tH + 0.02, hl - 0.6, sx);
  }
  // roof: commander's hatch (right), gunner's hatch (left), vent, CIV on a post at the rear right
  hatch(t, near, camo, -0.45, tH - 0.02, -0.35, 0.3);
  hatch(t, near, camo, 0.5, tH - 0.02, -0.25, 0.26);
  near.add(MAT.gunmetal(), tr(cylY(0.08, 0.1, 0.12, 10), 0.05, tH + 0.06, -0.85));
  t.add(camo, tr(box(0.12, 0.38, 0.12), -0.75, tH + 0.19, -0.95), 0xdddddd);
  t.add(camo, tr(box(0.42, 0.32, 0.36), -0.75, tH + 0.52, -0.95), 0xf0f0f0);
  near.add(MAT.lens(), tr(box(0.3, 0.16, 0.02), -0.75, tH + 0.53, -0.76));
  // gunner's integrated sight unit: armoured head with doors over the front of the roof
  t.add(camo, tr(box(0.5, 0.34, 0.5), -0.6, tH + 0.17, 0.35), 0xf6f6f6);
  near.add(MAT.lens(), tr(box(0.34, 0.18, 0.02), -0.6, tH + 0.18, 0.61));
  near.add(MAT.gunmetal(), tr(box(0.42, 0.04, 0.16).rotateX(-0.6), -0.6, tH + 0.36, 0.62));
  // bustle stowage rack: frame of rails around a basket behind the turret
  t.add(MAT.canvas(), tr(box(tW - 0.5, 0.32, 0.36), 0, tH * 0.55, -hl - 0.12));
  for (const sx of [-1, 1]) near.add(MAT.gunmetal(), tr(box(0.04, 0.04, 0.5), sx * (hw - 0.25), tH * 0.78, -hl - 0.1));
  near.add(MAT.gunmetal(), tr(box(tW - 0.46, 0.04, 0.04), 0, tH * 0.78, -hl - 0.33));
  near.add(MAT.gunmetal(), tr(box(tW - 0.46, 0.04, 0.04), 0, tH * 0.38, -hl - 0.33));
  // M242 25 mm: mantlet, cradle, barrel with its muzzle brake; M240C coax on the right
  const gun = new THREE.Group(); gun.name = 'gun'; gun.position.set(0.05, tH * 0.48, hl - 0.25);
  const gp = new Part(0.3);
  gp.add(camo, hullOf([[0.33, -0.25, -0.05], [-0.33, -0.25, -0.05], [0.33, 0.25, -0.05], [-0.33, 0.25, -0.05], [0.24, -0.17, 0.32], [-0.24, -0.17, 0.32], [0.24, 0.17, 0.32], [-0.24, 0.17, 0.32]]), 0xf4f4f4);
  gp.add(MAT.gunmetal(), tr(cylZ(0.11, 0.1, 0.35, 12), 0, 0, 0.45));
  gp.add(MAT.dark(), tr(cylZ(0.048, 0.042, 2.0, 12), 0, 0, 1.55));
  gp.add(MAT.dark(), tr(cylZ(0.06, 0.06, 0.18, 12), 0, 0, 2.5));
  for (let k = 0; k < 3; k++) gp.add(MAT.gunmetal(), tr(box(0.13, 0.025, 0.03), 0, 0, 2.44 + k * 0.05));
  gp.add(MAT.dark(), tr(cylZ(0.022, 0.02, 0.5, 6), -0.24, 0.02, 0.5));
  gp.build(gun);
  // twin TOW launcher: armoured box with two tube mouths on an arm against the left side
  const launcher = new THREE.Group(); launcher.position.set(hw + 0.33, tH * 0.55, -0.15);
  const lp = new Part(0.25);
  lp.add(camo, hullOf([[0.28, -0.32, 0.8], [-0.28, -0.32, 0.8], [0.28, 0.32, 0.8], [-0.28, 0.32, 0.8], [0.28, -0.32, -0.8], [-0.28, -0.32, -0.8], [0.28, 0.26, -0.8], [-0.28, 0.26, -0.8]]), 0xf0f0f0);
  for (const y of [-0.14, 0.14]) {
    lp.add(MAT.dark(), tr(cylZ(0.12, 0.12, 0.04, 14), 0.0, y, 0.81));
    lp.add(MAT.gunmetal(), tr(new THREE.TorusGeometry(0.125, 0.015, 5, 14), 0.0, y, 0.82));
  }
  lp.add(MAT.gunmetal(), tr(box(0.24, 0.16, 0.5), -0.36, -0.05, -0.15));
  for (const bz of [-0.6, 0, 0.6]) lp.add(MAT.gunmetal(), tr(cylX(0.022, 0.03, 6), 0.29, 0.22, bz));
  lp.build(launcher);
  return { gun, launcher, muzzleZ: 2.6 };
}

// ============================================================================================ BMP-2M Berezhok
/**
 * BMP-2 hull (6.7 x 3.15 m, roof 1.85 m): sharp wedge nose with the ribbed upper glacis, trim vane folded on it,
 * driver's and commander's hatches front left, engine deck grilles front right, upper sides leaning in over the
 * tracks with the troops' firing ports, four roof hatches over the troop compartment, two bulged rear doors.
 */
export function bmpHull(body: Part, near: Part, camo: THREE.Material, d: IfvDims) {
  const { W, H, L } = d, b = 0.45, top = b + H, hl = L / 2;
  const tw = Math.min(0.75, W * 0.2), xin = W / 2 - tw - 0.02;
  const nose: [number, number] = [hl, b + 0.5], gTop: [number, number] = [hl - 1.85, top - 0.04];
  // lower hull between the tracks (wedge nose)
  body.add(camo, sideBlock([[-hl + 0.08, b + 0.12], [hl - 0.85, b], nose, [hl - 0.4, b + 0.72], [-hl + 0.02, b + 0.62]], -xin, xin), 0xd2d2d2);
  // upper hull: full width at the fender line, sides leaning in to the roof edge
  const xf = W / 2 - 0.04, xr = W / 2 - 0.36, yf = b + 0.55;
  body.add(camo, taperBlock([[hl - 0.25, yf], nose, gTop, [-hl + 0.35, top - 0.04], [-hl + 0.02, top - 0.3], [-hl + 0.02, yf]], xf, xr, yf, top), 0xffffff);
  // ribbed upper glacis: transverse ribs across the plate
  const ga = Math.atan2(gTop[1] - nose[1], nose[0] - gTop[0]);
  for (let k = 0; k < 7; k++) {
    const t = 0.06 + k * 0.09, z = nose[0] + (gTop[0] - nose[0]) * t, y = nose[1] + (gTop[1] - nose[1]) * t;
    const wAt = xf + (xr - xf) * ((y - yf) / (top - yf));
    body.add(camo, tr(box(wAt * 2 - 0.2, 0.05, 0.07).rotateX(ga), 0, y + 0.035, z), 0xe6e6e6);
  }
  // trim vane folded on the glacis, with its hinge arms
  const tv = 0.7, tz = nose[0] + (gTop[0] - nose[0]) * tv, ty = nose[1] + (gTop[1] - nose[1]) * tv;
  body.add(camo, tr(box(W - 0.9, 0.05, 0.75).rotateX(ga), 0, ty + 0.06, tz), 0xf2f2f2);
  for (const sx of [-1, 1]) near.add(MAT.gunmetal(), tr(box(0.06, 0.06, 0.6).rotateX(ga), sx * (W / 2 - 0.55), ty + 0.09, tz));
  // headlights low on the glacis, tow hooks on the nose, splash board edge
  for (const sx of [-1, 1]) {
    lamp(body, near, sx * (W / 2 - 0.45), nose[1] + 0.2, nose[0] - 0.35, sx);
    towEye(near, sx * 0.55, b + 0.35, hl - 0.55);
  }
  // driver (front left) and commander behind him, each with periscopes; IR light by the driver
  hatch(body, near, camo, 0.72, top - 0.04, gTop[0] + 0.05, 0.26);
  for (let k = 0; k < 3; k++) { const a = -0.5 + k * 0.5; periscopeHead(near, 0.72 + Math.sin(a) * 0.36, top + 0.02, gTop[0] + 0.05 + Math.cos(a) * 0.36, a); }
  hatch(body, near, camo, 0.78, top - 0.04, gTop[0] - 0.75, 0.24);
  periscopeHead(near, 0.78, top + 0.04, gTop[0] - 0.42, 0);
  near.add(MAT.lens(), tr(cylZ(0.07, 0.07, 0.12, 10), 1.05, top + 0.05, gTop[0] + 0.25));
  // engine deck front right: grilles on the glacis top and the roof
  grille(body, near, 0.9, 0.5, 7, -0.62, ty + 0.02, tz - 0.05 + 0.6, ga);
  grille(body, near, 0.9, 0.55, 7, -0.62, top - 0.02, gTop[0] - 0.3, 0);
  // turret ring collar
  body.add(camo, tr(cylY(1.05, 1.1, 0.06, 28), 0, top - 0.01, 0.4), 0xdedede);
  // troop compartment: four roof hatches with hinges, firing ports with periscopes on the leaning sides
  for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) {
    const z = -1.35 - k * 0.95;
    body.add(camo, tr(box(0.82, 0.05, 0.85), sx * 0.5, top - 0.01, z), 0xe4e4e4);
    near.add(MAT.gunmetal(), tr(cylZ(0.03, 0.03, 0.7, 6), sx * 0.08, top + 0.03, z));
    near.add(MAT.gunmetal(), tr(box(0.06, 0.04, 0.1), sx * 0.75, top + 0.04, z));
    periscopeHead(near, sx * 1.02, top + 0.02, z, sx > 0 ? Math.PI / 2 : -Math.PI / 2);
  }
  const lean = Math.atan2(xf - xr, top - yf);
  for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) {
    const z = -0.9 - k * 0.6, y = yf + (top - yf) * 0.55, x = sx * (xf + (xr - xf) * 0.55);
    near.add(MAT.dark(), tr(cylX(0.075, 0.06, 10).rotateZ(-sx * lean), x + sx * 0.02, y, z));
    near.add(MAT.gunmetal(), tr(new THREE.TorusGeometry(0.085, 0.015, 5, 10).rotateY(Math.PI / 2).rotateZ(-sx * lean), x + sx * 0.035, y, z));
  }
  // fenders over the tracks with stowage bins on the left, the snorkel tube along the right
  for (const sx of [-1, 1]) {
    body.add(camo, tr(box(tw + 0.04, 0.04, L - 0.5), sx * (W / 2 - tw / 2), yf - 0.01, -0.12), 0xe8e8e8);
    near.add(camo, tr(box(0.04, 0.12, L - 0.6), sx * (W / 2 - 0.01), yf - 0.06, -0.12), 0xdcdcdc);
  }
  body.add(camo, tr(box(0.4, 0.32, 1.1), W / 2 - 0.34, yf + 0.16, -1.9), 0xe0e0e0);
  near.add(MAT.gunmetal(), tr(cylZ(0.07, 0.07, 2.4, 8), -(W / 2 - 0.28), yf + 0.1, -0.9));
  // rear: two bulged doors (they are fuel tanks), hinges, lights, tow eye
  for (const sx of [-1, 1]) {
    body.add(camo, hullOf([[sx * 0.08, b + 0.2, -hl], [sx * 0.62, b + 0.2, -hl], [sx * 0.08, top - 0.35, -hl], [sx * 0.62, top - 0.35, -hl],
      [sx * 0.15, b + 0.3, -hl - 0.14], [sx * 0.55, b + 0.3, -hl - 0.14], [sx * 0.15, top - 0.45, -hl - 0.12], [sx * 0.55, top - 0.45, -hl - 0.12]]), 0xf0f0f0);
    for (const y of [b + 0.4, top - 0.55]) near.add(MAT.gunmetal(), tr(cylY(0.03, 0.03, 0.14, 6), sx * 0.66, y, -hl - 0.02));
    near.add(MAT.gunmetal(), tr(box(0.06, 0.12, 0.04), sx * 0.12, b + 0.75, -hl - 0.15));
    near.add(MAT.red(), tr(box(0.1, 0.07, 0.03), sx * (W / 2 - 0.4), top - 0.4, -hl - 0.01));
  }
  towEye(near, 0, b + 0.15, -hl - 0.08);
  whip(near, -1.0, top, -0.75, 2.2);
}

/**
 * Berezhok turret on the BMP-2 cone: low faceted turret, long 2A42 30 mm with its muzzle brake in a slot mantlet,
 * AG-30 grenade launcher on the left, the commander's and gunner's sight heads, two Kornet tubes each side on the
 * module's cradle, smoke clusters.
 */
export function bmpTurret(t: Part, near: Part, camo: THREE.Material, d: IfvDims): IfvTurret {
  const { tW, tH, tL } = d, n = 14, pts: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = Math.sin(a) * tW * 0.42, z = Math.cos(a) * tL * 0.42;
    pts.push([x, 0.04, z], [x * 0.68, tH * 0.92, z * 0.7 - 0.05]);
  }
  t.add(camo, hullOf(pts), 0xffffff);
  t.add(camo, tr(cylY(tW * 0.28, tW * 0.29, 0.06, 18), 0, tH * 0.94, -0.05), 0xe8e8e8);
  // roof: commander's hatch (right), gunner's hatch (left), sight heads, vent, antenna
  hatch(t, near, camo, -0.38, tH * 0.9, -0.2, 0.24);
  hatch(t, near, camo, 0.36, tH * 0.9, -0.25, 0.22);
  t.add(camo, tr(box(0.36, 0.36, 0.42), -0.42, tH + 0.12, 0.35), 0xf4f4f4);
  near.add(MAT.lens(), tr(box(0.24, 0.16, 0.02), -0.42, tH + 0.16, 0.57));
  t.add(camo, tr(cylY(0.12, 0.14, 0.3, 12), 0.42, tH + 0.08, 0.25), 0xf0f0f0);
  near.add(MAT.lens(), tr(box(0.14, 0.1, 0.02), 0.42, tH + 0.16, 0.38));
  near.add(MAT.gunmetal(), tr(cylY(0.06, 0.07, 0.1, 8), 0.05, tH + 0.02, -0.55));
  whip(near, -0.5, tH * 0.85, -0.75, 1.9);
  for (const sx of [-1, 1]) smokeCluster(near, camo, sx * (tW * 0.36), tH * 0.55, tL * 0.18, sx, 3);
  // AG-30 grenade launcher on the left of the mantlet
  t.add(MAT.gunmetal(), tr(box(0.16, 0.2, 0.55), 0.62, tH * 0.55, tL * 0.34));
  t.add(MAT.dark(), tr(cylZ(0.035, 0.035, 0.4, 8), 0.62, tH * 0.58, tL * 0.34 + 0.45));
  // 2A42 30 mm: slot mantlet, recoil sleeve, long barrel, muzzle brake
  const gun = new THREE.Group(); gun.name = 'gun'; gun.position.set(0, tH * 0.45, tL / 2 - 0.25);
  const gp = new Part(0.3);
  gp.add(camo, hullOf([[0.2, -0.17, -0.05], [-0.2, -0.17, -0.05], [0.2, 0.17, -0.05], [-0.2, 0.17, -0.05], [0.13, -0.11, 0.22], [-0.13, -0.11, 0.22], [0.13, 0.11, 0.22], [-0.13, 0.11, 0.22]]), 0xf0f0f0);
  gp.add(MAT.gunmetal(), tr(cylZ(0.075, 0.07, 0.5, 12), 0, 0, 0.45));
  gp.add(MAT.dark(), tr(cylZ(0.04, 0.034, 2.0, 10), 0, 0, 1.68));
  gp.add(MAT.dark(), tr(cylZ(0.055, 0.05, 0.28, 10), 0, 0, 2.72));
  for (let k = 0; k < 4; k++) gp.add(MAT.gunmetal(), tr(box(0.12, 0.02, 0.025), 0, 0, 2.62 + k * 0.06));
  gp.add(MAT.dark(), tr(cylZ(0.02, 0.018, 0.35, 6), -0.22, 0.03, 0.3));
  gp.build(gun);
  // Kornet cradle: a rail each side carrying two transport-launch tubes with their end caps
  const launcher = new THREE.Group(); launcher.position.set(0, tH * 0.45, -0.05);
  const lp = new Part(0.25);
  for (const sx of [-1, 1]) {
    const x = sx * (tW / 2 + 0.12);
    lp.add(MAT.gunmetal(), tr(box(0.1, 0.5, 0.5), x - sx * 0.12, 0.1, 0.0));
    for (const dy of [-0.04, 0.28]) {
      lp.add(MAT.canvas(), tr(cylZ(0.13, 0.13, 1.55, 12), x, dy, 0.05), 0xd8d0b0);
      lp.add(MAT.dark(), tr(cylZ(0.145, 0.145, 0.1, 12), x, dy, 0.82));
      lp.add(MAT.dark(), tr(cylZ(0.145, 0.145, 0.1, 12), x, dy, -0.72));
      lp.add(MAT.gunmetal(), tr(box(0.05, 0.05, 1.3), x, dy + 0.14, 0.05));
    }
  }
  lp.build(launcher);
  return { gun, launcher, muzzleZ: 2.86 };
}

// ============================================================================================ 8x8 Spike launcher
/**
 * Elevating Spike-LR2 module for the 8x8: an armoured launcher box with four cells behind hinged covers, the
 * day/thermal sight on top, side armour and a cable conduit, in place of the plain box. `lp` is the launcher's own
 * part (in its group's frame, front at +z 1.1).
 */
export function spikeModule(lp: Part, camo: THREE.Material) {
  lp.add(camo, hullOf([[0.8, -0.5, 1.1], [-0.8, -0.5, 1.1], [0.8, 0.45, 1.1], [-0.8, 0.45, 1.1], [0.72, -0.5, -1.1], [-0.72, -0.5, -1.1], [0.72, 0.4, -1.1], [-0.72, 0.4, -1.1], [0.66, 0.5, 0.9], [-0.66, 0.5, 0.9], [0.62, 0.48, -0.95], [-0.62, 0.48, -0.95]]), 0xffffff);
  for (let k = 0; k < 4; k++) {
    const x = k % 2 ? 0.38 : -0.38, y = k < 2 ? 0.2 : -0.24;
    lp.add(MAT.gunmetal(), tr(box(0.6, 0.38, 0.04), x, y, 1.11));
    lp.add(MAT.dark(), tr(cylZ(0.16, 0.16, 0.05, 14), x, y, 1.13));
    lp.add(MAT.gunmetal(), tr(new THREE.TorusGeometry(0.165, 0.016, 5, 14), x, y, 1.15));
    lp.add(MAT.gunmetal(), tr(cylX(0.02, 0.5, 6), x, y + 0.2, 1.12));
  }
  // side armour plates with bolts, top sight head with its glass, cable conduit and handles
  for (const sx of [-1, 1]) {
    lp.add(camo, tr(box(0.05, 0.75, 1.9), sx * 0.82, -0.02, 0.0), 0xeeeeee);
    for (const bz of [-0.75, 0, 0.75]) for (const by of [-0.3, 0.25]) lp.add(MAT.gunmetal(), tr(cylX(0.02, 0.03, 6), sx * 0.86, by, bz));
    lp.add(MAT.gunmetal(), tr(box(0.03, 0.03, 0.3), sx * 0.86, 0.38, -0.6));
  }
  lp.add(camo, tr(box(0.44, 0.32, 0.46), 0, 0.68, 0.72), 0xf2f2f2);
  lp.add(MAT.lens(), tr(box(0.16, 0.14, 0.02), -0.1, 0.7, 0.96));
  lp.add(MAT.lens(), tr(cylZ(0.06, 0.06, 0.03, 10), 0.1, 0.7, 0.96));
  lp.add(MAT.gunmetal(), tr(cylZ(0.04, 0.04, 1.2, 6), 0.55, 0.47, -0.3));
}
/** Remote weapon station for the 8x8's 12.7 mm, in the gun group's frame (as before, offset to the right). */
export function rwsStation(p: Part, camo: THREE.Material) {
  p.add(camo, tr(cylY(0.22, 0.24, 0.12, 12), 1.1, 0.45, 0.15), 0xe8e8e8);
  p.add(camo, tr(box(0.3, 0.32, 0.5), 1.1, 0.67, 0.15), 0xf0f0f0);
  p.add(MAT.gunmetal(), tr(box(0.12, 0.14, 0.7), 0.92, 0.68, 0.35));
  p.add(MAT.dark(), tr(cylZ(0.035, 0.03, 1.1, 8), 0.92, 0.7, 1.15));
  p.add(MAT.dark(), tr(cylZ(0.05, 0.05, 0.12, 8), 0.92, 0.7, 1.7));
  p.add(MAT.gunmetal(), tr(box(0.18, 0.22, 0.3), 1.3, 0.68, 0.2));
  p.add(MAT.lens(), tr(box(0.12, 0.1, 0.02), 1.3, 0.7, 0.36));
  p.add(MAT.gunmetal(), tr(box(0.1, 0.18, 0.4), 1.1, 0.48, -0.2));
}
