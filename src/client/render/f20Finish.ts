import * as T from 'three';
import { windscreen } from './serviceBays';
import { Brushwork, dot, finish } from './studioBrush';

// F-20 showroom artwork. All positions are local to the stock M18 visual mesh.
function trim(parent: T.Object3D, name: string, paint: Brushwork) {
  const mesh = new T.Mesh(paint.geometry(), finish(true));
  mesh.name = 'f20-' + name;
  mesh.userData.noHit = true;
  parent.add(mesh);
  return mesh;
}

function fitGlazing(near: T.Group, far: T.Group, canopy: T.Group, paneMaterial: T.Material) {
  const hinge = canopy.children.find(o => o.userData.role === 'canopyHinge');
  if (!(hinge instanceof T.Group)) return;
  const glass = hinge.children.find(o => o instanceof T.Mesh && o.material.isMeshPhysicalMaterial);
  const pane = near.children.find(o => o instanceof T.Mesh && o.userData.genericCabin && o.material === paneMaterial);
  if (!(glass instanceof T.Mesh) || !(pane instanceof T.Mesh)) return;

  // Both upper corners used to intersect the sloping front pane. Move only
  // the translucent prop, keeping the camera, pilot and display anchors.
  pane.position.y -= .039;
  pane.position.z -= .062;
  const shoe = new Brushwork();
  const mount = (x: number, y: number) => dot(x, y, 0).applyQuaternion(pane.quaternion).add(pane.position);
  shoe.patch(mount, -.121, -.108, .121, -.088, 0x242c32, 1, 1, 0x606970);
  for (const side of [-1, 1]) {
    shoe.patch(mount, side * .109, -.102, side * .118, -.028, 0x364048, 1, 1, 0x677279);
    const a = mount(side * .117, -.103), b = mount(side * .117, -.035);
    shoe.quad(a, b, dot(side * .131, .722, a.z - .068), dot(side * .131, .716, a.z + .018), 0x29343b);
  }
  trim(near, 'pane-shoe', shoe).userData.genericCabin = true;

  // Read the sill directly from the closed lid. Keep the original glazing
  // topology and isolate the new tint from the other aircraft.
  const mat = glass.material.clone() as T.MeshPhysicalMaterial;
  mat.color.setHex(0x7595a3);
  mat.opacity = .49;
  mat.roughness = .13;
  mat.iridescence = .09;
  mat.envMapIntensity = 1.23;
  glass.material = mat;
  const pos = glass.geometry.getAttribute('position');
  let stride = 1;
  while (stride < pos.count && pos.getZ(stride) === pos.getZ(0)) stride++;
  const last = pos.count - stride;
  if (last <= 0 || stride < 3) return;
  const seal = new Brushwork();
  for (const side of [-1, 1]) {
    const rail = (row: number, height: number) => {
      const i = row + (side > 0 ? 0 : stride - 1);
      const p = new T.Vector3().fromBufferAttribute(pos, i);
      const q = new T.Vector3().fromBufferAttribute(pos, i + (side > 0 ? 1 : -1));
      p.lerp(q, height);
      p.x += side * (.008 + .004 * Math.sin(Math.PI * height));
      return p;
    };
    for (let i = 0; i < last; i += stride) {
      seal.patch(rail, i, 0, i + stride, .56, 0x242d32, 1, 1, 0x535f67);
      seal.patch(rail, i, .56, i + stride, .76, 0x75838a, 1, 1, 0x59646a);
      seal.patch(rail, i, .76, i + stride, .88, 0x222b30);
    }
  }
  // Bind the leading edge of the movable half, including when raised.
  const split = .282;
  const rim = (j: number, u: number) => {
    const row = u * last / stride, i = Math.floor(row) * stride + j;
    const p = new T.Vector3().fromBufferAttribute(pos, i);
    p.lerp(new T.Vector3().fromBufferAttribute(pos, i + stride), row % 1);
    const angle = Math.PI * j / (stride - 1);
    p.x += .009 * Math.cos(angle);
    p.y += .009 * Math.sin(angle);
    return p;
  };
  for (let j = 0; j < stride - 1; j++) {
    seal.patch(rim, j, split, j + 1, split + .006, 0x343c40, 1, 1, 0x879298);
    seal.patch(rim, j, split + .006, j + 1, split + .012, 0x616b70, 1, 1, 0x19242a);
  }
  trim(hinge, 'sill', seal);
  // Split behind the existing bow, so the windscreen stays over the prop
  // throughout the display animation. Reuse the game's vertex interpolator.
  const station = T.MathUtils.lerp(pos.getZ(0), pos.getZ(last), split);
  windscreen(hinge, canopy, station);

  // M18 bakes a separate closed colour shell for distance. Split the same
  // outline there and use the stock display pose to keep both LODs in sync.
  const distant = far.children.find(o => o instanceof T.Mesh && o.material === finish(false));
  if (!(distant instanceof T.Mesh)) return;
  // There is no interior mesh at distance. Use a translucent silhouette
  // over the existing paint gradient instead of adding another cabin.
  const distantTint = (distant.material as T.MeshStandardMaterial).clone();
  distantTint.transparent = true;
  distantTint.opacity = .72;
  distantTint.depthWrite = false;
  distantTint.forceSinglePass = true;
  distant.material = distantTint;
  distant.renderOrder = glass.renderOrder;
  const pivot = new T.Group();
  pivot.name = 'f20-distant-lid';
  pivot.position.copy(hinge.position);
  pivot.userData.role = 'part';
  pivot.userData.part = {
    kind: 'canopy', side: 0, ax: [1, 0, 0], a: 0, b: T.MathUtils.radToDeg(-.85),
    t: pivot.position.toArray(),
  };
  far.add(pivot);
  pivot.add(distant);
  distant.position.copy(pivot.position).negate();
  windscreen(pivot, far, station);
}

function aftFinish(group: T.Group, fine: boolean) {
  // Blend the broad, inherited tail paint into the single circular lip.
  const shell = group.children.find(o => o.userData.e9Body === 'f20');
  if (!(shell instanceof T.Mesh)) return;
  const g = shell.geometry, pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const z = -pos.getZ(i);
    if (z < 6.54) continue;
    const x = pos.getX(i), y = pos.getY(i) + .04, radius = Math.hypot(x, y);
    if (radius < .25) continue;
    const blend = T.MathUtils.smoothstep(z, 6.54, 6.92);
    const scale = T.MathUtils.lerp(1, .43 / radius, blend);
    pos.setXY(i, x * scale, y * scale - .04);
  }
  // Keep the factory normals on the remainder of the painted shell.
  const original = g.getAttribute('normal').clone();
  g.computeVertexNormals();
  const normals = g.getAttribute('normal');
  for (let i = 0; i < pos.count; i++) {
    if (pos.getZ(i) >= -6.54) normals.setXYZ(i, original.getX(i), original.getY(i), original.getZ(i));
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();

  const paint = new Brushwork();
  const circle = (a: number, radius: number, z: number) =>
    dot(Math.cos(a) * radius, Math.sin(a) * radius - .04, z);
  const count = fine ? 48 : 16;
  // Flat painted shadow on the outside end face, behind the unmodified lip.
  const face = (a: number, r: number) => circle(a, r, -7.016);
  for (let i = 0; i < count; i++) {
    const a = Math.PI * 2 * i / count, b = Math.PI * 2 * (i + 1) / count;
    paint.tri(face(0, 0), face(b, .435), face(a, .435), 0x0c1015, 0x3a3636, 0x3a3636);
  }
  if (fine) {
    const cuff = (a: number, u: number) => circle(a, .488 - .039 * u, -6.852 - .205 * u);
    for (let i = 0; i < 24; i++) {
      const a = Math.PI * i / 12, b = Math.PI * (i + 1) / 12;
      const front = (t: number, r: number) => circle(t, r, -6.852);
      const edge = (t: number, r: number) => circle(t, r, -7.057);
      paint.patch(front, a, .402, b, .488, 0x3b3938, 2, 1, 0x969493);
      paint.patch(edge, a, .404, b, .449, 0x353639, 2, 1, 0x777779);
      paint.patch(cuff, a, 0, b, .12, 0x9c9690, 2, 1, 0x554f4d);
      paint.patch(cuff, a, .12, b - .019, 1, i % 2 ? 0x59585a : 0x686565, 2, 1, 0x39383b);
      paint.patch(cuff, b - .019, .12, b, 1, 0x272a30);
    }
  }
  trim(group, 'aft-trim', paint);
}

function coverSeams(near: T.Group) {
  const gear = near.getObjectByName('gear');
  if (!gear) return;
  const seams = new Brushwork();
  for (const leg of gear.children) {
    if (leg.userData.role !== 'gleg') continue;
    const { x, z } = leg.position;
    const side = Math.sign(x) || 1;
    const nose = x === 0;
    // The exterior line follows the local slope under each hinge.
    const skin = (u: number, v: number) => {
      const y = nose ? -.519 + .033 * v + .79 * u * u : -.332 - .02 * u - .035 * v;
      return dot(x + side * u, y - .007, z + v);
    };
    const outline: [number, number][] = nose ? [
      [-.17, -.59], [-.095, -.76], [.095, -.76], [.17, -.59],
      [.17, .39], [.13, .44], [-.13, .44], [-.17, .39], [-.17, -.59],
    ] : [
      [-.224, .03], [-.165, -.042], [.144, -.042], [.182, .023],
      [.182, .43], [.12, .56], [-.15, .56], [-.224, .43], [-.224, .03],
    ];
    // Inset the surface inside a thin chamfer so the underlying generic
    // maintenance rectangles never cross the door outline.
    const centre = skin(0, nose ? -.12 : .25);
    for (let i = 1; i < outline.length; i++) {
      const [u, v] = outline[i - 1], [s, t] = outline[i];
      const inset = (q: number, f: number) => {
        const a = T.MathUtils.lerp(u, s, q), b = T.MathUtils.lerp(v, t, q);
        return skin(a * f, T.MathUtils.lerp(centre.z - z, b, f));
      };
      seams.patch(inset, 0, .94, 1, 1, 0xa0a8af, 3, 1, 0x71797f);
      seams.patch(inset, 0, .02, 1, .94, 0xb6bfc5, 3, 3, 0xb6bfc5);
      seams.tri(centre, inset(0, .02), inset(1, .02), 0xb6bfc5);
    }
    const detail = (u: number, v: number) => skin(u, v).add(dot(0, -.002, 0));
    seams.edge(detail, outline, .005, 0x676d73, 4);
    for (const xSign of [-1, 1]) {
      const offset = xSign * (nose ? .134 : .147);
      for (const v of nose ? [-.53, -.26, .03, .31] : [.065, .22, .39]) {
        seams.badge(detail, offset, v, .006, .006, 0x7c858b, 4, 1);
      }
    }
    // Edge and inset travel with the existing painted door on the leg.
    const leaf = new Brushwork();
    const panel = (u: number, v: number) =>
      dot(side * (nose ? .143 : .212) + (side > 0 ? .031 : -.007), -v, u);
    const span = nose ? .14 : .33, depth = nose ? .34 : .26;
    leaf.patch(panel, -span, .087, span * .78, depth, 0x6c777e, 1, 1, 0x96a0a5);
    const inset = (u: number, v: number) => panel(u, v).add(dot(side * .002, 0, 0));
    leaf.patch(inset, -span + .018, .106, span * .78 - .018, depth - .018, 0xc7cecf);
    trim(leg, 'door-edge', leaf);
  }
  trim(near, 'wheel-seams', seams).material = finish(false);
}

export function finishF20(near: T.Group, far: T.Group, canopy: T.Group, paneMaterial: T.Material) {
  fitGlazing(near, far, canopy, paneMaterial);
  coverSeams(near);
  aftFinish(near, true);
  aftFinish(far, false);
}
