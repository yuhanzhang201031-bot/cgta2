// Steel Horizon — rocket / ramjet / turbojet exhaust plume (visual only).
// Two additive cones (bright core + wider outer flame) and a soft glow card.
// Shock diamonds appear only for motors whose exhaust is clean enough to show
// them (reduced-smoke rockets, ramjets) and fade out as the plume gets longer.
// The plume points along -Z, so it is added as a child of the missile model.

import * as THREE from 'three';
import { MOTORS } from './missileSpecs.js';

export const PLUME_K = { core: .42, edgePow: 1.6 };
// intensity at axial fraction s (0 nozzle .. 1 end), view factor vf (0 edge .. 1 centre)
export function plumeIntensity(s, vf, diamonds, lambda, flick, layer) {
  const fall = layer ? Math.exp(-s * 5.5) : Math.exp(-s * 2.6) * (1 - s);
  const d = diamonds > 0 ? 1 + diamonds * Math.max(0, Math.cos(s / lambda * 6.2831)) ** 6 * Math.exp(-s * 4) * 1.6 : 1;
  return fall * d * vf ** PLUME_K.edgePow * flick;
}
const vert = /* glsl */`
varying float vS;
varying float vVF;
varying vec3 vViewN;
uniform float uLen;
void main(){
  vS = clamp(-position.z / uLen, 0.0, 1.0);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 n = normalize(normalMatrix * normal);
  vVF = abs(dot(n, normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`;
const frag = /* glsl */`
varying float vS;
varying float vVF;
uniform vec3 uCore;
uniform vec3 uEdge;
uniform float uOn;
uniform float uDiamonds;
uniform float uLambda;
uniform float uTime;
uniform float uLayer;
uniform float uGain;
void main(){
  float s = vS;
  float fall = uLayer > 0.5 ? exp(-s * 5.5) : exp(-s * 2.6) * (1.0 - s);
  float d = uDiamonds > 0.0 ? 1.0 + uDiamonds * pow(max(0.0, cos(s / uLambda * 6.2831)), 6.0) * exp(-s * 4.0) * 1.6 : 1.0;
  float flick = 0.86 + 0.14 * sin(uTime * 61.0 + s * 23.0) * sin(uTime * 37.0 - s * 11.0);
  float I = fall * d * pow(vVF, ${PLUME_K.edgePow.toFixed(2)}) * flick * uOn * uGain;
  vec3 col = mix(uEdge, uCore, clamp(fall * 1.3 * vVF, 0.0, 1.0));
  gl_FragColor = vec4(col * I, 1.0);
}`;
export const PLUME_SHADERS = { vert, frag };

let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const N = 64, a = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const r = Math.hypot(x - N / 2 + .5, y - N / 2 + .5) / (N / 2), v = Math.max(0, 1 - r) ** 2.2; const i = (y * N + x) * 4; a[i] = a[i + 1] = a[i + 2] = Math.round(v * 255); a[i + 3] = 255; }
  glowTex = new THREE.DataTexture(a, N, N, THREE.RGBAFormat); glowTex.needsUpdate = true; glowTex.magFilter = THREE.LinearFilter; glowTex.minFilter = THREE.LinearFilter; return glowTex;
}

export class MissilePlume {
  // motorKind: key of MOTORS; nozzleR: exit radius (m); z: nozzle exit z in model space
  constructor(motorKind, nozzleR, z, quality = 'high') {
    const M = MOTORS[motorKind] ?? MOTORS.heavy; this.M = M; this.kind = motorKind;
    this.group = new THREE.Group(); this.group.name = 'msl2:plume'; this.group.position.z = z;
    if (!M.plume) return;
    const len = M.plumeLen * Math.max(.6, nozzleR / .06), segs = quality === 'low' ? 8 : 14;
    const mk = (rTop, rEnd, L, layer, gain) => {
      const g = new THREE.CylinderGeometry(rTop, rEnd, L, segs, 6, true).rotateX(-Math.PI / 2).translate(0, 0, -L / 2);
      const u = { uLen: { value: L }, uCore: { value: new THREE.Color(M.plume[0]) }, uEdge: { value: new THREE.Color(M.plume[1]) }, uOn: { value: 1 },
        uDiamonds: { value: M.diamonds }, uLambda: { value: Math.max(.04, nozzleR * 2.4 / L) }, uTime: { value: 0 }, uLayer: { value: layer }, uGain: { value: gain } };
      const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 7; mesh.frustumCulled = false; this.group.add(mesh); return mesh;
    };
    const gain = M.gain ?? 1, spread = motorKind === 'turbojet' ? 1.4 : 2.6;
    this.outer = mk(nozzleR * .95, nozzleR * spread, len, 0, 1.0 * gain);
    this.core = mk(nozzleR * .7, nozzleR * .25, len * PLUME_K.core, 1, 1.6 * gain);
    const sm = new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(M.plume[1]).multiplyScalar(M.glow), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    this.glow = new THREE.Sprite(sm); this.glow.scale.setScalar(nozzleR * 14 * M.glow + .3); this.glow.position.z = -nozzleR * 1.2; this.glow.renderOrder = 7; this.group.add(this.glow);
    this.len = len; this.on = 1;
  }
  // on: motor burning; alt: metres (plume widens and lengthens with height)
  update(time, on, alt = 1000) {
    if (!this.outer) return; const k = on ? 1 : 0; this.on += (k - this.on) * .35;
    const vis = this.on > .02; this.group.visible = vis; if (!vis) return;
    const altK = 1 + Math.min(1.2, Math.max(0, alt) / 12000);
    for (const m of [this.outer, this.core]) { const u = m.material.uniforms; u.uTime.value = time; u.uOn.value = this.on; }
    this.outer.scale.set(altK, altK, 1 + (altK - 1) * .6);
    this.glow.material.opacity = this.on * (.85 + .15 * Math.sin(time * 47));
  }
  dispose() { this.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } if (o.isSprite) o.material.dispose(); }); }
}
