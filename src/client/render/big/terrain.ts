// Terrain of the streamed 200 km map: a quadtree of 64 x 64 cell patches whose size follows the distance to the camera.
// Every patch is one draw call with its own aerial picture. A patch is only replaced by its four children once all of
// them are built, so the ground never shows a hole while data is still on its way.
//
// Patch vertices are measured from the patch's own corner and the patch is placed by its matrix, which JavaScript
// multiplies with the camera in double precision: a tank 100 km from the centre of the map does not shake.
import * as THREE from 'three';
import { BASE_CELL, BASE_N, LAND_N, LAND_SIZE, MID, ROOT_HALF } from '../../../shared/big/format';
import { BigStore, LandTile } from '../../../shared/big/store';
import type { BigWorld } from '../../../shared/big/bigworld';
import type { Graphics } from '../../settings';
import { ColourCache, ColourTile } from './colour';
import { terrainDetail, terrainNormal } from '../textures';

const Q = 64, W = Q + 1;
/** deepest patch: 400 m across, 6.25 m cells, the same grid the physics uses */
export const MAX_R = 10;
export const patchSize = (R: number) => (ROOT_HALF * 2) / 2 ** R;

export interface Patch {
  R: number; x: number; z: number; x0: number; z0: number; size: number;
  mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; u: { uMap: { value: THREE.Texture | null }; uWin: { value: THREE.Vector3 }; uJoin: { value: THREE.Vector4 } };
  h: Float32Array; minY: number; maxY: number; colour: ColourTile | null; used: number; split: boolean; shown: number;
}

let sharedIndex: THREE.BufferAttribute | null = null;
/** surface quads split like World.heightAt, then a skirt on each side */
function patchIndex() {
  if (sharedIndex) return sharedIndex;
  const idx: number[] = [];
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx.push(a, d, b, a, c, d); }
  const n = W * W;
  const side = (at: (k: number) => number, o: number, flip: boolean) => {
    for (let k = 0; k < Q; k++) { const a = at(k), b = at(k + 1), c = o + k, d = o + k + 1; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  };
  side((k) => k, n, false); side((k) => Q * W + k, n + W, true); side((k) => k * W, n + 2 * W, true); side((k) => k * W + Q, n + 3 * W, false);
  return (sharedIndex = new THREE.BufferAttribute(new Uint16Array(idx), 1));
}

export interface TerrainTuning { maxR: number; split: number; buildMs: number; keep: number }

export class BigTerrain {
  group = new THREE.Group();
  /** same field as the small maps' terrain; ground cover asks groundColour() here instead */
  colors = new Float32Array(0);
  patches = new Map<number, Patch>();
  drawn: Patch[] = [];
  /** called when a finest patch appears or goes (trees stand on them) */
  onFine = new Set<(p: Patch, on: boolean) => void>();
  readonly store: BigStore;
  readonly colour: ColourCache;
  private frame = 0;
  private box = new THREE.Box3();
  private want: { R: number; x: number; z: number; d: number }[] = [];
  private detail: THREE.Texture; private bump: THREE.Texture | null;
  private far: { value: THREE.Vector4 };
  readonly tune: TerrainTuning;
  stats = { patches: 0, drawn: 0, waiting: 0, buildMs: 0, tris: 0 };

  constructor(public w: BigWorld, public gfx: Graphics, renderer: THREE.WebGLRenderer | null, base: string) {
    this.store = w.store;
    const low = gfx.effects === 'low', mid = gfx.effects === 'medium';
    this.tune = { maxR: MAX_R, split: low ? 1.15 : mid ? 1.5 : 2.0, buildMs: low ? 2 : 3, keep: low ? 220 : mid ? 360 : 560 };
    this.colour = new ColourCache(this.store, base, renderer, { capacity: low ? 40 : mid ? 56 : 80, size: low ? 512 : 1024, maxLevel: low ? 8 : 9, parallel: low ? 4 : 8 });
    this.detail = terrainDetail(); this.bump = gfx.detailNormals ? terrainNormal() : null;
    this.far = { value: new THREE.Vector4() };
    this.group.name = 'big-terrain';
    this.build(0, 0, 0);
  }

  // -------------------------------------------------------------------------------------- materials
  private material(size: number) {
    const u = { uMap: { value: this.detail as THREE.Texture | null }, uWin: { value: new THREE.Vector3(0, 0, 0) }, uJoin: { value: new THREE.Vector4(0, 0, 0, 0) }, uSize: { value: size }, uDetail: { value: this.detail }, uBump: { value: this.bump } };
    const m = new THREE.MeshStandardMaterial({ roughness: 0.94, metalness: 0 });
    const bump = !!this.bump;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'varying vec3 vPatch; varying vec2 vBacking;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vPatch = position;
        // Only the missing-image backing needs a broad, continuous phase.
        mat2 backdrop = mat2( .625, -.34375, .34375, .625 );
        vBacking = fract(backdrop * (modelMatrix[3].xz / 400.)) + backdrop * (position.xz / 400.);`);
      sh.fragmentShader = `varying vec3 vPatch; varying vec2 vBacking;\nuniform sampler2D uMap; uniform vec3 uWin; uniform vec4 uJoin; uniform float uSize; uniform sampler2D uDetail; uniform sampler2D uBump;\n` + sh.fragmentShader
        .replace('#include <map_fragment>', `
  // Sample the window continuously. The texture itself clamps at its outer edge.
  vec2 winUv = uWin.xy + (vPatch.xz / uSize) * uWin.z;
  bool fallback = uWin.z == 0.;
  vec4 tile = texture2D( uMap, fallback ? vBacking : winUv );
  vec3 base = vec3(.092, .136, .046);
  vec3 photo = fallback ? base * (.18 + 1.394 * tile.r) : mix(base, tile.rgb, tile.a);
  if (any(greaterThan(uJoin, vec4(0.)))) {
    // Only a loaded patch touching an uncovered neighbour needs this extra tap.
    vec4 dist = vec4(vPatch.xz, uSize - vPatch.xz);
    vec4 edge = uJoin * (1. - smoothstep(vec4(0.), vec4(min(72., .15*uSize)), dist));
    float weight = max(max(edge.x, edge.y), max(edge.z, edge.w));
    photo = mix(photo, base * (.18 + 1.394 * texture2D(uDetail, vBacking).r), weight);
  }
  float camD = length( vViewPosition );
  // Independent grain bands, both centred on the source's linear 150/255 mean.
  // Integral turns per 400 m patch keep phase continuous across the LOD seam.
  vec2 p = vPatch.xz / 400.0;
  vec2 mediumUv = mat2( 9., 5., -5., 9. ) * p;
  vec2 fineUv = mat2( 31., -13., 13., 31. ) * p;
  float nearK = 1. - smoothstep(30., 275., camD);
  float closeK = 1. - smoothstep(12., 105., camD);
  float dMid = texture2D(uDetail, mediumUv).r - .5882353;
  float dFine = texture2D(uDetail, fineUv).r - .5882353;
  photo *= max(.35, 1. + .84 * nearK * dMid + .89 * closeK * dFine);
  // a photograph of concrete, gravel or dry grass already holds the sunlight it was taken in: ease the bright end down
  float lum = dot( photo, vec3( 0.2126, 0.7152, 0.0722 ) );
  diffuseColor.rgb = photo * mix( 1.1, 0.62, smoothstep( 0.22, 0.75, lum ) );`)
        .replace('#include <normal_fragment_maps>', bump ? `
  {
    float k1 = ( 1.0 - smoothstep( 40.0, 320.0, camD ) ) * 0.55, k2 = closeK * 0.5;
    if ( k1 > 0.002 ) {
      vec2 b = (texture2D(uBump, mediumUv).xy * 2. - 1.) * k1;
      b += (texture2D(uBump, fineUv * 4.).xy * 2. - 1.) * k2;
      normal = normalize( normal + ( viewMatrix * vec4( b.x, 0.0, b.y, 0.0 ) ).xyz );
    }
  }` : '');
    };
    m.customProgramCacheKey = () => 'big-terrain-cover1' + (bump ? '-n' : '');
    return { m, u };
  }

  // -------------------------------------------------------------------------------------- building
  private key(R: number, x: number, z: number) { return R * 0x1000000 + z * 0x1000 + x; }

  /**
   * Heights of a patch, one ring wider for the normals; null while the data for its level is still loading.
   * A layer that has no tile here (open sea) is answered by the next coarser one.
   */
  private sample(R: number, x: number, z: number, d: number): { g: Float32Array; tile?: LandTile } | null {
    const N = W + 2, g = new Float32Array(N * N), size = patchSize(R), cell = size / Q, x0 = x * size - ROOT_HALF, z0 = z * size - ROOT_HALF;
    const fill = (at: Int16Array, row: number, ox: number, oz: number, step: number, max: number) => {
      for (let j = -1; j <= W; j++) for (let i = -1; i <= W; i++) {
        const a = Math.min(max, Math.max(0, ox + i * step)), b = Math.min(max, Math.max(0, oz + j * step));
        g[(j + 1) * N + i + 1] = at[b * row + a] * 0.1;
      }
    };
    if (R >= 9) {
      const f = 2 ** (R - 7), tx = Math.floor(x / f), tz = Math.floor(z / f);
      if (this.store.exists('land', tx, tz)) {
        const t = this.store.landTile(tx, tz, d);
        if (!t) return null;
        const n = LAND_N / f;
        fill(t.data.h, LAND_N + 1, (x - tx * f) * n, (z - tz * f) * n, n / Q, LAND_N);
        if (R === 9) this.addCanopy(g, N, t, x0, z0, cell);
        return { g, tile: t };
      }
    }
    if (R >= 6) for (const l of R >= 8 ? ['h6', 'h5'] as const : ['h5'] as const) {
      const M = MID[l], lv = l === 'h6' ? 6 : 5, f = 2 ** (R - lv), tx = Math.floor(x / f), tz = Math.floor(z / f);
      if (!this.store.exists(l, tx, tz)) continue;
      const h = this.store.midTile(l, tx, tz, d);
      if (!h) return null;
      const step = M.n / f / Q;
      if (step >= 1) fill(h, M.n + 1, (x - tx * f) * (M.n / f), (z - tz * f) * (M.n / f), step, M.n);
      else for (let j = -1; j <= W; j++) for (let i = -1; i <= W; i++) g[(j + 1) * N + i + 1] = this.store.height(x0 + i * cell, z0 + j * cell);
      return { g };
    }
    const n = BASE_N / 2 ** R;
    if (n >= Q) fill(this.store.base, BASE_N + 1, x * n, z * n, n / Q, BASE_N);
    else {
      const b = this.store.base, S = BASE_N + 1;
      for (let j = -1; j <= W; j++) for (let i = -1; i <= W; i++) {
        const gx = Math.min(BASE_N - 1e-3, Math.max(0, (x0 + i * cell + ROOT_HALF) / BASE_CELL)), gz = Math.min(BASE_N - 1e-3, Math.max(0, (z0 + j * cell + ROOT_HALF) / BASE_CELL));
        const a = Math.floor(gx), c = Math.floor(gz), fx = gx - a, fz = gz - c, o = c * S + a;
        g[(j + 1) * N + i + 1] = ((b[o] * (1 - fx) + b[o + 1] * fx) * (1 - fz) + (b[o + S] * (1 - fx) + b[o + S + 1] * fx) * fz) * 0.1;
      }
    }
    return { g };
  }

  /** Between the real trees near by and the far ground, forests keep their height as a raised, soft-edged surface. */
  private addCanopy(g: Float32Array, N: number, t: LandTile, x0: number, z0: number, cell: number) {
    const C = t.data.canopy, k = LAND_N / LAND_SIZE;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const cx = Math.round((x0 + i * cell - t.x0) * k), cz = Math.round((z0 + j * cell - t.z0) * k);
      let s = 0;
      for (let b = -1; b <= 0; b++) for (let a = -1; a <= 0; a++) s += C[Math.min(LAND_N - 1, Math.max(0, cz + b)) * LAND_N + Math.min(LAND_N - 1, Math.max(0, cx + a))];
      s /= 8;
      if (s > 2) g[(j + 1) * N + i + 1] += s * 0.8;
    }
  }

  private build(R: number, x: number, z: number, d = 0): Patch | null {
    const s = this.sample(R, x, z, d);
    if (!s) return null;
    const size = patchSize(R), cell = size / Q, N = W + 2, g = s.g, coarse = cell >= 25;
    const pos = new Float32Array((W * W + 4 * W) * 3), nor = new Int8Array((W * W + 4 * W) * 4), h = new Float32Array(W * W);
    let lo = Infinity, hi = -Infinity, v = 0;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++, v++) {
      const o = (j + 1) * N + i + 1; let y = g[o];
      // Far away the depth buffer cannot tell a metre of land from the sea. The water is drawn a few depth steps back so
      // land wins near ties (water.ts); under the sea the bed goes down far enough never to win one: a depth step grows
      // with the square of the distance, and a patch is drawn at up to about 256 of its cells away.
      if (coarse) y = y > 0 ? Math.max(y, cell * 0.03) : Math.min(y, -0.008 * cell * cell);
      h[v] = y; if (y < lo) lo = y; if (y > hi) hi = y;
      pos[v * 3] = i * cell; pos[v * 3 + 1] = y; pos[v * 3 + 2] = j * cell;
      const nx = g[o - 1] - g[o + 1], nz = g[o - N] - g[o + N], ny = 2 * cell, l = 127 / Math.hypot(nx, ny, nz);
      nor[v * 4] = nx * l; nor[v * 4 + 1] = ny * l; nor[v * 4 + 2] = nz * l;
    }
    const drop = Math.max(3, cell * 0.8) + (hi - lo) * 0.04;
    const skirt = (at: (k: number) => number) => { for (let k = 0; k < W; k++, v++) { const a = at(k); pos[v * 3] = pos[a * 3]; pos[v * 3 + 1] = pos[a * 3 + 1] - drop; pos[v * 3 + 2] = pos[a * 3 + 2]; for (let c = 0; c < 3; c++) nor[v * 4 + c] = nor[a * 4 + c]; } };
    skirt((k) => k); skirt((k) => Q * W + k); skirt((k) => k * W); skirt((k) => k * W + Q);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); geo.setIndex(patchIndex());
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(size / 2, (lo + hi) / 2, size / 2), Math.hypot(size * 0.7072, (hi - lo) / 2 + drop));
    const { m, u } = this.material(size), mesh = new THREE.Mesh(geo, m), x0 = x * size - ROOT_HALF, z0 = z * size - ROOT_HALF;
    mesh.position.set(x0, 0, z0); mesh.updateMatrix(); mesh.matrixAutoUpdate = false; mesh.updateMatrixWorld(true);
    mesh.receiveShadow = R >= 8; mesh.visible = false; mesh.frustumCulled = false; mesh.name = 'ground ' + R;
    const p: Patch = { R, x, z, x0, z0, size, mesh, mat: m, u, h, minY: lo - drop, maxY: hi, colour: null, used: this.frame, split: false, shown: 0 };
    this.patches.set(this.key(R, x, z), p); this.group.add(mesh);
    return p;
  }

  private drop(p: Patch) {
    this.group.remove(p.mesh); p.mesh.geometry.setIndex(null); p.mesh.geometry.dispose(); p.mat.dispose();
    this.patches.delete(this.key(p.R, p.x, p.z));
  }

  // -------------------------------------------------------------------------------------- choosing
  private canSplit(p: Patch) {
    if (p.R >= this.tune.maxR) return false;
    if (p.R < 5) return true;
    // open sea needs no more detail than the coarse grid
    const f = p.R - 5, a = p.x >> f, b = p.z >> f;
    if (!this.store.exists('h5', a, b)) return false;
    if (p.R >= 6 && Math.max(Math.abs(p.x0 + p.size / 2), Math.abs(p.z0 + p.size / 2)) > ROOT_HALF / 2) return p.R < 7;
    return p.R < 7 || this.store.exists('land', p.x >> (p.R - 7), p.z >> (p.R - 7));
  }

  private pick(p: Patch, cam: THREE.Vector3, fr: THREE.Frustum) {
    p.used = this.frame; p.split = false;
    const half = p.size / 2, dx = Math.max(0, Math.abs(cam.x - p.x0 - half) - half), dz = Math.max(0, Math.abs(cam.z - p.z0 - half) - half), dy = Math.max(0, cam.y - p.maxY);
    const d = Math.hypot(dx, dy, dz);
    this.box.min.set(p.x0, p.minY - 5, p.z0); this.box.max.set(p.x0 + p.size, p.maxY + 40, p.z0 + p.size);
    const seen = fr.intersectsBox(this.box);
    if (d < p.size * this.tune.split && this.canSplit(p)) {
      const kids: Patch[] = [];
      for (let k = 0; k < 4; k++) {
        const x = p.x * 2 + (k & 1), z = p.z * 2 + (k >> 1), q = this.patches.get(this.key(p.R + 1, x, z));
        if (q) { q.used = this.frame; kids.push(q); } else this.want.push({ R: p.R + 1, x, z, d: (seen ? d : d * 3 + 2000) + (MAX_R - p.R) * 5 });
      }
      if (kids.length === 4) { p.split = true; for (const q of kids) this.pick(q, cam, fr); return; }
    }
    if (d < 95000) this.show(p, d, seen);
  }

  private show(p: Patch, d: number, seen: boolean) {
    // one 1024 px picture covers four patches, so a patch shows about 512 px across
    // (behind the camera a quarter of the detail will do until it turns, which keeps texture memory down)
    const L = Math.max(0, Math.min(seen || d < 700 ? p.R - 1 : p.R - 3, this.colour.maxLevel)), k = p.R - L;
    const t = this.colour.want(L, p.x >> k, p.z >> k, seen ? d : d * 3 + 3000);
    if (t !== p.colour) {
      // A zero window marks an absent image. Never resubmit an evicted texture.
      p.colour = t; p.u.uMap.value = t?.tex ?? this.detail;
      if (t) ColourCache.window(t, p.R, p.x, p.z, p.u.uWin.value);
      else p.u.uWin.value.set(0, 0, 0);
    }
    this.drawn.push(p); p.shown = this.frame;
    p.mesh.visible = seen;
  }

  // Visual fade only. Never change patch selection, vertex positions or height data.
  private blendGaps() {
    const gaps = this.drawn.filter(q => q.mesh.visible && !q.colour);
    for (const p of this.drawn) {
      const e = p.u.uJoin.value.set(0, 0, 0, 0);
      if (!p.mesh.visible || !p.colour || !gaps.length) continue;
      for (const q of gaps) {
        const x = q.x0 - p.x0, z = q.z0 - p.z0;
        if (z < p.size && z + q.size > 0) {
          if (x + q.size === 0) e.x = 1;
          if (x === p.size) e.z = 1;
        }
        if (x < p.size && x + q.size > 0) {
          if (z + q.size === 0) e.y = 1;
          if (z === p.size) e.w = 1;
        }
      }
    }
  }

  update(cam: THREE.Vector3, frustum: THREE.Frustum) {
    this.frame++;
    const before = this.drawn; this.drawn = []; this.want.length = 0;
    const root = this.patches.get(0)!;
    this.pick(root, cam, frustum);
    this.blendGaps();
    for (const p of before) if (p.shown !== this.frame) p.mesh.visible = false;
    this.fine();
    this.want.sort((a, b) => a.d - b.d);
    this.stats.waiting = this.want.length;
    const t0 = performance.now(); let n = 0;
    for (const q of this.want) { this.build(q.R, q.x, q.z, q.d); if (++n > 24 || performance.now() - t0 > this.tune.buildMs) break; }
    this.store.flush();
    this.stats.buildMs = performance.now() - t0;
    this.colour.update(this.gfx.effects === 'low' ? 1 : 2);
    if (this.patches.size > this.tune.keep && this.frame % 20 === 0) {
      const old = [...this.patches.values()].filter((p) => p.R > 1 && this.frame - p.used > 90).sort((a, b) => a.used - b.used);
      for (const p of old.slice(0, this.patches.size - this.tune.keep)) this.drop(p);
    }
    this.stats.patches = this.patches.size; this.stats.drawn = this.drawn.reduce((a, p) => a + (p.mesh.visible ? 1 : 0), 0); this.stats.tris = this.stats.drawn * (Q * Q + 4 * Q) * 2;
  }

  private fineNow = new Set<Patch>();
  private fine() {
    const now = new Set(this.drawn.filter((p) => p.R === MAX_R));
    for (const p of this.fineNow) if (!now.has(p)) for (const f of this.onFine) f(p, false);
    for (const p of now) if (!this.fineNow.has(p)) for (const f of this.onFine) f(p, true);
    this.fineNow = now;
  }

  /** Has the ground round the camera arrived at full detail? (the loading screen waits for this) */
  settled(x: number, z: number) { return this.store.ready(x, z) && this.stats.waiting < 6 && this.colour.stats.ready > 4; }

  /** The patch drawn at a point. */
  private patchAt(x: number, z: number): Patch | null {
    let p = this.patches.get(0) ?? null;
    while (p?.split) { const s: number = p.size / 2, q: Patch | undefined = this.patches.get(this.key(p.R + 1, p.x * 2 + (x >= p.x0 + s ? 1 : 0), p.z * 2 + (z >= p.z0 + s ? 1 : 0))); if (!q) break; p = q; }
    return p;
  }

  /** Height of the ground as drawn now, for seating distant vehicles on it. */
  renderedHeightAt(x: number, z: number): number {
    const p = this.patchAt(x, z);
    if (!p || p.R >= MAX_R) return this.w.heightAt(x, z);
    const gx = Math.min(Q - 1e-3, Math.max(0, (x - p.x0) / p.size * Q)), gz = Math.min(Q - 1e-3, Math.max(0, (z - p.z0) / p.size * Q));
    const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, a = p.h[j * W + i], b = p.h[j * W + i + 1], c = p.h[(j + 1) * W + i], e = p.h[(j + 1) * W + i + 1];
    return fx > fz ? a + fx * (b - a) + fz * (e - b) : a + fz * (c - a) + fx * (e - c);
  }

  private hidden: Patch[] = [];
  /** The water reflection leaves out ground that lies wholly under water. */
  mirrorPass(on: boolean) {
    if (on) { for (const p of this.drawn) if (p.maxY < -0.5 && p.mesh.visible) { p.mesh.visible = false; this.hidden.push(p); } }
    else { for (const p of this.hidden) p.mesh.visible = true; this.hidden.length = 0; }
  }

  dispose() {
    for (const p of [...this.patches.values()]) this.drop(p);
    this.colour.dispose();
  }
}
