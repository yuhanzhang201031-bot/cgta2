/** A2-004. Display artwork only, in the existing model's local coordinates. */
import * as T from 'three';
import type { Ctx } from './models_air';
import { loftBody, pfPoint, ringPoint, sampleStation, latheZ, type Planform, type Station } from './airkit';
import { Part, MAT } from './kit';
import { Brushwork, type Brush } from './studioBrush';

const slate = 0x283646, silver = 0x9eacaf, ochre = 0xc59450, ink = 0x202935;
const sides = [-1, 1] as const;

// Cross sections of two solid painted fairings. The small overlap at the
// roots closes the strip of sky between the stabilizers and the aft body.
function fairings(c: Ctx, near: Part, far: Part) {
  const spine = [
    [2.42, 1.34, .26, .07, -.35], [1.30, 1.37, .52, .18, -.74],
    [.56, 1.39, .60, .21, -.86], [-1.32, 1.36, .64, .23, -.88],
    [-2.72, 1.37, .57, .27, -.74], [-3.95, 1.43, .44, .35, -.54],
    [-4.82, 1.43, .4, .5, -.42], [-5.92, 1.43, .42, .49, -.4],
    [-7.72, 1.51, .34, .43, -.35], [-8.18, 1.54, .30, .18, -.32],
    [-8.61, 1.55, .14, .04, -.24], [-8.87, 1.55, .045, -.025, -.135]
  ];
  for (const side of sides) {
    const rows: Station[] = spine.map(([z, x, w, top, bottom]) => ({
      f: (c.zN - z) / c.Lb, x: x * side, w, y: (top + bottom) / 2,
      t: (top - bottom) / 2, b: (top - bottom) / 2, n: 2.6, nb: 3.4
    }));
    near.add(c.paint, loftBody(rows, c.Lb, c.zN, 14, 30), 0xf1f5fa);
    far.add(c.paint, loftBody(rows, c.Lb, c.zN, 7, 10), 0xf1f5fa);
  }
}

function tailArt(c: Ctx, art: Brushwork, low: Brushwork) {
  const fin = c.s.fins[0];
  const plan: Planform = {
    rootX: 0, tipX: fin.h, rootLE: c.zN - c.k * fin.le0, tipLE: c.zN - c.k * fin.le1,
    rootC: c.k * fin.c0, tipC: c.k * fin.c1, tc: fin.tc
  };
  for (const side of sides) {
    const face = (normal: number, offset: number): Brush => (chord, span) => {
      const p = pfPoint(plan, span, chord, 1);
      return new T.Vector3(side * (fin.x + normal * (p.y + offset)), fin.y + p.x, p.z);
    };
    const at = face(1, .009), over = face(1, .014), inner = face(-1, .009);
    // A wrap on the fixed tip. The artwork stops clear of the moving rudder.
    art.patch(at, .014, .879, .99, .999, slate, 10, 2);
    art.patch(inner, .014, .879, .99, .999, slate, 10, 2);
    art.patch(inner, .015, .858, .99, .877, ochre, 10);
    art.patch(at, .015, .858, .99, .877, ochre, 10);
    art.patch(at, .015, .845, .99, .855, ink, 10);
    low.patch(at, .025, .875, .98, .994, slate, 4);
    low.patch(inner, .025, .875, .98, .994, slate, 4);
    for (let j = 0; j < 3; j++) {
      const x = .24 + j * .17;
      art.rule(over, x, .91, x + .12, .969, .027, silver, 3);
    }
    // Keep the lettering readable on both sides as viewed from outside.
    const stamp: Brush = (u, v) => {
      const span = .62 + .18 * v;
      const chord = T.MathUtils.lerp(plan.rootC, plan.tipC, span);
      return at(1 - (.85 - side * (u - .5) * .95) / chord, span);
    };
    for (const h of [.08, .5, .92]) art.rule(stamp, .065, h, h === .5 ? .365 : .45, h, .118, ink, 3);
    art.rule(stamp, .073, .025, .073, .978, .088, ink, 3);
    art.rule(stamp, .554, .024, .947, .979, .096, ink, 4);
    art.rule(stamp, .554, .979, .947, .024, .096, ink, 4);
    const number: Brush = (x, y) => {
      const span = .515 + .068 * y;
      const chord = T.MathUtils.lerp(plan.rootC, plan.tipC, span);
      return at(1 - (1.08 - side * (x-.5) * .49) / chord, span);
    };
    art.label(number, '004', 0, 0, 1, 1, ink);
    art.patch(at, .24, .272, .52, .313, slate, 5);
    art.patch(over, .26, .281, .5, .304, 0xa4aa8c, 5);
    art.rule(at, .678, .11, .678, .59, .007, ink, 6);
  }
}

function wingArt(p: Planform, art: Brushwork) {
  for (const side of sides) {
    const at: Brush = (span, chord) => {
      const pt = pfPoint(p, span, chord, 1);
      pt.x *= side;
      pt.y += .009;
      return pt;
    };
    art.patch(at, .96, .028, .998, .98, slate, 1, 10);
    art.patch(at, .951, .053, .958, .963, ochre, 1, 9);
    art.rule(at, .085, .118, .942, .12, .006, 0x3d4856, 14);
    art.rule(at, .108, .124, .108, .729, .004, ink, 10);
    // The narrow edge runs on the fixed side of each cut, even at full travel.
    art.rule(at, .063, .75, .598, .75, .006, ink, 8);
    art.rule(at, .625, .729, .947, .729, .008, ink, 7);
    for (const span of [.16,.21,.26]) {
      art.rule(at, span, .609, span + .02, .609, .006, slate);
      art.rule(at, span + .01, .598, span + .01, .62, .004, slate);
    }
  }
}

function noseArt(c: Ctx, art: Brushwork) {
  for (const side of sides) {
    const cheek: Brush = (z, angle) => {
      const p = ringPoint(sampleStation(c.s.body, (c.zN - z) / c.Lb), angle);
      return p.set((p.x + .009) * side, p.y, z);
    };
    const raised: Brush = (z, angle) => {
      const p = cheek(z, angle);
      p.x += side * .005;
      return p;
    };
    art.patch(cheek, 5.64, .39, 6.14, .492, slate, 5, 2);
    art.patch(raised, 5.69, .41, 6.09, .468, ochre, 4);
    art.tri(cheek(6.13,.348), cheek(6.34,.436), cheek(6.13,.52), ochre);
    art.patch(cheek, 6.31, -.018, 6.91, .099, slate, 6);
    art.patch(raised, 6.344, .006, 6.876, .072, 0xb0b49c, 6);
    art.edge(cheek, [[6.99,-.13],[7.55,-.13],[7.67,.28],[7.53,.4],[6.99,.4],[6.99,-.13]], .018, ink, 5);
    art.rule(cheek, 8.28, -1.48, 8.28, 1.48, .024, ink, 22);
  }
}

// Project short seam strips onto the fixed painted skin once per prototype.
// Only the decorative door groups move. The existing leg animations are retained.
function seamArt(c: Ctx, gear: T.Group, art: Brushwork) {
  const shells = c.near.children.filter(o => o instanceof T.Mesh && o.material === c.paint);
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0,1,0), 0, 4);
  const skin: Brush = (x, z) => {
    ray.ray.origin.set(x,-2,z);
    const hit = ray.intersectObjects(shells, false)[0];
    return new T.Vector3(x, (hit?.point.y ?? -.5) - .009, z);
  };
  for (const door of gear.children) {
    if (door.userData.role !== 'gdoor') continue;
    const { x, z } = door.position;
    if (Math.abs(x) > 1.8) door.position.y = skin(x,z).y + .035;
  }
  for (const x of [0, -c.s.gear.main.x, c.s.gear.main.x]) {
    const main = x !== 0, z = c.zN - (main ? c.s.gear.main.zf : c.s.gear.nose.zf) * c.k;
    const a = z - (main ? .7 : .8), b = z + (main ? .9 : .4), w = main ? .45 : .32;
    // Project each sample only once, then widen in the plane of the mark.
    const stripe = (x0: number, z0: number, dx: number, dz: number) => {
      const offset = new T.Vector3(dz, 0, -dx).setLength(.011);
      let p = skin(x0, z0);
      for (let i = 1; i <= 7; i++) {
        const q = skin(x0 + dx*i/7, z0 + dz*i/7);
        art.quad(p.clone().sub(offset), q.clone().sub(offset),
          q.clone().add(offset), p.clone().add(offset), ink);
        p = q;
      }
    };
    for (const u of [x-w, x, x+w]) stripe(u, a, 0, b-a);
    for (const v of [a,b]) stripe(x-w, v, 2*w, 0);
  }
}

function trim(c: Ctx, lowArt: Brushwork) {
  // Isolate shared kit materials before tinting this prototype.
  const cap = c.near.children.find(o => o instanceof T.Mesh && o.material === MAT.radome());
  if (cap instanceof T.Mesh) {
    cap.material = cap.material.clone();
    cap.material.color.setHex(0x555e68);
  }
  const glass = c.near.getObjectByName('canopy');
  glass?.traverse(o => {
    if (!(o instanceof T.Mesh) || !o.material.transparent || !o.material.color) return;
    o.material = o.material.clone();
    o.material.color.setHex(0x65919d);
    o.material.opacity = Math.min(.55, o.material.opacity + .14);
  });
  const low = new Part(.2);
  for (const ring of c.near.children) {
    if (!ring.userData.role?.startsWith('noz:cd:')) continue;
    const shell = ring.children[0];
    if (shell instanceof T.Mesh && shell.material.color) {
      shell.material = shell.material.clone();
      shell.material.color.setHex(0xa1afbc);
    }
    const { x,y,z } = ring.position;
    const length = z + c.L/2;
    // A flat painted shadow inside the distant rim, baked with the fin stripes.
    const end = new T.Vector3(x, y, z - length + .045);
    const point = (step: number) => {
      const a = step * Math.PI / 6;
      return new T.Vector3(x + Math.cos(a)*.519, y + Math.sin(a)*.519, end.z);
    };
    for (let i=0; i<12; i++) lowArt.tri(end, point(i), point(i+1), 0x101723, slate, slate);
    low.add(MAT.nozzle(), latheZ([[.13,.62],[-length+.1,.55],[-length,.53],[-length,.46]],12).translate(x,y,z));
  }
  low.build(c.far, false);
}

export function eagleExFinish(c: Ctx, wing: Planform, gear: T.Group) {
  const near = new Part(.2), far = new Part(.2);
  const art = new Brushwork(), low = new Brushwork();
  fairings(c, near, far);
  near.build(c.near);
  trim(c, low);
  noseArt(c, art);
  wingArt(wing, art);
  tailArt(c, art, low);
  seamArt(c, gear, art);
  const accents = new Part(.2);
  art.bake(accents);
  accents.build(c.near, false);
  low.bake(far);
  far.build(c.far, false);
}
