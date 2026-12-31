// Finer landing-gear parts for the aircraft builder (models_air landingGear): nose-wheel fork, cantilever stub axle
// for single main wheels, oleo gland nut, steering collar, brake housings with their lines, hub bolts, side brace
// with its retraction jack, and stiffeners on the inside of the bay doors. All of it lives in the gear leg's own
// group (the near detail), so it folds away with the leg and is not drawn at range.
import * as THREE from 'three';
import { Part, box } from './kit';
import { rod } from './airkit';

export interface LegMats { leg: THREE.Material; chrome: THREE.Material; dark: THREE.Material }
export interface LegShape {
  /** axle height relative to the pivot (negative), strut radius, wheel radius and width */
  axle: number; strutR: number; r: number; ww: number;
  nose: boolean; twin: boolean; tandem: boolean;
  /** +1 / -1 for a main leg on the aircraft's left / right, 0 on the centre line */
  side: number;
  /** the leg folds sideways: a wide side brace would swing up through the wing */
  sideways?: boolean;
}

/** Where the chromed piston ends and how far a single main wheel sits outboard of the strut. */
export function legLayout(s: LegShape) {
  const single = !s.twin && !s.tandem;
  const fork = single && s.nose;
  const cantilever = single && !s.nose && s.side !== 0;
  const pistonTop = s.axle * 0.555;
  // a fork crown sits just above the tyre; the piston ends there instead of running into the wheel
  let pistonBottom = s.axle * 1.005;
  if (fork) pistonBottom = Math.min(pistonTop - 0.08, s.axle + s.r + 0.08);
  const wheelX = cantilever ? s.side * (s.ww * 0.5 + s.strutR * 1.5) : 0;
  return { single, fork, cantilever, pistonTop, pistonBottom, wheelX };
}

const cylX = (r: number, l: number, seg = 10) => new THREE.CylinderGeometry(r, r, l, seg).rotateZ(Math.PI / 2);
const cylY = (r: number, l: number, seg = 10) => new THREE.CylinderGeometry(r, r, l, seg);

/** Extra parts on one leg. `wheels` are the wheel centres (x, z) relative to the leg, as built. */
export function legDetail(p: Part, m: LegMats, s: LegShape, wheels: [number, number][]) {
  const L = legLayout(s), { axle, strutR, r, ww } = s;
  // gland nut where the piston leaves the cylinder, and a grease line down the outer cylinder
  p.add(m.leg, cylY(strutR * 1.32, 0.035, 12).translate(0, L.pistonTop, 0));
  p.add(m.dark, rod(new THREE.Vector3(strutR * 1.2, axle * 0.05, 0), new THREE.Vector3(strutR * 1.2, L.pistonTop + 0.03, 0), 0.006, 4));
  if (L.fork) {
    // fork crown across the top of the tyre, two arms down to the axle ends, axle nuts
    const y0 = L.pistonBottom, hx = ww * 0.5 + 0.035;
    p.add(m.leg, box(hx * 2 + 0.05, 0.07, 0.12).translate(0, y0, 0));
    for (const sx of [-1, 1]) {
      p.add(m.leg, rod(new THREE.Vector3(sx * hx, y0, 0), new THREE.Vector3(sx * hx, axle, 0.02), 0.026, 6));
      p.add(m.dark, cylX(0.035, 0.03, 8).translate(sx * (hx + 0.03), axle, 0.02));
    }
  }
  if (s.nose) {
    // steering collar and its two small actuators, taxi-light housing
    const yc = axle * 0.25;
    p.add(m.leg, cylY(strutR * 1.7, 0.09, 14).translate(0, yc, 0));
    for (const sx of [-1, 1]) p.add(m.chrome, rod(new THREE.Vector3(sx * strutR * 1.7, yc, 0), new THREE.Vector3(sx * strutR * 2.4, yc + 0.05, -0.18), 0.014, 5));
    p.add(m.leg, box(0.14, 0.1, 0.1).translate(0, axle * 0.4, 0.07));
  }
  if (L.cantilever) {
    // stub axle from the knuckle at the bottom of the piston out to the wheel, with the knuckle block
    p.add(m.leg, box(strutR * 2.4, 0.12, strutR * 2.4).translate(0, axle, 0));
    p.add(m.leg, cylX(0.045, Math.abs(L.wheelX) + ww * 0.45, 10).translate(L.wheelX * 0.5 + s.side * ww * 0.2, axle, 0));
  }
  if (!s.nose) {
    // side brace from the strut to the bay wall with its folding knee, and the retraction jack beside it
    const inb = s.side === 0 ? 1 : -s.side;
    const a = new THREE.Vector3(0, axle * 0.4, 0), wide = s.sideways ? 0.3 : 1, knee = new THREE.Vector3(inb * 0.32 * wide, axle * 0.2, -0.05), top = new THREE.Vector3(inb * 0.55 * wide, -0.02, -0.08);
    p.add(m.leg, rod(a, knee, 0.024, 6)); p.add(m.leg, rod(knee, top, 0.024, 6));
    p.add(m.dark, new THREE.SphereGeometry(0.035, 6, 4).translate(knee.x, knee.y, knee.z));
    const j0 = new THREE.Vector3(0, axle * 0.22, -strutR * 1.1), j1 = new THREE.Vector3(inb * 0.1, -0.03, -0.35), jm = j0.clone().lerp(j1, 0.55);
    p.add(m.leg, rod(j1, jm, 0.04, 8)); p.add(m.chrome, rod(jm, j0, 0.018, 6));
    // brake housing on the inboard face of each wheel, its caliper pistons and the hydraulic line up the strut
    for (const [wx, wz] of wheels) {
      const bx = wx + inb * ww * 0.42;
      p.add(m.dark, cylX(r * 0.5, 0.07, 14).translate(bx, axle, wz));
      for (let k = 0; k < 4; k++) { const t = (k / 4) * Math.PI * 2 + 0.4; p.add(m.leg, cylX(0.03, 0.05, 6).translate(bx + inb * 0.04, axle + Math.cos(t) * r * 0.36, wz + Math.sin(t) * r * 0.36)); }
      p.add(m.dark, rod(new THREE.Vector3(bx + inb * 0.03, axle + r * 0.4, wz), new THREE.Vector3(inb * strutR * 1.1, L.pistonTop, 0), 0.008, 4));
    }
    p.add(m.dark, rod(new THREE.Vector3(inb * strutR * 1.1, L.pistonTop, 0), new THREE.Vector3(inb * strutR * 1.1, -0.02, 0), 0.008, 4));
  }
  // hub bolts on the outer face of every wheel
  for (const [wx, wz] of wheels) {
    const out = wx === 0 ? (s.side || 1) : Math.sign(wx);
    const fx = wx + out * ww * 0.47;
    for (let k = 0; k < 8; k++) { const t = (k / 8) * Math.PI * 2; p.add(m.dark, cylX(0.016, 0.03, 6).translate(fx, axle + Math.cos(t) * r * 0.3, wz + Math.sin(t) * r * 0.3)); }
  }
}

/** Stiffening ribs and an actuator lug on the inside face of a bay door (door frame: hinge at the origin, hanging -y). */
export function doorDetail(p: Part, bay: THREE.Material, dw: number, dl: number, sd: number) {
  const x = -sd * 0.03;
  for (let k = 0; k < 3; k++) p.add(bay, box(0.03, dw * 0.9, 0.025).translate(x, -dw * 0.5, -dl * 0.35 + k * dl * 0.35));
  p.add(bay, box(0.03, 0.025, dl * 0.9).translate(x, -dw * 0.55, 0));
  p.add(bay, box(0.05, 0.06, 0.06).translate(x - sd * 0.02, -dw * 0.2, 0));
}

/**
 * Static dischargers ("wicks"): thin rods trailing aft from a wing or fin tip's trailing edge. `at` is the trailing
 * edge point, `out` the outboard direction in the same frame (the rod leans a little outboard as on real aircraft).
 */
export function wick(p: Part, mat: THREE.Material, at: THREE.Vector3, out: THREE.Vector3, len = 0.16) {
  const b = at.clone().add(new THREE.Vector3(0, 0, -len)).addScaledVector(out, len * 0.18);
  p.add(mat, rod(at.clone().add(new THREE.Vector3(0, 0, 0.02)), b, 0.005, 4));
  p.add(mat, new THREE.SphereGeometry(0.009, 4, 3).translate(b.x, b.y, b.z));
}
