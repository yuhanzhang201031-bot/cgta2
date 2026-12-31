import * as THREE from 'three';
import { RNG } from '../../shared/noise';
import { Surf, type World } from '../../shared/world';
import { nearLot, Reserve } from '../street/grid';

/** Scenic volcanic outcrops along the existing fictional southeast cape track.
 * Entirely visual, embedded in the land surface, never added to World. */
export const LAVA_SHELVES = 'Pacific | southeast basalt shelves';
const edge = [2000, -2450, 2600, -2100] as const;
const width = Math.hypot(edge[2] - edge[0], edge[3] - edge[1]);
const dx = (edge[2] - edge[0]) / width, dz = (edge[3] - edge[1]) / width;

export function dressPacificLavaShelves(w: World, low = false) {
  const group = new THREE.Group();
  group.name = LAVA_SHELVES;
  if (low || w.def.id !== 'pacific' || !w.roads.some(r => r.kind === 'dirt'
    && r.pts.some(([x, z]) => x === edge[0] && z === edge[1])
    && r.pts[r.pts.length - 1]?.[0] === edge[2] && r.pts[r.pts.length - 1]?.[1] === edge[3])) return group;

  const road = new Reserve(w);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .89, flatShading: true });
  // Small mineral flecks and weathered larger patches, fixed to the stone.
  mat.customProgramCacheKey = () => 'pacific-basalt-grain';
  mat.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 basaltPos;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nbasaltPos=position;');
    shader.fragmentShader = `varying vec3 basaltPos;
float basaltHash(vec3 p) { p=fract(p*.3183099+vec3(.11,.31,.71)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float basaltValue(vec3 p) {
 vec3 a=floor(p),u=fract(p); u=u*u*(3.-2.*u);
 return mix(mix(mix(basaltHash(a),basaltHash(a+vec3(1,0,0)),u.x),mix(basaltHash(a+vec3(0,1,0)),basaltHash(a+vec3(1,1,0)),u.x),u.y),
 mix(mix(basaltHash(a+vec3(0,0,1)),basaltHash(a+vec3(1,0,1)),u.x),mix(basaltHash(a+vec3(0,1,1)),basaltHash(a+vec3(1,1,1)),u.x),u.y),u.z);
}
` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float grain = basaltValue(basaltPos * 24.);
    float weather = basaltValue(basaltPos * vec3(.9, 2.4, .9));
    float specks = (smoothstep(.62,.9,grain)-.1) * (1.-smoothstep(.02,.16,length(fwidth(basaltPos))));
    diffuseColor.rgb *= .77 + .33*weather + .22*specks;
`);
  };
  const rng = new RNG(w.def.seed + 63157);
  const palette = [0x4d4a47, 0x585651, 0x6e5e50, 0x655e51, 0x50494a, 0x666663, 0x534c42];
  const allowed = (x: number, z: number) => {
    const surface = w.surfAt(x, z), h = w.heightAt(x, z);
    return h >= 8 && h <= 69 && (surface === Surf.Grass || surface === Surf.Forest || surface === Surf.Sand)
      && !road.paved(x, z, 10) && !w.pierAt(x, z, 14)
      && !w.buildings.some(b => nearLot(b, x, z, 6));
  };

  for (const [i, f] of [.472, .522, .572, .628, .689, .755, .812].entries()) {
    const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
    const spots: { x: number; z: number; a: number; b: number }[] = [];
    function plate(x: number, z: number, a: number, b: number, h: number, angle: number, chip = false) {
      if (!allowed(x, z)) return;
      const n = chip ? 5 : rng.int(8, 11), cc = Math.cos(angle), ss = Math.sin(angle);
      const rim = Array.from({ length: n }, (_, j) => {
        const t = 2 * Math.PI * (j + rng.range(-.28, .28)) / n;
        return [a * Math.cos(t) * rng.range(.67, 1.12), b * Math.sin(t) * rng.range(.74, 1.15)];
      });
      const contour = (u: number, v: number) => [x + u * cc - v * ss, z + u * ss + v * cc] as const;
      if (rim.some(([u, v]) => !allowed(...contour(u, v)))) return;

      const off = vertices.length / 3, phase = rng.int(0, palette.length - 1);
      // Recessed lower edge, oxidised horizontal seam, shoulder, and beveled crown.
      const rings = chip ? [[.95, -.22], [.99, .48], [.63, .92]] : [[.92, -.16], [1, .23], [.98, .34], [.85, .83], [.68, .98]];
      for (let r = 0; r < rings.length; r++) for (const [u,v] of rim) {
        const scale = rings[r][0];
        if (!allowed(...contour(u * scale + r * a * .019, v * scale - r * b * .018))) return;
      }
      for (let r = 0; r < rings.length; r++) for (let j = 0; j < n; j++) {
        const [u, v] = rim[j], [scale, rise] = rings[r];
        const [X, Z] = contour(u * scale + r * a * .019, v * scale - r * b * .018);
        const y = w.heightAt(X, Z) + h * (rise + rng.range(-.07, .07));
        vertices.push(X, y, Z);
        const tint = new THREE.Color(!chip && r === 2 ? 0x876d55 : palette[(phase + (j % 4 === 2 ? 1 : 0)) % palette.length]);
        tint.multiplyScalar((r === 0 ? .65 : r === 1 ? .80 : r === 2 && !chip ? .92 : 1.10) * rng.range(.90, 1.10));
        colors.push(tint.r, tint.g, tint.b);
      }
      const top = vertices.length / 3;
      const [X, Z] = contour(a * .07, b * -.05);
      vertices.push(X, w.heightAt(X, Z) + h * 1.015, Z);
      const tint = new THREE.Color(palette[phase]).multiplyScalar(1.13);
      colors.push(tint.r, tint.g, tint.b);
      for (let r = 1; r < rings.length; r++) for (let j = 0; j < n; j++) {
        const next = (j + 1) % n, row = off + (r - 1) * n;
        indices.push(row + j, row + n + j, row + next, row + next, row + n + j, row + n + next);
      }
      for (let j = 0; j < n; j++) indices.push(top, off + (rings.length - 1) * n + (j + 1) % n, off + (rings.length - 1) * n + j);
      if (!chip) spots.push({ x, z, a, b });
    }
    const origin = (along: number, out: number) => [edge[0] + (f * width + along) * dx + out * dz, edge[1] + (f * width + along) * dz - out * dx] as const;
    for (let layer = 0; layer < 3; layer++) {
      const off = 26 + i * 1.6 + 7 * layer + rng.range(-2.6, 2.6);
      for (let j = 0; j < 4; j++) {
        const [x, z] = origin((j - 1.5) * 8.9 + layer * 2.8 + rng.range(-3.2, 3.2), off + rng.range(-2.5, 2.5));
        plate(x, z, rng.range(2.45, 4.50), rng.range(1.20, 2.6), rng.range(.28, 1.00), Math.atan2(dz, dx) + rng.range(-.48, .42));
      }
    }
    for (const p of spots.slice()) for (let j = 0; j < 4; j++) {
      const t = rng.range(0, Math.PI * 2), a = rng.range(.43, 1.2), d = rng.range(1.06, 1.34);
      plate(p.x + p.a * Math.cos(t) * d, p.z + p.b * Math.sin(t) * d, a, a * rng.range(.55, .91), a * rng.range(.21, .49), t, true);
    }
    if (indices.length === 0) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat);
    mesh.name = `Cape basalt shelf ${i + 1}`;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.userData.pacificLavaShelf = true;
    mesh.userData.shelves = spots.length;
    group.add(mesh);
  }
  if (!group.children.length) mat.dispose();
  return group;
}
