// Exhaust rings delivered as GLB parts (Dot G2 and G3). The painted ring is built first, as for every jet; when the file
// arrives its outer shell takes the place of the painted one. The painted liner stays inside, so the turning fan, the
// glow and the plume keep working, and the leaves open through the same `petalOpen` shape as the other rings.
import * as THREE from 'three';
import { loadGlb, trackLoad } from './glbJets';

const F15 = { url: new URL('../ext/g2-f15/G2-tails-near.glb', import.meta.url).href, r: .52, skip: /amber|soot/, core: .43 };
const SU27 = { url: new URL('../ext/g3-su27/su27-nozzles-near.glb', import.meta.url).href, r: .56, skip: /lamp|black/, core: .43 };
const SHELLS: Record<string, typeof F15> = { f15: F15, f15a: F15, f15c: F15, f15e: F15, su27: SU27, su27ub: SU27, su33: SU27 };
export const hasNozzleShell = (portrait: string) => Object.hasOwn(SHELLS, portrait);

/** `ring`: the group that holds the painted ring of radius r. Call before the prototype is cloned. */
export function nozzleShell(portrait: string, side: number, ring: THREE.Group, r: number) {
  const s = SHELLS[portrait], slot = ring.children[0] as THREE.Mesh | undefined;
  if (!s || !slot) return;
  trackLoad(`nozzle:${portrait}:${side}`, loadGlb(s.url).then(scene => {
    scene.updateMatrixWorld(true);
    // the file's nose points to -Z and its left is -X; the game's nose is +Z, so left is +X
    const src = scene.getObjectByName(side > 0 ? 'Nozzle_1' : 'Nozzle_2');
    if (!src) throw Error('no nozzle node');
    const pos: number[] = [], nor: number[] = [], col: number[] = [], open: number[] = [];
    const k = r / s.r, into = new THREE.Matrix4().makeRotationY(Math.PI).scale(new THREE.Vector3(k, k, k)).multiply(src.matrixWorld.clone().invert());
    const v = [0, 1, 2].map(() => new THREE.Vector3()), n = new THREE.Vector3(), m = new THREE.Matrix4(), nm = new THREE.Matrix3();
    src.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const mat = o.material as THREE.MeshStandardMaterial;
      if (s.skip.test(mat.name)) return;
      let leaf = false; for (let q: THREE.Object3D | null = o; q && q !== src; q = q.parent) leaf ||= /Petal|Collar/.test(q.name);
      const g = o.geometry as THREE.BufferGeometry, p = g.attributes.position!, nn = g.attributes.normal!, ix = g.index;
      m.multiplyMatrices(into, o.matrixWorld); nm.getNormalMatrix(m);
      for (let i = 0, c = ix ? ix.count : p.count; i < c; i += 3) {
        const at = [0, 1, 2].map(j => ix ? ix.getX(i + j) : i + j);
        v.forEach((q, j) => q.fromBufferAttribute(p, at[j]!).applyMatrix4(m));
        // discs and rings that would cover the fan
        if (!leaf && Math.min(...v.map(q => Math.hypot(q.x, q.y))) < s.core * k) continue;
        v.forEach((q, j) => {
          n.fromBufferAttribute(nn, at[j]!).applyMatrix3(nm).normalize();
          pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); col.push(mat.color.r, mat.color.g, mat.color.b);
          const f = leaf || -q.z > .4 * k ? Math.max(0, -q.z) * .11 / Math.hypot(q.x, q.y) : 0;
          open.push(q.x * f, q.y * f, 0);
        });
      }
    });
    // liner of the painted ring, drawn in to sit inside the shell's narrower lip
    const old = slot.geometry.index ? slot.geometry.toNonIndexed() : slot.geometry, a = old.attributes, mo = old.morphAttributes.position?.[0];
    for (let i = 0; i < a.position!.count; i += 3) {
      let wide = 0; for (let j = 0; j < 3; j++) wide = Math.max(wide, Math.hypot(a.position!.getX(i + j), a.position!.getY(i + j)));
      if (wide > .957 * r) continue;
      for (let j = i; j < i + 3; j++) {
        const q = .86;
        pos.push(a.position!.getX(j) * q, a.position!.getY(j) * q, a.position!.getZ(j) * .97);
        nor.push(a.normal!.getX(j), a.normal!.getY(j), a.normal!.getZ(j)); col.push(a.color!.getX(j), a.color!.getY(j), a.color!.getZ(j));
        open.push(mo ? mo.getX(j) * .5 : 0, mo ? mo.getY(j) * .5 : 0, 0);
      }
    }
    const g = new THREE.BufferGeometry(), f = (x: number[]) => new THREE.BufferAttribute(new Float32Array(x), 3);
    g.setAttribute('position', f(pos)); g.setAttribute('normal', f(nor)); g.setAttribute('color', f(col));
    if (a.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    const d = f(open); d.name = 'petalOpen'; g.morphTargetsRelative = true; g.morphAttributes.position = [d];
    slot.geometry.dispose(); // clones share this geometry; the old shape key must leave the graphics card too
    slot.geometry.copy(g); slot.geometry.computeBoundingBox(); slot.geometry.computeBoundingSphere();
  }));
}
