// Main battle tanks, rebuilt from each variant's own geometry (src/shared/tankgeo.ts).
// Every tank is built from its published hull length, width, deck height, ground clearance, track width, road wheel
// count/diameter and sprocket/idler layout, a hull side profile (upper and lower glacis, rear plate), sponsons over
// the tracks and a turret lofted through the variant's own plan outlines (flat-faced special armour, wedge add-on
// modules, welded or cast domes with ERA). The gun pivots at the variant's trunnion; its muzzle node sits where the
// simulation spawns the shell (physics.muzzlePos uses the same numbers).
// Running gear: dual road wheels on trailing arms, toothed sprockets, idlers, return rollers and individual track
// links that run round the real wheel path; at range a textured belt on the same path replaces the links.
import * as THREE from 'three';
import { dressHull, patinaTreads } from '../ext/e13-tanks';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { VehicleDef } from '../../shared/vehicles';
import { BREECH, Ring, TANK_GEO, TankGeo, TrackKind, WheelPattern, ringHalf, trackTop } from '../../shared/tankgeo';
import { MAT, Part, box, cylX, cylY, cylZ, mirrorX, sphere, tr } from './kit';
import { skinMaterial } from './skins';
import { hubMetal, hubPaint, hullTrim, roofTrim, wornEdges, fieldPacks, fieldSkirts } from './groundFinish';
import type { GroundModel } from './models_ground';

// ------------------------------------------------------------------------------------------- helpers
const shade = (g: THREE.BufferGeometry, hex: number) => {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};

/** Solid of revolution about the x axis from a profile of [x, radius] points (x across the vehicle). */
function latheX(profile: [number, number][], seg = 24) {
  const g = new THREE.LatheGeometry(profile.map(([x, r]) => new THREE.Vector2(Math.max(0.0005, r), x)), seg);
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** Solid of revolution about the z axis from a profile of [z, radius] points (profile height maps to +z). */
function latheZ(profile: [number, number][], seg = 24) {
  const g = new THREE.LatheGeometry(profile.map(([z, r]) => new THREE.Vector2(Math.max(0.0005, r), z)), seg);
  g.rotateX(Math.PI / 2);
  return g;
}

// ------------------------------------------------------------------------------------------- track path
/** Centre line of a track loop in the side plane (z forward, y up), sampled every DS metres, counter-clockwise. */
export interface TrackPath { z: Float32Array; y: Float32Array; a: Float32Array; len: number; ds: number }
const PATHS = new Map<string, TrackPath>();
export const trackPathOf = (key: string) => PATHS.get(key);
const DS = 0.02;

function convexHull(p: [number, number][]) {
  const pts = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: [number, number][] = [], hi: [number, number][] = [];
  for (const q of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = pts.length - 1; i >= 0; i--) { const q = pts[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  return lo.slice(0, -1).concat(hi.slice(0, -1)); // counter-clockwise
}

/**
 * Track loop round a set of wheels (circles in z,y at their rim radius), offset by half the track thickness.
 * The top run sags between its supports (the sprocket, idler and return rollers).
 */
function buildPath(circles: { z: number; y: number; r: number }[], supports: number[], th: number): TrackPath {
  const raw: [number, number][] = [];
  for (const c of circles) for (let k = 0; k < 72; k++) { const a = (k / 72) * Math.PI * 2; raw.push([c.z + Math.cos(a) * (c.r + th / 2), c.y + Math.sin(a) * (c.r + th / 2)]); }
  const hull = convexHull(raw);
  // resample at DS
  const per: number[] = [0];
  for (let i = 1; i <= hull.length; i++) { const a = hull[i - 1], b = hull[i % hull.length]; per.push(per[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const L = per[per.length - 1], n = Math.round(L / DS);
  const zs = new Float32Array(n), ys = new Float32Array(n);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = (i / n) * L;
    while (per[j + 1] < s) j++;
    const a = hull[j], b = hull[(j + 1) % hull.length], t = (s - per[j]) / Math.max(1e-6, per[j + 1] - per[j]);
    zs[i] = a[0] + (b[0] - a[0]) * t; ys[i] = a[1] + (b[1] - a[1]) * t;
  }
  // sag on the top run between supports
  const sup = supports.slice().sort((a, b) => a - b);
  const yTop = Math.max(...circles.map((c) => c.y)) ;
  for (let i = 0; i < n; i++) {
    if (ys[i] < yTop) continue;
    for (let k = 0; k < sup.length - 1; k++) {
      const a = sup[k], b = sup[k + 1];
      if (zs[i] > a && zs[i] < b) { ys[i] -= Math.min(0.05, 0.025 * (b - a)) * Math.sin(Math.PI * (zs[i] - a) / (b - a)); break; }
    }
  }
  // re-measure after the sag and store tangent angles
  const ang = new Float32Array(n);
  let len = 0;
  for (let i = 0; i < n; i++) {
    const p = (i + n - 1) % n, q = (i + 1) % n;
    ang[i] = Math.atan2(ys[q] - ys[p], zs[q] - zs[p]);
    len += Math.hypot(zs[q] - zs[i], ys[q] - ys[i]);
  }
  return { z: zs, y: ys, a: ang, len, ds: len / n };
}

/** Clipped plan corners: real rim highlights without a second draw per link.
 * x across, y to the wheel, z along the belt. */
function clippedShoe(w:number,h:number,l:number,chamfer:number) {
  const a=w/2,b=l/2,c=Math.min(a*.3,b*.36,chamfer),pos:number[]=[],idx:number[]=[];
  const ring=[[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]];
  for(const side of [-1,1]) for(const [x,z] of ring)pos.push(x*(side===1?.985:1),side*h/2,z);
  for(let i=1;i<7;i++)idx.push(0,i,i+1,8,8+i+1,8+i);
  for(let i=0;i<8;i++){const j=(i+1)%8;idx.push(i,8+j,j,i,8+i,8+j);}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);
  const faces=g.toNonIndexed();g.dispose();faces.computeVertexNormals();return faces;
}
const treadSurface = new THREE.DataTexture(new Uint8Array([
  255,175,136,255, // weathered link body
  255,242, 12,255, // rubber contact pad
  255,198, 95,255, // recessed connector
  255, 92,215,255, // polished contact rib
]),4,1,THREE.RGBAFormat);
treadSurface.colorSpace=THREE.NoColorSpace;treadSurface.magFilter=THREE.NearestFilter;
treadSurface.minFilter=THREE.NearestFilter;treadSurface.needsUpdate=true;

function linkGeometry(tw: number, pitch: number, kind: TrackKind) {
  const parts: THREE.BufferGeometry[] = [];
  const add=(raw:THREE.BufferGeometry,c:number,swatch:number)=>{
    const g=raw.index?raw.toNonIndexed():raw;if(g!==raw)raw.dispose();
    const n=g.attributes.position.count,uv=new Float32Array(n*2);
    for(let i=0;i<n;i++){uv[i*2]=(swatch+.5)/4;uv[i*2+1]=.5;}
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2));parts.push(shade(g,c));
  };
  add(clippedShoe(tw*.9,.054,pitch*.9,.019),0x5b594f,0);
  if(kind==='pads'){
    for(const sx of [-1,1]){
      add(tr(clippedShoe(tw*.354,.029,pitch*.77,.011),sx*tw*.24,-.039,0),0x292b2b,1);
      add(tr(box(.064,.056,pitch*.34),sx*tw*.46,.006,pitch*.46),0x4c4a43,2);
      add(tr(box(.017,.019,pitch*.22),sx*tw*.494,.017,pitch*.46),0x828077,3);
    }
    add(tr(box(.1,.06,pitch*.34),0,.009,pitch*.45),0x4c4840,2);
  }else{
    for(const sx of [-1,1]){
      add(tr(clippedShoe(tw*.419,.033,pitch*.255,.009).rotateY(sx*.24),sx*tw*.214,-.04,-pitch*.105),0x777367,3);
      add(tr(box(.061,.052,pitch*.32),sx*tw*.456,.007,pitch*.412),0x4b473e,2);
    }
    for(const k of [-1,1]) add(tr(box(tw*.18,.055,pitch*.22),k*tw*.122,.006,pitch*.36),0x514d42,2);
  }
  add(tr(clippedShoe(.064,.127,pitch*.392,.008),0,.088,-pitch*.052),0x67655b,0);
  const g=mergeGeometries(parts)!;parts.forEach(p=>p.dispose());
  wornEdges(g);
  patinaTreads(g, tw, pitch);
  return g;
}

let linkMat: THREE.MeshStandardMaterial | null = null;
const linkMaterial=()=> (linkMat??=new THREE.MeshStandardMaterial({
  vertexColors:true,roughness:1,metalness:1,roughnessMap:treadSurface,metalnessMap:treadSurface,envMapIntensity:1.12,
}));

/** Belt following a path (far detail): the link texture scrolls along it like the old belts. */
function beltFromPath(path: TrackPath, width: number, thick: number, pitch = 0.64) {
  const n = path.z.length, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const hw = width / 2;
  const ring = Array.from({ length: n + 1 }, (_, i) => {
    const k = i % n, a = path.a[k];
    // inward normal (towards the wheels) of a counter-clockwise loop
    return { z: path.z[k], y: path.y[k], nz: -Math.sin(a), ny: Math.cos(a), u: (i * path.ds) / pitch };
  });
  const add = (x: number, y: number, z: number, u: number, v: number) => { pos.push(x, y, z); uv.push(u, v); return pos.length / 3 - 1; };
  const quad = (a: number, b: number, c: number, d: number) => idx.push(a, b, c, b, d, c);
  // Use the angular changes to keep the ends round and to skip redundant
  // straight samples. The old pair of unconnected ribbons leaked terrain
  // through the outside face of the moving track at grazing angles.
  for (let i = 0; i < n;) {
    const A = ring[i];
    let end=i+1;
    while(end<n && end-i<12 && A.ny*ring[end].ny+A.nz*ring[end].nz>.983)end++;
    const B = ring[end]; i=end;
    const o = (r: typeof A, x: number, inset: number) => add(x, r.y - r.ny * thick / 2 + r.ny * inset, r.z - r.nz * thick / 2 + r.nz * inset, r.u, (x + hw) / width);
    let a = o(A, -hw, 0), b = o(A, hw, 0), c = o(B, -hw, 0), d = o(B, hw, 0); quad(a, b, c, d);
    a = o(A, -hw, thick); b = o(A, hw, thick); c = o(B, -hw, thick); d = o(B, hw, thick); quad(a, c, b, d);
    for (const side of [-1,1]) {
      const edge=(r:typeof A,t:number)=>add(side*hw,r.y+r.ny*thick*(t-.5),r.z+r.nz*thick*(t-.5),r.u,.085+t*.305);
      a=edge(A,0);b=edge(A,1);c=edge(B,0);d=edge(B,1);
      if(side>0)quad(a,b,c,d);else quad(a,c,b,d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** Places every link of one track at its position on the loop; `off` is how far the track has run (metres). */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _ax = new THREE.Vector3(1, 0, 0);
export function placeLinks(mesh: THREE.InstancedMesh, path: TrackPath, off: number) {
  const n = mesh.count, pitch = path.len / n, N = path.z.length;
  for (let i = 0; i < n; i++) {
    let s = (i * pitch - off) % path.len; if (s < 0) s += path.len;
    const f = s / path.ds, k = Math.floor(f) % N, k2 = (k + 1) % N, t = f - Math.floor(f);
    const z = path.z[k] + (path.z[k2] - path.z[k]) * t, y = path.y[k] + (path.y[k2] - path.y[k]) * t;
    let a1 = path.a[k], a2 = path.a[k2]; if (a2 - a1 > Math.PI) a2 -= Math.PI * 2; else if (a1 - a2 > Math.PI) a2 += Math.PI * 2;
    const a = a1 + (a2 - a1) * t;
    // link +z along the loop tangent (z,y) = (cos a, sin a): a turn of -a about x
    _q.setFromAxisAngle(_ax, -a);
    _p.set(0, y, z);
    mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
  }
  mesh.instanceMatrix.needsUpdate = true;
}

// ------------------------------------------------------------------------------------------- wheels
/**
 * Dual road wheel (two tyred discs with a gap for the guide horns), axis along x. Built with its outer face
 * towards +x and mirrored for the left side.
 */
function roadWheel(camo: THREE.Material, R: number, w: number, sx: number, pattern: WheelPattern) {
  const g = new THREE.Group();
  const p = new Part(0.3);
  const hardware=hubMetal();
  const gap = Math.min(0.11, w * 0.2), wd = (w - gap) / 2;
  const tyre = (x0: number, x1: number) => latheX([[x0, R * 0.83], [x0, R - 0.02], [x0 + 0.015, R], [x1 - 0.015, R], [x1, R - 0.02], [x1, R * 0.83]], 28);
  const rim = (x0: number, x1: number) => latheX([[x0, R * 0.86], [x1, R * 0.86]], 28);
  // outer disc (+x): tyre, rim, dished disc down to a raised hub with a bolt circle and hub cap
  const o0 = gap / 2, o1 = gap / 2 + wd;
  p.add(MAT.rubber(), tyre(o0, o1)); p.add(hardware, rim(o0, o1),0x424442);
  p.add(camo, latheX([[o1, R * 0.86], [o1 - 0.035, R * 0.6], [o1 - 0.045, R * 0.36], [o1 + 0.005, R * 0.3], [o1 + 0.03, R * 0.22], [o1 + 0.055, R * 0.17], [o1 + 0.06, 0.0005]], 28), 0xe9e9e4);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; p.add(hardware, tr(cylX(0.018, 0.03, 5), o1 + 0.012, Math.cos(a) * R * 0.26, Math.sin(a) * R * 0.26),0x282a27); }
  p.add(hardware, tr(cylX(R * 0.09, 0.03, 10), o1 + 0.07, 0, 0),0x615f53);
  if (pattern === 'ribbed') for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + 0.2; p.add(camo, box(0.03, R * 0.4, 0.045).translate(o1 - 0.025, R * 0.56, 0).rotateX(a), 0xdcdcd4); }
  hubPaint(p,o1,R,pattern);
  if(pattern==='rubber')p.add(MAT.rubber(),latheX([[o0,R*.72],[o1,R*.72],[o1,R*.84]],22));
  // The invisible inner tyre and dish do not need the full exterior bevel count.
  p.add(MAT.rubber(),mirrorX(latheX([[o0,R*.81],[o0,R*.981],[o1,R*.981],[o1,R*.81]],16)));
  p.add(camo,mirrorX(latheX([[o1,R*.86],[o1-.02,R*.4],[o1,.001]],12)),0xd0d0c8);
  p.add(hardware,cylX(R*.2,gap+.02,10),0x40413d);
  p.build(g);
  g.scale.x = sx;
  g.userData.r = R;
  return g;
}

/** Twin-ring toothed drive sprocket. */
function driveSprocket(camo: THREE.Material, R: number, w: number, teeth: number, sx: number) {
  const g = new THREE.Group();
  const p = new Part(0.3);
  const shape = new THREE.Shape();
  const root = R * 0.86, tip = R * 1.04;
  for (let k = 0; k < teeth; k++) {
    const a0 = (k / teeth) * Math.PI * 2, da = (Math.PI * 2) / teeth;
    const pts: [number, number][] = [[root, a0], [root, a0 + da * 0.32], [tip, a0 + da * 0.42], [tip, a0 + da * 0.58], [root, a0 + da * 0.68]];
    pts.forEach(([r, a], i) => { const x = Math.cos(a) * r, y = Math.sin(a) * r; if (k === 0 && i === 0) shape.moveTo(x, y); else shape.lineTo(x, y); });
  }
  shape.closePath();
  const hole = new THREE.Path(); hole.absarc(0, 0, R * 0.55, 0, Math.PI * 2, true); shape.holes.push(hole);
  const ringW = Math.min(0.06, w * 0.12);
  for (const o of [-w * 0.32, w * 0.32]) {
    const gg = new THREE.ExtrudeGeometry(shape, { depth: ringW, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 6 });
    gg.translate(0, 0, -ringW / 2); gg.rotateY(Math.PI / 2); gg.translate(o, 0, 0);
    p.add(MAT.gunmetal(), gg);
  }
  // carrier drum between the rings, outer cover with bolt ring and hub
  p.add(camo, latheX([[-w * 0.3, R * 0.6], [w * 0.3, R * 0.6]], 20), 0xd8d8d0);
  const o = w * 0.42;
  p.add(camo, latheX([[o - 0.04, R * 0.62], [o, R * 0.55], [o + 0.03, R * 0.3], [o + 0.05, 0.0005]], 20), 0xe6e6e0);
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; p.add(MAT.dark(), tr(cylX(0.02, 0.03, 6), o + 0.012, Math.cos(a) * R * 0.45, Math.sin(a) * R * 0.45)); }
  p.add(MAT.gunmetal(), tr(cylX(R * 0.12, 0.06, 10), o + 0.05, 0, 0));
  p.build(g);
  g.scale.x = sx;
  g.userData.r = R;
  return g;
}

/** Idler: twin dished discs with lightening holes on a hub (outer face +x, mirrored for the left side). */
function idlerWheel(camo: THREE.Material, R: number, w: number, sx: number) {
  const g = new THREE.Group();
  const p = new Part(0.3);
  const gap = Math.min(0.11, w * 0.2), wd = (w - gap) / 2, x0 = gap / 2, x1 = gap / 2 + wd;
  const ring = () => latheX([[x0, R * 0.84], [x0, R], [x1, R], [x1, R * 0.84]], 28);
  p.add(MAT.gunmetal(), ring()); p.add(MAT.gunmetal(), mirrorX(ring()));
  p.add(camo, latheX([[x1, R * 0.86], [x1 - 0.04, R * 0.62], [x1 - 0.05, R * 0.34], [x1 + 0.02, R * 0.22], [x1 + 0.05, 0.0005]], 24), 0xe2e2dc);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + 0.26; p.add(MAT.dark(), tr(cylX(R * 0.11, 0.012, 10), x1 - 0.044, Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5)); }
  p.add(camo, mirrorX(latheX([[x1, R * 0.86], [x1, 0.0005]], 16)), 0xd0d0c8);
  p.add(MAT.gunmetal(), cylX(R * 0.2, gap + 0.02, 12));
  p.build(g);
  g.scale.x = sx;
  g.userData.r = R;
  return g;
}

function returnRoller(R: number, w: number) {
  const g = new THREE.Group(), p = new Part(0.3);
  p.add(MAT.rubber(), latheX([[-w / 2, R * 0.7], [-w / 2, R], [w / 2, R], [w / 2, R * 0.7]], 16));
  p.add(MAT.gunmetal(), latheX([[-w / 2, R * 0.72], [-w / 2 - 0.02, R * 0.3], [-w / 2 - 0.03, 0.0005]], 12));
  p.add(MAT.gunmetal(), latheX([[w / 2 + 0.03, 0.0005], [w / 2 + 0.02, R * 0.3], [w / 2, R * 0.72]], 12));
  p.build(g);
  g.userData.r = R;
  return g;
}


// ------------------------------------------------------------------------------------------- loft
/** Full closed outline from a right-hand half (front centre -> rear centre on the -x side), mirrored to +x. */
function fullLoop(half: [number, number][]): [number, number][] {
  const left = half.slice(1, -1).reverse().map(([x, z]) => [-x, z] as [number, number]);
  return [...half, ...left];
}

/**
 * Solid through horizontal rings with the same point count (closed loops in x,z). Side faces are flat facets
 * (or smooth for cast shapes); the bottom and top are capped. Faces are oriented outward per triangle.
 */
function loftRings(rings: { y: number; pts: [number, number][] }[], smooth = false) {
  const pos: number[] = [];
  const n = rings[0].pts.length;
  const cen = rings.map((r) => { let x = 0, z = 0; for (const [a, b] of r.pts) { x += a; z += b; } return [x / n, z / n]; });
  const tri = (a: number[], b: number[], c: number[], out: number[]) => {
    // orient away from the ring centre line
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3, mz = (a[2] + b[2] + c[2]) / 3;
    // centre line point at this height
    let k = 0; while (k < rings.length - 2 && rings[k + 1].y < my) k++;
    const t = Math.max(0, Math.min(1, (my - rings[k].y) / Math.max(1e-6, rings[k + 1].y - rings[k].y)));
    const cx = cen[k][0] + (cen[k + 1][0] - cen[k][0]) * t, cz = cen[k][1] + (cen[k + 1][1] - cen[k][1]) * t;
    if (nx * (mx - cx) + nz * (mz - cz) < 0) out.push(...a, ...c, ...b); else out.push(...a, ...b, ...c);
  };
  for (let k = 0; k < rings.length - 1; k++) {
    const A = rings[k], B = rings[k + 1];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const a = [A.pts[i][0], A.y, A.pts[i][1]], b = [A.pts[j][0], A.y, A.pts[j][1]];
      const c = [B.pts[i][0], B.y, B.pts[i][1]], d = [B.pts[j][0], B.y, B.pts[j][1]];
      tri(a, b, d, pos); tri(a, d, c, pos);
    }
  }
  // caps
  const cap = (r: { y: number; pts: [number, number][] }, up: boolean) => {
    if (r.pts.every(([x, z]) => Math.abs(x) < 1e-4 && Math.abs(z) < 1e-4)) return;
    const idx = THREE.ShapeUtils.triangulateShape(r.pts.map(([x, z]) => new THREE.Vector2(x, z)), []);
    for (const [i, j, k] of idx) {
      const a = [r.pts[i][0], r.y, r.pts[i][1]], b = [r.pts[j][0], r.y, r.pts[j][1]], c = [r.pts[k][0], r.y, r.pts[k][1]];
      const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
      if ((ny > 0) === up) pos.push(...a, ...b, ...c); else pos.push(...a, ...c, ...b);
    }
  };
  cap(rings[0], false); cap(rings[rings.length - 1], true);
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (smooth) {
    // weld for smooth normals on the cast dome sides (caps stay flat enough at this size)
    g = mergeVerts(g);
  }
  g.computeVertexNormals();
  return g;
}

function mergeVerts(g: THREE.BufferGeometry) {
  const p = g.attributes.position, map = new Map<string, number>(), idx: number[] = [], out: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    let v = map.get(k);
    if (v === undefined) { v = out.length / 3; map.set(k, v); out.push(p.getX(i), p.getY(i), p.getZ(i)); }
    idx.push(v);
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); r.setIndex(idx);
  return r;
}

/** Side profile [z, y] extruded across x from -w/2 to w/2 (flat-shaded). */
function profileX(pts: [number, number][], w: number, bevel = 0.03) {
  const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
  g.rotateY(-Math.PI / 2); g.translate(w / 2 - bevel, 0, 0);
  return g;
}

/** Front centre z of the turret at a height (interpolated through the rings). */
function frontAt(g: TankGeo, y: number) {
  const fz = g.rings.map((r) => ({ y: r.y, z: Math.max(...ringHalf(g, r).map((p) => p[1])) }));
  let k = 0; while (k < fz.length - 2 && fz[k + 1].y < y) k++;
  const a = fz[k], b = fz[k + 1], t = Math.max(0, Math.min(1, (y - a.y) / (b.y - a.y)));
  return a.z + (b.z - a.z) * t;
}
/** Half width of the turret at a height and z (faceted outline, -x side), for placing side equipment. */
function sideAt(g: TankGeo, y: number, z: number) {
  const h = g.rings.reduce((best, r) => (Math.abs(r.y - y) < Math.abs(best.y - y) ? r : best), g.rings[0]);
  const pts = ringHalf(g, h);
  let w = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    if ((z - z0) * (z - z1) <= 0 && z0 !== z1) w = Math.max(w, Math.abs(x0 + (x1 - x0) * (z - z0) / (z1 - z0)));
  }
  return w || 1.4;
}

// ------------------------------------------------------------------------------------------- running gear
const TH = 0.09; // track thickness

interface Gear { tx: number; trackTop: number; wheelY: number; wz: number[]; zs: number; zi: number }

function runningGear(def: VehicleDef, g: TankGeo, hull: Part, near: Part, far: Part, camo: THREE.Material,
  wheels: THREE.Object3D[], nearG: THREE.Group, farG: THREE.Group, tracks: THREE.Object3D[]): Gear {
  const { L, W } = g, tw = g.trackW, tx = W / 2 - tw / 2 - (g.skirt === 'armour' ? 0.09 : 0.04);
  const rw = g.wheelR, wy = rw + TH;
  const [sd, sy, Rs] = g.sprocket, [id, iy, Ri] = g.idler;
  const front = !!g.frontEngine;
  const zs = front ? L / 2 - sd : -L / 2 + sd, zi = front ? -L / 2 + id : L / 2 - id;
  const zF = Math.max(zs, zi), zR = Math.min(zs, zi);
  const rF = zF === zi ? Ri : Rs, rR = zR === zi ? Ri : Rs;
  // road wheels between the end wheels
  const z1 = zF - rF - rw * 0.62 - 0.08, z0 = zR + rR + rw * 0.62 + 0.08;
  const n = g.wheels, wz: number[] = [];
  if (g.spacing === 'pairs') {
    // bogie pairs (Merkava): wheels close in each pair, larger gaps between pairs
    const np = Math.ceil(n / 2), inPair = 2 * rw + 0.07, pairStep = (z1 - z0 - inPair) / Math.max(1, np - 1);
    for (let k = 0; k < np; k++) { wz.push(z0 + k * pairStep); if (wz.length < n) wz.push(z0 + k * pairStep + inPair); }
  } else {
    const step = Math.max(2 * rw + 0.05, (z1 - z0) / Math.max(1, n - 1)), span = step * (n - 1);
    for (let i = 0; i < n; i++) wz.push((z0 + z1) / 2 - span / 2 + i * step);
  }
  // return rollers under the top run
  const top = trackTop(g, TH);
  const rr = 0.1, nr = g.rollers;
  const rz: number[] = [];
  for (let k = 0; k < nr; k++) rz.push(nr === 1 ? (zF + zR) / 2 : zR + 0.75 + (k / (nr - 1)) * (zF - zR - 1.5));
  const topAt = (z: number) => { const ya = zR === zs ? sy + Rs : iy + Ri, yb = zF === zs ? sy + Rs : iy + Ri; return ya + (yb - ya) * (z - zR) / (zF - zR) + TH / 2; };
  const circles = [{ z: zs, y: sy, r: Rs }, { z: zi, y: iy, r: Ri }, ...wz.map((z) => ({ z, y: wy, r: rw }))];
  const path = buildPath(circles, [zR, ...rz, zF], TH);
  PATHS.set(def.id, path);
  const pitch = g.track === 'pads' ? 0.19 : 0.17, nLinks = Math.round(path.len / pitch);
  const lg = linkGeometry(tw, path.len / nLinks, g.track);
  for (const sx of [-1, 1]) {
    const im = new THREE.InstancedMesh(lg, linkMaterial(), nLinks);
    im.position.x = sx * tx; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
    // Static per-shoe colour variation travels with each link without per-frame colour work.
    const wear = new THREE.Color();
    for (let i = 0; i < nLinks; i++) {
      const tone = .78 + ((i*37+(sx<0?13:0))%17)/79;
      const dry=((i*23+(sx<0?5:0))%19)/180;
      im.setColorAt(i, wear.setRGB(tone+dry*.32,tone-dry*.09,tone-dry*.46));
    }
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    placeLinks(im, path, 0);
    im.userData.role = `links:${sx > 0 ? 1 : 0}:${def.id}`;
    nearG.add(im);
    const belt = new THREE.Mesh(beltFromPath(path, tw, TH).translate(sx * tx, 0, 0), MAT.trackBelt());
    belt.castShadow = true; belt.receiveShadow = true; belt.userData.side = sx > 0 ? 1 : 0;
    farG.add(belt); tracks.push(belt);
    // the same belt inside the near detail: shown instead of the individual links past LINK_LOD (game.ts), which
    // drops about 29,000 triangles and the per-frame link placement per tank at middle distance
    const mid = new THREE.Mesh(belt.geometry, MAT.trackBelt());
    mid.castShadow = true; mid.receiveShadow = true; mid.visible = false; mid.userData.role = 'beltnear'; mid.userData.side = belt.userData.side;
    nearG.add(mid); tracks.push(mid);
    const ax = sx * (tx - tw / 2 - 0.07), dir = front ? -1 : 1, armLen = Math.min(0.55, rw * 1.5), ang = 0.4;
    for (let i = 0; i < n; i++) {
      const z = wz[i];
      const w = roadWheel(camo, rw, tw * 0.92, sx, g.wheel); w.position.set(sx * tx, wy, z); w.userData.side = sx;
      nearG.add(w); wheels.push(w);
      far.add(MAT.rubber(), tr(cylX(rw, tw * 0.88, 14), sx * tx, wy, z));
      far.add(camo, tr(cylX(rw * 0.72, tw * 0.9, 12), sx * tx, wy, z), 0xc3c0ad);
      far.add(MAT.gunmetal(),tr(cylX(rw*.289,.048,8),sx*(tx+tw*.459),wy,z));
      if (g.spacing === 'pairs') {
        // bogie: one beam per pair on a central pivot with a coil spring above
        if (i % 2 === 0 && i + 1 < n) {
          const zc = (z + wz[i + 1]) / 2, len = wz[i + 1] - z;
          hull.add(MAT.gunmetal(), tr(box(0.1, 0.12, len), ax, wy + 0.05, zc));
          near.add(MAT.steel(), tr(cylY(0.09, 0.09, 0.32, 10), ax, wy + 0.32, zc));
        }
      } else {
        // trailing arm from the hull side down to the hub, bump stop above
        hull.add(MAT.gunmetal(), tr(box(0.1, 0.1, armLen).rotateX(dir * ang), ax, wy + Math.sin(ang) * armLen / 2, z + dir * Math.cos(ang) * armLen / 2));
        hull.add(MAT.gunmetal(), tr(cylX(0.075, 0.14, 10), ax, wy + Math.sin(ang) * armLen, z + dir * Math.cos(ang) * armLen));
        near.add(MAT.dark(), tr(box(0.12, 0.07, 0.15), ax, wy + rw + 0.1, z - dir * 0.05));
        if (i === 0 || i === n - 1 || (i === 1 && n >= 6)) {
          near.add(MAT.gunmetal(), tr(cylZ(0.045, 0.045, 0.5, 8).rotateX(-0.9 * dir), ax - sx * 0.02, wy + 0.27, z - dir * 0.16));
        }
      }
    }
    const spr = driveSprocket(camo, Rs, tw * 0.9, g.track === 'pads' ? 11 : 13, sx); spr.position.set(sx * tx, sy, zs); spr.userData.side = sx;
    const idl = idlerWheel(camo, Ri, tw * 0.9, sx); idl.position.set(sx * tx, iy, zi); idl.userData.side = sx;
    nearG.add(spr, idl); wheels.push(spr, idl);
    far.add(MAT.gunmetal(), tr(cylX(Rs, tw * 0.9, 14), sx * tx, sy, zs));
    far.add(MAT.gunmetal(), tr(cylX(Ri, tw * 0.9, 14), sx * tx, iy, zi));
    // final drive housing behind the sprocket, idler crank and track adjuster
    hull.add(MAT.gunmetal(), tr(cylX(Rs * 0.7, 0.2, 14), sx * (tx - tw / 2 - 0.09), sy, zs));
    const idir = Math.sign(zi);
    hull.add(MAT.gunmetal(), tr(box(0.1, 0.12, 0.38), sx * (tx - tw / 2 - 0.08), iy + 0.04, zi - idir * 0.2));
    near.add(MAT.steel(), tr(cylZ(0.033, 0.033, 0.45, 8), sx * (tx - tw / 2 - 0.12), iy + 0.12, zi - idir * 0.42));
    for (const z of rz) {
      const ry = topAt(z) - TH / 2 - rr - 0.006;
      const ro = returnRoller(rr, tw * 0.5); ro.position.set(sx * tx, ry, z); ro.userData.side = sx;
      nearG.add(ro); wheels.push(ro);
      hull.add(MAT.gunmetal(), tr(cylX(0.04, tw * 0.5, 8), sx * (tx - tw * 0.45), ry, z));
    }
  }
  return { tx, trackTop: top, wheelY: wy, wz, zs, zi };
}

/** Side skirts: armour panels from the hull side down over the upper wheels, or Soviet rubber flaps under a fender strip. */
function skirts(g: TankGeo, p: Part, near: Part, camo: THREE.Material, gear: Gear) {
  const { L, W } = g;
  const heavy = g.extras.includes('heavySkirt');
  for (const sx of [-1, 1]) {
    if (g.skirt === 'rubber') {
      const top = gear.trackTop + 0.06, bot = g.skirtBot, h = top - bot, sl = L - 1.1, z0 = -sl / 2 - 0.1, n = 8, pl = sl / n, x = sx * (W / 2 - 0.02);
      for (let k = 0; k < n; k++) p.add(MAT.rubber(), tr(box(0.025, h * 0.75, pl - 0.03), x, bot + h * 0.375, z0 + (k + 0.5) * pl));
      p.add(camo, tr(box(0.05, h * 0.3, sl), x + sx * 0.004, top - h * 0.15, z0 + sl / 2), 0xf4f4f0);
      for (let k = 0; k < 12; k++) near.add(MAT.gunmetal(), tr(cylX(0.02, 0.03, 6), x + sx * 0.03, top - h * 0.1, z0 + (k + 0.5) * sl / 12));
      if (g.extras.includes('skirtEra') || g.extras.includes('hullEra')) {
        // ERA panels on the front part of the skirt
        for (let k = 0; k < 4; k++) p.add(camo, tr(box(0.1, h * 0.55, 0.38), x + sx * 0.06, top - h * 0.32, z0 + sl - 0.22 - k * 0.42), 0xe4e4dc);
      }
    } else {
      const top = g.deck - 0.03, bot = g.skirtBot, h = top - bot, sl = L - 0.55, z0 = -sl / 2 - 0.12;
      const n = 6, pl = sl / n;
      for (let k = 0; k < n; k++) {
        const thick = k >= n - 2 || heavy ? 0.13 : 0.06;
        const gg = box(thick, h, pl - 0.02);
        if (k === n - 1) { const pp = gg.attributes.position; for (let i = 0; i < pp.count; i++) if (pp.getZ(i) > 0 && pp.getY(i) < 0) pp.setZ(i, pp.getZ(i) - Math.min(0.4, pl * 0.4)); gg.computeVertexNormals(); }
        tr(gg, sx * (W / 2 - thick / 2), bot + h / 2, z0 + (k + 0.5) * pl);
        // the top edge follows the hull side where the upper glacis falls away at the front
        { const pp = gg.attributes.position, zg = L / 2 - g.upper; for (let i = 0; i < pp.count; i++) { const z = pp.getZ(i); if (pp.getY(i) > bot + h / 2 && z > zg) pp.setY(i, Math.min(pp.getY(i), top - (z - zg) / g.upper * (g.deck - Math.max(g.nose, g.skirtBot + 0.25)))); } gg.computeVertexNormals(); }
        p.add(camo, gg, thick > 0.1 ? 0xf2f2ee : 0xffffff);
        // bolts sit 6 cm under the panel's top edge, which drops where the upper glacis falls away (they floated there before)
        const edgeAt = (z: number) => z > L / 2 - g.upper ? Math.min(top, top - (z - (L / 2 - g.upper)) / g.upper * (g.deck - Math.max(g.nose, g.skirtBot + 0.25))) : top;
        for (let b = 0; b < 3; b++) { const zb = z0 + k * pl + (b + 0.5) * pl / 3; near.add(MAT.gunmetal(), tr(cylX(0.022, 0.025, 6), sx * (W / 2 + 0.002), edgeAt(zb) - 0.06, zb)); }
        // panel seam
        near.add(MAT.dark(), tr(box(0.012, h * 0.98, 0.018), sx * (W / 2 + 0.002), bot + h / 2, z0 + k * pl));
      }
      p.add(MAT.rubber(), tr(box(0.02, 0.1, sl - 0.3), sx * (W / 2 - 0.02), bot - 0.05, z0 + sl / 2 - 0.15));
    }
  }
}

// ------------------------------------------------------------------------------------------- hull
function buildHull(g: TankGeo, kind: string, hull: Part, near: Part, camo: THREE.Material, gear: Gear) {
  const { L, W, clear, deck, nose, upper, lower } = g;
  const bodyW = W - 2 * (g.trackW + 0.14);
  // lower hull between the tracks: belly, lower glacis, nose, upper glacis, deck, rear plate
  const lowerPts: [number, number][] = [
    [-L / 2 + g.rearRake, clear + 0.04], [L / 2 - lower, clear], [L / 2, nose], [L / 2 - upper, deck], [-L / 2, deck - g.rearDrop],
  ];
  hull.add(camo, profileX(lowerPts, bodyW, 0.03), 0xffffff);
  // sponsons over the tracks, full width, following the glacis at the front
  const fy = gear.trackTop + 0.04;
  const zOnLine = (y: number, a: [number, number], b: [number, number]) => a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]);
  const nosePt: [number, number] = [L / 2, nose], topPt: [number, number] = [L / 2 - upper, deck];
  const spPts: [number, number][] = fy < nose
    ? [[-L / 2 + 0.04, fy], [L / 2 - 0.02, fy], [L / 2, nose], topPt, [-L / 2, deck - g.rearDrop]]
    : [[-L / 2 + 0.04, fy], [zOnLine(fy, nosePt, topPt), fy], topPt, [-L / 2, deck - g.rearDrop]];
  const spW = W - (g.skirt === 'armour' ? 0.16 : 0.06);
  // left and right sponsons as separate slabs (so the lower hull reads between the tracks from the front)
  const sw = (spW - bodyW) / 2 + 0.06;
  for (const sx of [-1, 1]) hull.add(camo, tr(profileX(spPts, sw, 0.02), sx * (spW / 2 - sw / 2), 0, 0), 0xfafafa);
  // roof plate between the sponsons over the engine and fighting compartments
  hull.add(camo, profileX([[-L / 2 + 0.02, deck - 0.12], [L / 2 - upper - 0.02, deck - 0.12], [L / 2 - upper, deck], [-L / 2, deck - g.rearDrop]], spW - 0.05, 0.01), 0xffffff);
  // glacis weld seam and nose
  near.add(MAT.dark(), tr(box(bodyW * 0.98, 0.03, 0.04), 0, nose, L / 2 - 0.005));
  const soviet = g.track === 'steel' || kind.startsWith('t') && !kind.startsWith('type1');
  // front mudguards over the idlers (Soviet-style hinged flaps) or fender extensions
  for (const sx of [-1, 1]) {
    const fl = g.frontEngine ? 0.4 : 0.55;
    hull.add(camo, tr(box(g.trackW + 0.08, 0.03, fl).rotateX(soviet ? 0.35 : 0.12), sx * gear.tx, fy + 0.02, L / 2 - fl / 2 + (soviet ? 0.12 : 0)), 0xf0f0ec);
    hull.add(MAT.rubber(), tr(box(g.trackW + 0.06, 0.4, 0.03), sx * gear.tx, fy - 0.2, -L / 2 + 0.03));
  }
  // driver's hatch and periscopes
  const dx = ({ leo2a7: -0.55, strv122: -0.55, leclerc: 0.62, type90: 0.6, k2: 0.6, type10: 0.55, merkava4: 0.75 } as Record<string, number>)[kind] ?? 0;
  const dz = g.frontEngine ? L / 2 - 2.0 : L / 2 - upper - 0.25;
  hull.add(camo, tr(cylY(0.33, 0.35, 0.06, 18), dx, deck + 0.03, dz), 0xf2f2ee);
  for (let k = 0; k < 3; k++) { const a = -0.5 + k * 0.5; near.add(MAT.lens(), tr(box(0.13, 0.07, 0.05).rotateY(a), dx + Math.sin(a) * 0.36, deck + 0.07, dz + Math.cos(a) * 0.36)); }
  // engine deck
  const engZ = g.frontEngine ? L / 2 - upper * 0.55 : -L / 2 + 1.55;
  const ex = g.exhaust;
  if (soviet) {
    // transverse engine: louvred intake over the middle, radiator grille and fan aft, raised air cleaner box
    for (let k = 0; k < 7; k++) hull.add(MAT.dark(), tr(box(bodyW * 0.62, 0.03, 0.08), 0, deck + 0.015, engZ + 0.35 - k * 0.12));
    hull.add(camo, tr(box(bodyW * 0.7, 0.04, 0.95), 0, deck + 0.005, engZ - 0.8), 0xe8e8e2);
    for (let k = 0; k < 6; k++) near.add(MAT.gunmetal(), tr(box(bodyW * 0.66, 0.02, 0.05), 0, deck + 0.035, engZ - 0.45 - k * 0.14));
  } else if (!g.frontEngine) {
    // two large grille panels over the power pack, access doors either side
    for (const sx of [-1, 1]) {
      hull.add(camo, tr(box(bodyW * 0.42, 0.05, 1.5), sx * bodyW * 0.23, deck + 0.02, engZ), 0xeeeee8);
      for (let k = 0; k < 10; k++) near.add(MAT.dark(), tr(box(bodyW * 0.38, 0.025, 0.06), sx * bodyW * 0.23, deck + 0.05, engZ - 0.65 + k * 0.145));
    }
    hull.add(camo, tr(box(bodyW * 0.95, 0.04, 0.7), 0, deck + 0.01, engZ + 1.25), 0xf6f6f2);
  } else {
    // Merkava: engine deck over the front, intake grilles on the glacis sides
    for (const sx of [-1, 1]) for (let k = 0; k < 6; k++) near.add(MAT.dark(), tr(box(0.6, 0.025, 0.08).rotateX(-0.3), sx * (spW / 2 - 0.5), nose + (deck - nose) * 0.55 + k * 0.035, L / 2 - upper * 0.45 - k * 0.11));
  }
  // exhausts
  const rearY = deck - g.rearDrop;
  if (ex === 'rearGrille') {
    hull.add(MAT.dark(), tr(box(bodyW * 0.8, 0.42, 0.05), 0, rearY - 0.3, -L / 2 - 0.01));
    for (let k = 0; k < 7; k++) near.add(MAT.gunmetal(), tr(box(bodyW * 0.8, 0.025, 0.05), 0, rearY - 0.48 + k * 0.06, -L / 2 - 0.03));
  } else if (ex === 'rearLouvre') {
    for (const sx of [-1, 1]) {
      hull.add(MAT.dark(), tr(box(0.6, 0.3, 0.05), sx * bodyW * 0.3, rearY - 0.25, -L / 2 - 0.01));
      for (let k = 0; k < 5; k++) near.add(MAT.gunmetal(), tr(box(0.62, 0.025, 0.06), sx * bodyW * 0.3, rearY - 0.37 + k * 0.06, -L / 2 - 0.03));
    }
  } else if (ex === 'turbineRear') {
    hull.add(MAT.dark(), tr(box(bodyW * 0.9, 0.36, 0.08), 0, rearY - 0.22, -L / 2 - 0.02));
    for (let k = 0; k < 6; k++) near.add(MAT.gunmetal(), tr(box(bodyW * 0.9, 0.025, 0.06), 0, rearY - 0.38 + k * 0.065, -L / 2 - 0.06));
  } else if (ex === 'leftFender') {
    // exhaust louvre on the left fender ahead of the rear plate
    hull.add(MAT.dark(), tr(box(0.06, 0.18, 0.5), W / 2 - 0.25, fy + 0.12, -L / 2 + 1.5));
    near.add(MAT.gunmetal(), tr(box(0.08, 0.2, 0.56), W / 2 - 0.24, fy + 0.12, -L / 2 + 1.5));
  } else if (ex === 'sideLouvre') {
    for (const sx of [-1, 1]) for (let k = 0; k < 6; k++) near.add(MAT.dark(), tr(box(0.5, 0.025, 0.07), sx * (spW / 2 - 0.4), deck + 0.03, -L / 2 + 0.5 + k * 0.12));
  }
  // rear plate: tail lights, towing pintle, tow hooks; front: headlights, tow hooks
  for (const sx of [-1, 1]) {
    near.add(MAT.red(), tr(box(0.12, 0.09, 0.04), sx * (bodyW / 2 - 0.08), rearY - 0.1, -L / 2 - 0.02));
    near.add(MAT.gunmetal(), tr(box(0.1, 0.12, 0.24), sx * bodyW * 0.32, clear + 0.2, L / 2 - lower * 0.4));
    near.add(MAT.gunmetal(), tr(box(0.1, 0.12, 0.24), sx * bodyW * 0.32, clear + 0.25, -L / 2 + g.rearRake * 0.5 - 0.04));
    near.add(MAT.lens(), tr(cylZ(0.07, 0.07, 0.08, 12), sx * (spW / 2 - 0.3), fy + 0.12, L / 2 - 0.25 - (fy > nose ? (fy - nose) / (deck - nose) * upper : 0)));
    // tow cable along the hull top edge
    near.add(MAT.dark(), tr(cylZ(0.03, 0.03, L * 0.55, 6), sx * (spW / 2 - 0.08), deck + 0.03, -L * 0.08));
  }
  near.add(MAT.gunmetal(), tr(box(0.16, 0.14, 0.18), 0, clear + 0.3, -L / 2 + g.rearRake - 0.05));
  // stowage boxes on the fenders (Soviet) or the rear deck
  if (soviet) {
    for (let k = 0; k < 3; k++) hull.add(camo, tr(box(0.38, 0.32, 0.62), -(W / 2 - 0.24), fy + 0.17, L / 2 - upper - 0.6 - k * 0.72), 0xdcdcd2);
    for (let k = 0; k < 2; k++) hull.add(camo, tr(box(0.38, 0.32, 0.62), W / 2 - 0.24, fy + 0.17, L / 2 - upper - 0.6 - k * 0.72), 0xdcdcd2);
  }
  // explosive reactive armour on the upper glacis
  if (g.extras.includes('hullEra')) {
    const rows = 3, cols = 6, gw = bodyW * 0.94 / cols;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const t = (r + 0.5) / rows, y = nose + (deck - nose) * t, z = L / 2 - upper * t;
      const slope = Math.atan2(deck - nose, upper);
      hull.add(camo, tr(box(gw - 0.03, 0.08, upper / rows - 0.04).rotateX(-slope), (c - (cols - 1) / 2) * gw, y + 0.05, z), 0xe2e2da);
    }
  }
  if (g.extras.includes('drums')) for (const sx of [-1, 1]) { hull.add(camo, tr(cylX(0.3, 0.95, 16), sx * 0.62, rearY + 0.3, -L / 2 - 0.25), 0xb8b8a8); near.add(MAT.dark(), tr(cylX(0.31, 0.03, 16), sx * 0.62 + sx * 0.3, rearY + 0.3, -L / 2 - 0.25)); }
  // unditching log carried on brackets across the rear plate
  if (g.extras.includes('log')) { hull.add(MAT.wood(), tr(cylX(0.13, bodyW * 1.02, 10), 0, rearY - 0.2, -L / 2 - 0.16)); for (const sx of [-1, 1]) near.add(MAT.gunmetal(), tr(box(0.06, 0.3, 0.2), sx * bodyW * 0.42, rearY - 0.2, -L / 2 - 0.08)); }
  if (g.extras.includes('fuelRear')) for (const sx of [-1, 1]) hull.add(camo, tr(cylX(0.27, 0.9, 16), sx * 0.6, rearY - 0.05, -L / 2 - 0.32), 0xc8c8b8);
  if (g.extras.includes('slatRear')) {
    for (let k = 0; k < 9; k++) near.add(MAT.gunmetal(), tr(box(0.03, 0.7, 0.03), -bodyW / 2 + k * bodyW / 8, rearY - 0.2, -L / 2 - 0.35));
    // frame rails and stand-off brackets back to the rear plate (the bars hung in the air before)
    for (const y of [rearY + 0.13, rearY - 0.53]) {
      hull.add(MAT.gunmetal(), tr(box(bodyW + 0.04, 0.04, 0.05), 0, y, -L / 2 - 0.35));
      for (const x of [-bodyW / 2, 0, bodyW / 2]) hull.add(MAT.gunmetal(), tr(box(0.04, 0.04, 0.36), x, y, -L / 2 - 0.17 + (y < rearY - 0.3 ? g.rearRake * 0.3 : 0)));
    }
  }
  if (g.extras.includes('rearDoor')) { hull.add(camo, tr(box(0.8, 0.85, 0.06), 0.25, rearY - 0.55, -L / 2 + g.rearRake * 0.5 - 0.05), 0xe8e8e2); near.add(MAT.gunmetal(), tr(box(0.06, 0.4, 0.08), 0.55, rearY - 0.55, -L / 2 + g.rearRake * 0.5 - 0.09)); }
}

// ------------------------------------------------------------------------------------------- gun
/** Barrel from the mantlet (z = 0) to the muzzle (z = len): tapered tube, bore evacuator, thermal sleeve, MRS, open bore. */
function gunBarrel(g: TankGeo, p: Part, near: Part, camo: THREE.Material, len: number) {
  const r1 = (g.cal / 1000) * 0.72 + 0.004, r0 = r1 * 1.6;
  const rAt = (z: number) => r0 + (r1 - r0) * Math.pow(Math.min(1, Math.max(0, z / len)), 0.7);
  const ez = len * g.evac, el = g.evacLen, er = r0 * 1.14;
  const prof: [number, number][] = [[0, 0.0005], [0, r0 * 1.08], [0.08, r0 * 1.08], [0.1, r0]];
  for (let k = 1; k <= 40; k++) {
    const z = 0.1 + (k / 40) * (len - 0.1);
    let r = rAt(z);
    if (g.evac > 0) { const d = Math.abs(z - ez); if (d < el / 2) r = Math.max(r, er - Math.max(0, d - el / 2 + 0.12) * 1.1); }
    prof.push([z, r]);
  }
  const rb = (g.cal / 1000) / 2;
  prof.push([len, r1 * 1.04], [len + 0.004, rb], [len - 0.5, rb]);
  p.add(MAT.gunmetal(), latheZ(prof, 22));
  p.add(MAT.dark(), tr(cylZ(rb * 0.98, rb * 0.98, 0.02, 14), 0, 0, len - 0.48));
  const sl0 = 0.25, sl1 = len - 0.45, segs: [number, number][] = [];
  const cut0 = g.evac > 0 ? ez - el / 2 - 0.04 : 99, cut1 = g.evac > 0 ? ez + el / 2 + 0.04 : 99;
  for (let k = 0; k < g.sleeve; k++) {
    const a = sl0 + (k / g.sleeve) * (sl1 - sl0), b = sl0 + ((k + 1) / g.sleeve) * (sl1 - sl0) - 0.04;
    if (b <= cut0 || a >= cut1) segs.push([a, b]);
    else { if (a < cut0) segs.push([a, cut0]); if (b > cut1) segs.push([cut1, b]); }
  }
  for (const [a, b] of segs) {
    if (b - a < 0.12) continue;
    const ra = rAt(a) * 1.14, rbb = rAt(b) * 1.14;
    p.add(camo, latheZ([[a, 0.0005], [a, ra * 0.98], [a + 0.015, ra], [b - 0.015, rbb], [b, rbb * 0.98], [b, 0.0005]], 20), 0xf0f0ea);
    near.add(MAT.dark(), tr(cylZ(ra * 1.06, ra * 1.06, 0.03, 18), 0, 0, a + 0.03));
    near.add(MAT.dark(), tr(cylZ(rbb * 1.06, rbb * 1.06, 0.03, 18), 0, 0, b - 0.03));
  }
  if (g.evac > 0) for (const s of [-1, 1]) near.add(MAT.dark(), tr(cylZ(er * 1.02, er * 1.02, 0.03, 18), 0, 0, ez + s * (el / 2 - 0.12)));
  if (g.mrs) {
    near.add(MAT.gunmetal(), tr(box(0.06, 0.05, 0.12), 0, r1 * 1.05 + 0.025, len - 0.2));
    near.add(MAT.dark(), tr(box(0.11, 0.06, 0.15), 0, r1 * 1.05 + 0.075, len - 0.22));
  }
}

/** Gun shield on the elevating mass (local to the trunnion; the turret face is at z = face). */
function mantlet(g: TankGeo, p: Part, near: Part, camo: THREE.Material, face: number) {
  const k = g.mantlet;
  if (k === 'round') {
    // cast round shield (Soviet pattern) protruding from the turret front
    p.add(camo, latheZ([[face - 0.35, 0.0005], [face - 0.35, 0.36], [face - 0.1, 0.36], [face + 0.08, 0.3], [face + 0.18, 0.2], [face + 0.2, 0.0005]], 20), 0xffffff);
  } else {
    const w = k === 'slot' ? 0.62 : k === 'narrow' ? 0.5 : 0.82, h = k === 'slot' ? 0.6 : 0.62, d = k === 'slot' ? 0.25 : 0.42;
    p.add(camo, tr(box(w, h, d), 0, 0.02, face - d / 2 + 0.08), 0xf6f6f2);
    near.add(MAT.dark(), tr(box(w + 0.04, 0.03, 0.02), 0, h / 2 + 0.03, face + 0.06));
    // coaxial MG port and the gunner's auxiliary sight window on the shield
    near.add(MAT.dark(), tr(cylZ(0.04, 0.04, 0.04, 8), 0.24, -0.06, face + 0.085));
  }
  // folded canvas dust cover from the shield to the barrel
  const z0 = face + (k === 'round' ? 0.15 : 0.08);
  const prof: [number, number][] = [[z0, 0.0005], [z0, 0.24]];
  for (let i = 0; i < 4; i++) prof.push([z0 + 0.04 + i * 0.06, i % 2 ? 0.2 : 0.23 - i * 0.01]);
  prof.push([z0 + 0.3, 0.15], [z0 + 0.32, 0.0005]);
  p.add(MAT.canvas(), latheZ(prof, 18), 0xd6d0bc);
  return z0 + 0.28;
}

// ------------------------------------------------------------------------------------------- turret equipment
function periscopes(p: Part, x: number, y: number, z: number, r: number, n: number, a0 = 0, span = Math.PI * 2) {
  for (let k = 0; k < n; k++) { const a = a0 + (k / n) * span; p.add(MAT.lens(), tr(box(0.11, 0.07, 0.05).rotateY(a), x + Math.sin(a) * r, y, z + Math.cos(a) * r)); }
}
function mg(p: Part, x: number, y: number, z: number, heavy = false) {
  p.add(MAT.gunmetal(), tr(box(0.12, 0.15, heavy ? 0.75 : 0.55), x, y, z));
  p.add(MAT.dark(), tr(cylZ(heavy ? 0.035 : 0.025, heavy ? 0.035 : 0.025, heavy ? 1.2 : 0.9, 8), x, y + 0.02, z + (heavy ? 0.9 : 0.7)));
  p.add(MAT.gunmetal(), tr(box(0.2, 0.13, 0.12), x + 0.12, y - 0.02, z - 0.05));
  p.add(MAT.dark(), tr(cylY(0.025, 0.025, 0.25, 6), x, y - 0.18, z));
}
function hatch(p: Part, near: Part, camo: THREE.Material, x: number, y: number, z: number, r: number) {
  p.add(camo, tr(cylY(r, r + 0.03, 0.07, 18), x, y + 0.035, z), 0xf0f0ea);
  near.add(MAT.gunmetal(), tr(box(0.08, 0.05, 0.12), x - r * 0.9, y + 0.06, z));
}

function smokeBank(p: Part, x: number, y: number, z: number, side: number, n: number, yawOut = 0.5, pitchUp = 0.5) {
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 4), col = i % 4;
    p.add(MAT.dark(), tr(cylZ(0.055, 0.055, 0.32, 10).rotateX(-pitchUp).rotateY(side * yawOut), x + side * col * 0.02, y + row * 0.13, z - col * 0.13));
  }
  p.add(MAT.gunmetal(), tr(box(0.12, 0.1 + Math.floor((n - 1) / 4) * 0.13, Math.min(4, n) * 0.13 + 0.05), x - side * 0.08, y - 0.03, z - Math.min(3, n - 1) * 0.065));
}

function turretKit(g: TankGeo, kind: string, tp: Part, tn: Part, camo: THREE.Material, tf: Part) {
  const t = { h: Math.max(...g.rings.map((r) => r.y)) };
  const roof = t.h;
  // commander's cupola
  const c = g.cupola;
  if (c.kind === 'cw') {
    // Abrams: raised cupola with vision blocks and the commander's heavy MG
    tp.add(camo, tr(cylY(0.44, 0.48, 0.3, 18), c.x, roof + 0.15, c.z), 0xffffff);
    periscopes(tn, c.x, roof + 0.25, c.z, 0.46, 6);
    mg(tn, c.x + 0.05, roof + 0.42, c.z + 0.2, true);
  } else if (c.kind === 'ru') {
    tp.add(camo, tr(cylY(0.4, 0.44, 0.22, 18), c.x, roof + 0.11, c.z), 0xffffff);
    periscopes(tn, c.x, roof + 0.18, c.z, 0.41, 5, -1.3, 2.6);
    // remote weapon station (6P49 / Kord) on the B3/M/BVM cupola
    tn.add(MAT.gunmetal(), tr(box(0.3, 0.2, 0.36), c.x, roof + 0.34, c.z + 0.1));
    tn.add(MAT.dark(), tr(cylZ(0.035, 0.035, 1.25, 8), c.x, roof + 0.38, c.z + 0.85));
  } else if (c.kind === 'low') {
    tp.add(camo, tr(cylY(0.38, 0.42, 0.16, 18), c.x, roof + 0.08, c.z), 0xffffff);
    periscopes(tn, c.x, roof + 0.14, c.z, 0.39, 6);
    mg(tn, c.x + 0.4, roof + 0.3, c.z + 0.1, true);
  } else {
    // periscope ring cupola (Leopard / Challenger / Leclerc pattern)
    tp.add(camo, tr(cylY(0.38, 0.43, 0.2, 18), c.x, roof + 0.1, c.z), 0xffffff);
    periscopes(tn, c.x, roof + 0.17, c.z, 0.4, 8);
    tn.add(MAT.gunmetal(), tr(cylY(0.36, 0.36, 0.05, 18), c.x, roof + 0.23, c.z));
  }
  if (g.loader) {
    hatch(tp, tn, camo, g.loader.x, roof, g.loader.z, 0.32);
    if (c.kind !== 'cw' && kind !== 'leo2a7') mg(tn, g.loader.x, roof + 0.32, g.loader.z + 0.35);
    if (c.kind === 'cw') { mg(tn, g.loader.x, roof + 0.32, g.loader.z + 0.35); tn.add(MAT.gunmetal(), tr(box(0.5, 0.35, 0.04), g.loader.x, roof + 0.3, g.loader.z + 0.75)); }
  }
  // gunner's primary sight
  const s = g.gps;
  if (s.kind === 'doghouse') {
    tp.add(camo, tr(box(0.55, 0.36, 0.95), s.x, roof + 0.18, s.z - 0.15), 0xffffff);
    tn.add(MAT.lens(), tr(box(0.42, 0.2, 0.03), s.x, roof + 0.2, s.z + 0.33));
    for (const sx of [-1, 1]) tn.add(MAT.gunmetal(), tr(box(0.03, 0.3, 0.12), s.x + sx * 0.24, roof + 0.2, s.z + 0.36));
  } else if (s.kind === 'box') {
    tp.add(camo, tr(box(0.5, 0.42, 0.6), s.x, roof + 0.21, s.z), 0xffffff);
    tn.add(MAT.lens(), tr(box(0.36, 0.22, 0.03), s.x, roof + 0.24, s.z + 0.31));
    tn.add(MAT.gunmetal(), tr(box(0.56, 0.04, 0.2), s.x, roof + 0.44, s.z + 0.28));
  } else if (s.kind === 'ru') {
    tp.add(camo, tr(box(0.42, 0.35, 0.5), s.x, roof + 0.17, s.z), 0xffffff);
    tn.add(MAT.lens(), tr(box(0.3, 0.16, 0.03), s.x, roof + 0.2, s.z + 0.26));
    tn.add(MAT.gunmetal(), tr(box(0.48, 0.04, 0.56), s.x, roof + 0.36, s.z));
  } else {
    tn.add(MAT.lens(), tr(box(0.36, 0.12, 0.3), s.x, roof + 0.05, s.z));
  }
  // commander's independent panoramic sight
  if (g.cps) {
    const p = g.cps;
    if (p.kind === 'mast') { tn.add(MAT.gunmetal(), tr(cylY(0.09, 0.11, 0.35, 10), p.x, roof + 0.17, p.z)); tp.add(camo, tr(box(0.4, 0.34, 0.36), p.x, roof + 0.5, p.z), 0xffffff); tn.add(MAT.lens(), tr(box(0.28, 0.16, 0.02), p.x, roof + 0.52, p.z + 0.19)); }
    else if (p.kind === 'drum') { tp.add(camo, tr(cylY(0.22, 0.24, 0.42, 14), p.x, roof + 0.21, p.z), 0xffffff); tn.add(MAT.lens(), tr(box(0.24, 0.14, 0.03), p.x, roof + 0.3, p.z + 0.22)); }
    else { tp.add(camo, tr(sphere(0.22, 14, 10).scale(1, 0.9, 1), p.x, roof + 0.32, p.z), 0xffffff); tn.add(MAT.gunmetal(), tr(cylY(0.08, 0.1, 0.16, 10), p.x, roof + 0.08, p.z)); tn.add(MAT.lens(), tr(box(0.18, 0.12, 0.02), p.x, roof + 0.33, p.z + 0.21)); }
  }
  // smoke grenade launchers
  const sm = g.smoke;
  for (const sx of [-1, 1]) {
    if (sm.kind === 'ru') {
      // Tucha banks on the turret front arc
      const z = sm.z, x = sx * sideAt(g, 0.5, z);
      smokeBank(tn, x, 0.5, z, sx, sm.n / 2, 0.9, 0.6);
    } else if (sm.kind === 'west') {
      const z = sm.z, x = sx * (sideAt(g, roof * 0.6, z) - 0.05);
      smokeBank(tn, x, roof * 0.65, z, sx, sm.n, 0.35, 0.55);
    } else {
      const z = sm.z, x = sx * (sideAt(g, roof * 0.6, z) + 0.06);
      smokeBank(tn, x, roof * 0.45, z, sx, Math.ceil(sm.n / 2), 1.35, 0.5);
    }
  }
  // antennas on the bustle
  const ext = g.rings[g.rings.length - 1].half;
  const zr = Math.min(...ringHalf(g, g.rings[0]).map((q) => q[1]));
  for (const sx of [-1, 1]) {
    tn.add(MAT.gunmetal(), tr(cylY(0.06, 0.07, 0.12, 8), sx * 0.8, roof + 0.06, zr + 0.45));
    tn.add(MAT.dark(), tr(cylY(0.01, 0.018, sx > 0 ? 2.0 : 2.4, 4), sx * 0.8, roof + (sx > 0 ? 1.1 : 1.3), zr + 0.45));
  }
  void ext;
  const rackWidth=sideAt(g,.4,zr+.4)*2+.12;
  roofTrim(g,kind,tn,camo,roof,zr,rackWidth);
  fieldPacks(g,kind,tf,roof,zr,rackWidth);
  // bustle rack and stowage
  if (g.extras.includes('bustleRack')) {
    const w = sideAt(g, 0.4, zr + 0.4) * 2 + 0.12, z = zr - 0.35;
    for (const sx of [-1, 1]) tn.add(MAT.gunmetal(), tr(box(0.04, 0.04, 0.8), sx * w / 2, roof * 0.75, zr + 0.05));
    tn.add(MAT.gunmetal(), tr(box(w, 0.04, 0.04), 0, roof * 0.75, z));
    for (let k = 0; k < 6; k++) tn.add(MAT.gunmetal(), tr(cylY(0.018, 0.018, roof * 0.45, 4), -w / 2 + k * w / 5, roof * 0.55, z));
    tp.add(MAT.canvas(), tr(box(w * 0.38, 0.3, 0.5), -w * 0.22, roof * 0.55, z + 0.25), 0xffffff);
    tp.add(MAT.canvas(), tr(cylX(0.16, w * 0.32, 12), w * 0.22, roof * 0.5, z + 0.25), 0xe0dccc);
  }
  // Turret-side stowage and armour modules: never wider than the published width over the skirts (they stood out
  // by up to 0.45 m a side before, making the M1A2 4.55 m wide over its turret boxes against 3.66 m published).
  const outer = g.W / 2 + 0.02;
  if (g.extras.includes('sideBoxes')) for (const sx of [-1, 1]) { const w0 = sideAt(g, 0.45, -1.2), t = Math.max(0.16, Math.min(0.38, outer - w0)), x = sx * (w0 + t / 2 + 0.01); tp.add(camo, tr(box(t, roof * 0.62, 1.5), x, roof * 0.42, -1.25), 0xf2f2ec); }
  if (g.extras.includes('sideModules')) for (const sx of [-1, 1]) { const w0 = sideAt(g, 0.45, 0.2), t = Math.max(0.14, Math.min(0.22, outer - w0)), x = sx * (w0 + t / 2 + 0.01); tp.add(camo, tr(box(t, roof * 0.82, 1.4), x, roof * 0.45, 0.25), 0xf0f0ea); for (let k = 0; k < 3; k++) tn.add(MAT.gunmetal(), tr(cylX(0.025, 0.03, 6), x + sx * (t / 2), roof * 0.7, -0.3 + k * 0.55)); }
  if (g.extras.includes('rws')) { tp.add(camo, tr(box(0.5, 0.35, 0.55), 0.55, roof + 0.33, -0.6), 0xffffff); tn.add(MAT.gunmetal(), tr(cylY(0.12, 0.14, 0.16, 10), 0.55, roof + 0.08, -0.6)); mg(tn, 0.55, roof + 0.55, -0.45, true); tn.add(MAT.lens(), tr(box(0.2, 0.12, 0.02), 0.4, roof + 0.36, -0.32)); }
  if (g.extras.includes('roofArmour')) tp.add(camo, loftRings([{ y: roof, pts: fullLoop([[0, 1.55], [-0.4, 1.55], [-1.5, 1.45], [-1.6, -0.4], [0, -0.4]]) }, { y: roof + 0.09, pts: fullLoop([[0, 1.45], [-0.38, 1.45], [-1.42, 1.36], [-1.52, -0.35], [0, -0.35]]) }]), 0xf2f2ec);
  if (g.extras.includes('togs')) { tp.add(camo, tr(box(0.5, 0.42, 0.75), -0.62, roof * 0.6, frontAt(g, roof * 0.6) - 0.05), 0xffffff); tn.add(MAT.lens(), tr(box(0.3, 0.22, 0.03), -0.62, roof * 0.62, frontAt(g, roof * 0.6) + 0.33)); }
  if (g.extras.includes('dazzler')) { tp.add(camo, tr(box(0.42, 0.34, 0.5), 0.95, roof + 0.17, 0.25), 0xffffff); tn.add(MAT.lens(), tr(box(0.26, 0.2, 0.03), 0.95, roof + 0.18, 0.51)); tn.add(MAT.lens(), tr(box(0.12, 0.12, 0.03), 0.95, roof + 0.18, 0.52)); }
  if (g.extras.includes('radar')) { tn.add(MAT.gunmetal(), tr(cylY(0.05, 0.06, 0.3, 8), 0.1, roof + 0.15, -0.4)); tp.add(camo, tr(box(0.55, 0.3, 0.12), 0.1, roof + 0.45, -0.4), 0xffffff); }
  if (g.extras.includes('mws')) for (const sx of [-1, 1]) tn.add(MAT.lens(), tr(sphere(0.07, 10, 8), sx * 1.2, roof + 0.05, 1.0));
  if (g.extras.includes('galix')) for (const sx of [-1, 1]) for (let k = 0; k < 9; k++) tn.add(MAT.dark(), tr(cylY(0.05, 0.05, 0.16, 8), sx * (1.2 - (k % 3) * 0.12), roof + 0.08, -1.3 - Math.floor(k / 3) * 0.12));
  if (g.extras.includes('lrf')) tn.add(MAT.lens(), tr(box(0.2, 0.12, 0.2), 0.2, roof + 0.06, 1.2));
  if (g.extras.includes('chains')) {
    // ball-and-chain curtain hanging below the bustle
    const z = zr + 0.05, w = sideAt(g, 0.2, zr + 0.2) * 2;
    for (let k = 0; k < 16; k++) { const x = -w / 2 + (k + 0.5) * w / 16; tn.add(MAT.dark(), tr(cylY(0.012, 0.012, 0.42, 4), x, -0.15, z)); tn.add(MAT.gunmetal(), tr(sphere(0.045, 8, 6), x, -0.38, z)); }
  }
  if (g.extras.includes('horseshoeEra') || g.extras.includes('roofEra')) eraArc(g, tp, tn, camo, roof);
  if (g.extras.includes('sideTurretEra')) for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) { const z = 0.6 - k * 0.5, x = sx * (sideAt(g, 0.45, z) + 0.08); tp.add(camo, tr(box(0.14, roof * 0.6, 0.44), x, roof * 0.42, z), 0xe2e2da); }
}

/** Kontakt-5 / Relikt horseshoe on the front arc of a cast turret, and wedge bricks on the roof. */
function eraArc(g: TankGeo, tp: Part, tn: Part, camo: THREE.Material, roof: number) {
  if (g.extras.includes('horseshoeEra') && g.body === 'cast') {
    const base = ringHalf(g, g.rings[1]);
    // bricks standing on the front 140 degrees, leaning back, each a little proud of the cast surface
    for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) {
      const a = 0.32 + k * 0.24; // from the mantlet outwards
      const i = Math.round((a / Math.PI) * (base.length - 1));
      const [x, z] = base[Math.min(base.length - 1, i)];
      const yaw = Math.atan2(-x * sx, z) ; void yaw;
      const bx = sx * Math.abs(x) * 1.02, bz = z * 1.02;
      const ang = Math.atan2(bx, bz);
      tp.add(camo, tr(box(0.42, 0.55, 0.3).rotateX(-0.35).rotateY(ang), bx + Math.sin(ang) * 0.12, 0.34, bz + Math.cos(ang) * 0.12), 0xe0e0d6);
      tn.add(MAT.dark(), tr(box(0.43, 0.02, 0.31).rotateX(-0.35).rotateY(ang), bx + Math.sin(ang) * 0.12, 0.62, bz + Math.cos(ang) * 0.12 - 0.08));
    }
  }
  if (g.extras.includes('roofEra')) for (let r = 0; r < 2; r++) for (let c = -2; c <= 2; c++) if (c !== 0) tp.add(camo, tr(box(0.36, 0.08, 0.36).rotateX(-0.12), c * 0.38, roof - 0.04 - r * 0.04, 0.35 + r * 0.38 - (g.body === 'cast' ? 0.1 : -0.1)), 0xe2e2da);
}

// ------------------------------------------------------------------------------------------- tank
/**
 * Turret loft rings for the drawn model. Faceted turrets get an undercut: the outline is drawn 10 cm in at the
 * turret ring and reaches its full size a little higher, so the turret sits visibly on the hull instead of reading
 * as one block with the sponsons (the casemate look). Only the picture changes: hitboxes, turret extent and the
 * gun pivot still come from TANK_GEO's own rings.
 */
export function turretLoft(g: TankGeo): Ring[] {
  if (g.body !== 'faceted' || g.rings.length < 2) return g.rings;
  const [r0, r1] = g.rings, u = 0.1, rise = Math.min(0.16, (r1.y - r0.y) * 0.25);
  const zc = r0.half.reduce((a, p) => a + p[1], 0) / r0.half.length;
  const inset: [number, number][] = r0.half.map(([x, z]) => [x === 0 ? 0 : Math.sign(x) * Math.max(0.05, Math.abs(x) - u), z - Math.sign(z - zc) * u * 0.5]);
  return [{ y: r0.y, half: inset }, { y: r0.y + rise, half: r0.half }, ...g.rings.slice(1)];
}

export function buildTank(def: VehicleDef): GroundModel {
  const g = TANK_GEO[def.id];
  if (!g) throw new Error('missing tank geometry ' + def.id);
  const kind = def.id;
  const camo = skinMaterial(def, 'factory');
  const root = new THREE.Group();
  const hull = new Part(0.25), hNear = new Part(0.25), hFar = new Part(0.25);
  const nearG = new THREE.Group(); nearG.userData.role = 'lod';
  const farG = new THREE.Group(); farG.userData.role = 'lodfar';
  const wheels: THREE.Object3D[] = [], tracks: THREE.Object3D[] = [];
  const gear = runningGear(def, g, hull, hNear, hFar, camo, wheels, nearG, farG, tracks);
  skirts(g, hull, hNear, camo, gear);
  buildHull(g, kind, hull, hNear, camo, gear);
  hullTrim(g,kind,hNear,camo,gear);
  fieldSkirts(g,kind,hNear,hFar,gear);
  dressHull(kind, g, gear, hNear, hFar, camo, nearG);
  // turret ring collar
  hull.add(MAT.gunmetal(), tr(cylY(g.ringR + 0.06, g.ringR + 0.1, 0.07, 32), 0, g.deck + 0.03, g.ringZ));
  hull.build(root);
  hNear.build(nearG); root.add(nearG);
  hFar.build(farG); farG.visible = false; root.add(farG);

  // ---- turret: lofted through the variant's rings, add-on modules, equipment
  const turret = new THREE.Group(); turret.name = 'turret';
  turret.position.set(0, g.deck, g.ringZ);
  const tp = new Part(0.25), tn = new Part(0.25);
  const tNearG = new THREE.Group(); tNearG.userData.role = 'lod';
  const rings = turretLoft(g).map((r: Ring) => ({ y: r.y, pts: fullLoop(ringHalf(g, r)) }));
  tp.add(camo, loftRings(rings, g.body === 'cast'), 0xffffff);
  for (const m of g.modules ?? []) {
    const mr = m.rings.map((r) => ({ y: r.y, pts: r.half }));
    tp.add(camo, loftRings(mr), 0xf0f0e8);
    if (m.mirror) tp.add(camo, loftRings(m.rings.map((r) => ({ y: r.y, pts: r.half.map(([x, z]) => [-x, z] as [number, number]) }))), 0xf0f0e8);
  }
  // turret basket floor ring under the bustle overhang (keeps the underside closed at grazing angles)
  tp.add(MAT.gunmetal(), tr(cylY(g.ringR, g.ringR, 0.04, 28), 0, 0.0, 0));
  const tf = new Part(.25), tFarG = new THREE.Group();
  tFarG.userData.role="lodfar"; tFarG.visible=false;
  turretKit(g, kind, tp, tn, camo, tf);
  tf.build(tFarG,false);turret.add(tFarG);
  tp.build(turret);
  tn.build(tNearG); turret.add(tNearG);

  // ---- gun: trunnion at the variant's pivot; mantlet and dust cover elevate with it; the barrel recoils
  const gun = new THREE.Group(); gun.name = 'gun';
  gun.position.set(0, g.gunY, g.gunZ);
  const gp = new Part(0.3), gNear = new Part(0.3);
  const face = frontAt(g, g.gunY) - g.gunZ;
  const b0 = mantlet(g, gp, gNear, camo, face);
  gp.build(gun);
  const muzzleZ = g.barrel - BREECH;
  const barrelG = new THREE.Group(); barrelG.name = 'barrel'; barrelG.userData.role = 'barrel';
  const bp = new Part(0.3), bNear = new Part(0.3);
  gunBarrel(g, bp, bNear, camo, muzzleZ - b0);
  bp.build(barrelG);
  const bnG = new THREE.Group(); bnG.userData.role = 'lod'; bNear.build(bnG); barrelG.add(bnG);
  barrelG.children.forEach((c) => (c.position.z += b0));
  gun.add(barrelG);
  const gnG = new THREE.Group(); gnG.userData.role = 'lod'; gNear.build(gnG); gun.add(gnG);
  turret.add(gun);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, muzzleZ); gun.add(muzzle);
  const sight = new THREE.Object3D(); sight.position.set(g.gps.x, Math.max(...g.rings.map((r) => r.y)) + 0.25, g.gps.z + 0.3); turret.add(sight);
  root.add(turret);
  return { root, turret, gun, wheels, tracks: tracks as THREE.Mesh[], muzzle, sight };
}
