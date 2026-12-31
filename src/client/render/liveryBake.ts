// Gives an aircraft prototype what the livery shader needs: every painted vertex's position and normal in the
// aircraft's own frame (divided by its length) as the attributes aLv / aLvN, and the per-aircraft geometry (main
// wing leading edge, fuselage width, fin height) from its spec. Moving parts (control surfaces, swing wings, the
// fin) are built in their own frames; baking their rest pose in the aircraft frame keeps the paint fixed to the
// surface when they move. Baked only when a livery is first used on that aircraft, so other paints cost nothing.
import * as THREE from 'three';
import type { VehicleDef } from '../../shared/vehicles';
import { airSpec, lengthScale } from './models_air';
import { DEFAULT_GEO, type LiveryGeo } from './liveryShader';
import { projectUV } from './kit';

/** Painted airframe surfaces: the game's skinned paint, and the vertex-coloured paint of the added jets (ext/newjets). */
export const isPaintMat = (m: THREE.Material | undefined) => !!m && (!!m.userData?.skinSlot || m.name.startsWith('jet:paint'));

const geoCache = new Map<string, LiveryGeo>();
/** The geometry numbers of an aircraft (see LiveryGeo). */
export function liveryGeo(def: VehicleDef): LiveryGeo {
  let g = geoCache.get(def.id);
  if (g) return g;
  try {
    const s = airSpec(def.shape.kind as string), k = lengthScale(s), L = s.L, zN = L / 2, z = (zf: number) => (zN - k * zf) / L;
    const w = s.wings[0], fin = s.fins[0];
    const fus = Math.max(...s.body.map((b) => b.w + Math.abs(b.x ?? 0)));
    g = {
      w0: w ? [w.x0 / L, z(w.le0), w.x1 / L, z(w.le1)] : DEFAULT_GEO.w0,
      w1: w ? [(w.c0 * k) / L, (w.c1 * k) / L, ((w.y0 ?? 0) + (w.y1 ?? w.y0 ?? 0)) / 2 / L, fus / L] : DEFAULT_GEO.w1,
      f0: fin ? [fin.y / L, (fin.y + fin.h * Math.cos(fin.cant ?? 0)) / L, z(fin.le0), 1] : [9, 10, 0, 0],
    };
  } catch { g = DEFAULT_GEO; }
  geoCache.set(def.id, g);
  return g;
}

/** Bake aLv / aLvN on every painted mesh of a prototype (once). */
export function bakeLivery(proto: THREE.Object3D, def: VehicleDef) {
  if (proto.userData.lvBaked) return;
  proto.userData.lvBaked = true;
  const L = (proto.userData.air?.L as number | undefined) ?? def.size;
  proto.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(proto.matrixWorld).invert();
  const seen = new Map<THREE.BufferGeometry, THREE.Mesh>();
  const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3();
  proto.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material) || !isPaintMat(mesh.material as THREE.Material)) return;
    // a geometry shared by two parts in different places needs its own copy for each
    if (seen.has(mesh.geometry)) mesh.geometry = mesh.geometry.clone();
    seen.set(mesh.geometry, mesh);
    const geo = mesh.geometry, pos = geo.attributes.position, nrm = geo.attributes.normal;
    m.multiplyMatrices(inv, mesh.matrixWorld); nm.getNormalMatrix(m);
    const a = new Float32Array(pos.count * 3), an = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m);
      a[i * 3] = v.x / L; a[i * 3 + 1] = v.y / L; a[i * 3 + 2] = v.z / L;
      if (nrm) { v.fromBufferAttribute(nrm, i).applyMatrix3(nm).normalize(); an[i * 3] = v.x; an[i * 3 + 1] = v.y; an[i * 3 + 2] = v.z; }
      else an[i * 3 + 1] = 1;
    }
    geo.setAttribute('aLv', new THREE.BufferAttribute(a, 3));
    geo.setAttribute('aLvN', new THREE.BufferAttribute(an, 3));
  });
}

/**
 * The added jets (ext/newjets) carry their factory livery in vertex colours and have no texture coordinates. To wear
 * any other paint, their paint surfaces get planar texture coordinates (as the game's own parts do, kit.ts projectUV)
 * once per type, and the paint material is used without vertex colours (jetPaint below).
 */
export function prepareJetPaint(proto: THREE.Object3D) {
  if (proto.userData.jetPaintReady) return;
  proto.userData.jetPaintReady = true;
  proto.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !Array.isArray(mesh.material) && (mesh.material as THREE.Material).name.startsWith('jet:paint') && !mesh.geometry.attributes.uv && mesh.geometry.attributes.normal) projectUV(mesh.geometry, 0.2);
  });
}
const noVC = new WeakMap<THREE.Material, THREE.Material>();
/** A skin material without vertex colours, for the added jets' paint (shares the shader code and uniforms). */
export function jetPaint(m: THREE.Material): THREE.Material {
  let c = noVC.get(m);
  if (c) return c;
  c = m.clone(); c.vertexColors = false; c.userData = { ...m.userData };
  c.onBeforeCompile = m.onBeforeCompile; const key = m.customProgramCacheKey.bind(m); c.customProgramCacheKey = () => key() + ':novc';
  noVC.set(m, c);
  return c;
}
