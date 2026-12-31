// The Kursk tanks (ext/ww2tank, credits in its SOURCES.md): hull, turret and gun from the GLB files on the game's
// turret and gun pivots (shared/kursk.ts). Tracks and wheels are part of the hull and do not turn.
import * as THREE from 'three';
import type { VehicleDef } from '../../shared/vehicles';
import type { GroundModel } from './models_ground';
import { loadGlb, trackLoad } from './glbJets';

const files: Record<string, [string, string]> = {
  ww2_t34: [new URL('../ext/ww2tank/models/su-t34-76.glb', import.meta.url).href, new URL('../ext/ww2tank/models/lod1/su-t34-76.glb', import.meta.url).href],
  ww2_kv1: [new URL('../ext/ww2tank/models/su-kv-1.glb', import.meta.url).href, new URL('../ext/ww2tank/models/lod1/su-kv-1.glb', import.meta.url).href],
  ww2_t70: [new URL('../ext/ww2tank/models/su-t70.glb', import.meta.url).href, new URL('../ext/ww2tank/models/lod1/su-t70.glb', import.meta.url).href],
  ww2_churchill: [new URL('../ext/ww2tank/models/su-churchill-iv.glb', import.meta.url).href, new URL('../ext/ww2tank/models/lod1/su-churchill-iv.glb', import.meta.url).href],
  ww2_pz3: [new URL('../ext/ww2tank/models/de-panzer-iii.glb', import.meta.url).href, new URL('../ext/ww2tank/models/lod1/de-panzer-iii.glb', import.meta.url).href],
  ww2_pz4: [new URL('../ext/ww2tank/models/de-panzer-iv.glb', import.meta.url).href, new URL('../ext/ww2tank/models/lod1/de-panzer-iv.glb', import.meta.url).href],
  ww2_panther: [new URL('../ext/ww2tank/models/de-panther-d.glb', import.meta.url).href, new URL('../ext/ww2tank/models/lod1/de-panther-d.glb', import.meta.url).href],
  ww2_tiger: [new URL('../ext/ww2tank/models/de-tiger-i.glb', import.meta.url).href, new URL('../ext/ww2tank/models/lod1/de-tiger-i.glb', import.meta.url).href],
};
type Set3 = Record<'Hull' | 'Turret' | 'Gun', THREE.Mesh>;

/** Placeholder meshes, one per part; the file's geometry and paint are copied into them when it arrives. */
function parts(role: 'lod' | 'lodfar', to: Record<'Hull' | 'Turret' | 'Gun', THREE.Object3D>): Set3 {
  const mat = new THREE.MeshStandardMaterial({ name: 'glb:tank' });
  return Object.fromEntries((['Hull', 'Turret', 'Gun'] as const).map(k => {
    const g = new THREE.BufferGeometry();
    for (const [n, size] of [['position', 3], ['normal', 3], ['uv', 2]] as const) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * size), size));
    g.setIndex([0, 1, 2]);
    const m = new THREE.Mesh(g, mat), group = new THREE.Group();
    m.castShadow = m.receiveShadow = true; group.userData.role = role; group.visible = role === 'lod';
    group.add(m); to[k].add(group);
    return [k, m];
  })) as unknown as Set3;
}
function fill(scene: THREE.Object3D, set: Set3) {
  for (const k of ['Hull', 'Turret', 'Gun'] as const) {
    const o = scene.getObjectByName(k) as THREE.Mesh | undefined;
    if (!o?.isMesh) throw new Error('tank file without ' + k);
    set[k].geometry.copy(o.geometry); set[k].geometry.computeBoundingSphere(); set[k].geometry.computeBoundingBox();
    if (k === 'Hull') { const m = set[k].material as THREE.MeshStandardMaterial; m.copy(o.material as THREE.MeshStandardMaterial); m.name = 'glb:tank'; m.needsUpdate = true; }
  }
}
export function buildGlbTank(def: VehicleDef): GroundModel {
  const root = new THREE.Group(), hull = new THREE.Group(), turret = new THREE.Group(), gun = new THREE.Group();
  turret.name = 'turret'; gun.name = 'gun';
  turret.position.fromArray(def.turretPos!); gun.position.fromArray(def.gunPivot!);
  root.add(hull, turret); turret.add(gun);
  const muzzle = new THREE.Object3D(); muzzle.position.z = def.gunLen!; gun.add(muzzle);
  const sight = new THREE.Object3D(); sight.position.set(0, def.hitboxes[1]!.s[1] + .25, .2); turret.add(sight);
  const at = { Hull: hull, Turret: turret, Gun: gun }, sets = [parts('lod', at), parts('lodfar', at)];
  trackLoad(def.id, Promise.all(files[def.id]!.map(async (url, i) => fill(await loadGlb(url), sets[i]!))));
  return { root, turret, gun, wheels: [], tracks: [], muzzle, sight };
}
