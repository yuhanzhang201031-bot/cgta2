// 钢铁前线 · 尾焰与马赫环（激波钻石）
// Steel Horizon — afterburner flame and shock diamonds (Mach disks).
//
// exhaustState() decides, from engine type and flight state, how long and hot
// the flame is and whether shock diamonds can form:
//   · diamonds need a supersonic, luminous jet: only afterburning engines in
//     reheat (classes with diamonds:true). Non-afterburning engines (Derwent,
//     TF34, D-30KP, F118, F404-F1D2, Pegasus, R-195) never get them.
//   · jet Mach from nozzle pressure ratio: NPR rises with spool and ram
//     pressure and falls with ambient pressure (altitude).
//   · spacing ≈ 1.31·D·√(Mj²−1) (Pack's empirical cell length).
//   · they are strongest low down (big pressure mismatch, short tight cells)
//     and stretch and fade at altitude.
// The same emission function is used by the shader and (ported 1:1) by the
// headless preview renderer, so the previews show what the shader computes.

import * as THREE from 'three';
import { BY_ID, ENGINE_CLASSES } from './engineData.js';
import { atmosphere } from './enginePerf.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const NPR_MIL = { turbojet: 2.9, lbtf_ab: 3.3, lbtf_ab_hm: 3.6, fadec_ab: 3.9 };
// flame colour families (core near nozzle → tail)
const PALETTE = {
  turbojet:  { core: [1.0, .78, .45], tail: [1.0, .42, .12], ring: [1.0, .95, .8] },   // older, fuel-rich: orange-yellow
  lbtf_ab:   { core: [.75, .82, 1.0], tail: [1.0, .5, .22],  ring: [1.0, .96, .9] },
  lbtf_ab_hm:{ core: [.7, .8, 1.0],   tail: [1.0, .52, .25], ring: [1.0, .97, .92] },
  fadec_ab:  { core: [.62, .74, 1.0], tail: [1.0, .55, .3],  ring: [.95, .97, 1.0] },   // cleaner burn: blue core, pale cells
  dry:       { core: [.9, .55, .3],   tail: [.6, .3, .2],    ring: [1, 1, 1] },
};

/** Flame & diamond parameters for one engine at one state. */
export function exhaustState(id, { spool = 1, ab = 0, alt = 0, mach = 0 } = {}) {
  const a = BY_ID[id], c = ENGINE_CLASSES[a.cls];
  const hasAB = !!a.ab, pal = hasAB ? PALETTE[a.cls] ?? PALETTE.lbtf_ab : PALETTE.dry;
  const { p } = atmosphere(alt);
  const ram = (1 + .2 * mach * mach) ** 3.5;
  const npr = 1 + ((NPR_MIL[a.cls] ?? 2.2) - 1) * spool ** 2 * (1 + .15 * ab);
  const nprEff = npr * Math.sqrt(ram) / p;   // ram only partly reaches the nozzle (intake/compressor losses)
  const Mj = nprEff > 1.893 ? Math.sqrt(5 * (nprEff ** (1 / 3.5) - 1)) : 0;
  const lum = hasAB ? ab : 0;                       // diamonds glow only in reheat
  // mismatch: diamonds are clearer when the jet is far from ideally expanded (low altitude);
  // above ~12 km the cells stretch and wash out
  const mismatch = clamp(1.1 - alt / 14000, .25, 1);
  const strength = c.diamonds ? clamp(lum ** .8 * clamp((Mj - 1) / .45, 0, 1) * mismatch, 0, 1) : 0;
  const spacing = Mj > 1 ? 1.22 * 2 * Math.sqrt(Mj * Mj - 1) : 0;   // in nozzle radii (D = 2R); Pack's constant 1.1–1.31, midpoint
  return {
    length: hasAB ? 4 + 4 * spool + 10 * ab : 1.5 + 2.5 * spool,       // in nozzle radii
    intensity: hasAB ? .12 * spool + 1.1 * ab : (a.cls === 'centrifugal' || a.cls.includes('tf') || a.cls === 'pegasus' ? 0 : .08 * spool),
    core: pal.core, tail: pal.tail, ring: pal.ring,
    diamonds: { strength, spacing, count: strength > 0 ? Math.round(clamp(8 - alt / 3000, 4, 8)) : 0, width: .55 + .08 * spacing, firstAt: .8 * Math.max(spacing, .5) },
    smoke: a.cls === 'turbojet' && a.id === 'f4e' && ab < .05 ? clamp(spool * 1.2 - .2, 0, 1) * clamp(1 - alt / 6000, 0, 1) : 0, // J79 smoke trail
    jetMach: +Mj.toFixed(2), npr: +nprEff.toFixed(2),
    heatHaze: spool > .5 ? (spool - .5) * 2 * (1 + .6 * ab) : 0,
  };
}

/**
 * Emission at a point of the flame volume. u: 0 at nozzle exit → 1 at flame end;
 * r: 0 on axis → 1 at the flame's local edge; x: distance from exit in nozzle radii.
 * Returns [r, g, b] (linear, additive).
 */
export function emission(st, x, r) {
  const L = Math.max(.5, st.length), u = x / L;
  if (u < 0 || u > 1 || r > 1) return [0, 0, 0];
  const core = Math.exp(-r * r * 3.2) * (1 - u) ** 1.6;
  const mix = clamp(u * 1.6, 0, 1);
  let R = st.core[0] * (1 - mix) + st.tail[0] * mix, G = st.core[1] * (1 - mix) + st.tail[1] * mix, B = st.core[2] * (1 - mix) + st.tail[2] * mix;
  let e = core * st.intensity;
  const d = st.diamonds;
  let ring = 0;
  if (d.strength > 0) for (let k = 0; k < d.count; k++) {
    const xk = d.firstAt + k * d.spacing; if (xk > L * .85) break;
    const fall = Math.exp(-k * .28);
    // rhombus (diamond) cell: brightest on axis at the cell centre, crisp sloping edges
    const dd = 1 - Math.abs(x - xk) / d.width - r / .55;
    ring += (dd > 0 ? dd ** .7 : 0) * fall;
  }
  ring *= d.strength * 2.2;
  return [R * e + st.ring[0] * ring, G * e + st.ring[1] * ring, B * e + st.ring[2] * ring];
}

// ------------------------------------------------------------- three.js side
const VS = `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
// The fragment shader evaluates emission() along a few samples through the cone
// cross-section at this pixel (cheap volumetric look, additive).
const FS = `
uniform float uLen, uInt, uDS, uDSp, uDW, uDF, uTime; uniform int uDC;
uniform vec3 uCore, uTail, uRing;
varying vec3 vP;
vec3 emis(float x, float r){
  float u = x / uLen; if (u < 0.0 || u > 1.0 || r > 1.0) return vec3(0.0);
  float core = exp(-r*r*3.2) * pow(1.0-u, 1.6);
  float mixv = clamp(u*1.6, 0.0, 1.0);
  vec3 col = mix(uCore, uTail, mixv) * core * uInt;
  float ring = 0.0;
  for (int k = 0; k < 8; k++) { if (k >= uDC) break;
    float xk = uDF + float(k) * uDSp; if (xk > uLen*0.85) break;
    float fall = exp(-float(k) * 0.28);
    float dd = 1.0 - abs(x-xk)/uDW - r/0.55; ring += (dd > 0.0 ? pow(dd, 0.7) : 0.0) * fall; }
  return col + uRing * ring * uDS * 2.2;
}
void main(){
  // vP.z runs 0 → -uLen (exit → tail) in nozzle radii; radius of the cone at x:
  float x = -vP.z; float rad = 1.0 + 0.9 * x / uLen;
  float rr = length(vP.xy) / rad;
  float flick = 0.94 + 0.06 * sin(uTime*21.0 - x*3.1);
  vec3 c = vec3(0.0);
  for (int i = 0; i < 5; i++) { float t = (float(i)+0.5)/5.0; c += emis(x, rr * t); }
  c *= 0.2 * flick * (1.0 - smoothstep(0.7, 1.0, rr));
  gl_FragColor = vec4(c, 1.0);
}`;

/** Flame mesh in units of nozzle radius (scale it by R). Add under flame-pivot. */
export function buildExhaust() {
  const geo = new THREE.CylinderGeometry(1.9, 1, 1, 32, 24, true).rotateX(-Math.PI / 2).translate(0, 0, -.5); // z: 0 → -1
  const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uLen: { value: 8 }, uInt: { value: 1 }, uDS: { value: 0 }, uDSp: { value: 2 }, uDW: { value: .32 }, uDF: { value: 1 }, uDC: { value: 0 }, uTime: { value: 0 },
      uCore: { value: new THREE.Color() }, uTail: { value: new THREE.Color() }, uRing: { value: new THREE.Color() } } });
  m.userData.flame = true;
  const mesh = new THREE.Mesh(geo, m); mesh.name = 'exhaust'; mesh.renderOrder = 5; mesh.frustumCulled = false; mesh.userData.noHit = true;
  return mesh;
}

/** Push an exhaustState into the flame mesh (mesh scaled so 1 unit = nozzle radius R). */
export function updateExhaust(mesh, st, R, time) {
  const u = mesh.material.uniforms;
  mesh.scale.set(R, R, R * st.length); // geometry is unit length; shader works in radii
  u.uLen.value = st.length; u.uInt.value = st.intensity; u.uTime.value = time;
  u.uDS.value = st.diamonds.strength; u.uDSp.value = st.diamonds.spacing; u.uDW.value = st.diamonds.width; u.uDF.value = st.diamonds.firstAt; u.uDC.value = st.diamonds.count;
  u.uCore.value.setRGB(...st.core); u.uTail.value.setRGB(...st.tail); u.uRing.value.setRGB(...st.ring);
  mesh.visible = st.intensity > .01 || st.diamonds.strength > .01;
}
