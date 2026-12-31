// F-35C portrait for the M17 artwork. Unitless display poses, driven by the existing
// gallery controls. Credits and the original mesh revision are in ext/a2003/SOURCES.md.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

type Point = [number, number, number];
type Skin = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
type Face = (a: number, b: number, c: number, triangle: number) => Skin | undefined;

// Animated pieces share the GLB's buffers and material. Create every slot before the
// asynchronous load, since the model factory may have handed out clones by then.
function slot(parent: THREE.Object3D, source: Skin, name: string) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
  geometry.setIndex([]);
  const piece = new THREE.Mesh(geometry, source.material);
  piece.name = name;
  piece.castShadow = piece.receiveShadow = true;
  parent.add(piece);
  return piece;
}

function assignFaces(source: Skin, classify: Face) {
  const geo = source.geometry;
  const index = geo.getIndex()!;
  const buckets = new Map<Skin, number[]>();
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    const piece = classify(a, b, c, i / 3) ?? source;
    let faces = buckets.get(piece);
    if (!faces) buckets.set(piece, faces = []);
    faces.push(a, b, c);
  }
  for (const [piece, faces] of buckets) {
    const target = piece.geometry;
    if (piece !== source) {
      target.dispose();
      for (const [key, data] of Object.entries(geo.attributes)) target.setAttribute(key, data);
    }
    target.setIndex(faces);
    // A tight bound keeps the opposite wing from entering the frustum with this one.
    const box = new THREE.Box3(), p = new THREE.Vector3();
    for (const i of faces) box.expandByPoint(p.fromBufferAttribute(geo.attributes.position, i));
    target.boundingBox = box;
    target.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  }
}

function pivot(parent: THREE.Object3D, name: string, at: Point) {
  const hinge = new THREE.Group(), panel = new THREE.Group();
  hinge.name = name;
  hinge.position.fromArray(at);
  panel.position.copy(hinge.position).negate();
  parent.add(hinge);
  hinge.add(panel);
  return { hinge, panel };
}

function part(parent: THREE.Object3D, kind: string, side: number, at: Point, axis: Point, amount: number) {
  const { hinge, panel } = pivot(parent, 'f35c-' + kind + '-' + side, at);
  hinge.userData = { role: 'part', part: {
    kind, side, ax: new THREE.Vector3(...axis).normalize().toArray(), t: at, a: -amount, b: amount,
  } };
  return panel;
}

// Merge the coloured accents of each rigid piece into one draw.
function finish(parent: THREE.Object3D, name: string, shapes: [THREE.BufferGeometry, number][]) {
  const parts = shapes.map(([shape, tint]) => {
    const geo = shape.index ? shape.toNonIndexed() : shape;
    const n = geo.attributes.position.count, color = new THREE.Color(tint);
    const data = new Float32Array(n * 3);
    for (let i = 0; i < n; ++i) color.toArray(data, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(data, 3));
    geo.deleteAttribute('uv');
    return geo;
  });
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({
    roughness: .57, metalness: .24, vertexColors: true, side: THREE.DoubleSide,
  }));
  mesh.name = name;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function strip(path: Point[], radius: number) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p))),
    Math.max(4, path.length * 2), radius, 5, false);
}

function glassAndSill(near: THREE.Group) {
  const hood = near.getObjectByName('Hood')!;
  const glass = hood.children[0] as Skin;
  const { hinge, panel } = pivot(hood, 'f35c-display-glass', [0, -.225, 5.81]);
  hinge.userData = { role: 'canopyHinge', forwardOpen: true };
  // The second hood mesh is the painted surround. It stays on the fuselage.
  panel.add(glass);
  const shapes: [THREE.BufferGeometry, number][] = [];
  const rim: Point[] = [
    [0,.481,3.224],[.247,.438,3.236],[.444,.282,3.277],[.503,.194,3.301],
    [.52,.117,3.58],[.525,.04,3.859],[.513,-.072,4.255],[.488,-.229,4.809],
    [.437,-.232,5.113],[.366,-.235,5.467],[.246,-.238,5.75],[0,-.195,5.829],
  ];
  const edge = [...rim, ...rim.slice(1, -1).reverse().map(([x,y,z]): Point => [-x,y,z]), rim[0]];
  finish(panel, 'f35c-coaming-bead', [[strip(edge, .021), 0x343f4c],
    [strip(edge.map(([x,y,z]) => [x, y + .017, z]), .009), 0xa59876]]);
  for (const sign of [-1, 1]) {
    shapes.push([strip(rim.map(([x,y,z]) => [sign*x, y-.026, z]), .033), 0x242d37]);
    shapes.push([new THREE.BoxGeometry(.058, .07, .79).translate(sign*.355, -.185, 4.27), 0x424c54]);
  }
  // Dress the existing seat silhouette with a soft inset and two woven bands.
  shapes.push([new RoundedBoxGeometry(.36,.205,.085,1,.036).rotateX(-.27).translate(0,.259,4.005),0x687169]);
  for (const s of [-1,1]) {
    shapes.push([strip([[s*.12,.133,4.04],[s*.165,.052,4.092],[s*.165,-.174,4.16]], .026),0xa59d7a]);
  }
  finish(hood, 'f35c-sill', shapes);
  return glass;
}

function wing(plain: Skin, paint: Skin, far: Skin, nearGroup: THREE.Group, farGroup: THREE.Group, s: number) {
  const fold: Point = [s*4.708, -.55, 0];
  const tip = part(nearGroup, 'deckFold', s, fold, [0,0,1], s*74);
  const end = (x: number, y: number, z: number): Point => [s*x, y, z];
  finish(tip, 'f35c-outer-paint', [
    [strip([end(6.533,-.668,-3.05),end(6.533,-.66,-3.53),end(6.533,-.662,-4.45),end(6.533,-.69,-5.31)],.042),0x344052],
    [strip([end(6.46,-.624,-3.46),end(6.46,-.618,-3.97),end(6.46,-.623,-4.42)],.013),0xb2b8ac],
    [strip([end(6.547,-.659,-3.31),end(6.547,-.641,-3.45),end(6.547,-.641,-3.62)],.028),0xbe9653],
    [strip([end(6.46,-.71,-3.46),end(6.46,-.714,-3.97),end(6.46,-.71,-4.42)],.013),0x939b9d],
  ]);
  const outline = part(farGroup, 'deckFold', s, fold, [0,0,1], s*74);
  // Follow the seams that are already painted into the M2 art. The outer
  // trailing patch sits inside the display wing, so both poses compose.
  const edge: Point = [s*4.708,-.635,-4.414], axis: Point = [1,-.027*s,-.102*s];
  const flap = part(nearGroup, 'flap', s, edge, axis, -24);
  const ail = part(tip, 'ail', s, edge, axis, -20);
  const rud = part(nearGroup, 'rud', s, [s*1.4,-.475,-5.385], [.46*s,1,-.686], -25);
  const stab = part(nearGroup, 'stab', s, [s*1.67,-.641,-6.31], [1,0,0], -9);
  // Sink the inner rim slightly under the cheek so its open edge stays covered.
  stab.scale.x = 1.055;
  stab.position.x -= s * .217;
  const door = part(nearGroup, 'gdoor', s, [s*2.16,-.79,-2.25], [0,0,1], s*42);
  return {
    tip: slot(tip, paint, 'tip-skin'), edge: slot(tip, plain, 'tip-edge'),
    far: slot(outline, far, 'tip-outline'),
    flap: slot(flap, paint, 'inner-flap'), ail: slot(ail, paint, 'outer-flap'),
    rud: slot(rud, paint, 'rudder'), stab: slot(stab, paint, 'stabilizer'),
    door: slot(door, plain, 'wheel-cover'),
  };
}

// Only decorative fairings are added. The M17 display wheels and their paths are retained.
function wheelTrim(parent: THREE.Group, far: boolean) {
  const cover = part(parent, 'gleg', 0, [0,0,0], [1,0,0], 0);
  cover.parent!.userData.part.hide = .02;
  const pieces: [THREE.BufferGeometry, number][] = [];
  for (const side of [-1,1]) {
    const x = side*1.9;
    pieces.push([new THREE.CylinderGeometry(.125,.087,.67,8).translate(x,-1.16,-1.45),0x9ba4a9]);
    if (!far) {
      pieces.push([new THREE.CylinderGeometry(.12,.119,.068,10).translate(x,-1.41,-1.45),0x465965]);
      pieces.push([new THREE.CylinderGeometry(.185,.143,.24,10).translate(x,-.99,-1.45),0x394653]);
      pieces.push([strip([[x,-1.46,-1.46],[x,-1.39,-1.7],[x,-1.09,-1.93]],.043),0x7d8892]);
    }
  }
  finish(cover, 'f35c-wheel-fairings', pieces);
}

// The M2 dorsal overlay alone is 25,088 triangles. At middle distance, reuse
// vertices in small artwork-space cells, retaining just the surviving faces.
function spineLevels(near: THREE.Group, plain: Skin) {
  const lod = new THREE.LOD();
  lod.name = 'f35c-dorsal-finish';
  const high = slot(lod, plain, 'dorsal-full'), medium = slot(lod, plain, 'dorsal-mid');
  lod.addLevel(high, 0);
  lod.addLevel(medium, 32, .1);
  near.add(lod);
  function reduce() {
    const geo = high.geometry, index = geo.getIndex();
    if (!index?.count) return;
    const points = geo.attributes.position;
    const cells = new Map<number,number>();
    const snapped = new Int32Array(points.count).fill(-1);
    const remap = (i: number) => {
      if (snapped[i] >= 0) return snapped[i];
      const key = Math.round(points.getX(i)*18) + 64*Math.round(points.getZ(i)*12);
      if (!cells.has(key)) cells.set(key,i);
      return snapped[i] = cells.get(key)!;
    };
    const faces: number[] = [];
    for (let i = 0; i < index.count; i += 3) {
      const a = remap(index.getX(i)), b = remap(index.getX(i+1)), c = remap(index.getX(i+2));
      if (a !== b && a !== c && b !== c) faces.push(a,b,c);
    }
    medium.geometry.dispose();
    for (const [key, data] of Object.entries(geo.attributes)) medium.geometry.setAttribute(key,data);
    medium.geometry.setIndex(faces);
    medium.geometry.boundingSphere = geo.boundingSphere;
  }
  return { high, reduce };
}

// These are half-open face intervals, not vertex numbers. They follow the
// separate UV islands of the M17 painted mesh (both mirrored sides).
const trailing = [
  [1578,1620], [2104,2178], [4102,4144], [4611,4685], [6613,6655],
  [7122,7196], [9123,9165], [9631,9705], [10113,10128], [10213,10228],
];
const rudders = [[2463,2479], [4973,4989], [7490,7506], [9996,10012]];
const inside = (id: number, ranges: number[][]) => ranges.some(([start,end]) => id >= start && id < end);

function aftTrim(near: THREE.Group) {
  const metal: [THREE.BufferGeometry,number][] = [];
  for (const [depth, radius, width, color] of [
    [-5.64,.745,.029,0x373e48], [-5.69,.746,.014,0xa79273], [-5.74,.746,.013,0x636d88],
  ]) metal.push([new THREE.TorusGeometry(radius,width,4,40).translate(0,-.69,depth),color]);
  for (const s of [-1,1]) {
    metal.push([strip([[2.473*s,1.831,-5.94],[2.484*s,1.835,-6.35],[2.477*s,1.831,-6.952]],.039),0x47515e]);
    metal.push([strip([[2.49*s,1.844,-6.16],[2.496*s,1.843,-6.47],[2.492*s,1.844,-6.91]],.021),0xbb995d]);
    metal.push([strip([[1.403*s,-.47,-5.38],[1.945*s,.685,-6.177],[2.476*s,1.837,-6.966]],.036),0x272f38]);
    metal.push([strip([[1.52*s,-.643,-7.705],[1.593*s,-.63,-6.32],[1.687*s,-.63,-5.01]],.074),0x353d47]);
  }
  finish(near, 'f35c-exterior-trim', metal);
}

export function f35cPortrait(near: THREE.Group, far: THREE.Group, farBody: THREE.Mesh) {
  const low = farBody as Skin;
  const fixed = near.getObjectByName('fixed')!;
  const [plain, paint] = fixed.children as Skin[];
  const glass = glassAndSill(near);
  const left = wing(plain, paint, low, near, far, -1);
  const right = wing(plain, paint, low, near, far, 1);
  const spine = spineLevels(near, plain);
  const cover = part(near, 'gdoor', 0, [-.335,-1.39,4.04], [0,0,1], -64);
  const nose = slot(cover, plain, 'nose-cover');
  wheelTrim(near, false);
  wheelTrim(far, true);
  aftTrim(near);
  function closeUp() {
    // If an artist replaces the upstream asset, keep its original intact skin.
    if (plain.geometry.index?.count !== 28526*3 || paint.geometry.index?.count !== 10239*3) return;
    const p = plain.geometry.attributes.position;
    assignFaces(plain, (a,b,c,id) => {
      if (id >= 472 && id < 25560) return spine.high;
      if (id >= 25560 && id < 25780) return nose;
      if (id >= 25780 && id < 25980) return left.door;
      if (id >= 26048 && id < 26248) return right.door;
      if (id >= 27122 && id < 28046) return p.getX(a) < 0 ? left.edge : right.edge;
    });
    spine.reduce();
    const v = paint.geometry.attributes.position;
    assignFaces(paint, (a,b,c,id) => {
      const x = v.getX(a), side = x < 0 ? left : right;
      const inner = Math.min(Math.abs(x), Math.abs(v.getX(b)), Math.abs(v.getX(c)));
      const outer = Math.max(Math.abs(x), Math.abs(v.getX(b)), Math.abs(v.getX(c)));
      const tip = inner > 4.698;
      if (inside(id,trailing)) return tip ? side.ail : side.flap;
      if (tip) return side.tip;
      if (inside(id,rudders)) return side.rud;
      if (inner > 1.55 && outer > 2.59 && outer < 4.1 &&
          Math.max(v.getZ(a),v.getZ(b),v.getZ(c)) < -4.85) return side.stab;
    });
    // Slightly cooler satin finish. Keep the original markings and glass gradient.
    paint.material.color.setRGB(.93,1.04,1.14);
    paint.material.roughness = .52;
    paint.material.metalness = .17;
    if (paint.material.map) paint.material.map.anisotropy = 4;
    const tint = glass.geometry.attributes.color;
    for (let i = 0; i < tint.count; ++i) {
      const t = THREE.MathUtils.clamp((glass.geometry.attributes.position.getY(i)+.23)*1.3,0,1);
      tint.setXYZ(i, tint.getX(i)*(.63+.74*t), tint.getY(i)*(.97+.36*t), tint.getZ(i)*(1.61-.42*t));
    }
    tint.needsUpdate = true;
  }
  function distant() {
    if (low.geometry.index?.count !== 741*3) return;
    const p = low.geometry.attributes.position;
    assignFaces(low, (a,b,c) => {
      if (Math.min(Math.abs(p.getX(a)),Math.abs(p.getX(b)),Math.abs(p.getX(c))) > 4.70)
        return p.getX(a) < 0 ? left.far : right.far;
    });
    low.material.color.setRGB(.49,.55,.61);
    low.material.roughness = .62;
  }
  return { closeUp, distant };
}
