// Steel Horizon — missile smoke trails (visual only).
// One shared ring buffer of trail segments drawn with two instanced meshes:
//   ribbon – a camera-facing strip along each trail (continuous, no dotted look)
//   puffs  – soft billboards on every Nth segment, so a trail seen end-on
//            (the usual view right after the player launches) still looks full
// All ageing happens in the vertex shader: the smoke spreads with sqrt(age),
// drifts with the wind, rises a little, meanders more as it gets older and fades
// out over `life` seconds. The CPU only writes a few new segments per missile per
// frame (and re-writes one "live" segment that joins the trail to the nozzle),
// so the per-frame CPU cost does not grow with how much smoke is on screen.
// Draw calls: 2 for every trail in the scene.

import * as THREE from 'three';
import { MOTORS } from './missileSpecs.js';

export const TRAIL_QUALITY = {
  low:    { cap: 2048, spacing: 14, puffEvery: 3, lifeK: .35, maxPerFrame: 3 },
  medium: { cap: 4096, spacing: 8,  puffEvery: 2, lifeK: .6,  maxPerFrame: 5 },
  high:   { cap: 8192, spacing: 5,  puffEvery: 1, lifeK: 1,   maxPerFrame: 8 },
};

// ---------------------------------------------------------------- shared math
// The same formulas exist in GLSL below (trailCommon) and here in JS for the
// headless preview renderer. Keep the two in step.
// Meander is a function of distance along the trail (wavelengths lam1/lam2 metres)
// and grows with age, so older smoke kinks and wanders like real wind-sheared trails.
export const TRAIL_K = { lam1: 240, lam2: 70, amp1: 7, amp2: 2.2, ampT: 14, diff: .6, fadeIn: .06, edgeLife: .55 };
export function trailDrift(p, dist, age, seed, wind, rise, out = [0, 0, 0]) {
  const K = TRAIL_K, g = 1 - Math.exp(-age / K.ampT), sa = Math.sqrt(age), T = 6.2831853;
  const a1 = dist / K.lam1 * T + seed * 9.1, a2 = dist / K.lam2 * T + seed * 4.3;
  const m1 = Math.sin(a1), m2 = Math.sin(a2), n1 = Math.cos(a1 * .77 + 1.3), n2 = Math.cos(a2 * 1.31 + .7);
  const ax = (m1 * K.amp1 + m2 * K.amp2) * g + K.diff * sa * Math.sin(seed * 12.9 + dist * .031);
  const ay = (n1 * K.amp1 * .55 + n2 * K.amp2 * .5) * g + K.diff * sa * Math.cos(seed * 7.7 + dist * .027) * .6;
  const az = (n1 * K.amp1 * .7 - m2 * K.amp2) * g;
  out[0] = p[0] + wind[0] * age + ax; out[1] = p[1] + wind[1] * age + rise * age + ay; out[2] = p[2] + wind[2] * age + az; return out;
}
export const trailWidth = (w0, grow, age) => w0 + grow * Math.sqrt(age) + .06 * age;
// Smoke keeps its full density until it has spread to about its 1.2 s width, then thins
// as it widens (the same amount of smoke spread over a wider column).
export function trailAlpha(density, w0, grow, w, age, life) {
  const K = TRAIL_K, fin = Math.min(1, age / K.fadeIn), x = Math.max(0, Math.min(1, (age - life * K.edgeLife) / Math.max(1e-3, life * (1 - K.edgeLife))));
  const fout = 1 - x * x * (3 - 2 * x), ref = w0 + grow * 1.1;
  return density * fin * fout * Math.min(1, Math.max(.1, (ref / w) ** .6));
}

const trailCommon = /* glsl */`
uniform float uTime;
uniform vec3 uWind;
uniform float uRise;
vec3 trailDrift(vec3 p, float dist, float age, float seed){
  float g = 1.0 - exp(-age / ${TRAIL_K.ampT.toFixed(3)});
  float sa = sqrt(age);
  float a1 = dist / ${TRAIL_K.lam1.toFixed(3)} * 6.2831853 + seed * 9.1, a2 = dist / ${TRAIL_K.lam2.toFixed(3)} * 6.2831853 + seed * 4.3;
  float m1 = sin(a1), m2 = sin(a2), n1 = cos(a1 * 0.77 + 1.3), n2 = cos(a2 * 1.31 + 0.7);
  float ax = (m1 * ${TRAIL_K.amp1.toFixed(3)} + m2 * ${TRAIL_K.amp2.toFixed(3)}) * g + ${TRAIL_K.diff.toFixed(3)} * sa * sin(seed * 12.9 + dist * 0.031);
  float ay = (n1 * ${(TRAIL_K.amp1 * .55).toFixed(4)} + n2 * ${(TRAIL_K.amp2 * .5).toFixed(4)}) * g + ${TRAIL_K.diff.toFixed(3)} * sa * cos(seed * 7.7 + dist * 0.027) * 0.6;
  float az = (n1 * ${(TRAIL_K.amp1 * .7).toFixed(4)} - m2 * ${TRAIL_K.amp2.toFixed(3)}) * g;
  return p + uWind * age + vec3(ax, uRise * age + ay, az);
}
float trailWidth(float w0, float grow, float age){ return w0 + grow * sqrt(age) + 0.06 * age; }
float trailAlpha(float density, float w0, float grow, float w, float age, float life){
  float fin = min(1.0, age / ${TRAIL_K.fadeIn.toFixed(3)});
  float fout = 1.0 - smoothstep(life * ${TRAIL_K.edgeLife.toFixed(3)}, life, age);
  float ref = w0 + grow * 1.1;
  return density * fin * fout * clamp(pow(ref / w, 0.6), 0.1, 1.0);
}
attribute vec4 iA; // p0.xyz, birth time 0
attribute vec4 iB; // p1.xyz, birth time 1
attribute vec4 iC; // flight dir at p0, trail distance at p0
attribute vec4 iE; // flight dir at p1, trail distance at p1
attribute vec4 iD; // w0, density, trail seed, life
attribute vec4 iF; // grow, grey level, heat (fresh-smoke glow), puff flag
varying vec2 vUv;
varying float vAlpha;
varying float vGrey;
varying float vHeat;
varying float vDist;
varying float vW;
varying float vSeed;
varying float vFog;
varying float vShade;
uniform vec3 uSunDir;
uniform float fogDensity;
`;

const ribbonVert = /* glsl */`${trailCommon}
void main(){
  float e = position.y;
  float t0 = mix(iA.w, iB.w, e);
  float age = uTime - t0;
  float life = iD.w;
  if (age < 0.0 || age >= life || life <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vAlpha = 0.0; return; }
  float seed = iD.z;
  vec3 pa = trailDrift(iA.xyz, iC.w, uTime - iA.w, seed);
  vec3 pb = trailDrift(iB.xyz, iE.w, uTime - iB.w, seed);
  vec3 p = mix(pa, pb, e);
  vec3 tng = normalize(mix(iC.xyz, iE.xyz, e));
  vec3 toCam = cameraPosition - p;
  float dcam = length(toCam);
  vec3 v = toCam / max(dcam, 1e-3);
  vec3 side = cross(tng, v);
  float sl = length(side);
  side = sl > 1e-4 ? side / sl : vec3(0.0, 1.0, 0.0);
  float w = trailWidth(iD.x, iF.x, age);
  // never thinner than ~1.5 px so distant trails stay visible but do not flicker
  w = max(w, dcam * 0.0016);
  vec3 wp = p + side * position.x * w * 0.5;
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mv;
  vUv = vec2(position.x, e);
  vAlpha = trailAlpha(iD.y, iD.x, iF.x, w, age, life) * smoothstep(0.02, 0.35, sl);
  vGrey = iF.y;
  vHeat = iF.z * exp(-age * 60.0);
  vDist = mix(iC.w, iE.w, e);
  vW = w;
  vSeed = seed + age * 0.013;
  vFog = 1.0 - exp(-fogDensity * fogDensity * mv.z * mv.z);
  vec3 n = normalize(side * position.x + v * 0.6);
  vShade = clamp(dot(n, uSunDir) * 0.5 + 0.5, 0.0, 1.0);
}`;

const puffVert = /* glsl */`${trailCommon}
void main(){
  float age = uTime - mix(iA.w, iB.w, 0.5);
  float life = iD.w;
  if (iF.w < 0.5 || age < 0.0 || age >= life || life <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vAlpha = 0.0; return; }
  float seed = iD.z;
  vec3 pa = trailDrift(iA.xyz, iC.w, uTime - iA.w, seed);
  vec3 pb = trailDrift(iB.xyz, iE.w, uTime - iB.w, seed);
  vec3 p = mix(pa, pb, 0.5);
  vec3 tng = normalize(iC.xyz + iE.xyz);
  vec3 toCam = cameraPosition - p;
  float dcam = length(toCam);
  vec3 v = toCam / max(dcam, 1e-3);
  float endOn = abs(dot(tng, v));
  float w = trailWidth(iD.x, iF.x, age) * (1.5 + 0.3 * fract(iC.w * 0.137));
  w = max(w, dcam * 0.0026);
  float rot = fract(iC.w * 0.0731 + seed) * 6.2831 + age * 0.05;
  vec2 c = vec2(cos(rot) * position.x - sin(rot) * position.y, sin(rot) * position.x + cos(rot) * position.y);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  mv.xy += c * w * 0.5;
  gl_Position = projectionMatrix * mv;
  vUv = position.xy;
  vAlpha = trailAlpha(iD.y, iD.x, iF.x, w, age, life) * mix(0.08, 0.7, endOn * endOn) * smoothstep(0.15, 0.9, age);
  vGrey = iF.y;
  vHeat = iF.z * exp(-age * 60.0);
  vDist = iC.w;
  vW = w;
  vSeed = seed + fract(iC.w * 0.31);
  vFog = 1.0 - exp(-fogDensity * fogDensity * mv.z * mv.z);
  vShade = clamp(dot(normalize(vec3(c, 0.6) * mat3(viewMatrix)), uSunDir) * 0.5 + 0.5, 0.0, 1.0);
}`;

const fragCommon = /* glsl */`
uniform sampler2D uNoise;
uniform vec3 uSunColor;
uniform vec3 uAmbient;
uniform vec3 fogColor;
varying vec2 vUv;
varying float vAlpha;
varying float vGrey;
varying float vHeat;
varying float vDist;
varying float vW;
varying float vSeed;
varying float vFog;
varying float vShade;
vec3 smokeColour(float dens){
  vec3 lit = uAmbient + uSunColor * vShade;
  vec3 c = vec3(vGrey) * lit * (1.0 - 0.28 * dens);
  c += vec3(1.0, 0.62, 0.3) * vHeat * 0.9;
  return mix(c, fogColor, vFog);
}
`;
const ribbonFrag = /* glsl */`${fragCommon}
void main(){
  if (vAlpha <= 0.002) discard;
  // one noise tile spans ~10 trail widths, so billows are a third to half a width across
  float along = vDist / (vW * 10.0);
  float n1 = texture2D(uNoise, vec2(along, vUv.x * 0.05 + vSeed)).r;
  float n2 = texture2D(uNoise, vec2(along * 2.3 + 0.37, vUv.x * 0.115 + vSeed * 1.9)).r;
  float n = n1 * 0.65 + n2 * 0.35;
  float x = abs(vUv.x);
  float edge = 1.0 - smoothstep(0.18 + 0.42 * n, 1.0, x);
  float core = pow(max(0.0, 1.0 - x * x), 0.35);
  float a = vAlpha * edge * core * (0.55 + 0.75 * n);
  if (a <= 0.003) discard;
  gl_FragColor = vec4(smokeColour(n), clamp(a, 0.0, 1.0));
}`;
const puffFrag = /* glsl */`${fragCommon}
void main(){
  if (vAlpha <= 0.002) discard;
  float r = length(vUv);
  float n = texture2D(uNoise, vUv * 0.08 + vec2(vSeed, vSeed * 1.7)).r;
  float a = vAlpha * exp(-r * r * (3.2 - 1.4 * n)) * smoothstep(1.0, 0.75, r) * (0.55 + 0.6 * n);
  if (a <= 0.003) discard;
  gl_FragColor = vec4(smokeColour(n), clamp(a, 0.0, 1.0));
}`;
export const TRAIL_SHADERS = { ribbonVert, ribbonFrag, puffVert, puffFrag };

// Tileable value-noise fbm (128x128, single channel in R). Pure JS so the preview
// renderer samples exactly the same texture.
export function makeNoise(N = 128, seed = 7) {
  const g = new Float32Array(N * N);
  let s = seed; const R = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let oct = 0, amp = .5, f = 4; oct < 5; oct++, amp *= .55, f *= 2) {
    const L = new Float32Array(f * f); for (let i = 0; i < L.length; i++) L[i] = R();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = x / N * f, fy = y / N * f, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const v = (i, j) => L[((j % f) * f) + (i % f)];
      const a = v(x0, y0) + (v(x0 + 1, y0) - v(x0, y0)) * sx, b = v(x0, y0 + 1) + (v(x0 + 1, y0 + 1) - v(x0, y0 + 1)) * sx;
      g[y * N + x] += (a + (b - a) * sy) * amp;
    }
  }
  let mn = 1e9, mx = -1e9; for (const v of g) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
  const out = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { const v = Math.round((g[i] - mn) / (mx - mn) * 255); out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = v; out[i * 4 + 3] = 255; }
  return { N, data: out };
}

// ---------------------------------------------------------------- the system
export class MissileTrails {
  constructor({ quality = 'high', wind = [3, 0, 1.5], rise = .35 } = {}) {
    this.q = TRAIL_QUALITY[quality] ?? TRAIL_QUALITY.high; this.quality = quality;
    const cap = this.cap = this.q.cap;
    this.buf = { iA: new Float32Array(cap * 4), iB: new Float32Array(cap * 4), iC: new Float32Array(cap * 4), iE: new Float32Array(cap * 4), iD: new Float32Array(cap * 4), iF: new Float32Array(cap * 4) };
    this.head = 0; this.time = 0; this.emitters = new Map(); this.dirty = []; this.hi = 0; this.stats = { written: 0 };
    const nz = makeNoise(); this.noise = nz;
    const tex = new THREE.DataTexture(nz.data, nz.N, nz.N, THREE.RGBAFormat); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
    this.uniforms = {
      uTime: { value: 0 }, uWind: { value: new THREE.Vector3(...wind) }, uRise: { value: rise },
      uSunDir: { value: new THREE.Vector3(-.45, .82, .38).normalize() }, uSunColor: { value: new THREE.Color(1.0, .97, .9) },
      uAmbient: { value: new THREE.Color(.42, .46, .52) }, fogColor: { value: new THREE.Color(0xb8c6d4) }, fogDensity: { value: 0 }, uNoise: { value: tex },
    };
    this.attrs = {};
    for (const k of Object.keys(this.buf)) { const a = new THREE.InstancedBufferAttribute(this.buf[k], 4); a.setUsage(THREE.DynamicDrawUsage); this.attrs[k] = a; }
    const mk = (corners, idx, vs, fs, order) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3)); g.setIndex(idx);
      for (const k of Object.keys(this.attrs)) g.setAttribute(k, this.attrs[k]);
      g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
      const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; return mesh;
    };
    // ribbon quad: x = side (-1..1), y = end (0 = older point, 1 = newer point)
    this.ribbon = mk([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3], ribbonVert, ribbonFrag, 5);
    this.puffs = mk([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], [0, 1, 2, 0, 2, 3], puffVert, puffFrag, 5);
    this.group = new THREE.Group(); this.group.name = 'msl2:trails'; this.group.add(this.ribbon, this.puffs);
  }
  setQuality(q) { // keeps the buffer; only spacing/lifetime of new smoke change
    this.q = { ...(TRAIL_QUALITY[q] ?? this.q), cap: this.cap }; this.quality = q;
  }
  setEnvironment({ sunDir, sunColor, ambient, fogColor, fogDensity, wind } = {}) {
    const u = this.uniforms; if (sunDir) u.uSunDir.value.copy(sunDir).normalize(); if (sunColor) u.uSunColor.value.copy(sunColor);
    if (ambient) u.uAmbient.value.copy(ambient); if (fogColor) u.fogColor.value.copy(fogColor);
    if (fogDensity !== undefined) u.fogDensity.value = fogDensity; if (wind) u.uWind.value.set(...(Array.isArray(wind) ? wind : [wind.x, wind.y, wind.z]));
  }
  // Writes one segment at slot i
  write(i, a, b, w0, dens, seed, life, grow, grey, heat, puff) {
    const B = this.buf, o = i * 4;
    B.iA[o] = a.p[0]; B.iA[o + 1] = a.p[1]; B.iA[o + 2] = a.p[2]; B.iA[o + 3] = a.t;
    B.iB[o] = b.p[0]; B.iB[o + 1] = b.p[1]; B.iB[o + 2] = b.p[2]; B.iB[o + 3] = b.t;
    B.iC[o] = a.d[0]; B.iC[o + 1] = a.d[1]; B.iC[o + 2] = a.d[2]; B.iC[o + 3] = a.dist;
    B.iE[o] = b.d[0]; B.iE[o + 1] = b.d[1]; B.iE[o + 2] = b.d[2]; B.iE[o + 3] = b.dist;
    B.iD[o] = w0; B.iD[o + 1] = dens; B.iD[o + 2] = seed; B.iD[o + 3] = life;
    B.iF[o] = grow; B.iF[o + 1] = grey; B.iF[o + 2] = heat; B.iF[o + 3] = puff ? 1 : 0;
    // slots written this frame; uploaded as short runs (a single min..max range spanned the whole buffer once the
    // ring wrapped, re-sending all of it every frame)
    this.dirty.push(i); if (i >= this.hi) this.hi = i + 1; this.stats.written++;
  }
  alloc() { const i = this.head; this.head = (this.head + 1) % this.cap; return i; }
  // Call once per frame per live missile, with the nozzle position (world), unit flight dir,
  // the missile's age (s) and whether the motor is burning (the game's own rule:
  // age < spec.motor + .3 && guidance !== 'gbu'). motorKind: key of MOTORS.
  emit(id, pos, dir, { motorKind = 'heavy', diameter = .2, age = 0, motorOn = true, camDist = 0, hasBooster = false } = {}) {
    const sustain = MOTORS[motorKind] ?? MOTORS.heavy;
    const boostT = sustain.boost ? (hasBooster ? 2.6 : motorKind === 'ramjet' ? 3.2 : 0) : 0;
    const M = age < boostT ? MOTORS[sustain.boost] : sustain;
    if (!motorOn || M.density <= 0) { this.end(id); return; }
    let e = this.emitters.get(id);
    const t = this.time;
    if (!e) { e = { last: null, live: -1, n: 0, dist: 0, seed: ((id * .6180339) % 1 + 1) % 1, on: false }; this.emitters.set(id, e); }
    const life = M.life * this.q.lifeK, w0 = Math.max(.25, M.width * diameter), grow = M.grow, grey = M.tint[0];
    const p = [pos.x ?? pos[0], pos.y ?? pos[1], pos.z ?? pos[2]], d = [dir.x ?? dir[0], dir.y ?? dir[1], dir.z ?? dir[2]];
    const spacing = this.q.spacing * Math.min(4, Math.max(1, camDist / 400));
    if (!e.last) { e.last = { p, d, t, dist: e.dist }; e.on = true; return; }
    let dx = p[0] - e.last.p[0], dy = p[1] - e.last.p[1], dz = p[2] - e.last.p[2], len = Math.hypot(dx, dy, dz);
    if (len > 4000) { e.last = { p, d, t, dist: e.dist }; return; } // teleport / respawn guard
    let made = 0;
    while (len >= spacing && made < this.q.maxPerFrame) { // commit fixed-length segments, interpolating time and position
      const f = spacing / len, q = { p: [e.last.p[0] + dx * f, e.last.p[1] + dy * f, e.last.p[2] + dz * f], d, t: e.last.t + (t - e.last.t) * f, dist: e.last.dist + spacing };
      if (e.live >= 0) { this.write(e.live, e.last, q, w0, M.density, e.seed, life, grow, grey, 1, (e.n % this.q.puffEvery) === 0); e.live = -1; }
      else this.write(this.alloc(), e.last, q, w0, M.density, e.seed, life, grow, grey, 1, (e.n % this.q.puffEvery) === 0);
      e.n++; e.last = q; e.dist = q.dist; made++;
      dx = p[0] - e.last.p[0]; dy = p[1] - e.last.p[1]; dz = p[2] - e.last.p[2]; len = Math.hypot(dx, dy, dz);
    }
    if (made === this.q.maxPerFrame && len >= spacing) { e.last = { p: [...p], d, t, dist: e.dist + len }; e.dist = e.last.dist; len = 0; }
    // live segment joining the last committed point to the nozzle
    if (len > .05) { if (e.live < 0) e.live = this.alloc(); this.write(e.live, e.last, { p, d, t, dist: e.dist + len }, w0, M.density, e.seed, life, grow, grey, 1, false); }
  }
  end(id) { const e = this.emitters.get(id); if (e) { e.live = -1; this.emitters.delete(id); } }
  update(dt) {
    this.time += dt; this.uniforms.uTime.value = this.time;
    const d = this.dirty;
    if (d.length) {
      d.sort((x, y) => x - y);
      const runs = []; let a = d[0], b = d[0];
      for (let j = 1; j < d.length; j++) { const v = d[j]; if (v <= b + 16) { if (v > b) b = v; } else { runs.push(a, b); a = b = v; } }
      runs.push(a, b);
      for (const k of Object.keys(this.attrs)) { const at = this.attrs[k]; at.clearUpdateRanges(); for (let r = 0; r < runs.length; r += 2) at.addUpdateRange(runs[r] * 4, (runs[r + 1] - runs[r] + 1) * 4); at.needsUpdate = true; }
      d.length = 0;
    }
    // draw only the slots that have ever held smoke (all of them once the ring has wrapped)
    this.ribbon.geometry.instanceCount = this.puffs.geometry.instanceCount = this.hi;
  }
  clear() { for (const k of Object.keys(this.buf)) this.buf[k].fill(0); this.emitters.clear(); this.dirty = []; this.hi = 0; for (const k of Object.keys(this.attrs)) { const at = this.attrs[k]; at.clearUpdateRanges(); at.needsUpdate = true; } }
  dispose() { this.ribbon.geometry.dispose(); this.puffs.geometry.dispose(); this.ribbon.material.dispose(); this.puffs.material.dispose(); this.uniforms.uNoise.value.dispose(); }
}
