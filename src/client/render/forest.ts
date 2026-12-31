// Supplemental woodland for the four original maps. Existing saplings and
// ground cover stay in their original passes, including during asset loading.
import * as THREE from 'three';
import { islandRoots, IslandRoots, islandTree } from './pacificWood';
import { CH } from './terrain';
import { metroPlantings } from './metroFringe';
import { alpineTreeLine } from './mapAlpine';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Noise2D, RNG, smoothstep } from '../../shared/noise';
import { Surf, type World } from '../../shared/world';
import { PRESETS, type Graphics } from '../settings';

const files = import.meta.glob(['./forest/*.glb', './forest/*.webp'], {
  query: '?url', import: 'default', eager: true,
});
const species = ['oak', 'pine', 'ash', 'aspen', 'bush'] as const;
const BUSH = 4;
const GRASS = 5;
const CELL = 192;
const REFRESH = 6;
const ISLAND_CARD_START = 300;
const ISLAND_CARD_END = 366;

type Plant = { x: number; y: number; z: number; size: number; kind: number; yaw: number; tint: number };
type Strip = { x: number; z: number; dx: number; dz: number; invLengthSq: number; half: number };
type Stage = 'near' | 'middle' | 'stand' | 'far' | 'grass';

const key = (ix: number, iz: number) => ix * 4096 + iz;
const sq = (n: number) => n * n;

// Centreline widths are authoritative even where the 20 m surface grid
// misses a bend. Use the same rotated axes as WorldGen.airfield.
class Clearances {
  private roads = new Map<number, Strip[]>();
  private fields;

  constructor(private w: World) {
    this.fields = w.airfields.map(a => ({ ...a, sin: Math.sin(a.heading), cos: Math.cos(a.heading) }));
    for (const road of w.roads) {
      for (let i = 1; i < road.pts.length; i++) {
        const [x, z] = road.pts[i - 1], [x1, z1] = road.pts[i];
        const dx = x1 - x, dz = z1 - z;
        const strip = { x, z, dx, dz, invLengthSq: 1 / Math.max(.0001, dx * dx + dz * dz), half: road.width * .5 };
        const margin = strip.half + 18;
        for (let a = Math.floor((Math.min(x, x1) - margin) / 96); a <= Math.floor((Math.max(x, x1) + margin) / 96); a++) {
          for (let b = Math.floor((Math.min(z, z1) - margin) / 96); b <= Math.floor((Math.max(z, z1) + margin) / 96); b++) {
            const id = key(a, b);
            let list = this.roads.get(id);
            if (!list) this.roads.set(id, list = []);
            list.push(strip);
          }
        }
      }
    }
  }

  clear(x: number, z: number, pad: number) {
    if (!this.w.inBounds(x, z, pad)) return false;
    for (const a of this.fields) {
      const dx = x - a.x, dz = z - a.z;
      const across = dx * a.cos - dz * a.sin;
      const along = Math.abs(dx * a.sin + dz * a.cos);
      if (along < a.length * .5 + 95 + pad && Math.abs(across) < a.width * .5 + 53 + pad) return false;
      if (along < a.length * .32 + 30 + pad && across > -pad && across < 290 + pad) return false;
    }
    const strips = this.roads.get(key(Math.floor(x / 96), Math.floor(z / 96)));
    if (strips) for (const r of strips) {
      const dx = x - r.x, dz = z - r.z;
      const t = Math.max(0, Math.min(1, (dx * r.dx + dz * r.dz) * r.invLengthSq));
      if (sq(dx - t * r.dx) + sq(dz - t * r.dz) < sq(r.half + pad + 2)) return false;
    }
    return this.w.buildingTopNear(x, z, pad) === -Infinity && !this.w.pierAt(x, z, pad);
  }
}

function speciesAt(id: string, y: number, moisture: number, u: number) {
  if (id === 'alpine') return y > 155 || u < .76 ? 1 : 3;
  if (id === 'desert') return 2;
  if (id === 'pacific') return moisture > .14 || u < .66 ? 2 : 0;
  if (y > 155 && u < .66) return 1;
  return moisture < -.18 ? 3 : u < .68 ? 0 : 2;
}

// Seed small, irregular stands around existing tree locations. The placement
// stream is independent of quality, so reduced density is a stable subset.
function stands(w: World, mask: Clearances, density: number) {
  const id = w.def.id, dry = id === 'desert';
  const treeLine = id === 'alpine' ? alpineTreeLine(w.def.seed) : undefined;
  const trees = w.trees, rng = new RNG(w.def.seed + 713), climate = new Noise2D(w.def.seed + 137);
  const plants: Plant[] = [];
  const occupied = new Map<number, Pick<Plant, 'x' | 'z' | 'kind'>[]>();
  const span = 8;
  // Keep D7 clear of existing island trees too. Their independent pass in
  // Environment3D retains the original palms, saplings and ground cover.
  if (id === 'pacific') {
    for (let i = 0; i < trees.length; i += 6) {
      const x = trees[i], z = trees[i + 2];
      const cell = key(Math.floor(x / span), Math.floor(z / span));
      let bucket = occupied.get(cell);
      if (!bucket) occupied.set(cell, bucket = []);
      bucket.push({ x, z, kind: trees[i + 4] === 3 ? BUSH : 0 });
    }
  }
  const heights = [13, 18, dry ? 6 : 15, 14, dry ? 1.68 : 2];
  for (let i = 0; i < trees.length; i += 6) {
    const cx = trees[i], cz = trees[i + 2];
    const moisture = climate.noise(cx * .0027, cz * .0027);
    const amount = smoothstep(-.42, .45, moisture);
    const bearing = rng.range(0, Math.PI * 2), count = Math.floor((dry ? 5 : 2) + amount * (dry ? 12 : 15));
    for (let j = 0; j < count; j++) {
      const a = rng.range(0, Math.PI * 2), dist = rng.range(9, 38 + amount * 44);
      const along = Math.cos(a) * dist, across = .53 * Math.sin(a) * dist;
      const x = cx + Math.cos(bearing) * along - Math.sin(bearing) * across;
      const z = cz + Math.sin(bearing) * along + Math.cos(bearing) * across;
      const y = w.heightAt(x, z), surface = w.surfAt(x, z);
      const bush = rng.chance(dry ? .86 : .17);
      const kind = bush ? BUSH : speciesAt(id, y, moisture, rng.next());
      const size = heights[kind] * rng.range(.62, 1.28);
      const yaw = rng.range(0, Math.PI * 2), tint = rng.next();
      if (rng.next() > density || y < 2 || (treeLine && y > treeLine(x, z)) ||
          (id === 'pacific' && y > 395 + moisture * 65)) continue;
      if (surface !== Surf.Grass && surface !== Surf.Forest && surface !== Surf.Dirt &&
          !(dry && surface === Surf.Sand)) continue;
      if (dry && !bush && y > 13 && Math.hypot(x, z - 250) > 920) continue;
      if (w.normalAt(x, z)[1] < (bush ? .74 : .83) || !mask.clear(x, z, bush ? 2.4 : size * .48)) continue;

      const ix = Math.floor(x / span), iz = Math.floor(z / span);
      let crowded = false;
      for (let u = ix - 1; u <= ix + 1 && !crowded; u++) {
        for (let v = iz - 1; v <= iz + 1 && !crowded; v++) {
          const neighbours = occupied.get(key(u, v));
          if (neighbours) for (const p of neighbours) {
            if (sq(x - p.x) + sq(z - p.z) < sq(bush || p.kind === BUSH ? 2.3 : 6)) {
              crowded = true;
              break;
            }
          }
        }
      }
      if (crowded) continue;
      // Use the same local green for all levels of one stand, with a small
      // residual per-tree variation so adjacent crowns don't look duplicated.
      const shade = id === 'pacific' ? .46 + moisture * .22 + (tint - .5) * .29 : tint;
      const plant = { x, y: y - (bush ? .06 : .30), z, size, kind, yaw, tint: shade };
      const cell = key(ix, iz);
      let bucket = occupied.get(cell);
      if (!bucket) occupied.set(cell, bucket = []);
      bucket.push(plant);
      plants.push(plant);
    }
  }
  if (id === 'metro') {
    for (const tree of metroPlantings(w, density)) {
      if (mask.clear(tree.x, tree.z, 13)) plants.push(tree);
    }
  }
  return plants;
}

// All tiers compare the same screen-door value against complementary
// intervals. Opaque depth writes avoid sorting translucent forests.
function foliage(stage: Stage, kind: number, map: THREE.Texture, bands: THREE.Vector4, limit: number, roots?: IslandRoots) {
  const card = stage === 'far';
  const tree = !!roots && kind < BUSH;
  const stand = stage === 'stand';
  const material = new THREE.MeshStandardMaterial({
    map, roughness: 1, metalness: 0, vertexColors: !card, side: THREE.DoubleSide,
    alphaTest: stand ? .16 : card ? .185 : stage === 'middle' ? .20 : .31,
  });
  const prefix = roots ? (tree ? 'pacific-' : 'pacific-shrub-') : 'd7-';
  material.customProgramCacheKey = () => prefix + stage + (stand ? (map.image as { width: number }).width : '');
  material.onBeforeCompile = shader => {
    if (roots && card) shader.uniforms.islandMirror = roots.mirror;
    shader.uniforms.lodBands = { value: bands };
    shader.uniforms.endRange = { value: limit };
    shader.uniforms.formId = { value: kind };
    const intervals = {
      near: 'vec2(0., 1. - a)',
      middle: 'vec2(1. - a, 1. - b)',
      stand: 'vec2(1. - b, 1. - c)',
      far: tree ? 'vec2(1. - c, 1. - fade)' : 'vec2(1. - b, 1. - fade)',
      grass: 'vec2(0., 1. - fade)',
    };
    shader.vertexShader = `
      ${roots && card ? 'uniform bool islandMirror;' : ''}
      uniform vec4 lodBands;
      uniform float endRange, formId;
      varying vec2 coverage;
      varying vec3 cardUv;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 root = instanceMatrix[3].xyz;
      float distanceToRoot = length(root - cameraPosition);
      float a = smoothstep(lodBands.x, lodBands.y, distanceToRoot);
      float b = smoothstep(lodBands.z, lodBands.w, distanceToRoot);
      float fade = smoothstep(.78 * endRange, endRange, distanceToRoot);
      float c = smoothstep(${ISLAND_CARD_START}.0, ${ISLAND_CARD_END}.0, distanceToRoot);
      coverage = ${intervals[stage]};
      ${roots && card ? 'if (islandMirror) coverage.x = 0.;' : ''}
      cardUv = vec3(0.);
    `);
    if (card) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = vec3(0.,1.,0.);')
        .replace('#include <project_vertex>', `
          float size = instanceMatrix[1].y;
          vec3 centre = root + vec3(0., .5 * size, 0.);
          vec3 eye = normalize(cameraPosition - centre);
          vec3 right = normalize(vec3(eye.z, 0., -eye.x) + vec3(.00001, 0., 0.));
          vec3 up = cross(eye, right);
          ${tree ? 'up = normalize(mix(vec3(0.,1.,0.), up, smoothstep(.38, .83, abs(eye.y))));' : ''}
          vec3 worldPoint = centre + (right * position.x + up * position.y) * 1.68 * size;
          vec4 mvPosition = viewMatrix * vec4(worldPoint, 1.);
          gl_Position = projectionMatrix * mvPosition;
          if (coverage.y <= coverage.x) gl_Position = vec4(2., 2., 2., 1.);
          float sideId = formId + (abs(instanceMatrix[0].x) > abs(instanceMatrix[0].z) ? 0. : 5.);
          float topId = formId + 10.;
          vMapUv = (vec2(mod(sideId, 4.), 3. - floor(sideId / 4.)) + uv) * .25;
          cardUv.xy = (vec2(mod(topId, 4.), 3. - floor(topId / 4.)) + uv) * .25;
          cardUv.z = smoothstep(.38, .83, abs(eye.y));
        `);
    }
    shader.fragmentShader = 'varying vec2 coverage; varying vec3 cardUv;\n' +
      shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
        #include <clipping_planes_fragment>
        float threshold = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        if (threshold < coverage.x || threshold >= coverage.y) discard;
      `).replace('#include <normal_fragment_begin>', `
        #include <normal_fragment_begin>
        normal = normalize(vNormal);
      `);
    if (stand) {
      // Keep a thin trunk visible against the sky on the small-screen preset.
      // Widen the two stem rings along their own normals, never the roots' Y.
      if ((map.image as { width: number }).width === 512) {
        shader.vertexShader = shader.vertexShader.replace('cardUv = vec3(0.);', `
          cardUv = vec3(0.);
          if (uv.x < 0. && uv.x > -.1) {
            float radius = .0019 * distanceToRoot / instanceMatrix[1].y;
            transformed.xz += normal.xz * max(0., radius + uv.x);
          }
        `);
      }
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        if (vMapUv.x >= 0.) diffuseColor *= texture2D(map, vMapUv);
      `);
    }
    if (card) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
        vec4 sideSample = texture2D(map, vMapUv);
        vec4 topSample = texture2D(map, cardUv.xy);
        diffuseColor *= mix(sideSample, topSample, cardUv.z);
      `);
    }
  };
  return material;
}

class Batch {
  mesh?: THREE.InstancedMesh;
  private matrix = new THREE.Matrix4();
  private color = new THREE.Color();
  private scale = new THREE.Vector3();

  constructor(private group: THREE.Group, private geometry: THREE.BufferGeometry,
              private material: THREE.Material, private dry: boolean, private shadows: boolean) {}

  set(plants: Plant[]) {
    const n = plants.length;
    if (n && (!this.mesh || n > this.mesh.instanceMatrix.count)) {
      this.mesh?.removeFromParent();
      this.mesh?.dispose();
      const mesh = new THREE.InstancedMesh(this.geometry, this.material, n > 3000 ? n : Math.ceil(n * 1.35));
      mesh.frustumCulled = false;
      mesh.castShadow = this.shadows;
      mesh.receiveShadow = !(this.geometry instanceof THREE.PlaneGeometry);
      this.group.add(mesh);
      this.mesh = mesh;
    }
    const mesh = this.mesh;
    if (!mesh) return;
    mesh.count = n;
    mesh.visible = !!n;
    for (let i = 0; i < n; i++) {
      const p = plants[i], m = this.matrix.makeRotationY(p.yaw);
      m.scale(this.scale.setScalar(p.size));
      mesh.setMatrixAt(i, m.setPosition(p.x, p.y, p.z));
      const v = p.tint;
      this.color.setRGB(.79 + .46 * v, .86 + .25 * v, 1.07 - .34 * v);
      if (this.dry) this.color.setRGB(1.51 + .65 * v, .89 + .26 * v, .74 + .35 * v);
      mesh.setColorAt(i, this.color);
    }
    if (n) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
  }

  dispose() {
    this.mesh?.removeFromParent();
    this.mesh?.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}


// A small diffuse contact patch grounds the trunks outside the sun's
// moving shadow box. Tilt each patch to the local terrain normal.
class RootShade {
  private mesh?: THREE.InstancedMesh;
  private geometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  private material = new THREE.MeshBasicMaterial({
    color: 0x191608, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
  });

  constructor(private w: World, private parent: THREE.Group) {
    this.material.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec2 rootUv; varying float strength;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          rootUv = uv * 2. - 1.;
          strength = 1. - smoothstep(${this.w.def.id === 'pacific' ? '165., 342.' : '57., 125.'}, distance(instanceMatrix[3].xyz, cameraPosition));
        `);
      shader.fragmentShader = 'varying vec2 rootUv; varying float strength;\n' +
        shader.fragmentShader.replace('#include <color_fragment>', `
          #include <color_fragment>
          diffuseColor.a *= strength * .52 * pow(max(0., 1. - length(rootUv)), 1.65);
        `);
    };
    this.material.customProgramCacheKey = () => this.w.def.id === 'pacific' ? 'pacific-contact' : 'd7-contact';
  }

  update(plants: Plant[]) {
    if (!plants.length) {
      if (this.mesh) this.mesh.visible = false;
      return;
    }
    if (!this.mesh || this.mesh.instanceMatrix.count < plants.length) {
      this.mesh?.removeFromParent();
      this.mesh?.dispose();
      this.mesh = new THREE.InstancedMesh(this.geometry, this.material, Math.ceil(plants.length * 1.5));
      this.mesh.frustumCulled = false;
      this.parent.add(this.mesh);
    }
    const up = new THREE.Vector3(0, 1, 0), normal = new THREE.Vector3();
    const q = new THREE.Quaternion(), m = new THREE.Matrix4(), scale = new THREE.Vector3(), centre = new THREE.Vector3();
    this.mesh.count = plants.length;
    this.mesh.visible = true;
    for (let i = 0; i < plants.length; i++) {
      const p = plants[i], radius = p.kind === BUSH ? p.size * .94 : p.size * (this.w.def.id === 'pacific' ? .34 : .24);
      normal.fromArray(this.w.normalAt(p.x, p.z));
      q.setFromUnitVectors(up, normal);
      centre.set(p.x, this.w.heightAt(p.x, p.z) + .055, p.z);
      this.mesh.setMatrixAt(i, m.compose(centre, q, scale.set(radius, 1, radius)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.mesh?.removeFromParent();
    this.mesh?.dispose();
    this.material.dispose();
    this.geometry.dispose();
  }
}

export class Forest {
  readonly group = new THREE.Group();
  readonly ready: Promise<void>;
  private mask: Clearances;
  private low: boolean;
  private dry: boolean;
  private last = new THREE.Vector3(Infinity, Infinity, Infinity);
  private cells = new Map<number, Plant[]>();
  private batches: Batch[] = [];
  private near: Batch[] = [];
  private middle: Batch[] = [];
  private stands = new Map<number, Batch>();
  roots?: IslandRoots;
  private grass?: Batch;
  private shade?: RootShade;
  private textures: THREE.Texture[] = [];
  private bands: THREE.Vector4[];
  private stopped = false;

  static create(w: World, gfx: Graphics) {
    if (!['pacific', 'desert', 'alpine', 'metro'].includes(w.def.id) ||
        w.def.tiles || !w.trees.length || gfx.treeDensity <= 0) return;
    return new Forest(w, gfx);
  }

  private constructor(private w: World, private gfx: Graphics) {
    this.group.name = 'D7 woodland';
    this.low = gfx.effects === 'low';
    this.dry = w.def.id === 'desert';
    this.mask = new Clearances(w);
    if (w.def.id === 'pacific') {
      this.roots = new IslandRoots(w, CH);
      this.group.add(this.roots.detail);
    }
    this.bands = species.map((_, i) => {
      const b = i === BUSH ? new THREE.Vector4(14, 23, 44, 68) : new THREE.Vector4(48, 76, 142, 205);
      // Keep the same billboard coverage. Fade to reduced meshes earlier
      // on the high preset to limit near-field tree and shadow geometry.
      if (i !== BUSH && gfx.preset === 'high') b.set(34, 55, 110, 156);
      if (this.roots) {
        if (i === BUSH) b.set(7, 12, 23, 38);
        else b.set(12, 21, 36, 51);
      }
      return b.multiplyScalar(this.low ? .49 : gfx.effects === 'medium' ? .78 : 1);
    });
    this.ready = this.load().catch(error => {
      this.dispose();
      console.warn('D7 woodland unavailable, keeping original vegetation', error);
    });
  }

  clear(x: number, z: number, pad: number) {
    return this.mask.clear(x, z, pad);
  }

  private async load() {
    const path = './forest/', size = this.low ? 512 : 1024;
    const loader = new THREE.TextureLoader();
    const [forms, foliageMap, crownMap] = await Promise.allSettled([
      new GLTFLoader().loadAsync(files[path + 'forms.glb']),
      loader.loadAsync(files[path + 'leaves' + size + '.webp']),
      loader.loadAsync(files[path + 'crowns' + size + '.webp']),
    ]);
    const models = new Map<string, THREE.BufferGeometry>();
    if (forms.status === 'fulfilled') forms.value.scene.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      models.set(node.name, node.geometry);
      node.material.dispose();
    });
    const failure = [forms, foliageMap, crownMap].find(r => r.status === 'rejected');
    const valid = models.has('grass') && species.every((_, i) => models.has('form' + i + '_0') && models.has('form' + i + '_1'));
    if (this.stopped || failure || !valid || foliageMap.status !== 'fulfilled' || crownMap.status !== 'fulfilled') {
      for (const g of models.values()) g.dispose();
      for (const r of [foliageMap, crownMap]) if (r.status === 'fulfilled') r.value.dispose();
      if (!this.stopped) throw failure?.reason ?? new Error('Incomplete forest GLB');
      return;
    }
    this.textures = [foliageMap.value, crownMap.value];
    for (const map of this.textures) {
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = this.low ? 1 : 4;
    }
    // Resolve spacing before subsampling. On the low preset every other
    // accepted plant of each species is retained, at its high-preset pose.
    const density = this.low
      ? PRESETS.high.treeDensity * Math.min(1, this.gfx.treeDensity / PRESETS.low.treeDensity)
      : this.gfx.treeDensity;
    const plants = stands(this.w, this.mask, density);
    const sequence = species.map(() => 0);
    if (!this.low) this.shade = new RootShade(this.w, this.roots?.detail ?? this.group);
    const byKind: Plant[][] = species.map(() => []);
    for (const p of plants) {
      if (this.low && sequence[p.kind]++ % 2 === 1) continue;
      byKind[p.kind].push(p);
      const k = key(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
      let list = this.cells.get(k);
      if (!list) this.cells.set(k, list = []);
      list.push(p);
    }
    const make = (stage: Stage, kind: number, geometry: THREE.BufferGeometry, limit: number) => {
      const texture = stage === 'far' || stage === 'stand' ? this.textures[1] : this.textures[0];
      const mat = foliage(stage, kind, texture, this.bands[kind] ?? this.bands[0], limit, this.roots);
      const parent = this.roots && stage !== 'far' ? this.roots.detail : this.group;
      const batch = new Batch(parent, geometry, mat, this.dry, stage === 'near' && this.gfx.shadows >= 2048);
      this.batches.push(batch);
      return batch;
    };
    for (let i = 0; i < species.length; i++) {
      const limit = i === BUSH ? (this.low ? 280 : 650) : Math.min(this.gfx.viewDistance * .84, this.low ? 2450 : 5900);
      this.near.push(make('near', i, models.get('form' + i + '_0')!, limit));
      this.middle.push(make('middle', i, models.get('form' + i + '_1')!, limit));
      if (this.roots) {
        if (i < BUSH && byKind[i].length) this.stands.set(i, make('stand', i, islandTree(i === 0), limit));
        for (const plants of this.roots.partition(byKind[i])) {
          const far = make('far', i, new THREE.PlaneGeometry(), limit);
          far.set(plants);
          this.roots.attach(far.mesh!, plants, limit);
        }
      } else {
        make('far', i, new THREE.PlaneGeometry(), limit).set(byKind[i]);
      }
    }
    if (this.roots) islandRoots.set(this.w, this.roots);
    this.grass = make('grass', GRASS, models.get('grass')!, this.low ? 26 : 54);
  }

  private tufts(cam: THREE.Vector3) {
    const out: Plant[] = [];
    const radius = (this.low ? 26 : 54) + REFRESH;
    const w = this.w;
    if (cam.y - w.heightAt(cam.x, cam.z) > radius * 2) return out;
    for (let a = Math.floor((cam.x - radius) / 16); a <= Math.floor((cam.x + radius) / 16); a++) {
      for (let b = Math.floor((cam.z - radius) / 16); b <= Math.floor((cam.z + radius) / 16); b++) {
        const rng = new RNG(w.def.seed ^ Math.imul(a, 73856093) ^ Math.imul(b, 19349663));
        const n = this.low ? 5 : 17;
        for (let j = 0; j < n; j++) {
          const x = a * 16 + rng.next() * 16, z = b * 16 + rng.next() * 16;
          const size = rng.range(.33, .89), yaw = rng.next() * 6.283, tint = rng.next();
          if (sq(x - cam.x) + sq(z - cam.z) > sq(radius)) continue;
          const surface = w.surfAt(x, z);
          if (surface !== Surf.Grass && surface !== Surf.Forest && !(surface === Surf.Dirt && tint < .55) &&
              !(this.dry && surface === Surf.Sand && tint < .19)) continue;
          const y = w.heightAt(x, z);
          if (y < 1 || w.normalAt(x, z)[1] < .87 || !this.mask.clear(x, z, .6)) continue;
          out.push({ x, y: y - .04, z, size, yaw, kind: GRASS, tint });
        }
      }
    }
    return out;
  }

  update(cam: THREE.Vector3) {
    if (!this.grass || this.stopped || this.last.distanceToSquared(cam) < sq(REFRESH)) return;
    this.last.copy(cam);
    this.roots?.cull(cam, REFRESH);
    const near: Plant[][] = species.map(() => []), middle: Plant[][] = species.map(() => []);
    const contact: Plant[] = [];
    const shadeEnd = (this.roots ? 342 : 125) + REFRESH;
    const stand: Plant[][] = this.roots ? species.map(() => []) : [];
    const range = (this.roots ? ISLAND_CARD_END : this.bands[0].w) + REFRESH;
    for (let a = Math.floor((cam.x - range) / CELL); a <= Math.floor((cam.x + range) / CELL); a++) {
      for (let b = Math.floor((cam.z - range) / CELL); b <= Math.floor((cam.z + range) / CELL); b++) {
        const list = this.cells.get(key(a, b));
        if (!list) continue;
        for (const p of list) {
          const d = sq(p.x - cam.x) + sq(p.y - cam.y) + sq(p.z - cam.z);
          if (this.shade && d < sq(shadeEnd)) contact.push(p);
          const band = this.bands[p.kind];
          if (d < sq(band.y + REFRESH)) near[p.kind].push(p);
          if ((band.x <= REFRESH || d > sq(band.x - REFRESH)) && d < sq(band.w + REFRESH)) middle[p.kind].push(p);
          if (this.roots && p.kind < BUSH && d > sq(band.z - REFRESH) &&
              d < sq(ISLAND_CARD_END + REFRESH)) stand[p.kind].push(p);
        }
      }
    }
    for (let i = 0; i < species.length; i++) {
      this.near[i].set(near[i]);
      this.middle[i].set(middle[i]);
    }
    for (const [kind, batch] of this.stands) batch.set(stand[kind]);
    this.shade?.update(contact);
    this.grass.set(this.tufts(cam));
  }

  dispose() {
    if (this.stopped) return;
    this.stopped = true;
    this.group.removeFromParent();
    this.cells.clear();
    if (this.roots && islandRoots.get(this.w) === this.roots) islandRoots.delete(this.w);
    this.roots?.dispose();
    this.roots = undefined;
    this.stands.clear();
    this.shade?.dispose();
    this.shade = undefined;
    for (const batch of this.batches) batch.dispose();
    for (const map of this.textures) map.dispose();
    this.batches.length = this.near.length = this.middle.length = this.textures.length = 0;
    this.grass = undefined;
  }
}

