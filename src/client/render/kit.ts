// Geometry/material toolkit for procedural vehicle models.
import * as THREE from 'three';
import { inShipBuild, joinMarine, rememberMid, middleOf, keepMid, pigment, shipTint } from './marinePack';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { camoTexture, deckTexture, trackTexture } from './textures';

const matCache = new Map<string, THREE.Material>();
export function M(key: string, make: () => THREE.Material): THREE.Material {
  let m = matCache.get(key);
  if (!m) { m = make(); matCache.set(key, m); }
  return m;
}

export const MAT = {
  camo: (k: string) => M('camo:' + k, () => new THREE.MeshStandardMaterial({ map: camoTexture(k), roughness: 0.6, metalness: 0.28, vertexColors: true })),
  dark: () => M('dark', () => new THREE.MeshStandardMaterial({ color: 0x2c2e30, roughness: 0.45, metalness: 0.75 })),
  steel: () => M('steel', () => new THREE.MeshStandardMaterial({ color: 0x777b80, roughness: 0.35, metalness: 0.85 })),
  rubber: () => M('rubber', () => new THREE.MeshStandardMaterial({ color: 0x1b1b1c, roughness: 0.92, metalness: 0.05 })),
  track: () => M('track', () => new THREE.MeshStandardMaterial({ color: 0x2d2a26, roughness: 0.8, metalness: 0.4 })),
  /** track belt with link texture; cloned per vehicle so its texture can scroll with the vehicle's speed */
  trackBelt: () => M('trackBelt', () => { const t = trackTexture(); const m = new THREE.MeshStandardMaterial({ map: t, color: 0xb7b0a3, roughness: 0.71, metalness: 0.52, envMapIntensity: 1.08, side: THREE.DoubleSide }); m.userData.belt = true; return m; }),
  gunmetal: () => M('gunmetal', () => new THREE.MeshStandardMaterial({ color: 0x3a3c3b, roughness: 0.5, metalness: 0.7 })),
  canvas: () => M('canvas', () => new THREE.MeshStandardMaterial({ color: 0x6b6450, roughness: 0.95, metalness: 0 })),
  wood: () => M('wood', () => new THREE.MeshStandardMaterial({ color: 0x6b5236, roughness: 0.85, metalness: 0 })),
  glass: (gold = false) => M('glass' + gold, () => new THREE.MeshPhysicalMaterial({ color: gold ? 0xc8a04a : 0x7f9db8, roughness: 0.04, metalness: gold ? 0.75 : 0.2, transparent: true, opacity: 0.72, envMapIntensity: 1.6, clearcoat: 1 })),
  lens: () => M('lens', () => new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.05, metalness: 0.9, emissive: 0x0a2a44, emissiveIntensity: 0.8 })),
  glow: () => M('glow', () => new THREE.MeshBasicMaterial({ color: 0xffa060 })),
  nozzle: () => M('nozzle', () => new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 0.55, metalness: 0.8, side: THREE.DoubleSide })),
  white: () => M('white', () => new THREE.MeshStandardMaterial({ color: 0xe8e8e4, roughness: 0.5, metalness: 0.1 })),
  radome: () => M('radome', () => new THREE.MeshStandardMaterial({ color: 0x9a9e9c, roughness: 0.6, metalness: 0.1 })),
  deck: (wood: boolean) => M('deck' + wood, () => new THREE.MeshStandardMaterial({ map: deckTexture(wood), roughness: wood ? 0.85 : 0.6, metalness: wood ? 0 : 0.4 })),
  antifoul: () => M('antifoul', () => new THREE.MeshStandardMaterial({ color: 0x6a2420, roughness: 0.7, metalness: 0.2 })),
  red: () => M('redlight', () => new THREE.MeshBasicMaterial({ color: 0xff3030 })),
  green: () => M('greenlight', () => new THREE.MeshBasicMaterial({ color: 0x30ff60 })),
  flame: () => M('flame', () => new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })),
  flameCore: () => M('flameCore', () => new THREE.MeshBasicMaterial({ color: 0x8fb4ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })),
  wire: () => M('wire', () => new THREE.LineBasicMaterial({ color: 0x222222 })),
};

/** Planar UVs picked by dominant normal axis, in metres * k. */
export function projectUV(g: THREE.BufferGeometry, k: number) {
  const p = g.attributes.position, n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u: number, v: number;
    if (ax >= ay && ax >= az) { u = z; v = y; } else if (ay >= az) { u = x; v = z; } else { u = x; v = y; }
    uv[i * 2] = u * k; uv[i * 2 + 1] = v * k;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

function prep(g: THREE.BufferGeometry, needColor: boolean, preserveIndex=false) {
  const r = g.index&&!preserveIndex ? g.toNonIndexed() : g;
  if (!r.attributes.normal) r.computeVertexNormals();
  if (!r.attributes.uv) r.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(r.attributes.position.count * 2), 2));
  if (needColor && !r.attributes.color) { const c = new Float32Array(r.attributes.position.count * 3).fill(1); r.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  for (const k of Object.keys(r.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) r.deleteAttribute(k);
  if (!needColor && r.attributes.color) r.deleteAttribute('color');
  return r;
}

/** Collects geometry per material and merges into one mesh per material for a rigid part. */
let weathered:Set<THREE.Material>|undefined;
export class Part {
  private buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private readonly marine = inShipBuild();
  constructor(public uvScale = 0.2) {}
  add(mat: THREE.Material, g: THREE.BufferGeometry, color?: number) {
    if(this.marine && !mat.userData.skinSlot){
      weathered??=new Set([MAT.dark(),MAT.steel(),MAT.rubber(),MAT.track(),MAT.gunmetal(),MAT.wood(),MAT.canvas()]);
      const tint=pigment(mat,weathered.has(mat));
      if(tint!==mat){shipTint(g,mat);mat=tint;color=undefined;}
    }
    if (color !== undefined) {
      const c = new THREE.Color().setHex(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    let a = this.buckets.get(mat); if (!a) this.buckets.set(mat, (a = []));
    a.push(g);
    return g;
  }
  build(target: THREE.Object3D, shadows = true) {
    for (const [mat, geos] of this.buckets) {
      const needColor = !!(mat as any).vertexColors;
      const list = geos.map((g) => prep(g, needColor, this.marine));
      if ((mat as any).map && !(mat as any).isMeshBasicMaterial) for (const g of list) projectUV(g, this.uvScale);
      const merged = this.marine?joinMarine(list):mergeGeometries(list, false);
      if(merged && this.marine && target.userData.role!=='lod'){
        const mid:THREE.BufferGeometry[]=[];
        let same=true;
        geos.forEach((g,i)=>{
          const replacement=middleOf(g);
          if(replacement && replacement!==g){
            const r=prep(replacement,needColor,true);
            if((mat as THREE.MeshStandardMaterial).map)projectUV(r,this.uvScale);
            mid.push(r);same=false;
          }else if(!replacement||!keepMid(g))same=false;
          else mid.push(list[i]);
        });
        if(!same)rememberMid(merged,mid.length?joinMarine(mid):null);
      }
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = shadows && !(mat as any).transparent; mesh.receiveShadow = true;
      target.add(mesh);
    }
    this.buckets.clear();
    return target;
  }
}

// ------------------------------------------------------------------------------- primitives
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const cylZ = (r1: number, r2: number, len: number, seg = 12, open = false) => new THREE.CylinderGeometry(r2, r1, len, seg, 1, open).rotateX(Math.PI / 2); // r1 at -z, r2 at +z
export const cylY = (rt: number, rb: number, h: number, seg = 12, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
export const cylX = (r: number, len: number, seg = 12) => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2);
export const sphere = (r: number, ws = 12, hs = 8) => new THREE.SphereGeometry(r, ws, hs);

/** Lathe along z: profile of [z, radius] pairs (nose at +z). Scaled to an ellipse (sx, sy). */
export function loftZ(profile: [number, number][], sx = 1, sy = 1, seg = 18) {
  const pts = profile.map(([z, r]) => new THREE.Vector2(Math.max(0.0001, r), z));
  const g = new THREE.LatheGeometry(pts, seg);
  g.rotateX(Math.PI / 2);
  g.scale(sx, sy, 1);
  // LatheGeometry maps profile y -> z after rotation but mirrored; fix orientation so nose is +z
  return g;
}

/** Flat polygon (in x,z) extruded vertically from y0 to y0+h, with the top inset by `taper`. */
export function prism(pts: [number, number][], h: number, taper = 0, y0 = 0, bevel = 0.04) {
  const s = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1 });
  // shape is in x,y; extrusion along +z. Rotate so the extrusion goes up (+y) and shape y -> -z (we negated z above)
  g.rotateX(-Math.PI / 2);
  if (taper) {
    const p = g.attributes.position;
    let cx = 0, cz = 0; for (const [x, z] of pts) { cx += x; cz += z; } cx /= pts.length; cz /= pts.length;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > h * 0.5) { const f = 1 - taper * (y / h); p.setX(i, cx + (p.getX(i) - cx) * f); p.setZ(i, cz + (p.getZ(i) - cz) * f); }
    }
    g.computeVertexNormals();
  }
  g.translate(0, y0, 0);
  return g;
}

/** Thin plate from a planform outline in (x, z) at height y, thickness t. */
export function plate(pts: [number, number][], t: number) {
  const s = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: Math.min(0.06, t * 0.4), bevelThickness: t * 0.3, bevelSegments: 1 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -t / 2, 0);
  return g;
}

/** Vertical fin: outline in (z, y) coordinates, thickness t across x. */
export function fin(pts: [number, number][], t: number) {
  const s = new THREE.Shape();
  pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: Math.min(0.05, t * 0.4), bevelThickness: t * 0.3, bevelSegments: 1 });
  // shape x -> world z, shape y -> world y, extrude z -> world x
  g.rotateY(-Math.PI / 2);
  g.translate(t / 2, 0, 0);
  return g;
}

/** Stadium-shaped track loop (side view in z,y) extruded across x. */
export function trackLoop(len: number, r1: number, r2: number, width: number, thick = 0.12) {
  const s = new THREE.Shape();
  const half = len / 2 - Math.max(r1, r2);
  const outer = (r: number, cx: number, a0: number, a1: number, path: THREE.Path | THREE.Shape) => { path.absarc(cx, r, r, a0, a1, false); };
  // outer contour (counter-clockwise): bottom run, front wheel, top run, rear wheel
  s.moveTo(-half, 0);
  s.lineTo(half, 0);
  outer(r1, half, -Math.PI / 2, Math.PI / 2, s);
  s.lineTo(-half, 2 * r2);
  outer(r2, -half, Math.PI / 2, Math.PI * 1.5, s);
  const hole = new THREE.Path();
  hole.moveTo(-half, thick);
  hole.absarc(-half, r2, r2 - thick, Math.PI * 1.5, Math.PI / 2, true);
  hole.lineTo(half, 2 * r1 - thick);
  hole.absarc(half, r1, r1 - thick, Math.PI / 2, -Math.PI / 2, true);
  hole.lineTo(-half, thick);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: false, curveSegments: 10 });
  g.rotateY(-Math.PI / 2);
  g.translate(width / 2, 0, 0);
  return g;
}

export function tr(g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
  if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

export function mirrorX(g: THREE.BufferGeometry) {
  const c = g.clone();
  c.scale(-1, 1, 1);
  // flip winding after mirroring
  if (c.index) { const a = c.index.array as any; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } }
  else {
    const flip = (attr: THREE.BufferAttribute) => { const s = attr.itemSize, arr = attr.array as any; for (let i = 0; i < attr.count; i += 3) for (let k = 0; k < s; k++) { const t = arr[(i + 1) * s + k]; arr[(i + 1) * s + k] = arr[(i + 2) * s + k]; arr[(i + 2) * s + k] = t; } };
    for (const k of Object.keys(c.attributes)) flip(c.attributes[k] as THREE.BufferAttribute);
  }
  c.computeVertexNormals();
  return c;
}

/**
 * Track belt around a stadium loop (side view in z,y), `width` across x, `thick` deep. Its texture
 * coordinate u runs along the belt (one unit = `pitch` metres), so scrolling the texture moves the
 * links around the loop the way a real track turns: backwards along the ground, forwards along the top.
 */
export function trackBelt(len: number, r1: number, r2: number, width: number, thick = 0.1, pitch = 0.64) {
  const half = len / 2 - Math.max(r1, r2);
  // outer contour, counter-clockwise from the rear of the bottom run: bottom run forward, front wheel, top run back, rear wheel
  const pts: [number, number][] = [];
  const seg = 14;
  pts.push([-half, 0]);
  pts.push([half, 0]);
  for (let i = 1; i < seg; i++) { const a = -Math.PI / 2 + (i / seg) * Math.PI; pts.push([half + Math.cos(a) * r1, r1 + Math.sin(a) * r1]); }
  pts.push([half, 2 * r1]);
  pts.push([-half, 2 * r2]);
  for (let i = 1; i < seg; i++) { const a = Math.PI / 2 + (i / seg) * Math.PI; pts.push([-half + Math.cos(a) * r2, r2 + Math.sin(a) * r2]); }
  pts.push([-half, 0]);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let acc = 0;
  const ring: { z: number; y: number; nz: number; ny: number; u: number }[] = [];
  for (let i = 0; i < pts.length; i++) {
    if (i) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const p = pts[i], prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
    // outward normal (contour runs counter-clockwise in z,y)
    let tz = next[0] - prev[0], ty = next[1] - prev[1]; const tl = Math.hypot(tz, ty) || 1; tz /= tl; ty /= tl;
    ring.push({ z: p[0], y: p[1], nz: ty, ny: -tz, u: acc / pitch });
  }
  const hw = width / 2;
  // outer tread surface, inner surface and the two side faces
  const quad = (a: number, b: number, c: number, d: number) => idx.push(a, b, c, b, d, c);
  const add = (x: number, y: number, z: number, u: number, v: number) => { pos.push(x, y, z); uv.push(u, v); return pos.length / 3 - 1; };
  for (let i = 0; i < ring.length - 1; i++) {
    const A = ring[i], B = ring[i + 1];
    const o = (r: typeof A, x: number, inset: number) => add(x, r.y - r.ny * inset, r.z - r.nz * inset, r.u, (x + hw) / width);
    // outer
    let a = o(A, -hw, 0), b = o(A, hw, 0), c = o(B, -hw, 0), d = o(B, hw, 0); quad(a, c, b, d);
    // inner
    a = o(A, -hw, thick); b = o(A, hw, thick); c = o(B, -hw, thick); d = o(B, hw, thick); quad(a, b, c, d);
    // sides
    for (const sx of [-1, 1]) {
      const p0 = add(sx * hw, A.y, A.z, A.u, 0), p1 = add(sx * hw, A.y - A.ny * thick, A.z - A.nz * thick, A.u, 0.08), p2 = add(sx * hw, B.y, B.z, B.u, 0), p3 = add(sx * hw, B.y - B.ny * thick, B.z - B.nz * thick, B.u, 0.08);
      if (sx > 0) quad(p0, p2, p1, p3); else quad(p0, p1, p2, p3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
