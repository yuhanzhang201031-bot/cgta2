// Dimension check for aircraft and ships: the bounding box of the geometry a player sees (visible meshes only, no
// exhaust plumes, heat haze, far-LOD copies, external stores or wakes), compared with each vehicle's own data
// (aircraft: len/span/listed height; ships: hull L/B/H/draft). Aircraft are measured with the gear down.
// Writes window.dims = [{ id, cls, size, min, max, ref }].  ?ids=a,b  (default: every jet and ship)
import * as THREE from 'three';
import { ALL_VEHICLES, VEHICLES } from '../src/shared/vehicles';
import { createModel } from '../src/client/render/models';
const q = new URLSearchParams(location.search);
const ids = q.get('ids')?.split(',') ?? ALL_VEHICLES.filter((v) => v.cls === 'jet' && v.id !== 'drone' || ['battleship', 'destroyer', 'cruiser', 'frigate'].includes(v.cls)).map((v) => v.id);
const SKIP = new Set(['lodfar', 'stores', 'flame', 'haze', 'wake']);
const out: any[] = [];
for (const id of ids) {
  const def = VEHICLES[id] as any, m = createModel(id);
  m.root.updateMatrixWorld(true);
  const box = new THREE.Box3(), tmp = new THREE.Box3(), parts: Record<string, number[]> = {};
  // structure only: without trainable mounts (barrels at their stowed bearing can overhang the side) and the nose pitot
  const fixed = new THREE.Box3();
  const ext: { front: number; rear: number; side: number; top: number; what: string }[] = [];
  const what = (o: THREE.Object3D) => { const r: string[] = []; for (let p: THREE.Object3D | null = o; p && p !== m.root; p = p.parent) if (p.userData.role || p.name) r.push(p.userData.role || p.name); const mt = (o as THREE.Mesh).material as THREE.Material; return (r.join('<') || '-') + ' [' + (mt?.name || mt?.type) + ' ' + ((o as THREE.Mesh).geometry?.type ?? '') + ']'; };
  m.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) { if (!p.visible || SKIP.has(p.userData.role) || p.userData.noHit) return; }
    const mat = mesh.material as THREE.Material & { userData: any };
    if (mat?.userData?.flame || mat?.userData?.haze || mat?.userData?.glow) return;
    mesh.geometry.computeBoundingBox();
    if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
      const im = mesh as THREE.InstancedMesh, mtx = new THREE.Matrix4();
      for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, mtx); tmp.copy(mesh.geometry.boundingBox!).applyMatrix4(mtx).applyMatrix4(mesh.matrixWorld); box.union(tmp); }
    } else { tmp.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld); box.union(tmp); }
    let mount = false; for (let p: THREE.Object3D | null = o; p; p = p.parent) if (/^(myaw|mpitch|mbar|adv|adhead)/.test(p.userData.role ?? '') || p.userData.role === 'pitot') mount = true;
    if (!mount) fixed.union(tmp);
    ext.push({ front: tmp.max.z, rear: tmp.min.z, side: Math.max(tmp.max.x, -tmp.min.x), top: tmp.max.y, what: what(o) });
  });
  const detail = q.get('detail') ? { front: [...ext].sort((a, b) => b.front - a.front).slice(0, 4).map((e) => `${e.front.toFixed(2)} ${e.what}`), rear: [...ext].sort((a, b) => a.rear - b.rear).slice(0, 4).map((e) => `${e.rear.toFixed(2)} ${e.what}`), side: [...ext].sort((a, b) => b.side - a.side).slice(0, 4).map((e) => `${e.side.toFixed(2)} ${e.what}`), top: [...ext].sort((a, b) => b.top - a.top).slice(0, 4).map((e) => `${e.top.toFixed(2)} ${e.what}`) } : undefined;
  void parts;
  const sz = box.getSize(new THREE.Vector3());
  const r2 = (v: THREE.Vector3) => v.toArray().map((x) => +x.toFixed(2));
  const ref = def.cls === 'jet' ? { len: def.len, span: def.span, height: def.height } : { L: def.shape.L, B: def.shape.B, H: def.shape.H, draft: def.shape.draft };
  out.push({ id, cls: def.cls, size: r2(sz), min: r2(box.min), max: r2(box.max), fixedSize: r2(fixed.getSize(new THREE.Vector3())), ref, detail });
}
(window as any).dims = out;
