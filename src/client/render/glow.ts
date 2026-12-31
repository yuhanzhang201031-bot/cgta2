// Point lights drawn as glows at night: street lamps, runway edge lights, lit windows seen from afar and the
// navigation lights and strobes on aircraft and ships. Each glow is a screen-facing point with a bright core and a
// soft halo, at least a few pixels across however far away, dimmed by the haze more slowly than lit surfaces are.
import * as THREE from 'three';

/** Shared by every glow: pixels per metre at 1 m (set with the particle scale), haze density and the clock. */
export const GLOW = { scale: { value: 800 }, fog: { value: 0 }, time: { value: 0 } };

const VERT = /* glsl */ `
attribute vec3 gcol;
attribute float gsize;
attribute vec2 gblink;
uniform float scale;
uniform float fogDensity;
uniform float time;
varying vec3 vCol;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float px = gsize * scale / max(0.1, -mv.z);
  gl_PointSize = clamp(px, 3.0, 256.0);
  float d = length(mv.xyz);
  // lights carry through haze further than lit ground does
  float k = exp(-fogDensity * fogDensity * d * d * 0.3) * clamp(px / 3.0, 0.45, 1.0);
  // gblink: x = period in seconds (0 = steady), y = phase; a strobe is lit for a tenth of a second each period
  if (gblink.x > 0.0) k *= step(fract(time / gblink.x + gblink.y), 0.1 / gblink.x);
  vCol = gcol * k;
}`;
const FRAG = /* glsl */ `
varying vec3 vCol;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d2 = dot(p, p);
  if (d2 > 1.0) discard;
  float a = exp(-d2 * 7.0) * 0.55 + exp(-d2 * 45.0) * 1.4;
  gl_FragColor = vec4(vCol * a, 1.0);
  #include <colorspace_fragment>
}`;

export interface GlowSpec { x: number; y: number; z: number; size: number; color: number; intensity?: number; blink?: number; phase?: number }

/** A set of glows (positions in the parent's frame). */
export function glowPoints(list: GlowSpec[]): THREE.Points {
  const n = list.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), blink = new Float32Array(n * 2);
  const c = new THREE.Color();
  list.forEach((g, i) => {
    pos.set([g.x, g.y, g.z], i * 3);
    c.setHex(g.color).multiplyScalar(g.intensity ?? 1); col.set([c.r, c.g, c.b], i * 3);
    size[i] = g.size; blink[i * 2] = g.blink ?? 0; blink[i * 2 + 1] = g.phase ?? 0;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('gcol', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('gsize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('gblink', new THREE.BufferAttribute(blink, 2));
  geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { scale: GLOW.scale, fogDensity: GLOW.fog, time: GLOW.time },
  });
  const pts = new THREE.Points(geo, mat);
  pts.renderOrder = 6;
  pts.userData.role = 'glow';
  return pts;
}

/**
 * A ship's navigation lights, found on its model (nose toward +z, at the origin): a white masthead light over the
 * highest point near the centreline, red (port, +x) and green (starboard, -x) sidelights on the bridge's sides and a
 * white stern light.
 */
export function shipNavLights(root: THREE.Object3D): GlowSpec[] {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), L = box.max.z - box.min.z, ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
  // Avoid repeated traversal and hidden LOD geometry during the one-time sample.
  const visible:THREE.Mesh[]=[];
  root.traverseVisible(o=>{if(o instanceof THREE.Mesh)visible.push(o);});
  const top = (x: number, z: number) => {
    ray.set(new THREE.Vector3(x, box.max.y + 5, z), down);
    return ray.intersectObjects(visible, false).find((h) => (h.object as THREE.Mesh).isMesh && shown(h.object))?.point.y ?? null;
  };
  const out: GlowSpec[] = [];
  let best: [number, number] | null = null;
  for (let z = box.min.z + L * 0.2; z <= box.max.z - L * 0.2; z += L / 60) { const y = top(0, z); if (y !== null && (!best || y > best[0])) best = [y, z]; }
  if (best) out.push({ x: 0, y: best[0] + 0.5, z: best[1], size: 2.4, color: 0xfff4e0, intensity: 1.4 });
  let bridge: THREE.Object3D | undefined;
  root.traverse((o) => { if (o.userData.role === 'bridge') bridge ??= o; });
  const bridgeBox = bridge ? new THREE.Box3().setFromObject(bridge) : null;
  // the bridge node is usually an empty marker: an empty box gave NaN positions (three.js "Computed radius is NaN")
  if (bridgeBox && !bridgeBox.isEmpty()) {
    const b = bridgeBox, y = b.min.y + (b.max.y - b.min.y) * 0.55;
    out.push({ x: b.max.x + 0.2, y, z: b.max.z - 0.5, size: 2, color: 0xff2a20, intensity: 1.4 }, { x: b.min.x - 0.2, y, z: b.max.z - 0.5, size: 2, color: 0x30ff70, intensity: 1.2 });
  }
  const sz = box.min.z + Math.min(1.5, L * 0.02), sy = top(0, sz);
  if (sy !== null) out.push({ x: 0, y: sy + 0.6, z: sz, size: 2, color: 0xfff4e0, intensity: 1.2 });
  return out;
}

/** Night: the vehicle's navigation lights as glows on its model (jets record theirs when built, ships are measured). */
const lightLayout = new Map<string, GlowSpec[]>();
export function addNavGlows(root: THREE.Object3D, naval: boolean, modelID?:string) {
  let list = (root.userData.nav as GlowSpec[] | undefined) ?? (naval && modelID ? lightLayout.get(modelID) : undefined);
  if(!list){
    list = naval ? shipNavLights(root) : [];
    if(naval && modelID)lightLayout.set(modelID,list);
  }
  if (!list.length) return null;
  const pts = glowPoints(list);
  root.add(pts);
  return pts;
}
