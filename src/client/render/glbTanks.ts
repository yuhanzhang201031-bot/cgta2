// The Kursk tanks (ext/ww2tank, credits in its SOURCES.md): hull, turret and gun from the GLB files on the game's
// turret and gun pivots (shared/kursk.ts). Up close the hull's own tracks and wheels are left out and Codex M9/M10's
// turning ones are drawn instead (scripts/build-running-gear.py); the far model keeps the fixed ones.
import * as THREE from 'three';
import type { VehicleDef } from '../../shared/vehicles';
import type { GroundModel } from './models_ground';
import { loadGlb, trackLoad } from './glbJets';
import gearTable from '../ext/ww2tank/gear/gear.json';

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
const gears = gearTable as unknown as Record<string, { hide: [number, number][]; link: [number, number] }>;
const gearFiles: Record<string, string> = (() => {
  try { return import.meta.glob(['../ext/ww2tank/gear/*.glb'], { query: '?url', import: 'default', eager: true }); } catch { return {}; }
})();
const gearUrl = (id: string) => gearFiles[`../ext/ww2tank/gear/${id}.glb`] ?? new URL(/* @vite-ignore */ `../ext/ww2tank/gear/${id}.glb`, import.meta.url).href;

/** Turning gear of one tank instance: distance run per side (metres), read by its materials. */
export interface Run { side: number; roll: { value: number } }
const runBase = new THREE.MeshStandardMaterial({ name: 'glb:run', vertexColors: true, roughness: .72, metalness: .28 });
/** Wheels turn about their own hub, track points slide on to where the next link sits; both in the vertex shader. */
export function runMaterial(o: THREE.Object3D, skin: string, run: Run): THREE.MeshStandardMaterial {
  const { wheel, link } = o.userData.run as { wheel: boolean; link: number }, from = wheel ? washed(runBase, skin) : runBase, m = from.clone(), paint = wheel && from !== runBase ? from.onBeforeCompile : undefined;
  m.customProgramCacheKey = () => `tankrun:${wheel}:${paint ? skin : ''}`;
  m.onBeforeCompile = (s, r) => {
    paint?.call(m, s, r); s.uniforms.uRoll = run.roll; s.uniforms.uLink = { value: link };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 _extra; uniform float uRoll; uniform float uLink;')
      .replace('#include <beginnormal_vertex>', wheel ? `#include <beginnormal_vertex>
        float wa = uRoll * _extra.z; mat2 wr = mat2(cos(wa), sin(wa), -sin(wa), cos(wa)); objectNormal.yz = wr * objectNormal.yz;` : '#include <beginnormal_vertex>')
      .replace('#include <begin_vertex>', wheel ? '#include <begin_vertex>\ntransformed.yz = wr * (transformed.yz - _extra.xy) + _extra.xy;'
        : '#include <begin_vertex>\ntransformed += _extra * fract(uRoll / uLink);');
  };
  return m;
}
function runParts(id: string, to: THREE.Object3D) {
  const group = new THREE.Group(); group.userData.role = 'lod'; to.add(group);
  const slot = (['WheelL', 'WheelR', 'TrackL', 'TrackR'] as const).map(name => {
    const g = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'color', '_extra']) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(9), 3)); g.setIndex([0, 1, 2]);
    const m = new THREE.Mesh(g, runBase), right = name.endsWith('R'), wheel = name.startsWith('W');
    m.castShadow = m.receiveShadow = true; m.userData = { role: 'run:' + (right ? 0 : 1), run: { wheel, link: Math.abs(gears[id]!.link[right ? 1 : 0]) } }; group.add(m); return { name, g };
  });
  return () => loadGlb(gearUrl(id)).then(s => { for (const { name, g } of slot) { const o = s.getObjectByName(name) as THREE.Mesh | undefined; if (!o?.isMesh) throw Error('no ' + name); g.dispose(); g.copy(o.geometry); g.computeBoundingSphere(); g.computeBoundingBox(); } });
}
/** The hull without its fixed tracks and wheels: triangles [first, count] left out. */
function without(g: THREE.BufferGeometry, hide: [number, number][]) {
  const ix = g.index!, keep: number[] = []; let at = 0;
  for (const [f, c] of [...hide, [ix.count / 3, 0]]) { for (let i = at * 3; i < f! * 3; i++) keep.push(ix.getX(i)); at = f! + c!; }
  g.setIndex(keep);
}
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
/** Field paint over the file's own: whitewash, sand, green or grey, worn off in patches; dark parts (tracks, tyres) keep theirs. */
const WASH: Record<string, [number, number, number, number]> = { winter: [.74, .77, .8, .8], desert: [.42, .31, .17, .72], woodland: [.09, .13, .05, .72], urban: [.15, .16, .17, .72], veteran: [.17, .13, .08, .38] };
const washes = new WeakMap<THREE.Material, Map<string, THREE.MeshStandardMaterial>>();
export function washed(mat: THREE.MeshStandardMaterial, skin: string): THREE.MeshStandardMaterial {
  const w = WASH[skin]; if (!w) return mat;
  let l = washes.get(mat); if (!l) washes.set(mat, l = new Map());
  let m = l.get(skin);
  if (!m) {
    m = mat.clone(); m.customProgramCacheKey = () => 'tankwash:' + skin;
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWash;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWash = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWash;').replace('#include <color_fragment>', `#include <color_fragment>
        { float l = dot(diffuseColor.rgb, vec3(.3, .59, .11)); vec3 q = vWash * 2.3;
          float n = sin(q.x * 1.7 + sin(q.z * 2.1)) * sin(q.y * 2.9 + q.z) * .5 + .5;
          float k = ${w[3].toFixed(2)} * smoothstep(.012, .05, l) * (.72 + .28 * smoothstep(.15, .6, n));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${w.slice(0, 3).map(v => v.toFixed(3)).join(',')}) * (.72 + 1.6 * min(l, .18)), k); }`);
    };
    l.set(skin, m);
  }
  return m;
}
function fill(scene: THREE.Object3D, set: Set3) {
  for (const k of ['Hull', 'Turret', 'Gun'] as const) {
    const o = scene.getObjectByName(k) as THREE.Mesh | undefined;
    if (!o?.isMesh) throw new Error('tank file without ' + k);
    set[k].geometry.copy(o.geometry); set[k].geometry.computeBoundingSphere(); set[k].geometry.computeBoundingBox();
    if (k === 'Hull') { const m = set[k].material as THREE.MeshStandardMaterial; m.copy(o.material as THREE.MeshStandardMaterial); m.name = 'glb:tank'; m.needsUpdate = true;
      for (const d of washes.get(m)?.values() ?? []) { const { onBeforeCompile, customProgramCacheKey } = d; d.copy(m); d.onBeforeCompile = onBeforeCompile; d.customProgramCacheKey = customProgramCacheKey; d.needsUpdate = true; } }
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
  // the fixed gear only goes once the turning gear is in, so a failed file never leaves a tank without tracks
  const run = runParts(def.id, hull);
  trackLoad(def.id, Promise.all(files[def.id]!.map(async (url, i) => fill(await loadGlb(url), sets[i]!)))
    .then(run).then(() => without(sets[0]!.Hull.geometry, gears[def.id]!.hide)));
  return { root, turret, gun, wheels: [], tracks: [], muzzle, sight };
}
