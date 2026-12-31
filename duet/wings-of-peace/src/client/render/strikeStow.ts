// Carried shape of the cruise missiles from ext/strikemissiles. Their files show the wings spread, as in flight; on a
// pylon two of them side by side would run their wings through each other and the airframe. Here the wings are drawn
// into the body, as they are carried, and the file itself is left as it is.
import * as THREE from 'three';
import { loadGlb, trackLoad } from './glbJets';

/** Half the body width (m) and how far fore and aft of the middle the wings reach. */
const WINGS: Record<string, { half: number; reach: number }> = {
  'yj-62': { half: 0.262, reach: 1 }, 'rgm-109c': { half: 0.258, reach: 1 }, 'storm-shadow': { half: 0.3, reach: 1 },
};
export const foldsWings = (art: string) => Object.hasOwn(WINGS, art);

/** The missile with its wings in, nose to +Z. Empty until its file is in, like the other file models. */
export function foldedStrike(art: string, url: string): THREE.Group {
  const g = new THREE.Group(), w = WINGS[art]!, geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
  geo.setIndex([0, 1, 2]);
  const mat = new THREE.MeshStandardMaterial({ name: 'strike:' + art }), mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
  trackLoad('stowed:' + art, loadGlb(url).then((scene) => {
    scene.updateMatrixWorld(true);
    let src: THREE.Mesh | undefined; scene.traverse((o) => { if (!src && o instanceof THREE.Mesh) src = o; });
    if (!src) return;
    const a = (src.geometry as THREE.BufferGeometry).clone().applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI).multiply(src.matrixWorld));
    const p = a.attributes.position!;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i)) < w.reach && Math.abs(p.getX(i)) > w.half) p.setX(i, Math.sign(p.getX(i)) * w.half * 0.94);
    geo.copy(a); geo.computeBoundingSphere(); geo.computeBoundingBox();
    const name = mat.name; mat.copy(src.material as THREE.MeshStandardMaterial); mat.name = name; mat.needsUpdate = true;
  }));
  return g;
}
