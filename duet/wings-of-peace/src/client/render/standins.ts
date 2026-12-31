// Static stand-ins for distant vehicles: a set of parts baked into one mesh per material, so a tank's running gear
// or a far ship's secondary mounts cost a handful of draw calls instead of dozens.
import * as THREE from 'three';
import { middleOf, joinMarine } from './marinePack';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const attrKey = (g: THREE.BufferGeometry) => Object.entries(g.attributes).map(([k, a]) => `${k}${a.itemSize}${a.normalized ? 'n' : ''}${(a.array as ArrayLike<number>).constructor.name}`).sort().join(',');

/**
 * One static mesh per material holding every mesh under `nodes` as they stand now, placed in `ref`'s space.
 * Hidden parts (and everything under them) are left out.
 */
const midPaint = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.68, metalness:.24});
export function flatten(nodes: THREE.Object3D[], ref: THREE.Object3D, castShadow = true, batchPaint = false): THREE.Group {
  ref.updateWorldMatrix(true, true);
  const inv = ref.matrixWorld.clone().invert(), rel = new THREE.Matrix4();
  const per = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
  for (const n of nodes) n.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material) || !m.visible) return;
    rel.multiplyMatrices(inv, m.matrixWorld);
    const input=batchPaint?middleOf(m.geometry):m.geometry;
    if(!input)return;
    const g=input.index&&!batchPaint?input.toNonIndexed():input.clone();
    g.applyMatrix4(rel);
    if (rel.determinant() < 0) {
      if(g.index){
        const ix=g.index.array;
        for(let i=0;i<ix.length;i+=3){const j=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=j;}
      }else for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) {
        const s = a.itemSize, arr = a.array;
        for (let v = 0; v + 2 < a.count; v += 3) for (let j = 0; j < s; j++) { const t = arr[(v + 1) * s + j]; arr[(v + 1) * s + j] = arr[(v + 2) * s + j]; arr[(v + 2) * s + j] = t; }
      }
    }
    // Distant paint is batched by vertex tint. Preserve textured decks, custom
    // skins, glass, emission and materials with non-default visibility rules.
    let material=m.material as THREE.Material;
    if(batchPaint && material.userData.shipTint)material=midPaint;
    if (batchPaint && material instanceof THREE.MeshStandardMaterial &&
        !material.map && !material.transparent && !material.vertexColors &&
        material.side===THREE.FrontSide && !material.userData.skinSlot &&
        !material.emissive.getHex() && !material.alphaMap && !material.normalMap) {
      const count=g.attributes.position.count, rgb=new Float32Array(count*3);
      for(let i=0;i<count;i++)material.color.toArray(rgb,i*3);
      g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
      if (!g.attributes.uv) g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(count*2),2));
      material=midPaint;
    }
    const k = material.uuid + (g.index?'|i|':'|') + attrKey(g);
    let e = per.get(k); if (!e) per.set(k, (e = { mat: material, geos: [] }));
    e.geos.push(g);
  });
  const out = new THREE.Group();
  for (const { mat, geos } of per.values()) {
    const merged = batchPaint?joinMarine(geos):mergeGeometries(geos, false);
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = castShadow && !mat.transparent; mesh.receiveShadow = true;
    out.add(mesh);
  }
  return out;
}
