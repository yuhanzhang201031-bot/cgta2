// Grass tufts on the ground close to the camera. The ground within a few tens of metres of a tank was a flat textured
// surface; tufts of thin blades now stand on grass and forest ground (sparser on bare earth, a few dry ones on sand).
// Tufts are placed per 16 m cell from a hash of the cell, so the same ground always gets the same tufts, and only the
// cells round the camera are drawn. They sway in the wind and shrink away at the edge of the drawn circle.
import * as THREE from 'three';
import { CELL as GCELL, GRID, HALF, Surf, World } from '../../shared/world';
import { sampleTile } from '../../shared/relief';
import { Noise2D, RNG } from '../../shared/noise';
import { Graphics } from '../settings';

const CELL = 16;
const REFRESH_DISTANCE = 4;
/** tufts per cell (16 x 16 m) on each surface; surfaces not listed get none */
const PER_CELL: Partial<Record<Surf, number>> = { [Surf.Grass]: 240, [Surf.Forest]: 160, [Surf.Dirt]: 40, [Surf.Sand]: 9 };

interface CellData { n: number; m: Float32Array; c: Float32Array }

export class GroundCover {
  mesh: THREE.InstancedMesh | null = null;
  private cache = new Map<number, CellData>();
  private last = new THREE.Vector3(NaN, 0, NaN);
  private pending = false;
  private tmp = { mat: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), col: new THREE.Color(), lean: new THREE.Quaternion(), tilt: new THREE.Vector3() };
  private radius: number;
  private cap: number;
  private time = { value: 0 };
  private fade = { value: 50 };
  private noise: Noise2D;
  /** road segments (x1, z1, x2, z2, half width + margin) by 64 m bucket, to keep tufts off the roads */
  private roads = new Map<number, number[][]>();
  private tint: THREE.Color[];

  /** @param ground the terrain's per-vertex colours (linear RGB on the height grid), so tufts take the ground's tone */
  constructor(public w: World, gfx: Graphics, scene: THREE.Scene, private ground: Float32Array) {
    this.noise = new Noise2D(w.def.seed + 4242);
    const B = 64;
    for (const rd of w.roads) for (let i = 0; i + 1 < rd.pts.length; i++) {
      const [x1, z1] = rd.pts[i], [x2, z2] = rd.pts[i + 1], hw = rd.width / 2 + 0.8;
      for (let bx = Math.floor((Math.min(x1, x2) - hw) / B); bx <= Math.floor((Math.max(x1, x2) + hw) / B); bx++)
        for (let bz = Math.floor((Math.min(z1, z2) - hw) / B); bz <= Math.floor((Math.max(z1, z2) + hw) / B); bz++) {
          const k = (bx + 2000) * 4096 + (bz + 2000);
          let a = this.roads.get(k); if (!a) this.roads.set(k, (a = []));
          a.push([x1, z1, x2, z2, hw]);
        }
    }
    for (const af of w.airfields) {
      // runway as a segment along its heading
      const dx = Math.sin(af.heading) * af.length / 2, dz = Math.cos(af.heading) * af.length / 2, hw = af.width / 2 + 4;
      const seg = [af.x - dx, af.z - dz, af.x + dx, af.z + dz, hw];
      for (let bx = Math.floor((Math.min(seg[0], seg[2]) - hw) / B); bx <= Math.floor((Math.max(seg[0], seg[2]) + hw) / B); bx++)
        for (let bz = Math.floor((Math.min(seg[1], seg[3]) - hw) / B); bz <= Math.floor((Math.max(seg[1], seg[3]) + hw) / B); bz++) {
          const k = (bx + 2000) * 4096 + (bz + 2000);
          let a = this.roads.get(k); if (!a) this.roads.set(k, (a = []));
          a.push(seg);
        }
    }
    const pal = w.def.palette;
    // grass tones from the map palette, a dry straw tone for sand and bare ground
    this.tint = [new THREE.Color(pal.grass), new THREE.Color(pal.grass2), new THREE.Color(pal.forest), new THREE.Color(pal.sand).lerp(new THREE.Color(pal.grass), 0.35).multiplyScalar(0.9)];
    // effects detail picks the drawn radius; nothing on the low setting
    this.radius = gfx.effects === 'high' ? 62 : gfx.effects === 'medium' ? 42 : 0;
    if (!this.radius) { this.cap = 0; return; }
    this.fade.value = this.radius;
    const r = this.radius + CELL;
    this.cap = Math.ceil(Math.PI * r * r / (CELL * CELL) * PER_CELL[Surf.Grass]! * Math.min(1, gfx.treeDensity + 0.3));
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
    const time = this.time, fade = this.fade;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.gTime = time; sh.uniforms.gFade = fade;
      sh.vertexShader = 'uniform float gTime;\nuniform float gFade;\n' + sh.vertexShader
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  objectNormal = vec3( 0.0, 1.0, 0.0 ); // lit like the ground it stands on')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  {
    vec3 o = vec3( instanceMatrix[3].x, instanceMatrix[3].y, instanceMatrix[3].z );
    float d = distance( o.xz, cameraPosition.xz );
    transformed *= 1.0 - smoothstep( gFade * 0.65, gFade, d );
    float ph = o.x * 0.11 + o.z * 0.07;
    float h = max( transformed.y, 0.0 );
    transformed.x += sin( gTime * 1.7 + ph ) * h * h * 0.18;
    transformed.z += cos( gTime * 1.3 + ph * 1.4 ) * h * h * 0.12;
  }
  #endif`);
      // both faces of a blade lit as its front: a flipped normal pointed into the ground and turned the back faces grey
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize( vNormal );');
    };
    mat.customProgramCacheKey = () => 'grass-tufts';
    const im = new THREE.InstancedMesh(tuftGeometry(), mat, this.cap);
    im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
    im.count = 0; im.frustumCulled = false; im.receiveShadow = true; im.castShadow = false;
    this.mesh = im;
    scene.add(im);
  }

  update(t: number, cam: THREE.Vector3) {
    const im = this.mesh;
    if (!im) return;
    this.time.value = t;
    const agl = cam.y - Math.max(0, this.w.heightAt(cam.x, cam.z));
    im.visible = agl < 90;
    if (!im.visible) return;
    if (!this.pending && Math.hypot(cam.x - this.last.x, cam.z - this.last.z) < REFRESH_DISTANCE) return;
    this.last.copy(cam);
    // new cells are filled within a time budget, the rest on the next frames (they are at the faded edge)
    const t0 = performance.now();
    this.pending = false;
    const R = this.radius, c0x = Math.floor((cam.x - R) / CELL), c1x = Math.floor((cam.x + R) / CELL), c0z = Math.floor((cam.z - R) / CELL), c1z = Math.floor((cam.z + R) / CELL);
    const M = im.instanceMatrix.array as Float32Array, C = im.instanceColor!.array as Float32Array;
    // The shader already shrinks all tufts beyond R to zero. Retain the
    // extra movement margin until the next refresh; only fringe cells
    // need per-tuft checks, so ordinary inner cells still use bulk copies.
    const keep2 = (R + REFRESH_DISTANCE + .01) ** 2;
    let n = 0;
    for (let cz = c0z; cz <= c1z; cz++) for (let cx = c0x; cx <= c1x; cx++) {
      if (n === this.cap) break;
      // skip cells wholly outside the circle
      const nx = Math.max(cx * CELL, Math.min(cam.x, cx * CELL + CELL)), nz = Math.max(cz * CELL, Math.min(cam.z, cz * CELL + CELL));
      if (Math.hypot(nx - cam.x, nz - cam.z) > R) continue;
      const key = (cx + 16384) * 32768 + (cz + 16384);
      if (!this.cache.has(key) && performance.now() - t0 > 1.2) { this.pending = true; continue; }
      const d = this.cell(cx, cz);
      if (!d.n) continue; // a paved or rocky cell must not hide grass in the next cell
      const fx = Math.max(Math.abs(cx * CELL - cam.x), Math.abs((cx + 1) * CELL - cam.x));
      const fz = Math.max(Math.abs(cz * CELL - cam.z), Math.abs((cz + 1) * CELL - cam.z));
      if (fx * fx + fz * fz <= keep2) {
        const k = Math.min(d.n, this.cap - n);
        M.set(d.m.subarray(0, k * 16), n * 16); C.set(d.c.subarray(0, k * 3), n * 3);
        n += k;
      } else {
        for (let j = 0; j < d.n && n < this.cap; j++) {
          const i = j * 16, x = d.m[i + 12] - cam.x, z = d.m[i + 14] - cam.z;
          if (x * x + z * z > keep2) continue;
          for (let a = 0; a < 16; a++) M[n * 16 + a] = d.m[i + a];
          C[n * 3] = d.c[j * 3]; C[n * 3 + 1] = d.c[j * 3 + 1]; C[n * 3 + 2] = d.c[j * 3 + 2];
          n++;
        }
      }
    }
    im.count = n;
    // upload only the tufts in use (the buffers are sized for the densest view: 1.1 MB each refresh otherwise)
    for (const [a, k] of [[im.instanceMatrix, 16], [im.instanceColor!, 3]] as const) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, n) * k); a.needsUpdate = true; }
    if (this.cache.size > 900) this.cache.clear();
  }

  private cell(cx: number, cz: number): CellData {
    const key = (cx + 16384) * 32768 + (cz + 16384);
    const hit = this.cache.get(key);
    if (hit) return hit;
    const w = this.w, r = new RNG(((cx * 73856093) ^ (cz * 19349663) ^ (w.def.seed * 83492791)) >>> 0);
    // the densest surface at the cell's centre and corners sets how many tufts to try; each is checked again
    let top = 0;
    for (const [fx, fz] of [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]]) top = Math.max(top, PER_CELL[w.surfAt((cx + fx) * CELL, (cz + fz) * CELL)] ?? 0);
    const want = Math.round(top * 1.3);
    const m = new Float32Array(want * 16), c = new Float32Array(want * 3);
    const { mat, q, p, s, up, col, lean, tilt } = this.tmp;
    let n = 0;
    for (let i = 0; i < want; i++) {
      const x = (cx + r.next()) * CELL, z = (cz + r.next()) * CELL;
      const sf = w.surfAt(x, z), dens = PER_CELL[sf] ?? 0;
      const roll = r.next(), sc = r.range(0.7, 1.35), rot = r.next() * Math.PI * 2, shade = r.next();
      if (roll * PER_CELL[Surf.Grass]! * 1.3 > dens) continue;
      const y = w.heightAt(x, z);
      if (y < 0.4) continue;
      if (w.pointInBuilding(x, y + 0.3, z)) continue;
      if (this.onRoad(x, z)) continue;
      // patchy: thin out where the broad noise is low, so the cover reads as meadows and bare patches
      if (w.relief) {
        const gx=(x+HALF)/GCELL, gz=(z+HALF)/GCELL;
        const tile=w.relief.get(Math.floor(gz)*GRID+Math.floor(gx));
        if(tile && sampleTile(tile.soil,gx%1,gz%1)>.38) continue;
      }
      const patch = this.noise.fbm(x * 0.02, z * 0.02, 2);
      if (patch < -0.25 && roll > 0.35) continue;
      const nrm = w.normalAt(x, z);
      if (nrm[1] < 0.8) continue; // not on steep slopes
      q.setFromAxisAngle(up, rot);
      q.premultiply(lean.setFromUnitVectors(up, tilt.set(nrm[0] * 0.6, 1, nrm[2] * 0.6).normalize()));
      const dry = sf === Surf.Sand || sf === Surf.Dirt;
      p.set(x, y - 0.03, z); s.set(sc, sc * (dry ? 0.75 : 1) * (0.85 + Math.max(0, patch) * 0.6), sc);
      mat.compose(p, q, s).toArray(m, n * 16);
      // the ground's own colour where the tuft stands (as the terrain draws it, detail map averaged), dry tufts
      // lighter and yellower, each tuft a little lighter or darker
      this.groundColor(x, z, col).multiplyScalar(0.93);
      if (dry) col.lerp(this.tint[3], 0.5);
      col.multiplyScalar(0.82 + shade * 0.3);
      c[n * 3] = col.r; c[n * 3 + 1] = col.g; c[n * 3 + 2] = col.b;
      n++;
    }
    const d = { n, m, c };
    this.cache.set(key, d);
    return d;
  }

  private onRoad(x: number, z: number) {
    const segs = this.roads.get((Math.floor(x / 64) + 2000) * 4096 + (Math.floor(z / 64) + 2000));
    if (!segs) return false;
    for (const [x1, z1, x2, z2, hw] of segs) {
      const vx = x2 - x1, vz = z2 - z1, L2 = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((x - x1) * vx + (z - z1) * vz) / L2));
      if (Math.hypot(x - x1 - vx * t, z - z1 - vz * t) < hw) return true;
    }
    return false;
  }

  private groundColor(x: number, z: number, out: THREE.Color) {
    // the streamed map has no vertex colours: take the palette's tone for the surface
    if (!this.ground.length) return out.copy(this.tint[this.w.surfAt(x, z) === Surf.Forest ? 2 : this.noise.noise(x * 0.01, z * 0.01) > 0 ? 0 : 1]);
    const W = GRID + 1, gx = Math.min(GRID - 1e-3, Math.max(0, (x + HALF) / GCELL)), gz = Math.min(GRID - 1e-3, Math.max(0, (z + HALF) / GCELL));
    const ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz, C = this.ground;
    const at = (k: number) => {
      const a = (iz * W + ix) * 3 + k, b = a + 3, c = a + W * 3, d = c + 3;
      return (C[a] * (1 - fx) + C[b] * fx) * (1 - fz) + (C[c] * (1 - fx) + C[d] * fx) * fz;
    };
    return out.setRGB(at(0), at(1), at(2));
  }

  dispose(scene: THREE.Scene) {
    if (!this.mesh) return;
    scene.remove(this.mesh);
    this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh.dispose();
    this.cache.clear();
  }
}

/** One tuft: eleven thin tapered blades leaning out from a common root, dark at the root and lighter at the tip. */
function tuftGeometry() {
  const r = new RNG(31);
  const pos: number[] = [], col: number[] = [];
  for (let b = 0; b < 11; b++) {
    const a = r.next() * Math.PI * 2, off = r.next() * 0.22, h = r.range(0.28, 0.6), lean = r.range(0.08, 0.3), w = r.range(0.025, 0.045);
    const bx = Math.cos(a) * off, bz = Math.sin(a) * off, tx = bx + Math.cos(a) * lean, tz = bz + Math.sin(a) * lean;
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w; // blade width across the lean
    pos.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, tx, h, tz);
    const base = 0.5, tip = r.range(1.05, 1.25);
    col.push(base, base, base, base, base, base, tip, tip, tip);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}
