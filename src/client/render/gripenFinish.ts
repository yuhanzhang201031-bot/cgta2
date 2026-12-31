// Gripen display trim. All dimensions below are local to the existing art rig.
import * as T from 'three';
import { M, MAT, Part, box, cylX, prism } from './kit';
import { rod } from './airkit';
import { windscreen } from './serviceBays';
import type { Ctx } from './models_air';

const half = .36;
const aft = -.86;
const sill = -.493;
const roof = -.424;
const forward = (u: number) => .333 - .69 * u;
const satin = () => M('gripen:wheel-trim', () => new T.MeshStandardMaterial({
  vertexColors: true, roughness: .67, metalness: .23,
}));
const enamel = () => M('gripen:oleo', () => new T.MeshStandardMaterial({
  color: 0x87949b, roughness: .68, metalness: .28,
}));

// The wing's leading edge crosses the old rectangular doors. Both leaves and
// the lip now follow one swept outline, including when the silhouette LOD is on.
function shoulder(side: number) {
  const span = half + .043;
  const corner = span - .062;
  const outline: [number, number][] = [
    [-corner, aft - .055], [corner, aft - .055], [span, aft + .022],
    [span, forward(span) - .032], [corner, forward(corner) + .042],
    [-corner, forward(-corner) + .042], [-span, forward(-span) - .032], [-span, aft + .022],
  ];
  const section = prism(outline.map(([u,z]) => [side * u, z]), -.139 - roof, 0, roof, 0);
  const p = section.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < -.2) continue;
    const u = side * p.getX(i);
    const z = p.getZ(i);
    const flare = 1.5 * u;
    p.setX(i, side * flare);
    p.setZ(i, z < aft + .05 ? z - .62 : z - forward(u) + .263 - .78 * flare);
  }
  section.computeVertexNormals();
  return section;
}

function door(paint: T.Material, side: number, edge: number, detail: boolean) {
  const dir = side * edge;
  const leaf = new T.Group();
  leaf.name = 'gripen-main-door';
  leaf.position.set(dir * half, sill, 0);
  leaf.userData = { role: 'gdoor', ax: [0, 0, 1], ang: -dir * Math.PI / 2 };
  const panels = new Part();
  const at = (u: number) => forward(edge * (half - u));
  function contour(margin: number, y: number, thickness: number) {
    const a = margin, b = half - margin;
    return prism([
      [-dir * a, aft + margin], [-dir * b, aft + margin],
      [-dir * b, at(b) - margin], [-dir * a, at(a) - margin],
    ], thickness, 0, y, 0).rotateZ(dir * Math.PI / 2);
  }
  panels.add(paint, contour(.007, -.011, .022), 0xe3e8e9);
  if (detail) {
    panels.add(satin(), contour(.033, .011, .008), 0x3c4e58);
    for (const u of [.061, half - .06]) {
      const z = at(u) - .09, start = aft + .06;
      panels.add(satin(), box(.013, .018, z - start)
        .translate(-dir * .024, -u, (z + start) / 2), 0x8e9c9f);
    }
    for (const z of [-.736, -.493, -.249]) {
      panels.add(satin(), box(.016, half - .088, .022)
        .translate(-dir * .025, -half / 2, z), 0x819095);
    }
    for (const z of [-.693, -.306]) {
      panels.add(satin(), box(.033, .071, .067)
        .translate(-dir * .021, -.042, z), 0x5d7077);
    }
  }
  // Recess the backing strip behind the joint, out of the path of the raised ribs.
  if (detail && edge < 0) {
    panels.add(satin(), box(.009, .034, at(half) - aft - .03)
      .translate(-dir * .017, -half, (at(half) + aft) / 2), 0x202c33);
  }
  panels.build(leaf, detail);
  return leaf;
}

function wheelPocket(paint: T.Material, position: T.Vector3, detail: boolean) {
  const side = Math.sign(position.x);
  const pocket = new T.Group();
  pocket.name = 'gripen-wheel-pocket';
  pocket.position.set(position.x, 0, position.z);
  const trim = new Part();
  trim.add(paint, shoulder(side), 0xdde3e6);
  if (detail) {
    trim.add(satin(), prism([
      [-side * half, aft], [side * half, aft],
      [side * half, forward(half)], [-side * half, forward(-half)],
    ], .012, 0, roof - .009, 0), 0x1f2c36);
    for (const z of [-.71, -.53, -.35]) {
      trim.add(satin(), box(.62, .021, .022).translate(0, roof - .017, z), 0x52646e);
    }
    trim.add(satin(), box(.27, .026, .265).translate(0, roof - .013, 0), 0x455760);
    trim.add(satin(), cylX(.038, .29, 12).translate(0, roof + .006, 0), 0x667985);
  }
  for (const end of [aft, forward(0)]) {
    const slope = end === aft ? 0 : forward(1) - forward(0);
    const lip = box(.76 * Math.hypot(1, slope), roof - sill, .024)
      .rotateY(-side * Math.atan(slope)).translate(0, (roof + sill) / 2, end);
    trim.add(paint, lip, 0x87949c);
  }
  for (const edge of [-1, 1]) {
    const x = side * edge * half;
    const z = forward(edge * half);
    trim.add(paint, box(.038, roof - sill, z - aft + .044)
      .translate(x, (roof + sill) * .5, (z + aft) * .5), 0x909ca2);
    if (detail) {
      for (const t of [-.693, -.306]) {
        trim.add(satin(), rod(new T.Vector3(x, sill, t - .052),
          new T.Vector3(x, sill, t + .052), .024, 8), 0x89999e);
      }
    }
    pocket.add(door(paint, side, edge, detail));
  }
  trim.build(pocket, detail);
  return pocket;
}

// The rim and cap share the original wheel pivot, even in intermediate poses.
export function gripenHub(p: Part, offset: number, axle: number, r: number) {
  const side = Math.sign(offset);
  const at = (u: number) => offset + side * r * u;
  const rim = new T.TorusGeometry(.49 * r, .026 * r, 6, 24).rotateY(Math.PI / 2);
  p.add(MAT.dark(), rim.translate(at(.202), axle, 0));
  p.add(satin(), cylX(.182 * r, .055 * r, 16).translate(at(.274), axle, 0), 0x46525c);
  p.add(satin(), cylX(.112 * r, .024 * r, 14).translate(at(.31), axle, 0), 0xa2abae);
  for (let i = 0; i < 8; i++) {
    const angle = (i + .5) * Math.PI / 4;
    p.add(MAT.dark(), cylX(.046 * r, .022 * r, 8).translate(
      at(.21), axle + .4 * r * Math.cos(angle), .4 * r * Math.sin(angle)));
  }
}

export function finishGripen(c: Ctx, gear: T.Group, canopy: T.Group, leg: T.Material, lining: T.Material) {
  // Do not recolour shared kit materials or affect another aircraft's prototype.
  for (const parent of [gear, c.far]) {
    for (const group of parent.children) {
      const role = group.userData.role;
      if (role !== 'gleg' && role !== 'gdoor') continue;
      for (const mesh of group.children) {
        if (mesh instanceof T.Mesh && (mesh.material === leg || mesh.material === lining)) {
          mesh.material = enamel();
        }
      }
    }
  }
  for (const pivot of gear.children.filter(o => o.userData.role === 'gleg' && o.position.x)) {
    gear.add(wheelPocket(c.paint, pivot.position, true));
    c.far.add(wheelPocket(c.paint, pivot.position, false));
  }
  // Split at the existing forward bow. The transparent screen stays on the sill.
  const hinge = canopy.children.find(o => o.userData.role === 'canopyHinge') as T.Group | undefined;
  if (hinge) {
    const panel = c.s.canopy;
    const bow = T.MathUtils.lerp(panel.zf0, panel.zf1, panel.bows[0]);
    windscreen(hinge, canopy, c.zN - c.k * bow - hinge.position.z);
  }
}
