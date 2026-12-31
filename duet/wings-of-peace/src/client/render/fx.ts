// Visual effects: GPU-drawn, CPU-simulated particles (fire, smoke, dust, spray, sparks), camera-facing
// streaks (tracers, laser beams, contrails), pooled flash lights, shock rings and scorch decals.
import * as THREE from 'three';
import { particleAtlas } from './textures';
import { World } from '../../shared/world';

// ------------------------------------------------------------------------------- particles
const PVERT = /* glsl */ `
attribute vec4 pcolor;
attribute float psize;
attribute float pcell;
attribute float prot;
varying vec4 vColor;
varying float vCell;
varying float vRot;
varying float vFog;
uniform float scale;
uniform float fogDensity;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(psize * scale / max(0.1, -mv.z), 0.0, 1024.0);
  vColor = pcolor; vCell = pcell; vRot = prot;
  float d = length(mv.xyz);
  vFog = 1.0 - exp(-fogDensity * fogDensity * d * d);
}`;
const PFRAG = /* glsl */ `
uniform sampler2D atlas;
uniform vec3 fogColor;
uniform float additive;
uniform float lightK;
varying vec4 vColor;
varying float vCell;
varying float vRot;
varying float vFog;
void main() {
  vec2 pc = gl_PointCoord - 0.5;
  float c = cos(vRot), s = sin(vRot);
  pc = vec2(c * pc.x - s * pc.y, s * pc.x + c * pc.y) + 0.5;
  if (pc.x < 0.0 || pc.y < 0.0 || pc.x > 1.0 || pc.y > 1.0) discard;
  float cx = mod(vCell, 2.0), cy = floor(vCell / 2.0);
  vec4 t = texture2D(atlas, vec2(cx + pc.x, 2.0 - cy - pc.y) * 0.5);
  vec4 col = vColor * t;
  if (additive > 0.5) { col.rgb *= col.a * (1.0 - vFog); gl_FragColor = vec4(col.rgb, 1.0); }
  else { col.rgb = mix(col.rgb * lightK, fogColor, vFog); if (col.a < 0.01) discard; gl_FragColor = col; }
  #include <colorspace_fragment>
}`;

export interface PSpec {
  x: number; y: number; z: number; vx?: number; vy?: number; vz?: number;
  life: number; size: number; grow?: number; drag?: number; g?: number;
  c0: [number, number, number, number]; c1?: [number, number, number, number]; cell?: number; rot?: number; spin?: number; fadeIn?: number;
}

// A pool reserves much more than it displays. Only mark the live prefix.
function uploadLive(geo:THREE.BufferGeometry, names:string[], count:number) {
  for (const name of names) {
    const a = geo.attributes[name] as THREE.BufferAttribute;
    a.clearUpdateRanges();
    if(count){ a.addUpdateRange(0,count*a.itemSize); a.needsUpdate=true; }
  }
}
class ParticlePool {
  n = 0;
  pos: Float32Array; col: Float32Array; size: Float32Array; cell: Float32Array; rot: Float32Array;
  vel: Float32Array; life: Float32Array; max: Float32Array; grow: Float32Array; drag: Float32Array; g: Float32Array; c0: Float32Array; c1: Float32Array; spin: Float32Array; s0: Float32Array; fin: Float32Array;
  geo = new THREE.BufferGeometry();
  points: THREE.Points;
  mat: THREE.ShaderMaterial;
  constructor(public cap: number, additive: boolean) {
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 4); this.size = new Float32Array(cap); this.cell = new Float32Array(cap); this.rot = new Float32Array(cap);
    this.vel = new Float32Array(cap * 3); this.life = new Float32Array(cap); this.max = new Float32Array(cap); this.grow = new Float32Array(cap); this.drag = new Float32Array(cap); this.g = new Float32Array(cap);
    this.c0 = new Float32Array(cap * 4); this.c1 = new Float32Array(cap * 4); this.spin = new Float32Array(cap); this.s0 = new Float32Array(cap); this.fin = new Float32Array(cap);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('psize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('pcell', new THREE.BufferAttribute(this.cell, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('prot', new THREE.BufferAttribute(this.rot, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: PVERT, fragmentShader: PFRAG, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { atlas: { value: particleAtlas() }, scale: { value: 800 }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 }, additive: { value: additive ? 1 : 0 }, lightK: { value: 1 } },
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 6 : 5;
  }
  /** effects quality: fraction of non-flash particles kept (1 = all) */
  density = 1;
  private acc = 0;
  // Lazy, CPU-only tag for the small subset emitted by a previous local model.
  private source?: Uint32Array;
  // Atlas selection is constant during flight. Mark it only for a spawn, recycle or swap.
  private cellsDirty = false;
  clearWreck(id: number) {
    if (!this.source || !id) return;
    for (let i = this.n - 1; i >= 0; i--) if (this.source[i] === id) this.kill(i);
  }
  spawn(p: PSpec, source = 0) {
    // thin out smoke, debris and sparks evenly on lower effect settings; short flashes always draw
    if (this.density < 1 && p.life > 0.25) { this.acc += this.density; if (this.acc < 1) return; this.acc -= 1; }
    // a full pool recycles a random live particle rather than dropping the new one, so a battle's smoke
    // cannot starve fresh effects (muzzle flashes, splashes, vapour) of particles
    let i: number;
    if (this.n < this.cap) i = this.n++;
    else {
      // of a few random candidates, reuse the oldest (lingering smoke or contrail, not a fresh flash or vapour)
      i = (Math.random() * this.cap) | 0;
      for (let k = 0; k < 7; k++) { const j = (Math.random() * this.cap) | 0; if (this.life[j] > this.life[i]) i = j; }
    }
    // A recycled slot must lose the old tag, even if the pool is at capacity.
    if (source && !this.source) this.source = new Uint32Array(this.cap);
    if (this.source) this.source[i] = source;
    this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
    this.vel[i * 3] = p.vx ?? 0; this.vel[i * 3 + 1] = p.vy ?? 0; this.vel[i * 3 + 2] = p.vz ?? 0;
    this.life[i] = 0; this.max[i] = p.life; this.s0[i] = p.size; this.grow[i] = p.grow ?? 0; this.drag[i] = p.drag ?? 0; this.g[i] = p.g ?? 0;
    this.c0.set(p.c0, i * 4); this.c1.set(p.c1 ?? [p.c0[0], p.c0[1], p.c0[2], 0], i * 4);
    this.cellsDirty = true;
    this.cell[i] = p.cell ?? 0; this.rot[i] = p.rot ?? Math.random() * 6.28; this.spin[i] = p.spin ?? (Math.random() - 0.5) * 0.6; this.fin[i] = p.fadeIn ?? 0;
    this.size[i] = p.size; this.col.set(p.c0, i * 4);
  }
  update(dt: number) {
    let i = 0;
    while (i < this.n) {
      this.life[i] += dt;
      if (this.life[i] >= this.max[i]) { this.kill(i); continue; }
      const t = this.life[i] / this.max[i];
      const d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i * 3] *= d; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d - this.g[i] * dt; this.vel[i * 3 + 2] *= d;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.size[i] = this.s0[i] + this.grow[i] * this.life[i];
      this.rot[i] += this.spin[i] * dt;
      const fi = this.fin[i] > 0 ? Math.min(1, t / this.fin[i]) : 1;
      for (let k = 0; k < 4; k++) this.col[i * 4 + k] = this.c0[i * 4 + k] + (this.c1[i * 4 + k] - this.c0[i * 4 + k]) * t;
      this.col[i * 4 + 3] *= fi;
      i++;
    }
    this.geo.setDrawRange(0, this.n);
    this.points.visible = this.n > 0;
    if (!this.n) return;
    uploadLive(this.geo,['position', 'pcolor', 'psize', 'prot'],this.n);
    if (this.cellsDirty) {
      uploadLive(this.geo,['pcell'],this.n);
      this.cellsDirty = false;
    }
  }
  private kill(i: number) {
    const j = --this.n;
    if (i === j) return;
    this.cellsDirty = true;
    if (this.source) this.source[i] = this.source[j];
    const cp = (a: Float32Array, s: number) => { for (let k = 0; k < s; k++) a[i * s + k] = a[j * s + k]; };
    cp(this.pos, 3); cp(this.vel, 3); cp(this.col, 4); cp(this.c0, 4); cp(this.c1, 4);
    for (const a of [this.size, this.cell, this.rot, this.life, this.max, this.grow, this.drag, this.g, this.spin, this.s0, this.fin]) a[i] = a[j];
  }
}

// ------------------------------------------------------------------------------- streaks
const SVERT = /* glsl */ `
attribute vec3 a;
attribute vec3 b;
attribute vec4 scol;
attribute float swidth;
varying vec4 vColor;
varying float vU;
varying float vV;
void main() {
  // position.x: 0 at a, 1 at b; position.y: -1..1 across
  vec3 p = mix(a, b, position.x);
  vec4 va = viewMatrix * vec4(a, 1.0), vb = viewMatrix * vec4(b, 1.0);
  vec3 dir = normalize(vb.xyz - va.xyz + vec3(1e-5));
  vec4 vp = viewMatrix * vec4(p, 1.0);
  vec3 side = normalize(cross(dir, normalize(vp.xyz)));
  vp.xyz += side * swidth * position.y;
  gl_Position = projectionMatrix * vp;
  vColor = scol; vU = position.x; vV = position.y;
}`;
const SFRAG = /* glsl */ `
varying vec4 vColor;
varying float vU;
varying float vV;
void main() {
  float across = 1.0 - abs(vV);
  float a = vColor.a * across * across * smoothstep(0.0, 0.25, vU);
  gl_FragColor = vec4(vColor.rgb * a, 1.0);
  #include <colorspace_fragment>
}`;

class StreakPool {
  n = 0;
  a: Float32Array; b: Float32Array; c: Float32Array; w: Float32Array;
  geo: THREE.InstancedBufferGeometry;
  mesh: THREE.Mesh;
  constructor(public cap: number) {
    this.a = new Float32Array(cap * 3); this.b = new Float32Array(cap * 3); this.c = new Float32Array(cap * 4); this.w = new Float32Array(cap);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('a', new THREE.InstancedBufferAttribute(this.a, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('b', new THREE.InstancedBufferAttribute(this.b, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('scol', new THREE.InstancedBufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('swidth', new THREE.InstancedBufferAttribute(this.w, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    const m = new THREE.ShaderMaterial({ vertexShader: SVERT, fragmentShader: SFRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7;
  }
  begin() { this.n = 0; }
  add(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, g: number, b: number, a: number, w: number) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    this.a[i * 3] = ax; this.a[i * 3 + 1] = ay; this.a[i * 3 + 2] = az; this.b[i * 3] = bx; this.b[i * 3 + 1] = by; this.b[i * 3 + 2] = bz;
    this.c[i * 4] = r; this.c[i * 4 + 1] = g; this.c[i * 4 + 2] = b; this.c[i * 4 + 3] = a; this.w[i] = w;
  }
  end() {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    uploadLive(this.geo,['a', 'b', 'scol', 'swidth'],this.n);
  }
}

// ------------------------------------------------------------------------------- tracers (cosmetic projectiles)
interface Tracer { x: number; y: number; z: number; vx: number; vy: number; vz: number; drag: number; life: number; col: number; w: number; big: boolean; exact?: boolean; acc?: number; alpha?: number }
/** Same step as the server's projectile integrator (physics.SIM_DT and shellSubsteps). */
const SHELL_DT = 1 / 40;

export class FX {
  group = new THREE.Group();
  add: ParticlePool;
  blend: ParticlePool;
  streaks: StreakPool;
  tracers: Tracer[] = [];
  lights: { l: THREE.PointLight; t: number; max: number; i0: number }[] = [];
  rings: { m: THREE.Mesh; t: number; max: number; r: number }[] = [];
  decals: THREE.InstancedMesh;
  decalN = 0;
  frameStreaks: (() => void)[] = [];
  private ringGeo = new THREE.RingGeometry(0.85, 1, 48);
  private ringMat = new THREE.MeshBasicMaterial({ color: 0xffe8c0, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

  constructor(public world: World, cap: number, public scene: THREE.Scene) {
    this.add = new ParticlePool(Math.floor(cap * 0.45), true);
    this.blend = new ParticlePool(Math.floor(cap * 0.55), false);
    this.streaks = new StreakPool(2000);
    this.group.add(this.blend.points, this.add.points, this.streaks.mesh);
    this.add.points.layers.enable(2); this.blend.points.layers.enable(2);
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffa860, 0, 300, 1.6); this.group.add(l); this.lights.push({ l, t: 1, max: 1, i0: 0 }); }
    // scorch marks
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32); grd.addColorStop(0, 'rgba(10,8,6,0.9)'); grd.addColorStop(0.6, 'rgba(20,16,12,0.55)'); grd.addColorStop(1, 'rgba(20,16,12,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    const dm = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, fog: true });
    this.decals = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), dm, 256);
    this.decals.count = 0; this.decals.frustumCulled = false; this.decals.renderOrder = 2;
    this.group.add(this.decals);
  }

  /** Effects quality from settings: particle density and dynamic flash lights. */
  level: 'low' | 'medium' | 'high' = 'high';
  setLevel(l: 'low' | 'medium' | 'high') {
    if (l === this.level) return;
    this.level = l;
    this.add.density = this.blend.density = l === 'low' ? 0.4 : l === 'medium' ? 0.7 : 1;
    if (l === 'low') for (const L of this.lights) L.l.intensity = 0;
  }

  /** Night: smoke, dust, spray and contrails (not fire, flashes or tracers, which give their own light) are drawn darker. */
  setLight(k: number) { this.blend.mat.uniforms.lightK.value = k; }

  setFog(fog: THREE.FogExp2, scale: number) {
    for (const p of [this.add, this.blend]) { p.mat.uniforms.fogColor.value.copy(fog.color); p.mat.uniforms.fogDensity.value = fog.density; p.mat.uniforms.scale.value = scale; }
  }

  // ----------------------------------------------------------------------------- primitives
  private flashLight(x: number, y: number, z: number, intensity: number, dur: number, color = 0xffa860) {
    if (this.level === 'low') return;
    let best = this.lights[0];
    for (const L of this.lights) if (L.t / L.max > best.t / best.max) best = L;
    best.l.position.set(x, y, z); best.l.color.setHex(color); best.t = 0; best.max = dur; best.i0 = intensity; best.l.intensity = intensity;
  }

  ring(x: number, y: number, z: number, r: number, dur = 0.5, horizontal = true) {
    const m = new THREE.Mesh(this.ringGeo, this.ringMat.clone());
    m.position.set(x, y, z); if (horizontal) m.rotation.x = -Math.PI / 2;
    this.group.add(m); this.rings.push({ m, t: 0, max: dur, r });
  }

  scorch(x: number, z: number, r: number) {
    const y = this.world.heightAt(x, z);
    if (y < 0.3) return;
    const n = this.world.normalAt(x, z);
    const m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0], n[1], n[2])).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6.28)));
    m.scale(new THREE.Vector3(r, 1, r)); m.setPosition(x, y + 0.08, z);
    const i = this.decalN++ % 256;
    this.decals.setMatrixAt(i, m); this.decals.count = Math.min(256, this.decalN); this.decals.instanceMatrix.needsUpdate = true;
  }

  // ----------------------------------------------------------------------------- composite effects
  explosion(x: number, y: number, z: number, size: number, opts: { air?: boolean; water?: boolean; big?: boolean } = {}) {
    const s = size;
    const R = Math.random;
    this.flashLight(x, y + 2, z, 60 * s * s, 0.35 + s * 0.1);
    // flash
    this.add.spawn({ x, y: y + s, z, life: 0.18, size: 14 * s, grow: 40 * s, c0: [1, 0.9, 0.7, 1], c1: [1, 0.5, 0.2, 0], cell: 0 });
    // fireball
    const nf = Math.round(10 + s * 8);
    for (let i = 0; i < nf; i++) {
      const a = R() * 6.28, el = opts.air ? (R() - 0.5) * 3 : R() * 1.4, sp = (4 + R() * 9) * s;
      this.add.spawn({ x, y: y + s * 0.6, z, vx: Math.cos(a) * Math.cos(el) * sp, vy: Math.sin(el) * sp + 2, vz: Math.sin(a) * Math.cos(el) * sp, drag: 2.5, life: 0.5 + R() * 0.5 * s, size: (3 + R() * 3) * s, grow: 6 * s, c0: [1, 0.75, 0.35, 1], c1: [0.8, 0.2, 0.05, 0], cell: 3, g: -2 });
    }
    // smoke column
    const ns = Math.round(8 + s * 8);
    for (let i = 0; i < ns; i++) {
      const a = R() * 6.28, sp = (2 + R() * 4) * s;
      const dark = opts.water ? 0.85 : 0.12 + R() * 0.1;
      this.blend.spawn({ x: x + (R() - 0.5) * s * 2, y: y + R() * s * 2, z: z + (R() - 0.5) * s * 2, vx: Math.cos(a) * sp, vy: 2 + R() * 3 * s, vz: Math.sin(a) * sp, drag: 0.6, g: -0.4, life: 4 + R() * 4 * s, size: (4 + R() * 4) * s, grow: (2 + R() * 2) * s, c0: [dark, dark * 0.95, dark * 0.9, 0.75], c1: [dark + 0.2, dark + 0.2, dark + 0.2, 0], cell: 1, fadeIn: 0.05 });
    }
    // debris sparks
    for (let i = 0; i < 12 + s * 6; i++) {
      const a = R() * 6.28, sp = (12 + R() * 25) * s;
      this.add.spawn({ x, y: y + 1, z, vx: Math.cos(a) * sp, vy: 8 + R() * 20 * s, vz: Math.sin(a) * sp, g: 18, drag: 0.4, life: 0.8 + R() * 1.2, size: 0.6 + R() * 0.6, c0: [1, 0.8, 0.4, 1], c1: [1, 0.3, 0.1, 0], cell: 2 });
    }
    if (opts.water) this.waterPlume(x, z, s * 1.4);
    else if (!opts.air) { this.ring(x, y + 0.6, z, 14 * s, 0.45); this.scorch(x, z, 4 * s + 3); this.dust(x, y, z, s * 1.3, [0.42, 0.36, 0.28]); }
    else this.ring(x, y, z, 18 * s, 0.4, false);
  }

  waterPlume(x: number, z: number, s: number) {
    const R = Math.random;
    for (let i = 0; i < 30 * Math.min(3, s); i++) {
      const a = R() * 6.28, r = R() * 2 * s;
      this.blend.spawn({ x: x + Math.cos(a) * r, y: 0.5, z: z + Math.sin(a) * r, vx: Math.cos(a) * 2 * s, vy: 14 * s + R() * 16 * s, vz: Math.sin(a) * 2 * s, g: 9.8, drag: 0.3, life: 1.6 + R() * 1.2 * s, size: (2 + R() * 2) * s, grow: 3 * s, c0: [0.92, 0.95, 0.98, 0.85], c1: [0.9, 0.93, 0.96, 0], cell: 1 });
    }
    for (let i = 0; i < 12; i++) { const a = R() * 6.28; this.blend.spawn({ x, y: 0.4, z, vx: Math.cos(a) * 6 * s, vy: 0.5, vz: Math.sin(a) * 6 * s, drag: 0.8, life: 3, size: 3 * s, grow: 4 * s, c0: [0.95, 0.97, 1, 0.6], c1: [0.95, 0.97, 1, 0], cell: 1 }); }
    this.ring(x, 0.3, z, 10 * s, 1.2);
  }

  dust(x: number, y: number, z: number, s: number, col: [number, number, number]) {
    const R = Math.random;
    for (let i = 0; i < 10 * s; i++) {
      const a = R() * 6.28, sp = 3 + R() * 6;
      this.blend.spawn({ x, y: y + 0.5, z, vx: Math.cos(a) * sp * s, vy: 1 + R() * 3, vz: Math.sin(a) * sp * s, drag: 1.2, g: 0.5, life: 2.5 + R() * 2, size: 2 * s, grow: 2.5 * s, c0: [col[0], col[1], col[2], 0.55], c1: [col[0], col[1], col[2], 0], cell: 1 });
    }
  }

  impact(x: number, y: number, z: number, size: number, surface: string) {
    const R = Math.random;
    if (surface === 'water') {
      for (let i = 0; i < 6 + size * 8; i++) this.blend.spawn({ x, y: 0.3, z, vx: (R() - 0.5) * 3, vy: 5 + R() * 8 * size, vz: (R() - 0.5) * 3, g: 9.8, life: 1 + R(), size: 1 + size, grow: 1.5, c0: [0.92, 0.95, 1, 0.8], c1: [0.9, 0.95, 1, 0], cell: 1 });
      if (size >= 2) this.waterPlume(x, z, size * 0.7);
      return;
    }
    for (let i = 0; i < 6 + size * 4; i++) this.add.spawn({ x, y, z, vx: (R() - 0.5) * 20, vy: R() * 14, vz: (R() - 0.5) * 20, g: 15, life: 0.3 + R() * 0.4, size: 0.4 + R() * 0.4, c0: [1, 0.85, 0.5, 1], c1: [1, 0.4, 0.1, 0], cell: 2 });
    const col: [number, number, number] = surface === 'metal' ? [0.3, 0.3, 0.3] : surface === 'building' ? [0.6, 0.58, 0.54] : [0.45, 0.38, 0.3];
    for (let i = 0; i < 3 + size * 3; i++) this.blend.spawn({ x, y: y + 0.3, z, vx: (R() - 0.5) * 4, vy: 2 + R() * 4, vz: (R() - 0.5) * 4, drag: 1, life: 1.5 + R() * 1.5, size: 1 + size * 0.8, grow: 1.5 + size, c0: [col[0], col[1], col[2], 0.7], c1: [col[0], col[1], col[2], 0], cell: 1 });
    if (size >= 2) { this.flashLight(x, y + 1, z, 20 * size, 0.15); this.scorch(x, z, 1.5 + size); }
  }

  muzzle(x: number, y: number, z: number, dx: number, dy: number, dz: number, size: number, ground: boolean) {
    const R = Math.random;
    this.add.spawn({ x: x + dx * size, y: y + dy * size, z: z + dz * size, vx: dx * 10, vy: dy * 10, vz: dz * 10, life: 0.09, size: 2.4 * size, grow: 20 * size, c0: [1, 0.85, 0.55, 1], c1: [1, 0.4, 0.1, 0], cell: 3 });
    for (let i = 0; i < 3; i++) this.add.spawn({ x, y, z, vx: dx * (20 + R() * 30) * size, vy: dy * 25 * size, vz: dz * (20 + R() * 30) * size, drag: 6, life: 0.12, size: 1.2 * size, grow: 10 * size, c0: [1, 0.7, 0.35, 1], c1: [1, 0.3, 0.05, 0], cell: 3 });
    for (let i = 0; i < 4 + size * 2; i++) this.blend.spawn({ x: x + dx * 2, y: y + dy * 2, z: z + dz * 2, vx: dx * (6 + R() * 10) + (R() - 0.5) * 3, vy: dy * 8 + R() * 1.5, vz: dz * (6 + R() * 10) + (R() - 0.5) * 3, drag: 1.4, life: 1.5 + R() * 1.5 * size, size: 1.2 * size, grow: 2.2 * size, c0: [0.7, 0.68, 0.64, 0.5], c1: [0.8, 0.8, 0.8, 0], cell: 1 });
    if (ground && size >= 1.5) { this.dust(x - dx * 4, y - 2.2, z - dz * 4, 1.4, [0.55, 0.5, 0.42]); this.flashLight(x, y, z, 30, 0.12, 0xffc080); }
  }

  /** Art-only response to the already-issued tank shot event. Fixed visual presets,
   * not gun, ammunition, aim, timing or hit data. Reuses the existing FX pools. */
  tankFlash(x:number,y:number,z:number,dx:number,dy:number,dz:number,near:boolean,own:boolean){
    this.add.spawn({x:x+dx*.8,y:y+dy*.8,z:z+dz*.8,life:.067,size:own?.83:1.18,grow:8,c0:[1,.93,.72,1],c1:[1,.51,.18,0],cell:3});
    this.add.spawn({x:x+dx*1.36,y:y+dy*1.36,z:z+dz*1.36,vx:2*dx,vy:2*dy,vz:2*dz,life:.104,
      size:own?1.62:2.24,grow:7,c0:[1,.64,.27,.8],c1:[.95,.24,.05,0],cell:3});
    if(!near)return;
    if(!own)this.flashLight(x,y,z,18,.085,0xffc080);
    for(let i=0;i<6;i++){
      const f=.35+i*.27,sw=(i-2.5)*.5;
      this.blend.spawn({x:x+dx*f-dz*sw*.19,y:y+dy*f+.08*i,z:z+dz*f+dx*sw*.19,
        vx:dx*(2+i*.28)-dz*sw,vy:.5+dy*.76,vz:dz*(2+i*.28)+dx*sw,
        life:.58+i*.13,drag:1.6,size:.53+i*.056,grow:.86,c0:[.63,.64,.66,.36],c1:[.64,.65,.66,0],cell:1,fadeIn:.1});
    }
    // Dust starts on the drawn road/deck, not at a fixed band below the flash.
    // A flash well above the ground (or over water) must not fabricate road dust.
    for(let i=0;i<(this.level==='low'?3:6);i++){
      const a=(i/6)*Math.PI*2, vx=Math.cos(a),vz=Math.sin(a);
      const px=x-dx*1.8+vx*1.5,pz=z-dz*1.8+vz*1.5;
      const h=this.world.groundAt(px,pz,y);
      if(h<.18||h>y-.35||y-h>6.2)continue;
      const tint=this.world.def.id==='desert'?[.64,.52,.36] as const:[.50,.46,.4] as const;
      this.blend.spawn({x:px,y:h+.15,z:pz,vx:1.3*vx,vy:.52,vz:1.3*vz,life:.78+i*.115,drag:1.4,
       size:.64,grow:1.03,c0:[...tint,.33],c1:[...tint,0],cell:1,fadeIn:.14});
    }
  }

  /** Short-lived cosmetic projectile drawn as a streak. */
  tracer(x: number, y: number, z: number, vx: number, vy: number, vz: number, drag: number, life: number, col: number, w: number, big = false) {
    if (this.tracers.length > 600) this.tracers.shift();
    this.tracers.push({ x, y, z, vx, vy, vz, drag, life, col, w, big });
  }

  /**
   * Naval shell in flight: a thin, dim streak (no glowing ball) flown with the server's integrator. `drag` is the
   * shell's drag coefficient already multiplied by the shared DRAG_SCALE.
   */
  shell(x: number, y: number, z: number, vx: number, vy: number, vz: number, drag: number, cal: number) {
    if (this.tracers.length > 600) this.tracers.shift();
    this.tracers.push({ x, y, z, vx, vy, vz, drag, life: 120, col: 0xffd8a8, w: 0.12 + cal / 1600, big: true, exact: true, acc: 0, alpha: 0.55 });
  }

  /** Remove the shell streak nearest a reported impact; returns its velocity (for ricochets) or null. */
  endShell(x: number, y: number, z: number, r = 90): [number, number, number] | null {
    let bi = -1, bd = r * r;
    for (let i = 0; i < this.tracers.length; i++) { const t = this.tracers[i]; if (!t.exact) continue; const d = (t.x - x) ** 2 + (t.y - y) ** 2 + (t.z - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    if (bi < 0) return null;
    const t = this.tracers[bi]; this.tracers.splice(bi, 1);
    return [t.vx, t.vy, t.vz];
  }

  /**
   * Heavy naval gun discharge: a short flash, the fireball pushed out along the bore, and a big yellow-brown
   * cordite cloud that rolls forward, slows and spreads over several seconds. `cal` in mm.
   */
  navalMuzzle(x: number, y: number, z: number, dx: number, dy: number, dz: number, cal: number) {
    const R = Math.random, k = Math.min(1.6, cal / 300), dens = this.level === 'low' ? 0.5 : 1;
    this.flashLight(x + dx * 6 * k, y + dy * 6 * k, z + dz * 6 * k, 120 * k * k, 0.16, 0xffc070);
    this.add.spawn({ x: x + dx * 4 * k, y: y + dy * 4 * k, z: z + dz * 4 * k, vx: dx * 30, vy: dy * 30, vz: dz * 30, life: 0.11, size: 10 * k, grow: 70 * k, c0: [1, 0.9, 0.62, 1], c1: [1, 0.45, 0.12, 0], cell: 3 });
    for (let i = 0; i < 6; i++) {
      const sp = (60 + R() * 120) * k;
      this.add.spawn({ x, y, z, vx: dx * sp + (R() - 0.5) * 18 * k, vy: dy * sp + (R() - 0.3) * 10 * k, vz: dz * sp + (R() - 0.5) * 18 * k, drag: 7, life: 0.18 + R() * 0.12, size: 5 * k, grow: 30 * k, c0: [1, 0.75, 0.38, 1], c1: [1, 0.3, 0.05, 0], cell: 3 });
    }
    // cordite smoke: fast at the muzzle, braking hard, then drifting and growing
    for (let i = 0; i < Math.round((10 + 10 * k) * dens); i++) {
      const sp = (25 + R() * 90) * k, side = (R() - 0.5) * 0.5;
      this.blend.spawn({ x: x + dx * 3, y: y + dy * 3, z: z + dz * 3, vx: dx * sp + dz * side * sp, vy: dy * sp + 1 + R() * 2, vz: dz * sp - dx * side * sp, drag: 2.2, g: -0.3, life: 5 + R() * 5 * k, size: (5 + R() * 4) * k, grow: (4 + R() * 3) * k, c0: [0.66, 0.6, 0.5, 0.7], c1: [0.78, 0.76, 0.72, 0], cell: 1, fadeIn: 0.04, spin: (R() - 0.5) * 0.4 });
    }
    // blast flattening the water under the muzzle
    if (y < 30) this.ring(x + dx * 8 * k, 0.4, z + dz * 8 * k, 26 * k, 0.6);
  }

  /** Big-gun water column: a white core that climbs tens of metres and collapses, base surge and foam ring. */
  shellSplash(x: number, z: number, cal: number, he: boolean) {
    const R = Math.random, k = Math.min(1.8, cal / 280), dens = this.level === 'low' ? 0.5 : 1, h = 18 + 60 * k;
    const up = Math.sqrt(2 * 9.8 * h);
    for (let i = 0; i < Math.round(40 * k * dens + 8); i++) {
      const a = R() * 6.28, r = R() * 2.5 * k, f = 0.55 + R() * 0.45;
      this.blend.spawn({ x: x + Math.cos(a) * r, y: 0.5, z: z + Math.sin(a) * r, vx: Math.cos(a) * (1 + R() * 2) * k, vy: up * f, vz: Math.sin(a) * (1 + R() * 2) * k, g: 9.8, drag: 0.15, life: (2 * up * f) / 9.8 + 0.8, size: (3 + R() * 3) * k, grow: (3 + R() * 2) * k, c0: [0.93, 0.95, 0.97, 0.9], c1: [0.92, 0.94, 0.96, 0], cell: 1 });
    }
    for (let i = 0; i < Math.round(16 * dens); i++) { const a = R() * 6.28; this.blend.spawn({ x, y: 0.6, z, vx: Math.cos(a) * 9 * k, vy: 1.5 + R() * 2, vz: Math.sin(a) * 9 * k, drag: 0.9, life: 4 + R() * 2, size: 5 * k, grow: 5 * k, c0: [0.95, 0.97, 1, 0.7], c1: [0.95, 0.97, 1, 0], cell: 1 }); }
    if (he) this.add.spawn({ x, y: 1, z, life: 0.12, size: 8 * k, grow: 40 * k, c0: [1, 0.8, 0.5, 0.9], c1: [1, 0.4, 0.1, 0], cell: 3 });
    this.ring(x, 0.3, z, 14 * k, 1.6);
  }

  /**
   * A shell striking a ship. `res` is the damage model's verdict (pen, nopen, ricochet), `surface` which part
   * took it (deck, belt, super), `he` whether the shell bursts on contact. Penetrations burst inside with
   * fire and dark smoke; shatters spray sparks and splinters; ricochets spark and skip away.
   */
  shipHit(x: number, y: number, z: number, res: string, surface: string, cal: number, he: boolean) {
    const R = Math.random, k = Math.max(0.3, Math.min(1.6, cal / 300));
    // sparks always
    for (let i = 0; i < 10 + 14 * k; i++) this.add.spawn({ x, y, z, vx: (R() - 0.5) * 40 * k, vy: R() * 26 * k, vz: (R() - 0.5) * 40 * k, g: 14, drag: 0.5, life: 0.4 + R() * 0.6, size: 0.5 + R() * 0.5, c0: [1, 0.85, 0.5, 1], c1: [1, 0.4, 0.1, 0], cell: 2 });
    if (surface === 'deck') for (let i = 0; i < 8 * k; i++) this.blend.spawn({ x, y: y + 0.3, z, vx: (R() - 0.5) * 16, vy: 6 + R() * 12, vz: (R() - 0.5) * 16, g: 12, drag: 0.6, life: 1.2 + R(), size: 0.5 + R() * 0.6, c0: [0.45, 0.34, 0.22, 1], c1: [0.4, 0.3, 0.2, 0], cell: 2 }); // planking splinters
    if (surface === 'belt' && y < 4) this.waterPlume(x, z, 0.6 * k);
    if (res === 'ricochet') { this.flashLight(x, y, z, 15 * k, 0.08, 0xffe0b0); return; }
    if (res === 'pen' || he) {
      // burst: inside the ship for a penetration (smaller flash, smoke pouring out of the hole), on the plate for HE
      this.explosion(x, y, z, (res === 'pen' && !he ? 0.8 : 1.1) * k, { air: true });
      for (let i = 0; i < 6 * k; i++) this.blend.spawn({ x: x + (R() - 0.5) * 2, y: y + 1, z: z + (R() - 0.5) * 2, vx: (R() - 0.5) * 2, vy: 3 + R() * 3, vz: (R() - 0.5) * 2, drag: 0.5, g: -0.6, life: 6 + R() * 4, size: 4 * k, grow: 4 * k, c0: [0.1, 0.09, 0.08, 0.8], c1: [0.25, 0.24, 0.22, 0], cell: 1, fadeIn: 0.05 });
      return;
    }
    // no penetration: plate holds, shell shatters
    this.flashLight(x, y, z, 25 * k, 0.1, 0xffd8a0);
    for (let i = 0; i < 4 * k; i++) this.blend.spawn({ x, y, z, vx: (R() - 0.5) * 6, vy: 2 + R() * 3, vz: (R() - 0.5) * 6, drag: 1, life: 2 + R(), size: 2 * k, grow: 2.5 * k, c0: [0.35, 0.33, 0.3, 0.6], c1: [0.4, 0.4, 0.4, 0], cell: 1 });
  }

  /** Heavy shell into terrain or a building: dirt or masonry fountain, crater scorch, debris. */
  shellGround(x: number, y: number, z: number, cal: number, building: boolean) {
    const R = Math.random, k = Math.min(1.6, cal / 300);
    this.explosion(x, y, z, 1.2 * k, {});
    const col: [number, number, number] = building ? [0.62, 0.6, 0.56] : [0.4, 0.33, 0.25];
    for (let i = 0; i < 24 * k; i++) { const a = R() * 6.28, sp = 6 + R() * 14; this.blend.spawn({ x, y: y + 0.5, z, vx: Math.cos(a) * sp * 0.4, vy: 12 + R() * 24 * k, vz: Math.sin(a) * sp * 0.4, g: 9.8, drag: 0.4, life: 3 + R() * 2, size: (2 + R() * 2) * k, grow: 3 * k, c0: [col[0], col[1], col[2], 0.85], c1: [col[0], col[1], col[2], 0], cell: 1 }); }
    for (let i = 0; i < 14 * k; i++) this.blend.spawn({ x, y: y + 1, z, vx: (R() - 0.5) * 30, vy: 10 + R() * 20, vz: (R() - 0.5) * 30, g: 14, drag: 0.3, life: 2 + R(), size: 0.6 + R() * 0.8, c0: [col[0] * 0.6, col[1] * 0.6, col[2] * 0.6, 1], c1: [col[0] * 0.6, col[1] * 0.6, col[2] * 0.6, 0], cell: 2 });
    this.scorch(x, z, 5 + 6 * k);
  }

  /** Bright streak drawn for this frame only (lasers, beams). */
  beam(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, g: number, b: number, a: number, w: number) {
    this.frameStreaks.push(() => this.streaks.add(ax, ay, az, bx, by, bz, r, g, b, a, w));
  }

  /** Retire only the old local model's own looping smoke and glow; no area-based purge. */
  clearWreck(id: number) {
    this.add.clearWreck(id);
    this.blend.clearWreck(id);
  }

  smokePuff(x: number, y: number, z: number, size: number, dark: number, life = 3, vy = 2, source = 0) {
    const R = Math.random;
    this.blend.spawn({ x: x + (R() - 0.5) * size, y, z: z + (R() - 0.5) * size, vx: (R() - 0.5) * 1.5, vy, vz: (R() - 0.5) * 1.5, drag: 0.4, life, size, grow: size * 0.9, c0: [dark, dark, dark, 0.6], c1: [dark + 0.15, dark + 0.15, dark + 0.15, 0], cell: 1, fadeIn: 0.08 }, source);
  }

  fire(x: number, y: number, z: number, size: number, source = 0) {
    const R = Math.random;
    this.add.spawn({ x: x + (R() - 0.5) * size, y: y + R() * size * 0.3, z: z + (R() - 0.5) * size, vx: (R() - 0.5), vy: 2 + R() * 3, vz: (R() - 0.5), life: 0.5 + R() * 0.4, size: size * (0.8 + R() * 0.6), grow: size * 0.5, c0: [1, 0.65, 0.25, 0.9], c1: [0.9, 0.2, 0.05, 0], cell: 3, g: -1 }, source);
  }

  smokeScreen(x: number, y: number, z: number, r: number, dur: number) {
    const R = Math.random, n = Math.min(80, Math.round(r * 1.5));
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28, d = Math.sqrt(R()) * r;
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      const gy = Math.max(0.5, this.world.heightAt(px, pz));
      this.blend.spawn({ x: px, y: gy + R() * r * 0.4, z: pz, vx: Math.cos(a) * 1.5, vy: 0.3, vz: Math.sin(a) * 1.5, drag: 0.3, life: dur * (0.8 + R() * 0.3), size: r * 0.35, grow: r * 0.01, c0: [0.86, 0.87, 0.88, 0.9], c1: [0.9, 0.9, 0.9, 0], cell: 1, fadeIn: 0.04 });
    }
  }

  flare(x: number, y: number, z: number, vx: number, vy: number, vz: number) {
    const R = Math.random;
    for (let k = 0; k < 3; k++) {
      const ax = vx * 0.6 + (R() - 0.5) * 40, ay = vy * 0.6 - 10 - R() * 15, az = vz * 0.6 + (R() - 0.5) * 40;
      // burning flare head + trailing smoke, simulated by a tracer for the head and puffs along the path
      this.tracer(x, y, z, ax, ay, az, 0.6, 3.5, 0xfff2c0, 1.6);
      for (let i = 0; i < 12; i++) { const t = i * 0.25; this.blend.spawn({ x: x + ax * t * 0.8, y: y + ay * t * 0.8 - 4 * t * t, z: z + az * t * 0.8, life: 3 + R(), size: 2, grow: 3, c0: [0.9, 0.9, 0.9, 0.45], c1: [0.9, 0.9, 0.9, 0], cell: 1, fadeIn: 0.1 }); }
    }
  }

  // ----------------------------------------------------------------------------- update
  update(dt: number, cam: THREE.Camera) {
    this.add.update(dt); this.blend.update(dt);
    // lights
    for (const L of this.lights) { L.t += dt; L.l.intensity = L.t < L.max ? L.i0 * (1 - L.t / L.max) : 0; }
    // rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.t += dt;
      const k = r.t / r.max;
      if (k >= 1) { this.group.remove(r.m); (r.m.material as THREE.Material).dispose(); this.rings.splice(i, 1); continue; }
      r.m.scale.setScalar(r.r * (0.2 + k));
      (r.m.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - k);
      if (r.m.rotation.x === 0) r.m.lookAt(cam.position);
    }
    // tracers
    this.streaks.begin();
    const c = new THREE.Color();
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      const ox = t.x, oy = t.y, oz = t.z;
      if (t.exact) {
        // naval shells fly the server's own integration (fixed 1/40 s ticks, same sub-steps and drag), so the
        // shell you watch is where the damage is computed
        t.acc = (t.acc ?? 0) + dt;
        while (t.acc >= SHELL_DT) {
          t.acc -= SHELL_DT;
          const sub = Math.max(1, Math.ceil((Math.hypot(t.vx, t.vy, t.vz) * SHELL_DT) / 45)), h = SHELL_DT / sub;
          for (let j = 0; j < sub; j++) { const vv = Math.hypot(t.vx, t.vy, t.vz), kd = t.drag * vv; t.vx -= t.vx * kd * h; t.vy -= (t.vy * kd + 9.81) * h; t.vz -= t.vz * kd * h; t.x += t.vx * h; t.y += t.vy * h; t.z += t.vz * h; }
        }
      } else {
        const v0 = Math.hypot(t.vx, t.vy, t.vz);
        const k = Math.max(0, 1 - t.drag * v0 * dt);
        t.vx *= k; t.vy = t.vy * k - 9.81 * dt; t.vz *= k;
        t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt;
      }
      const v = Math.hypot(t.vx, t.vy, t.vz);
      const gh = this.world.heightAt(t.x, t.z);
      if (t.life <= 0 || t.y < Math.max(gh, 0)) { this.tracers.splice(i, 1); continue; }
      c.setHex(t.col);
      const len = Math.min(t.big ? 60 : 30, v * 0.04);
      const nx = t.vx / (v || 1), ny = t.vy / (v || 1), nz = t.vz / (v || 1);
      this.streaks.add(t.x - nx * len, t.y - ny * len, t.z - nz * len, t.x, t.y, t.z, c.r, c.g, c.b, t.alpha ?? 1, t.w);
      void ox; void oy; void oz;
    }
    for (const f of this.frameStreaks) f();
    this.frameStreaks.length = 0;
    this.streaks.end();
  }

  dispose() {
    this.add.geo.dispose(); this.blend.geo.dispose(); this.add.mat.dispose(); this.blend.mat.dispose(); this.streaks.geo.dispose();
    // Scene cleanup visits geometry, materials and textures, but not the instance matrix.
    this.decals.dispose();
    this.decals.geometry.dispose();
    // the shock rings share one geometry; it stayed on the GPU when no ring happened to be showing at the end
    this.ringGeo.dispose(); this.ringMat.dispose();
  }
}
