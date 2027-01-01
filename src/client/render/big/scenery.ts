// What stands on the streamed ground: buildings, woods, roads and bridges. Each is built cell by cell round the camera
// from the loaded tiles, a few milliseconds a frame, and thrown away again behind it.
import * as THREE from 'three';
import { CANOPY_N, LAND_SIZE, LandData } from '../../../shared/big/format';
import type { LandTile } from '../../../shared/big/store';
import type { BigWorld } from '../../../shared/big/bigworld';
import type { Building } from '../../../shared/world';
import { RNG } from '../../../shared/noise';
import type { Graphics } from '../../settings';
import { lowTouchLeaves, saplings, sprigAtlas } from '../grove';
import { crownSlot, detailLimit, distantCrowns, isBroadleaf, streetCrowns } from './streetCrowns';
import { facadeTexture, roadTexture, roofTexture } from '../textures';

import { G4Shelf, G4Slot, pickOffice } from './g4Slot';

const CELL = 800, TREE = 400;
interface Cell { office?: G4Slot; x: number; z: number; group: THREE.Group; tile: LandTile; dispose(): void }
interface TreeCell extends Cell { sets: { mid: THREE.InstancedMesh; far: THREE.InstancedMesh }[]; near: boolean; radius: number; y: number }

/** Walls, a flat or ridged roof and gables of any building, drawn from one 30-vertex block per instance. */
function houseGeometry() {
  const p: number[] = [], n: number[] = [], k: number[] = [], idx: number[] = []; // k: 0 wall, 1 roof slope, 2 gable
  const quad = (a: number[][], nn: number[], kind: number) => { const o = p.length / 3; for (const v of a) { p.push(...v); n.push(...nn); k.push(kind); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  quad([[-.5, 0, .5], [.5, 0, .5], [.5, 1, .5], [-.5, 1, .5]], [0, 0, 1], 0); quad([[.5, 0, -.5], [-.5, 0, -.5], [-.5, 1, -.5], [.5, 1, -.5]], [0, 0, -1], 0);
  quad([[.5, 0, .5], [.5, 0, -.5], [.5, 1, -.5], [.5, 1, .5]], [1, 0, 0], 0); quad([[-.5, 0, -.5], [-.5, 0, .5], [-.5, 1, .5], [-.5, 1, -.5]], [-1, 0, 0], 0);
  // ridge along z; y = 2 marks a ridge vertex
  quad([[.5, 1, .5], [.5, 1, -.5], [0, 2, -.5], [0, 2, .5]], [1, 1, 0], 1); quad([[-.5, 1, -.5], [-.5, 1, .5], [0, 2, .5], [0, 2, -.5]], [-1, 1, 0], 1);
  for (const s of [1, -1]) { const o = p.length / 3; for (const v of s > 0 ? [[-.5, 1, .5], [.5, 1, .5], [0, 2, .5]] : [[.5, 1, -.5], [-.5, 1, -.5], [0, 2, -.5]]) { p.push(...v); n.push(0, 0, s); k.push(2); } idx.push(o, o + 1, o + 2); }
  return { p: new THREE.BufferAttribute(new Float32Array(p), 3), n: new THREE.BufferAttribute(new Float32Array(n), 3), k: new THREE.BufferAttribute(new Float32Array(k), 1), idx: new THREE.BufferAttribute(new Uint16Array(idx), 1) };
}
let house: ReturnType<typeof houseGeometry> | null = null;

const HOUSE_VERTEX = /* glsl */ `
attribute float aKind; attribute vec4 aAt; attribute vec4 aDim; attribute vec4 aRoof; attribute vec4 aWall;
varying vec3 vTone; varying vec3 vFace; // u, v in metres, layer (-1 plain)
vec3 housePoint( vec3 q ) {
  float ridge = q.y > 1.5 ? aDim.w : 0.0, over = aKind > 0.5 && aKind < 1.5 && aDim.w > 0.0 ? 0.45 : 0.0;
  vec3 o = vec3( q.x * aDim.x + sign( q.x ) * over, min( q.y, 1.0 ) * aDim.y + ridge - ( q.y < 1.5 ? over * 0.55 : 0.0 ), q.z * aDim.z + sign( q.z ) * over );
  float c = cos( aAt.w ), s = sin( aAt.w );
  return vec3( o.x * c + o.z * s, o.y, -o.x * s + o.z * c ) + aAt.xyz;
}
vec3 houseNormal( vec3 n ) {
  if ( aKind > 0.5 && aKind < 1.5 ) n = normalize( vec3( n.x * aDim.w, aDim.x * 0.5, 0.0 ) );
  float c = cos( aAt.w ), s = sin( aAt.w );
  return vec3( n.x * c + n.z * s, n.y, -n.x * s + n.z * c );
}
`;

export function buildingMaterials(night: boolean) {
  const facades = (['house', 'apartment', 'office', 'industrial'] as const).map((k) => facadeTexture(k)), roof = roofTexture();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    facades.forEach((t, i) => { sh.uniforms['uF' + i] = { value: t }; }); sh.uniforms.uRoof = { value: roof }; sh.uniforms.uNight = { value: night ? 1 : 0 };
    sh.vertexShader = HOUSE_VERTEX + sh.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = houseNormal( normal );')
      .replace('#include <begin_vertex>', `vec3 transformed = housePoint( position );
  bool roofPart = aKind > 0.5 && aKind < 1.5;
  vTone = roofPart ? aRoof.rgb : aWall.rgb;
  vFace = roofPart ? vec3( position.x * aDim.x, position.z * aDim.z, -1.0 ) : vec3( ( abs( normal.x ) > 0.5 ? position.z * aDim.z : position.x * aDim.x ) + aRoof.w * 40.0, min( position.y, 1.0 ) * aDim.y + ( position.y > 1.5 ? aDim.w : 0.0 ), aWall.w );`);
    sh.fragmentShader = `varying vec3 vTone; varying vec3 vFace; uniform sampler2D uF0; uniform sampler2D uF1; uniform sampler2D uF2; uniform sampler2D uF3; uniform sampler2D uRoof; uniform float uNight;\n` + sh.fragmentShader
      .replace('#include <map_fragment>', `
  vec3 facade;
  if ( vFace.z < -0.5 ) facade = texture2D( uRoof, vFace.xy / 4.0 ).rgb * 1.12;
  else if ( vFace.z < 0.5 ) facade = texture2D( uF0, vFace.xy / vec2( 6.0, 6.4 ) ).rgb;
  else if ( vFace.z < 1.5 ) facade = texture2D( uF1, vFace.xy / vec2( 14.0, 12.8 ) ).rgb;
  else if ( vFace.z < 2.5 ) facade = texture2D( uF2, vFace.xy / vec2( 24.0, 28.8 ) ).rgb;
  else facade = texture2D( uF3, vFace.xy / 8.0 ).rgb;
  diffuseColor.rgb = vTone * facade;`);
  };
  m.customProgramCacheKey = () => 'big-house';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (sh) => { sh.vertexShader = HOUSE_VERTEX + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = housePoint( position );'); };
  depth.customProgramCacheKey = () => 'big-house-depth';
  return { m, depth };
}

/** One draw call for the buildings of a cell. Positions are measured from the cell's corner. */
export function buildingMesh(list: Building[], ox: number, oz: number, mats: { m: THREE.Material; depth: THREE.Material }, shadows: boolean) {
  house ??= houseGeometry();
  const n = list.length, at = new Float32Array(n * 4), dim = new Float32Array(n * 4), roof = new Float32Array(n * 4), wall = new Float32Array(n * 4);
  const c = new THREE.Color(); let lo = Infinity, hi = -Infinity;
  let left = Infinity, right = -Infinity, back = Infinity, front = -Infinity;
  list.forEach((b, i) => {
    const hash = Math.abs(Math.sin(b.x * 12.9898 + b.z * 78.233) * 43758.5453) % 1, o = i * 4;
    // the ridge runs along the longer side
    const turn = b.w > b.d, w = turn ? b.d : b.w, d = turn ? b.w : b.d;
    const pitched = b.type === 'house' || b.type === 'church' || (b.type === 'shed' && hash > 0.4) || ((b.type === 'warehouse' || b.type === 'factory' || b.type === 'hangar') && w < 45);
    const rise = pitched ? Math.min(b.h * 0.45, w * (b.type === 'church' ? 0.55 : b.type === 'house' || b.type === 'shed' ? 0.27 : 0.1)) : 0;
    at.set([b.x - ox, b.y, b.z - oz, b.rot + (turn ? Math.PI / 2 : 0)], o);
    dim.set([w, b.h + 0.3 - rise, d, rise], o);
    c.setHex(b.color); roof.set([c.r, c.g, c.b, hash], o);
    // the photograph only shows roofs; walls take common local tones
    const tone = WALLS[Math.floor(hash * WALLS.length)]; c.setHex(tone);
    const layer = b.type === 'house' || b.type === 'shed' || b.type === 'church' ? 0 : b.type === 'apartment' ? 1 : b.type === 'tower' || b.type === 'skyscraper' ? 2 : 3;
    if (layer === 2) c.lerp(GLASS, 0.6);
    wall.set([c.r, c.g, c.b, layer], o);
    lo = Math.min(lo, b.y); hi = Math.max(hi, b.y + b.h);
    // A rotated footprint fits its half diagonal. One extra metre covers
    // the shader's 0.45 m eaves on both axes, including at the corners.
    const reach = 0.5 * Math.sqrt(w * w + d * d) + 1;
    left = Math.min(left, at[o] - reach); right = Math.max(right, at[o] + reach);
    back = Math.min(back, at[o + 2] - reach); front = Math.max(front, at[o + 2] + reach);
  });
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', house.p); g.setAttribute('normal', house.n); g.setAttribute('aKind', house.k); g.setIndex(house.idx);
  for (const [k, a] of [['aAt', at], ['aDim', dim], ['aRoof', roof], ['aWall', wall]] as const) g.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  // Cull the occupied part of the cell. Include the roof lift and the
  // last instance even while a nearby office temporarily replaces it.
  const center = new THREE.Vector3((left + right) / 2, (lo + hi) / 2, (back + front) / 2);
  g.boundingSphere = new THREE.Sphere(center, Math.hypot((right - left) / 2, (hi - lo) / 2 + 1, (front - back) / 2));
  const mesh = new THREE.Mesh(g, mats.m);
  mesh.customDepthMaterial = mats.depth; mesh.castShadow = shadows; mesh.receiveShadow = true; mesh.name = 'big buildings';
  return mesh;
}
const WALLS = [0xe6e1d6, 0xd8d2c4, 0xf0ece2, 0xc9b9a2, 0xb9a58c, 0xcfd3d2, 0xa9b0b0, 0xdcc9a8, 0xb07a5c, 0xe9e4da], GLASS = new THREE.Color(0x8ea2b2);

/** Road ribbons of a cell, laid on the ground triangles, as one mesh per surface kind. */
export function roadGeometry(d: LandData, t: { x0: number; z0: number }, ox: number, oz: number, kinds: number[], height: (x: number, z: number) => number, step = 6.25): THREE.BufferGeometry | null {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const cx0 = ox - t.x0, cz0 = oz - t.z0;
  for (const r of d.roads) {
    if (!kinds.includes(r.kind)) continue;
    let v = 0, prev = -1;
    for (let k = r.a; k + 1 < r.b; k++) {
      const ax = d.rp[k * 2], az = d.rp[k * 2 + 1], bx = d.rp[k * 2 + 2], bz = d.rp[k * 2 + 3], L = Math.hypot(bx - ax, bz - az);
      if (L < 0.05) continue;
      const n = Math.max(1, Math.ceil(L / step));
      // direction at each end: the mean with the neighbouring piece, so bends join
      const dir = (i: number) => { const x = d.rp[i * 2 + 2] - d.rp[i * 2], z = d.rp[i * 2 + 3] - d.rp[i * 2 + 1], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
      const [ux, uz] = dir(k), p0 = k > r.a ? dir(k - 1) : [ux, uz], p1 = k + 2 < r.b ? dir(k + 1) : [ux, uz];
      for (let i = 0; i <= n; i++) {
        const f = i / n, mx = ax + (bx - ax) * f, mz = az + (bz - az) * f;
        // a piece belongs to the cell its middle lies in
        const inside = (q: number) => { const x = ax + (bx - ax) * q - cx0, z = az + (bz - az) * q - cz0; return x >= 0 && z >= 0 && x < CELL && z < CELL; };
        const useIt = (i < n && inside((i + .5) / n)) || (i > 0 && inside((i - .5) / n));
        if (!useIt) { prev = -1; continue; }
        let nx = ux, nz = uz;
        if (i === 0) { nx = ux + p0[0]; nz = uz + p0[1]; } else if (i === n) { nx = ux + p1[0]; nz = uz + p1[1]; }
        let l = Math.hypot(nx, nz); if (l < 0.35) { nx = ux; nz = uz; l = 1; } nx /= l; nz /= l;
        const w = r.width / 2 * Math.min(1.6, 1 / Math.max(0.6, nx * ux + nz * uz)), o = pos.length / 3;
        for (const s of [-1, 0, 1]) { const x = mx - nz * w * s, z = mz + nx * w * s; pos.push(x - cx0, height(x + t.x0, z + t.z0) + 0.13, z - cz0); uv.push(0.5 + s * 0.5, (v + L * f) / (r.width * 2)); }
        if (prev >= 0 && i > 0 && inside((i - .5) / n)) for (const e of [0, 1]) { const a = prev + e, b = prev + e + 1, c = o + e, q = o + e + 1; idx.push(a, b, c, b, q, c); }
        prev = o;
      }
      v += L;
    }
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal as THREE.BufferAttribute;
  if (N.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) { const a = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = a; } g.setIndex(idx); g.computeVertexNormals(); }
  g.computeBoundingSphere();
  return g;
}

export interface SceneryStats { buildings: number; trees: number; cells: number; pending: number; ms: number }

export class BigScenery {
  group = new THREE.Group();
  private cells = new Map<string, Cell>();
  private trees = new Map<string, TreeCell>();
  private offices?: G4Shelf;
  private mats: { m: THREE.MeshStandardMaterial; depth: THREE.Material };
  private road: THREE.Material[]; private concrete: THREE.Material; private leaf: THREE.MeshStandardMaterial; private twig: THREE.MeshStandardMaterial;
  private broadleaf: THREE.MeshStandardMaterial;
  private broadleafFar: THREE.MeshStandardMaterial;
  private geo: { mid: THREE.BufferGeometry[]; far: THREE.BufferGeometry[] };
  private hero: THREE.InstancedMesh[]; private heroAt = new THREE.Vector3(NaN, 0, 0);
  private time = { value: 0 };
  readonly range: { buildings: number; roads: number; trees: number; mid: number };
  stats: SceneryStats = { buildings: 0, trees: 0, cells: 0, pending: 0, ms: 0 };
  private box = new THREE.Box3(); private _m = new THREE.Matrix4(); private _q = new THREE.Quaternion(); private _p = new THREE.Vector3(); private _s = new THREE.Vector3(); private _e = new THREE.Euler();

  constructor(private w: BigWorld, private gfx: Graphics, night: boolean) {
    const q = gfx.effects;
    this.range = q === 'low' ? { buildings: 2400, roads: 900, trees: 500, mid: 60 } : q === 'medium' ? { buildings: 4000, roads: 1300, trees: 700, mid: 110 } : { buildings: 6400, roads: 2000, trees: 900, mid: 170 };
    this.group.name = 'big-scenery';
    this.mats = buildingMaterials(night);
    // Modelled office towers for the tallest block of each cell, near the camera only (the strait map is a present-day one).
    if (q === 'high' && w.def.tiles === 'map200') this.offices = new G4Shelf(night);
    const ribbon = (kind: Parameters<typeof roadTexture>[0]) => new THREE.MeshStandardMaterial({ map: roadTexture(kind), roughness: 0.93, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.road = [ribbon('highway'), ribbon('road'), ribbon('street'), ribbon('dirt')];
    this.concrete = new THREE.MeshStandardMaterial({ color: 0xa9a69d, roughness: 0.9 });
    const time = this.time;
    this.leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide });
    this.leaf.onBeforeCompile = (sh) => {
      sh.uniforms.time = time;
      sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  vec2 stand = instanceMatrix[3].xz; float shade = fract( dot( stand, vec2( .37, .71 ) ) ) - .5, wood = sin( dot( stand, vec2( .017, .011 ) ) );
  vColor.rgb *= vec3( 1.0 + .15 * wood, 1.0 + .05 * wood, 1.0 - .08 * wood ) * ( 1.0 + .36 * shade );
  float sway = max( 0.0, position.y - 1.5 ) * 0.016, ph = stand.x * .07 + stand.y * .05;
  transformed.x += sin( time * 1.3 + ph ) * sway; transformed.z += cos( time * 1.1 + ph * 1.3 ) * sway;
  #endif`);
    };
    this.leaf.customProgramCacheKey = () => 'big-leaf';
    this.twig = this.leaf.clone(); this.twig.map = sprigAtlas(); lowTouchLeaves(this.twig.map, q); this.twig.alphaTest = 0.31; this.twig.onBeforeCompile = this.leaf.onBeforeCompile; this.twig.customProgramCacheKey = () => 'big-leaf';
    const tone = w.def.palette.forest;
    const crowns = streetCrowns(tone);
    this.broadleaf = this.twig.clone();
    this.broadleaf.map = crowns.map;
    this.broadleaf.alphaTest = .34;
    this.broadleaf.onBeforeCompile = this.leaf.onBeforeCompile;
    this.broadleaf.customProgramCacheKey = this.leaf.customProgramCacheKey;
    this.broadleafFar = distantCrowns(this.broadleaf);
    this.geo = {
      mid: crowns.bands('mid', saplings('mid', tone)),
      far: crowns.bands('far', saplings('far', tone)),
    };
    const lim = q === 'low' ? 10 : q === 'medium' ? 24 : 48;
    this.hero = crowns.bands('close', saplings('close', tone)).map((g, type) => {
      // Share the old broadleaf detail allowance between the two silhouettes.
      const cap = detailLimit(type, lim);
      const im = new THREE.InstancedMesh(g, isBroadleaf(type) ? this.broadleaf : this.twig, cap);
      im.count = 0; im.frustumCulled = false; im.castShadow = gfx.shadows >= 2048;
      im.receiveShadow = true; this.group.add(im); return im;
    });
  }

  private around(cam: THREE.Vector3, size: number, r: number, f: (x: number, z: number, d: number) => void) {
    for (let z = Math.floor((cam.z - r) / size); z <= Math.floor((cam.z + r) / size); z++) for (let x = Math.floor((cam.x - r) / size); x <= Math.floor((cam.x + r) / size); x++) {
      const d = Math.hypot(Math.max(0, Math.abs(cam.x - (x + .5) * size) - size / 2), Math.max(0, Math.abs(cam.z - (z + .5) * size) - size / 2));
      if (d < r) f(x, z, d);
    }
  }

  update(t: number, cam: THREE.Vector3, budgetMs = 3) {
    this.time.value = t;
    const t0 = performance.now(), agl = cam.y - Math.max(0, this.w.heightAt(cam.x, cam.z));
    const todo: { d: number; go: () => void }[] = [];
    // from high up small things are below a pixel
    const up = Math.max(0, agl - 300), rB = Math.max(0, this.range.buildings - up * 0.35), rT = Math.max(0, this.range.trees - up * 0.45);
    this.around(cam, CELL, rB, (x, z, d) => {
      const k = x + ',' + z; if (this.cells.has(k)) return;
      const tile = this.w.store.landTile(Math.floor((x * CELL + 204800) / LAND_SIZE), Math.floor((z * CELL + 204800) / LAND_SIZE), d + 800);
      if (tile) todo.push({ d, go: () => this.cells.set(k, this.buildCell(x, z, tile)) });
    });
    if (rT > 0) this.around(cam, TREE, rT, (x, z, d) => {
      const k = x + ',' + z; if (this.trees.has(k)) return;
      const tile = this.w.store.landTile(Math.floor((x * TREE + 204800) / LAND_SIZE), Math.floor((z * TREE + 204800) / LAND_SIZE), d);
      if (tile) todo.push({ d: d * 0.8, go: () => this.trees.set(k, this.buildTrees(x, z, tile)) });
    });
    todo.sort((a, b) => a.d - b.d);
    let n = 0;
    for (const j of todo) { if (n && performance.now() - t0 > budgetMs) break; j.go(); n++; }
    this.stats.pending = todo.length - n;
    // drop what is well behind, and what stood on a tile that has been unloaded
    for (const [k, c] of this.cells) {
      const d = Math.hypot(cam.x - (c.x + .5) * CELL, cam.z - (c.z + .5) * CELL);
      if (d > rB * 1.15 + CELL || !this.w.store.land.has(c.tile.z * 128 + c.tile.x)) { this.group.remove(c.group); c.dispose(); this.cells.delete(k); continue; }
      c.office?.update(cam);
      const near = d < this.range.roads + CELL && agl < 2500;
      for (const o of c.group.children) if (o.userData.road !== undefined) o.visible = near;
    }
    for (const [k, c] of this.trees) {
      const d = Math.hypot(Math.max(0, Math.abs(cam.x - (c.x + .5) * TREE) - TREE / 2), Math.max(0, Math.abs(cam.z - (c.z + .5) * TREE) - TREE / 2));
      if (d > rT * 1.15 + TREE || !this.w.store.land.has(c.tile.z * 128 + c.tile.x)) { this.group.remove(c.group); c.dispose(); this.trees.delete(k); continue; }
      const near = Math.hypot(d, Math.max(0, cam.y - c.y - 30)) < this.range.mid;
      if (near !== c.near) { c.near = near; for (const s of c.sets) { s.mid.visible = near; s.far.visible = !near; } }
    }
    this.heroes(cam);
    this.stats.cells = this.cells.size + this.trees.size; this.stats.ms = performance.now() - t0;
  }

  private buildCell(x: number, z: number, tile: LandTile): Cell {
    const group = new THREE.Group(), ox = x * CELL, oz = z * CELL, own: { dispose(): void }[] = [];
    group.position.set(ox, 0, oz); group.updateMatrixWorld(true);
    const list: Building[] = [];
    for (let i = 0; i < tile.own; i++) { const b = tile.buildings[i]; if (b.x >= ox && b.z >= oz && b.x < ox + CELL && b.z < oz + CELL) list.push(b); }
    let office: G4Slot | undefined;
    if (list.length) {
      const site = this.offices && pickOffice(list);
      const shadows = this.gfx.shadows > 0;
      const m = buildingMesh(list, ox, oz, this.mats, shadows);
      group.add(m);
      own.push(m.geometry);
      if (site && this.offices) {
        office = new G4Slot(site, m.geometry, group, this.offices, shadows);
        own.push(office);
      }
      this.stats.buildings += list.length;
    }
    const h = (a: number, b: number) => this.w.heightAt(a, b);
    for (const [i, kinds] of [[0, [0]], [1, [1]], [2, [2, 3]], [3, [4]]] as [number, number[]][]) {
      const g = roadGeometry(tile.data, tile, ox, oz, kinds, h);
      if (!g) continue;
      const m = new THREE.Mesh(g, this.road[i]); m.receiveShadow = true; m.userData.road = i; m.visible = false; group.add(m); own.push(g);
    }
    // bridge decks with parapets and piers
    const parts: number[][] = [];
    for (const b of tile.bridges) {
      const mx = (b.x1 + b.x2) / 2, mz = (b.z1 + b.z2) / 2;
      if (mx < ox || mz < oz || mx >= ox + CELL || mz >= oz + CELL) continue;
      const L = Math.hypot(b.x2 - b.x1, b.z2 - b.z1), yaw = Math.atan2(b.x2 - b.x1, b.z2 - b.z1), pitch = -Math.atan2(b.y2 - b.y1, L), my = (b.y1 + b.y2) / 2, c = Math.cos(yaw), s = Math.sin(yaw);
      parts.push([mx - ox, my - 0.55, mz - oz, b.width, 1.1, L + 0.6, yaw, pitch]);
      for (const e of [-1, 1]) parts.push([mx - ox + c * e * (b.width / 2 - .15), my + 0.45, mz - oz - s * e * (b.width / 2 - .15), 0.3, 0.9, L + .6, yaw, pitch]);
      for (let k = 1; k < Math.floor(L / 24); k++) {
        const f = k / Math.floor(L / 24), px = b.x1 + (b.x2 - b.x1) * f, pz = b.z1 + (b.z2 - b.z1) * f, top = b.y1 + (b.y2 - b.y1) * f - 1, foot = this.w.heightAt(px, pz) - 1;
        if (top - foot > 2) parts.push([px - ox, (top + foot) / 2, pz - oz, b.width * 0.7, top - foot, 1.3, yaw, 0]);
      }
    }
    if (parts.length) {
      const g = new THREE.BoxGeometry(1, 1, 1), im = new THREE.InstancedMesh(g, this.concrete, parts.length);
      parts.forEach((p, i) => { this._e.set(p[7], p[6], 0, 'YXZ'); im.setMatrixAt(i, this._m.compose(this._p.set(p[0], p[1], p[2]), this._q.setFromEuler(this._e), this._s.set(p[3], p[4], p[5]))); });
      im.castShadow = this.gfx.shadows > 0; im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); own.push(g, im);
    }
    this.group.add(group);
    return { x, z, group, tile, office, dispose: () => { for (const o of own) o.dispose(); this.stats.buildings -= list.length; } };
  }

  /** Trees where the lidar survey found canopy, as tall as it measured them. */
  private buildTrees(x: number, z: number, tile: LandTile): TreeCell {
    const ox = x * TREE, oz = z * TREE, group = new THREE.Group(); group.position.set(ox, 0, oz); group.updateMatrixWorld(true);
    const C = tile.data.canopy, k = CANOPY_N / LAND_SIZE, cx = Math.round((ox - tile.x0) * k), cz = Math.round((oz - tile.z0) * k), n = Math.round(TREE * k), step = LAND_SIZE / CANOPY_N;
    const per: number[][] = this.hero.map(() => []), r = new RNG(((x * 73856093) ^ (z * 19349663)) >>> 0), keep = 0.3 + this.gfx.treeDensity * 0.6;
    let y = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const h = C[(cz + j) * CANOPY_N + cx + i] / 2, roll = r.next(), jx = r.next(), jz = r.next(), pick = r.next(), rot = r.next();
      if (h < 2 || roll > keep) continue;
      const px = ox + (i + jx) * step, pz = oz + (j + jz) * step;
      if (this.w.pointInBuilding(px, this.w.heightAt(px, pz) + 1, pz)) continue;
      const gy = this.w.heightAt(px, pz); y = gy;
      if (gy < 0.3) continue;
      // tall even stands are plantation pine; the rest is mixed bush
      const type = h < 3.6 ? 3 : h > 16 ? (pick < 0.75 ? 2 : 1) : pick < 0.22 ? 2 : 1;
      const native = type === 3 ? 2.4 : type === 2 ? 11.4 : 9.1, sc = h * (0.86 + jx * 0.22) / native;
      // thinner stands get wider crowns, so a wood stays closed when fewer trees are drawn
      per[crownSlot(type, rot)].push(px - ox, gy - 0.2, pz - oz, sc, Math.min(sc * 1.5, Math.max(sc, (type === 2 ? 0.95 : 1.05) / Math.sqrt(keep) * (type === 3 ? 1.4 : 1))), rot * Math.PI * 2);
    }
    const sets: TreeCell['sets'] = []; let total = 0;
    per.forEach((a, type) => {
      const c = a.length / 6; if (!c) return; total += c;
      const mats = new Float32Array(c * 16);
      for (let i = 0; i < c; i++) {
        const o = i * 6; this._e.set(0, a[o + 5], 0);
        this._m.compose(this._p.set(a[o], a[o + 1], a[o + 2]), this._q.setFromEuler(this._e), this._s.set(a[o + 4], a[o + 3], a[o + 4])).toArray(mats, i * 16);
      }
      const attr = new THREE.InstancedBufferAttribute(mats, 16);
      const mk = (g: THREE.BufferGeometry, material: THREE.Material, shadow: boolean) => {
        const im = new THREE.InstancedMesh(g, material, 0);
        im.instanceMatrix = attr; im.count = c; im.castShadow = shadow; im.receiveShadow = shadow;
        im.computeBoundingSphere(); group.add(im); return im;
      };
      const mid = mk(this.geo.mid[type], isBroadleaf(type) ? this.broadleaf : this.leaf, this.gfx.shadows >= 2048);
      const far = mk(this.geo.far[type], isBroadleaf(type) ? this.broadleafFar : this.leaf, false);
      mid.visible = false; mid.userData.type = type;
      sets.push({ mid, far });
    });
    this.group.add(group); this.stats.trees += total;
    return { x, z, group, tile, sets, near: false, radius: TREE * 0.75, y, dispose: () => { for (const s of sets) { s.mid.dispose(); s.far.dispose(); } this.stats.trees -= total; } };
  }

  /** The closest few trees are drawn with leaves and bark. */
  private heroes(cam: THREE.Vector3) {
    if (cam.distanceTo(this.heroAt) < 6) return;
    this.heroAt.copy(cam);
    const best: { d: number; s: THREE.InstancedMesh; i: number; ox: number; oz: number }[][] = this.hero.map(() => []), R = 55;
    for (const c of this.trees.values()) if (c.near) for (const s of c.sets) {
      const M = s.mid.instanceMatrix.array, ox = c.x * TREE, oz = c.z * TREE;
      for (let i = 0; i < s.mid.count; i++) { const d = Math.hypot(M[i * 16 + 12] + ox - cam.x, M[i * 16 + 14] + oz - cam.z, M[i * 16 + 13] - cam.y); if (d < R) best[s.mid.userData.type].push({ d, s: s.mid, i, ox, oz }); }
    }
    this.hero.forEach((im, type) => {
      const l = best[type].sort((a, b) => a.d - b.d).slice(0, im.instanceMatrix.count);
      // the group sits near the camera so the matrices stay small
      im.position.set(Math.round(cam.x), 0, Math.round(cam.z)); im.updateMatrixWorld(true);
      l.forEach((t, k) => { this._m.fromArray(t.s.instanceMatrix.array as unknown as number[], t.i * 16); this._m.elements[12] += t.ox - im.position.x; this._m.elements[14] += t.oz - im.position.z; im.setMatrixAt(k, this._m); });
      im.count = l.length; im.visible = l.length > 0; im.instanceMatrix.needsUpdate = true;
    });
  }

  dispose() {
    for (const c of [...this.cells.values(), ...this.trees.values()]) c.dispose();
    this.cells.clear(); this.trees.clear();
    this.offices?.dispose();
    for (const m of [this.mats.m, this.mats.depth, this.concrete, this.leaf, this.twig, ...this.road]) m.dispose();
    this.broadleaf.map?.dispose();
    this.broadleaf.dispose();
    this.broadleafFar.dispose();
    for (const g of [...this.geo.mid, ...this.geo.far]) g.dispose();
    for (const im of this.hero) { im.geometry.dispose(); im.dispose(); }
  }
}
