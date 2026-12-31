// Decorative outcrops for the four original maps. World.rocks and its visible
// obstacle meshes remain owned by Environment3D. All positions are render-only.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CELL, GRID, HALF, Surf } from '../../shared/world';
import { Noise2D, RNG, smoothstep } from '../../shared/noise';
import type { Terrain } from './terrain';

interface Stone {
  x: number;
  z: number;
  radius: number;
  kind: number;
  matrix: THREE.Matrix4;
  tint: THREE.Color;
  level: number;
}

interface Batch {
  mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  balance: THREE.Color;
}

const up = new THREE.Vector3(0, 1, 0);
const supported = new Set(['pacific', 'desert', 'alpine', 'metro']);

// The same centre and seed are used at every detail level. Low only omits
// secondary debris, so changing the preset never moves the main outcrops.
function scatter(terrain: Terrain, low: boolean) {
  const { w, colors, corridor } = terrain;
  const { id, seed, palette } = w.def;
  const desert = id === 'desert';
  const strata = new Noise2D(seed + 831);
  const rock = new THREE.Color(palette.rock);
  const normal = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const spin = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const position = new THREE.Vector3();
  const stones: Stone[] = [];
  const clear = (x: number, z: number, radius: number) => {
    if (Math.max(Math.abs(x), Math.abs(z)) > HALF - 66) return false;
    const ix = Math.floor((x + HALF) / CELL);
    const iz = Math.floor((z + HALF) / CELL);
    const margin = Math.ceil(radius / CELL);
    if (corridor.has(ix - margin, iz - margin, margin * 2 + 1)) return false;
    const surface = w.surfAt(x, z);
    if (surface === Surf.Urban || surface === Surf.Road || surface === Surf.Runway) return false;
    for (const a of w.airfields) {
      const dx = x - a.x, dz = z - a.z;
      const c = Math.cos(a.heading), s = Math.sin(a.heading);
      if (Math.abs(dx * c - dz * s) < 390 && Math.abs(dx * s + dz * c) < a.length / 2 + 210) return false;
    }
    for (const pier of w.piers) {
      if (Math.hypot(x - pier.x, z - pier.z) < Math.hypot(pier.w, pier.d) / 2 + radius + 12) return false;
    }
    for (const t of w.tunnels) {
      if (Math.min(Math.hypot(x - t.x1, z - t.z1), Math.hypot(x - t.x2, z - t.z2)) < t.width + radius + 24) return false;
    }
    return w.buildingTopNear(x, z, radius + 6) === -Infinity;
  };

  function place(x: number, z: number, radius: number, kind: number, yaw: number, random: RNG) {
    if (!clear(x, z, radius)) return false;
    const y = w.heightAt(x, z);
    if (y < -.14 * radius) return false;
    const [nx, ny, nz] = w.normalAt(x, z);
    normal.set(nx, ny, nz);
    rotation.setFromUnitVectors(up, normal).multiply(spin.setFromAxisAngle(up, yaw));
    // The source scans are centred on their bounding boxes and half their
    // longest axis is one. Bury the open scan skirt and the boulder bases.
    const relief = kind === 1 ? random.range(.56, .94) : random.range(.72, 1.16);
    size.set(radius * random.range(.84, 1.13), radius * relief, radius * random.range(.82, 1.12));
    position.set(x, -size.y * (kind === 1 ? .075 : .035), z);
    const ix = Math.round((x + HALF) / CELL), iz = Math.round((z + HALF) / CELL);
    const tint = new THREE.Color().fromArray(colors, 3 * (iz * (GRID + 1) + ix));
    // Retain some of the adjacent sand, vegetation or snow colour. Wet
    // stone is darker. The shader receives the same sun and fog as terrain.
    tint.lerp(rock, desert ? .63 : .84);
    tint.multiplyScalar(random.range(.72, 1.04) * (.63 + .37 * smoothstep(0, 4, y)));
    const matrix = new THREE.Matrix4().compose(position, rotation, size);
    stones.push({ x, z, radius, kind, matrix, tint, level: -1 });
    return true;
  }

  const step = 43;
  const limit = HALF - 94;
  for (let z0 = -limit; z0 < limit; z0 += step) {
    for (let x0 = -limit; x0 < limit; x0 += step) {
      const r = new RNG(seed ^ Math.imul(x0, 73856093) ^ Math.imul(z0, 19349663));
      const x = x0 + r.range(-20, 20), z = z0 + r.range(-20, 20);
      const y = w.heightAt(x, z);
      if (y < -.5) continue;
      const [nx, ny, nz] = w.normalAt(x, z);
      const grade = Math.hypot(nx, nz) / ny;
      const shore = y < 8 && Math.min(w.heightAt(x - 84, z), w.heightAt(x + 84, z),
        w.heightAt(x, z - 84), w.heightAt(x, z + 84)) <= 0;
      const slope = smoothstep(desert ? .16 : .24, desert ? .53 : .94, grade);
      const toe = desert && grade > .045 && grade < .65 &&
        Math.max(w.heightAt(x + 58, z), w.heightAt(x - 58, z),
          w.heightAt(x, z + 58), w.heightAt(x, z - 58)) - y > 22;
      if (!shore && !toe && slope === 0) continue;
      const seam = strata.noise((x + .38 * z) / 218, z / 146 + y / 72);
      const density = Math.max(shore ? .53 : 0, toe ? .56 : 0, slope * .45);
      if (!r.chance(density * smoothstep(-.48, .36, seam))) continue;

      const downhill = Math.atan2(nx, nz);
      const ledge = grade > .38 && r.chance(.68);
      const radius = ledge ? r.range(6, 15) : shore ? r.range(1.3, 5.4) : r.range(1.8, 5.3);
      const yaw = ledge ? downhill + r.range(-.29, .29) : r.range(0, Math.PI * 2);
      if (!place(x, z, radius, ledge ? 1 : 0, yaw, r)) continue;

      // Broken slabs collect below the seam, with a finer fan of chips in
      // the foreground. Use a separate sequence so omissions are stable.
      const debris = new RNG(r.int(1, 0x7fffffff));
      if (ledge && r.chance(.52)) {
        // A second, partly buried seam follows the contour. Break the
        // repeated outline of the exposed scan without a mirrored mesh.
        const along = radius * r.range(.9, 1.37) * (r.chance(.5) ? 1 : -1);
        const sx = x + Math.cos(yaw) * along, sz = z - Math.sin(yaw) * along;
        if (w.normalAt(sx, sz)[1] < .94) {
          place(sx, sz, radius * r.range(.48, .82), 1, yaw + r.range(-.3, .3), r);
        }
      }
      const count = low ? 2 : r.int(10, 16);
      for (let i = 0; i < count; i++) {
        const angle = downhill + debris.range(-1.66, 1.66);
        const offset = radius * debris.range(.52, 1.55);
        const scale = i < 2 ? debris.range(.22, .42) : debris.range(.025, .135);
        const kind = i === 0 ? 3 : debris.pick([0, 2, 3, 3]);
        place(x + Math.sin(angle) * offset, z + Math.cos(angle) * offset,
          radius * scale, kind, angle + debris.range(-1.5, 1.5), debris);
      }
    }
  }
  return stones;
}

// Project an ellipse onto the existing full-detail terrain triangles. A
// planar disk or a triangle fan can cut through the ground at a ridge.
class Contacts {
  private readonly capacity = 1024;
  private readonly positions = new THREE.BufferAttribute(new Float32Array(this.capacity * 12), 3);
  private readonly coordinates = new THREE.BufferAttribute(new Float32Array(this.capacity * 12), 3);
  private cells = 0;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor() {
    const geometry = new THREE.BufferGeometry();
    const indices: number[] = [];
    geometry.setAttribute('position', this.positions.setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('contact', this.coordinates.setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < this.capacity * 4; i += 4) {
      indices.push(i, i + 3, i + 1, i, i + 2, i + 3);
    }
    geometry.setIndex(indices);
    geometry.setDrawRange(0, 0);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      vertexShader: `
        attribute vec3 contact;
        varying vec3 vContact;
        void main() {
          vContact = contact;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec3 vContact;
        void main() {
          float fade = 1. - smoothstep(.15, 1., length(vContact.xy));
          gl_FragColor = vec4(0., 0., 0., vContact.z * fade);
        }`,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'Rock contacts';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
  }

  draw(terrain: Terrain, stone: Stone, distance: number) {
    // All nearby chunks are at step 1 within 450 m even on low. The
    // placement mask already excludes road, tunnel and relief inserts.
    const reach = Math.min(155, stone.radius * 42);
    if (distance >= reach) return;
    const { x, z, kind, matrix } = stone;
    const m = matrix.elements;
    const u = kind >= 2 ? .74 : 1.37, v = kind === 1 ? .83 : 1.36;
    const ax = u * m[0], az = u * m[2], bx = v * m[8], bz = v * m[10];
    const det = ax * bz - az * bx;
    if (Math.abs(det) < .0001) return;
    const rx = Math.hypot(ax, bx), rz = Math.hypot(az, bz);
    const opacity = .58 * (1 - smoothstep(.6 * reach, reach, distance));
    for (let iz = Math.floor((z - rz + HALF) / CELL); iz * CELL < z + rz + HALF; iz++) {
      for (let ix = Math.floor((x - rx + HALF) / CELL); ix * CELL < x + rx + HALF; ix++) {
        if (this.cells === this.capacity) return;
        for (let i = 0; i < 4; i++) {
          const gx = ix + (i & 1), gz = iz + (i >> 1);
          const px = gx * CELL - HALF, pz = gz * CELL - HALF;
          const dx = px - x, dz = pz - z, index = this.cells * 4 + i;
          this.positions.setXYZ(index, px, terrain.w.heights[gz * (GRID + 1) + gx], pz);
          this.coordinates.setXYZ(index, (bz * dx - bx * dz) / det, (ax * dz - az * dx) / det, opacity);
        }
        this.cells++;
      }
    }
  }

  flush() {
    this.mesh.visible = this.cells > 0;
    this.mesh.geometry.setDrawRange(0, this.cells * 6);
    for (const buffer of [this.positions, this.coordinates]) {
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, this.cells * 12);
      buffer.needsUpdate = this.cells > 0;
    }
    this.cells = 0;
  }
}

export class RockLayer {
  readonly group = new THREE.Group();
  private readonly batches = new Map<number, Batch>();
  private readonly patches = new Map<number, Stone[]>();
  private readonly low: boolean;
  private readonly scratch = new THREE.Matrix4();
  private readonly color = new THREE.Color();
  private readonly sphere = new THREE.Sphere();
  private readonly fadeScale = new THREE.Vector3();
  private disposed = false;
  private contacts?: Contacts;

  constructor(private readonly terrain: Terrain) {
    this.low = terrain.gfx.effects === 'low';
    if (!supported.has(terrain.w.def.id) || terrain.w.def.tiles) return;
    this.group.name = 'Scanned rock and talus';
    terrain.group.add(this.group);
    const url = this.low
      ? new URL('./rocks/stone-low.glb', import.meta.url).href
      : new URL('./rocks/stone.glb', import.meta.url).href;
    new GLTFLoader().load(url, ({ scene }) => {
      // Dispose even if the player left while the embedded WebPs decoded.
      if (this.disposed) {
        this.release(scene);
        return;
      }
      for (const object of scene.children) {
        if (!(object instanceof THREE.Mesh)) continue;
        const { kind, level, average } = object.userData;
        const material = object.material as THREE.MeshStandardMaterial;
        const balance = level === 2 ? new THREE.Color().setScalar(1 / .66)
          : new THREE.Color(1 / average[0], 1 / average[1], 1 / average[2]);
        if (material.map) {
          material.map.anisotropy = this.low ? 1 : 4;
          // Neutralise the orange cast of the scan in linear space. Keep
          // mineral colour variation and compress bright quartz flecks.
          material.color.copy(balance);
          balance.setScalar(1);
          material.onBeforeCompile = shader => {
            shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
              #include <map_fragment>
              float value = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(value), .74);
              diffuseColor.rgb = diffuseColor.rgb / (.83 + .28 * diffuseColor.rgb);
            `);
          };
          material.customProgramCacheKey = () => 'stone-scan-linear';
        }
        const capacity = [96, 512, 1536][level];
        const mesh = new THREE.InstancedMesh(object.geometry, material, capacity);
        mesh.name = object.name;
        mesh.frustumCulled = false; // Culled per instance below.
        mesh.castShadow = level === 0 && terrain.gfx.shadows > 0;
        mesh.receiveShadow = level !== 2;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.setColorAt(0, this.color);
        mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
        mesh.count = 0;
        this.batches.set(kind * 3 + level, { mesh, balance });
        this.group.add(mesh);
      }
      this.contacts = new Contacts();
      this.group.add(this.contacts.mesh);
      const across = Math.sqrt(terrain.chunks.length);
      for (const stone of scatter(terrain, this.low)) {
        const column = Math.floor((stone.x + HALF) * across / (2 * HALF));
        const row = Math.floor((stone.z + HALF) * across / (2 * HALF));
        const key = column + row * across;
        let patch = this.patches.get(key);
        if (!patch) this.patches.set(key, patch = []);
        patch.push(stone);
      }
      for (const patch of this.patches.values()) patch.sort((a, b) => b.radius - a.radius);
    }, undefined, error => console.warn('Rock scans unavailable', error));
  }

  update(camera: THREE.Vector3, frustum: THREE.Frustum) {
    if (!this.batches.size) return;
    for (const { mesh } of this.batches.values()) mesh.count = 0;
    const distanceLimit = this.low ? 1250 : 3200;
    const range = this.low ? 128 : 255;
    const span = HALF / Math.sqrt(this.terrain.chunks.length);
    for (const [index, stones] of this.patches) {
      const chunk = this.terrain.chunks[index];
      if (!chunk.mesh.visible) continue;
      const offsetX = Math.max(0, Math.abs(chunk.center.x - camera.x) - span);
      const offsetZ = Math.max(0, Math.abs(chunk.center.z - camera.z) - span);
      const nearest = Math.sqrt(offsetX * offsetX + offsetZ * offsetZ);
      if (nearest > distanceLimit) continue;
      for (const stone of stones) {
        // Patches are sorted by radius so the whole fine tail can be skipped.
        if (stone.radius * range < nearest) break;
        const { x, z, radius, kind, matrix } = stone;
        const dx = x - camera.x, dz = z - camera.z;
        const end = Math.min(distanceLimit, radius * range);
        if (dx * dx + dz * dz > end * end) continue;
        // Match the actual triangulation, including distant, coarser chunks.
        const y = this.terrain.renderedHeightAt(x, z);
        const dy = y - camera.y;
        const distance = Math.sqrt(dx * dx + dz * dz + dy * dy);
        if (distance >= end || y < -radius) continue;
        this.sphere.center.set(x, y, z);
        this.sphere.radius = radius * 1.65;
        if (!frustum.intersectsSphere(this.sphere)) continue;

        // Radius-relative thresholds keep chips cheap. Hysteresis avoids
        // toggling two silhouettes while hovering on a switch distance.
        const ratio = distance / radius;
        const close = !this.low && ratio < (stone.level === 0 ? 25 : 21);
        const mid = ratio < (stone.level === 1 ? 86 : 76);
        const level = close ? 0 : mid ? 1 : 2;
        stone.level = level;
        const batch = this.batches.get(kind * 3 + level)!;
        const { mesh } = batch;
        if (mesh.count === mesh.instanceMatrix.count) continue;
        this.contacts?.draw(this.terrain, stone, distance);
        this.scratch.copy(matrix);
        this.scratch.elements[13] += y;
        // Taper into the surface at the last few pixels of screen coverage.
        const scale = 1 - smoothstep(.77 * end, end, distance);
        if (scale < 1) this.scratch.scale(this.fadeScale.setScalar(scale));
        mesh.setMatrixAt(mesh.count, this.scratch);
        mesh.setColorAt(mesh.count, this.color.copy(stone.tint).multiply(batch.balance));
        mesh.count++;
      }
    }
    this.contacts?.flush();
    for (const { mesh } of this.batches.values()) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      for (const buffer of [mesh.instanceMatrix, mesh.instanceColor!]) {
        buffer.clearUpdateRanges();
        buffer.addUpdateRange(0, mesh.count * buffer.itemSize);
        buffer.needsUpdate = true;
      }
    }
  }

  private release(group: THREE.Object3D) {
    const textures = new Set<THREE.Texture>();
    for (const child of group.children) {
      if (!(child instanceof THREE.Mesh)) continue;
      const material = child.material as THREE.MeshStandardMaterial;
      if (material.map) textures.add(material.map);
      if (material.normalMap) textures.add(material.normalMap);
      if (child instanceof THREE.InstancedMesh) child.dispose();
      child.geometry.dispose();
      material.dispose();
    }
    for (const texture of textures) {
      texture.dispose();
      if (typeof ImageBitmap !== 'undefined' && texture.image instanceof ImageBitmap) texture.image.close();
    }
  }

  dispose() {
    this.disposed = true;
    this.group.removeFromParent();
    this.release(this.group);
    this.group.clear();
    this.contacts = undefined;
    this.batches.clear();
    this.patches.clear();
  }
}

