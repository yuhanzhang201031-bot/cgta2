import * as THREE from 'three';
import { CELL, GRID, HALF, type World } from '../../shared/world';
import type { Terrain } from './terrain';

// Keep the real stem and forks out to the billboard transition. Each bough
// carries a folded cluster cut from the matching D7 overhead render.
// These clusters have a fixed orientation in the tree, even when seen from above.
export function islandTree(oak: boolean) {
  const positions: number[] = [], normals: number[] = [], colors: number[] = [];
  const uvs: number[] = [], indices: number[] = [];
  const V = THREE.Vector3;
  const up = new V(0, 1, 0);
  // D7 crowns: overhead oak in tile 10, ash in tile 12. Crop the transparent
  // padding around each crown. Negative u marks untextured wood and stores
  // the trunk radius for the low-resolution silhouette correction.
  const u0 = (oak ? 2 + 125 / 256 : 132 / 256) / 4;
  const v0 = (oak ? 2 - 121 / 256 : 1 - 137 / 256) / 4;
  const vertex = (p: THREE.Vector3, n: THREE.Vector3, tint: number, u = -1, v = 0) => {
    positions.push(p.x, p.y, p.z);
    normals.push(n.x, n.y, n.z);
    if (u < 0) colors.push(.063 * tint, .036 * tint, .021 * tint);
    else colors.push(tint, tint, tint);
    uvs.push(u, v);
    return uvs.length / 2 - 1;
  };

  function limb(base: THREE.Vector3, end: THREE.Vector3, radius: number, tip: number, trunk = false) {
    const axis = end.clone().sub(base).normalize();
    const right = new V().crossVectors(axis, new V(1, 0, 0)).normalize();
    const front = new V().crossVectors(axis, right);
    const first = positions.length / 3;
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3;
      const n = right.clone().multiplyScalar(Math.cos(a)).addScaledVector(front, Math.sin(a));
      vertex(base.clone().addScaledVector(n, radius), n, .82, trunk ? -radius : -1);
      vertex(end.clone().addScaledVector(n, tip), n, 1.16, trunk ? -tip : -1);
      const b = first + 2 * i, next = first + 2 * ((i + 1) % 3);
      indices.push(b, next, b + 1, b + 1, next, next + 1);
    }
  }

  limb(new V(), new V(.016, .82, -.012), oak ? .024 : .027, .006, true);
  for (let i = 0; i < 8; i++) {
    const t = i / 7, angle = 2.4 * i + (oak ? .72 : 0);
    const out = new V(Math.cos(angle), 0, Math.sin(angle));
    const across = new V(-out.z, 0, out.x);
    const offset = (oak ? .20 : .172) * Math.sqrt(1 - t);
    const p = out.clone().multiplyScalar(offset);
    p.y = (oak ? .47 : .51) * (1 - t) + .84 * t;
    if (i < 7) limb(new V(.01, p.y - .19, -.006), p, .009, .002);
    const light = (oak ? .82 : .87) + .31 * t;
    const width = (oak ? .222 : .207) * (.97 + .1 * Math.sin(3.1 * angle) - .08 * t);
    // Two non-coplanar sprays per fork, tipped by different amounts. The
    // cutout silhouette comes from the atlas, with no solid conical cap.
    const axis = out.clone().multiplyScalar(.45).addScaledVector(up, 1).normalize();
    const cross = new V().crossVectors(axis, across);
    for (const side of [-1, 1]) {
      const uAxis = across.clone().multiplyScalar(.71).addScaledVector(axis, side * .70);
      const vAxis = cross.clone().multiplyScalar(.76).addScaledVector(axis, .65);
      const first = positions.length / 3;
      for (const [x, z] of [[-1,-1], [1,-1], [1,1], [-1,1]]) {
        const edge = p.clone().addScaledVector(uAxis, x * width).addScaledVector(vAxis, z * width);
        const n = up.clone().addScaledVector(out, .36).addScaledVector(across, .46 * x).normalize();
        vertex(edge, n, light * (1 + .09 * (x * side + z)), u0 + x * .056, v0 + z * .056);
      }
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  const tree = new THREE.BufferGeometry();
  tree.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  tree.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  tree.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  tree.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  tree.setIndex(indices);
  return tree;
}

// World is only an identity key. Terrain and Forest have separate lifetimes.
export const islandRoots = new WeakMap<World, IslandRoots>();
type Root = { x: number; y: number; z: number };
type Anchor = { mesh: THREE.InstancedMesh; index: number; root: Root; offset: number };

export class IslandRoots {
  private chunks = new Map<number, { level: number; anchors: Anchor[] }>();

  readonly detail = new THREE.Group();
  readonly mirror = { value: false };
  private current?: Terrain;
  private native = new Map<THREE.InstancedMesh, { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[] }>();
  private canopy = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide, alphaTest: .15 });
  private ready = false;
  private zoom = { value: 0 };
  private cards: { mesh: THREE.InstancedMesh; limit: number }[] = [];
  private span: number;
  private across: number;
  constructor(private world: World, chunkCells: number) {
    this.span = CELL * chunkCells;
    this.across = GRID / chunkCells;
    // Source: two orthographic views of M18 grove.ts close geometry.
    // Keep the original reduced meshes until the texture can be used.
    const map = new THREE.TextureLoader().load(new URL('./forest-island.webp', import.meta.url).href, () => {
      this.ready = true;
      for (const mesh of this.native.keys()) this.useCanopy(mesh);
    });
    map.colorSpace = THREE.SRGBColorSpace;
    this.canopy.map = map;
    this.canopy.onBeforeCompile = shader => {
      shader.vertexShader = 'varying float topMix;\n' + shader.vertexShader
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = vec3(0., 1., 0.);')
        .replace('#include <project_vertex>', `
          vec3 root = instanceMatrix[3].xyz;
          vec3 centre = root + vec3(0., 5. * instanceMatrix[1].y, 0.);
          vec3 eye = normalize(cameraPosition - centre);
          vec3 right = normalize(vec3(eye.z + .00001, 0., -eye.x));
          topMix = smoothstep(.38, .83, abs(eye.y));
          vec3 up = normalize(mix(vec3(0., 1., 0.), cross(eye, right), topMix));
          vec3 point = centre + right * position.x * length(instanceMatrix[0].xyz)
                             + up * (position.y - 5.) * instanceMatrix[1].y;
          vec4 mvPosition = viewMatrix * vec4(point, 1.);
          gl_Position = projectionMatrix * mvPosition;
        `);
      shader.fragmentShader = 'varying float topMix;\n' + shader.fragmentShader
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
        .replace('#include <map_fragment>', `
          vec4 side = texture2D(map, vMapUv);
          vec4 top = texture2D(map, vMapUv - vec2(0., .5));
          diffuseColor *= mix(side, top, topMix);
        `);
    };
    this.fade(this.canopy, true);
  }

  // Sorting is throttled in Environment3D. Stage both native representations
  // over a wider range than the actual fade, keeping the same root and tint.
  prepareFade(zoom: number) {
    this.zoom.value = this.ready ? Math.max(1, zoom) : 0;
    return this.zoom.value;
  }

  fade(material: THREE.Material, card = false) {
    const compile = material.onBeforeCompile;
    material.customProgramCacheKey = () => card ? 'pacific-grove-atlas' : 'pacific-grove-tree';
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer);
      shader.uniforms.groveZoom = this.zoom;
      shader.vertexShader = 'uniform float groveZoom; varying float groveFade;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          float rangeToTree = distance(cameraPosition, instanceMatrix[3].xyz);
          groveFade = smoothstep(340., 404., rangeToTree / max(1., groveZoom));
        `);
      shader.fragmentShader = 'uniform float groveZoom; varying float groveFade;\n' +
        shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
          #include <clipping_planes_fragment>
          float pixel = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
          if (groveZoom > 0. && pixel ${card ? '>=' : '<'} groveFade) discard;
        `);
    };
  }

  register(mesh: THREE.InstancedMesh) {
    this.native.set(mesh, { geometry: mesh.geometry, material: mesh.material });
    if (this.ready) this.useCanopy(mesh);
  }

  private useCanopy(mesh: THREE.InstancedMesh) {
    const col = ['grove/palm/far', 'grove/broadleaf/far', 'grove/bamboo/far'].indexOf(mesh.geometry.name);
    if (col < 0) return;
    const card = new THREE.PlaneGeometry(14, 14).translate(0, 5, 0);
    const uv = card.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (col + uv.getX(i)) * .25, (1 + uv.getY(i)) * .5);
    mesh.geometry.dispose();
    mesh.geometry = card;
    // The original per-tile bound encloses every possible subset. Include
    // the camera-facing corners and a margin for the coarser ground grid.
    if (mesh.boundingSphere) mesh.boundingSphere.radius += 32;
    mesh.material = this.canopy;
  }

  ground(mesh: THREE.InstancedMesh) {
    if (!this.current || !mesh.count) return;
    const a = mesh.instanceMatrix.array;
    for (let i = 12; i < mesh.count * 16; i += 16) {
      a[i + 1] = this.current.renderedHeightAt(a[i], a[i + 2]) - .16;
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const [mesh, original] of this.native) {
      if (mesh.material !== this.canopy) continue;
      mesh.geometry.dispose();
      mesh.geometry = original.geometry;
      mesh.material = original.material;
    }
    this.zoom.value = 0;
    this.native.clear();
    this.canopy.map?.dispose();
    this.canopy.dispose();
    this.cards.length = 0;
    this.chunks.clear();
    this.current = undefined;
    this.detail.clear();
    this.detail.removeFromParent();
  }

  private tile(x: number) {
    return Math.floor((x + HALF) / this.span);
  }

  // Four-by-four blocks balance frustum culling and draw-call overhead.
  partition<P extends Root>(plants: P[]) {
    const groups = new Map<number, P[]>();
    for (const p of plants) {
      const id = Math.floor(this.tile(p.x) / 4) + Math.floor(this.tile(p.z) / 4) * this.across;
      let group = groups.get(id);
      if (!group) groups.set(id, group = []);
      group.push(p);
    }
    return groups.values();
  }

  attach(mesh: THREE.InstancedMesh, plants: Root[], limit: number) {
    this.cards.push({ mesh, limit });
    mesh.frustumCulled = true;
    // Account for the vertex shader's camera-facing quad and its pivot.
    mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .5, 0), 1.21);
    for (let index = 0; index < plants.length; index++) {
      const root = plants[index];
      const id = this.tile(root.x) + this.tile(root.z) * this.across;
      let chunk = this.chunks.get(id);
      if (!chunk) this.chunks.set(id, chunk = { level: -1, anchors: [] });
      const offset = root.y - this.world.heightAt(root.x, root.z);
      chunk.anchors.push({ mesh, index, root, offset });
    }
  }

  cull(cam: THREE.Vector3, margin: number) {
    for (const { mesh, limit } of this.cards) {
      if (!mesh.boundingSphere) mesh.computeBoundingSphere();
      mesh.visible = mesh.boundingSphere!.distanceToPoint(cam) < limit + margin;
    }
  }

  update(terrain: Terrain) {
    this.current = terrain;
    let shifted = false;
    for (const [id, group] of this.chunks) {
      const level = terrain.chunks[id].level;
      if (level === group.level) continue;
      shifted = true;
      group.level = level;
      const changed = new Set<THREE.InstancedMesh>();
      for (const { mesh, index, root, offset } of group.anchors) {
        const y = terrain.renderedHeightAt(root.x, root.z) + offset;
        mesh.instanceMatrix.array[index * 16 + 13] = y;
        changed.add(mesh);
      }
      for (const mesh of changed) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.boundingSphere = null;
      }
    }
    if (shifted) for (const mesh of this.native.keys()) this.ground(mesh);
  }
}
