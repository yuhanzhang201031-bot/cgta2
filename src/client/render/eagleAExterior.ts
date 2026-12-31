/** A2-005 • F-15A exterior art. Built once with the factory prototype. */
import * as T from 'three';
import { loftBody, pfPoint, ringPoint, sampleStation, type Planform, type Station } from './airkit';
import { Part } from './kit';
import type { Ctx } from './models_air';
import { Brushwork, type Brush } from './studioBrush';

const navy = 0x203a59;
const mist = 0xd9e2df;
const gold = 0xd9a34d;
const seam = 0x364656;
const edge = 0x8495a6;

// A curved carrier for M17's own star and bars. The generic flat decal
// intersects the cheek and disappears halfway down its central disc.
export function eagleSideMark(c: Ctx, side: number) {
  const geometry = new T.PlaneGeometry(.76, .76, 10, 10);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = c.zN - c.Lb * .206 - side * p.getX(i);
    const y = p.getY(i) + .06;
    const s = sampleStation(c.s.body, (c.zN - z) / c.Lb);
    const rel = y - (s.y ?? 0);
    const n = (rel > 0 ? s.n : s.nb) ?? 2.2;
    const width = s.w * Math.pow(1 - Math.pow(Math.abs(rel) / (rel > 0 ? s.t : s.b), n), 1 / n);
    p.setXYZ(i, side * (width + .01), y, z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Sculpt the two uninterrupted shoulders under the fins. The narrow end
// blends into the existing outline ahead of the G2 decorative rings.
function shoulders(c: Ctx, side: number, hi: Part, lo: Part) {
  const spine: Station[] = [
    [.41, 1.32, .02, .29, .17, .19],
    [.51, 1.36, .02, .47, .32, .30],
    [.67, 1.38, .04, .47, .36, .35],
    [.77, 1.41, .05, .45, .46, .35],
    [.88, 1.48, .04, .43, .48, .36],
    [.945, 1.52, .025, .373, .454, .327],
    [.977, 1.54, -.032, .318, .282, .238],
    [1, 1.53, -.069, .19, .094, .104],
  ].map(([f, x, y, w, t, b]) => ({ f, x: side * x, y, w, t, b, n: 2.65, nb: 2.45 }));
  hi.add(c.paint, loftBody(spine, c.Lb, c.zN, 16, 24), 0xe3edf6);
  lo.add(c.paint, loftBody(spine, c.Lb, c.zN, 8, 8), 0xe3edf6);
}

// Map strokes to fixed skin only. The rudder starts at 70% chord.
function finPaint(c: Ctx, side: number, art: Brushwork, distant: Brushwork) {
  const f = c.s.fins[0];
  const plan: Planform = {
    rootX: 0, tipX: f.h, rootLE: c.zN - c.k * f.le0, tipLE: c.zN - c.k * f.le1,
    rootC: f.c0 * c.k, tipC: f.c1 * c.k, tc: f.tc
  };
  const coat = (offset: number, face = side): Brush => (chord, height) => {
    const q = pfPoint(plan, height, chord, face > 0 ? -1 : 1);
    return new T.Vector3(side * f.x + face * offset - q.y, f.y + q.x, q.z);
  };
  const base = coat(.009);
  const ink = coat(.016);
  for (const face of [side, -side]) {
    const paint = coat(.009, face);
    art.patch(paint, .012, .877, .988, .997, navy, 10, 1, 0x365b7c);
    art.patch(paint, .014, .854, .985, .876, gold, 10);
    art.patch(paint, .015, .844, .985, .854, mist, 10);
    for (const x of [.265, .50, .735]) art.badge(coat(.016, face), x, .936, .083, .037, mist);
    const band = coat(.021, face);
    distant.patch(band, .006, .86, .994, .997, navy, 4);
    distant.patch(band, .01, .83, .99, .86, gold, 4);
  }
  art.patch(base, .012, .075, .047, .836, edge, 2, 6);
  // Lettering is upright on each outer face and has a level baseline.
  const stencil: Brush = (x, y) => {
    const chord = T.MathUtils.lerp(plan.rootC, plan.tipC, y);
    const front = T.MathUtils.lerp(plan.rootLE, plan.tipLE, y);
    const center = plan.rootLE - plan.rootC * .652;
    return ink((front - center + side * x) / chord, y);
  };
  art.label(stencil, 'EA', -.405, .514, .81, .179, 0x182638);
  art.label(stencil, '005', -.27, .361, .54, .091, 0x1c2b39);
  art.patch(stencil, -.26, .332, .26, .342, mist, 6);
  art.patch(base, .083, .139, .648, .15, seam, 6);
  art.patch(base, .085, .15, .48, .164, edge, 6);
  art.patch(base, .642, .21, .659, .562, seam, 1, 4);
}

function wingPaint(plan: Planform, side: number, art: Brushwork, distant: Brushwork) {
  const coat = (offset: number): Brush => (span, chord) => {
    const q = pfPoint(plan, span, chord, 1);
    q.x *= side;
    q.y += offset;
    return q;
  };
  const top = coat(.009);
  art.patch(top, .066, .012, .996, .06, 0x8598ad, 11, 3);
  art.patch(top, .067, .062, .995, .069, seam, 12);
  art.patch(top, .954, .073, .998, .929, navy, 2, 7);
  art.patch(top, .932, .077, .948, .695, gold, 1, 6);
  art.patch(top, .069, .699, .926, .712, 0x657484, 10);
  art.patch(top, .078, .716, .925, .726, 0xb6c2ca, 10);
  art.edge(top, [[.16,.19],[.24,.19],[.285,.28],[.285,.57],[.16,.57],[.16,.19]], .005, seam, 4);
  art.edge(top, [[.31,.23],[.48,.24],[.53,.33],[.53,.56],[.31,.56],[.31,.23]], .004, seam, 4);
  for (const span of [.17,.201,.232]) art.patch(top, span, .517, span + .014, .532, edge);
  distant.patch(coat(.02), .94, .065, .996, .9, navy, 1, 3);
}

// Frame accents join the original glass before the fixed windscreen is split off.
export function eagleSeal(part: Part, glass: Brush, origin: T.Vector3) {
  const art = new Brushwork();
  const seal: Brush = (u, a) => {
    const point = glass(u, a).sub(origin);
    point.x += .016 * Math.cos(a);
    point.y += .016 * Math.sin(a);
    return point;
  };
  art.patch(seal, .276, .02, .29, Math.PI - .02, seam, 1, 24);
  art.patch(seal, .29, .02, .295, Math.PI - .02, edge, 1, 24);
  for (const side of [-1, 1]) {
    const rail: Brush = (u, a) => seal(u, side > 0 ? a : Math.PI - a);
    art.patch(rail, .19, .028, .91, .132, 0x253441, 20);
    art.patch(rail, .19, .132, .91, .153, 0xaa9273, 20);
    art.patch(rail, .31, .075, .76, .093, edge, 10);
  }
  art.bake(part);
}

// The marks on the belly are paint on the closed skin. Sample only the
// unanimated fuselage, before the existing prototype batching step.
function doorSeams(c: Ctx, art: Brushwork) {
  const shell = c.near.children.filter(o => o instanceof T.Mesh && o.material === c.paint);
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 1, 0), 0, 5);
  const g = c.s.gear;
  const stroke = (x: number, z: number, halfWidth: number, halfLength: number) => {
    const outline = new Brushwork();
    let complete = true;
    const surface: Brush = (u, v) => {
      ray.ray.origin.set(x + u, -3, z + v);
      const hit = ray.intersectObjects(shell, false)[0];
      if (!hit) {
        complete = false;
        return ray.ray.origin.clone();
      }
      hit.point.y -= .014;
      return hit.point;
    };
    const w = halfWidth, h = halfLength;
    outline.edge(surface, [[-w, -h], [-w, h], [w, h], [w, -h], [-w, -h]], .017, seam, 5);
    outline.rule(surface, 0, -h, 0, h, .013, seam, 4);
    outline.rule(surface, -.11, h - .06, .11, h - .06, .024, edge, 2);
    if (complete) {
      art.p.push(...outline.p);
      art.c.push(...outline.c);
    }
  };
  stroke(0, c.zN - c.k * g.nose.zf - .20, .297, .59);
  for (const side of [-1, 1]) stroke(side * (g.main.x - .167), c.zN - c.k * g.main.zf + .661, .262, .655);
}

function skinPaint(c: Ctx, side: number, art: Brushwork) {
  const coat = (lift: number): Brush => (f, angle) => {
    const point = ringPoint(sampleStation(c.s.body, f), angle);
    point.x = side * (point.x + lift * Math.cos(angle));
    point.y += lift * Math.sin(angle);
    point.z = c.zN - c.Lb * f;
    return point;
  };
  const skin = coat(.009);
  art.patch(skin, .126, -1.56, .1276, 1.56, seam, 1, 24);
  art.patch(skin, .161, 1.04, .202, 1.574, 0x364753, 6, 5);
  art.patch(skin, .19, .655, .289, .728, seam, 12);
  art.patch(coat(.014), .206, .676, .261, .7, gold, 8);
  art.patch(skin, .24, .08, .249, .166, 0xc6864b, 2);
  art.patch(skin, .251, .08, .263, .105, seam, 2);
  art.patch(skin, .251, .14, .267, .163, seam, 2);
  // Satin surround on the outside, clear of the existing nozzle art.
  const deck = coat(.013);
  art.patch(deck, .827, .748, .996, 1.40, 0x687783, 9, 8);
  art.patch(deck, .872, 1.405, .996, 1.568, 0x596473, 6, 3);
  const panel = coat(.021);
  for (const f of [.852, .903, .962, .989]) {
    art.patch(panel, f, .795, f + .0019, 1.393, 0x354453, 1, 8);
    art.patch(panel, f + .002, .795, f + .003, 1.393, edge, 1, 8);
  }
  art.patch(panel, .848, 1.188, .995, 1.204, seam, 9);
}

export function eagleFinish(c: Ctx, wing: Planform) {
  const hi = new Part(.2), lo = new Part(.2);
  const art = new Brushwork(), distant = new Brushwork();
  // Tint the existing nose on both meshes. An overlapping cap sparkles
  // when its cross sections diverge from the lower-detail body.
  const nose = new T.Color(0xb2bfcb);
  for (const root of [c.near, c.far]) {
    for (const mesh of root.children) {
      if (!(mesh instanceof T.Mesh) || mesh.material !== c.paint) continue;
      const { position, color } = mesh.geometry.attributes;
      if (!color) continue;
      for (let i = 0; i < position.count; i++) {
        if (position.getZ(i) > c.zN - c.Lb * .127) color.setXYZ(i, nose.r, nose.g, nose.b);
      }
    }
  }
  doorSeams(c, art);
  for (const side of [-1, 1]) {
    shoulders(c, side, hi, lo);
    finPaint(c, side, art, distant);
    wingPaint(wing, side, art, distant);
    skinPaint(c, side, art);
  }
  art.bake(hi);
  distant.bake(lo);
  hi.build(c.near, false);
  lo.build(c.far, false);
}
