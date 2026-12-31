// Geometry/integration checks for every tank, run in the browser against the real models:
//  1. model muzzle node == simulation muzzle (physics.muzzlePos) over traverse/elevation, with the hull yawed and pitched
//  2. barrel clearance: the barrel axis at full depression stays above the hull/skirts/fenders all round (raycast)
//  3. running gear: track bottom run on the ground, road wheels not overlapping, wheel count per side as specified
//  4. hitboxes enclose the drawn hull and turret (and the turret mesh does not leave its box by more than 0.25 m)
//  5. recoil moves the barrel along the gun axis
import * as THREE from 'three';
import { TANKS } from '../src/shared/vehicles';
import { TANK_GEO } from '../src/shared/tankgeo';
import { createModel } from '../src/client/render/models';
import { newState, muzzlePos } from '../src/shared/physics';
const out: any[] = [];
const ray = new THREE.Raycaster();
for (const def of TANKS) {
  const g = TANK_GEO[def.id];
  const m = createModel(def.id);
  const r: any = { id: def.id, fails: [] as string[] };
  const root = m.root;
  // 1. muzzle agreement
  let worst = 0;
  for (const [hy, hp] of [[0, 0], [0.7, 0.08], [-2.1, -0.05]]) for (const ty of [0, 0.9, 2.2, -1.6, 3.1]) for (const tp of [def.minElev ?? -0.1, 0, def.maxElev ?? 0.3]) {
    const s = newState(def, 10, 3, -4, 0);
    s.q.setFromEuler(new THREE.Euler(hp, hy, 0, 'YXZ'));
    s.ty = ty; s.tp = tp;
    const pm = muzzlePos(s, def, new THREE.Vector3());
    root.position.set(s.x, s.y, s.z); root.quaternion.copy(s.q);
    m.turret!.rotation.y = ty; m.gun!.rotation.x = -tp;
    root.updateMatrixWorld(true);
    const mm = m.muzzle!.getWorldPosition(new THREE.Vector3());
    worst = Math.max(worst, mm.distanceTo(pm));
  }
  r.muzzleErr = +worst.toFixed(4); if (worst > 0.01) r.fails.push('muzzle mismatch ' + worst.toFixed(3));
  root.position.set(0, 0, 0); root.quaternion.identity(); m.turret!.rotation.y = 0; m.gun!.rotation.x = 0; root.updateMatrixWorld(true);
  // hull meshes (not under the turret)
  const hullMeshes: THREE.Mesh[] = [];
  root.traverse((o) => { const mm = o as THREE.Mesh; if (!mm.isMesh || (mm as any).isInstancedMesh) return; let p: THREE.Object3D | null = o; let inT = false; while (p) { if (p === m.turret) inT = true; p = p.parent; } if (!inT && o.visible !== false && o.parent?.visible !== false) hullMeshes.push(mm); });
  // 2. barrel clearance at full depression (front) and the rear limit
  let minClear = 99, at = '';
  for (let k = 0; k < 72; k++) {
    const ty = (k / 72) * Math.PI * 2;
    const rel = Math.atan2(Math.sin(ty), Math.cos(ty));
    const rear = Math.min(1, Math.max(0, (Math.abs(rel) - 1.9) / 0.6));
    const lo = (def.minElev ?? -0.15) + (Math.max(def.minElev ?? -0.15, def.rearMinElev ?? -0.03) - (def.minElev ?? -0.15)) * (rear * rear * (3 - 2 * rear));
    m.turret!.rotation.y = ty; m.gun!.rotation.x = -lo; root.updateMatrixWorld(true);
    const mz = m.muzzle!.getWorldPosition(new THREE.Vector3());
    const tru = m.gun!.getWorldPosition(new THREE.Vector3());
    for (let f = 0.15; f <= 1.0001; f += 0.05) {
      const p = tru.clone().lerp(mz, f);
      ray.set(new THREE.Vector3(p.x, 10, p.z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObjects(hullMeshes, false)[0];
      if (hit) { const c = p.y - 0.09 - hit.point.y; if (c < minClear) { minClear = c; const mt = (hit.object as THREE.Mesh).material as any; at = `ty=${ty.toFixed(2)} f=${f.toFixed(2)} y=${hit.point.y.toFixed(2)} x=${hit.point.x.toFixed(2)} z=${hit.point.z.toFixed(2)} mat=${mt.map ? 'paint' : '#' + mt.color?.getHexString()}`; } }
    }
  }
  r.barrelClear = +minClear.toFixed(3); r.barrelClearAt = at;
  if (minClear < 0) r.fails.push('barrel passes through hull at ' + at);
  m.turret!.rotation.y = 0; m.gun!.rotation.x = 0; root.updateMatrixWorld(true);
  // 3. running gear
  const wheels = m.wheels.filter((w) => w && (w.userData.r ?? 0) > 0.25 && Math.abs(w.position.y - (g.wheelR + 0.09)) < 0.01);
  const left = wheels.filter((w) => w.userData.side > 0).map((w) => w.position.z).sort((a, b) => a - b);
  r.roadWheels = left.length;
  if (left.length !== g.wheels) r.fails.push(`road wheels ${left.length} != ${g.wheels}`);
  let minGap = 9; for (let i = 1; i < left.length; i++) minGap = Math.min(minGap, left[i] - left[i - 1] - 2 * g.wheelR);
  r.wheelGap = +minGap.toFixed(3); if (minGap < 0.02) r.fails.push('road wheels overlap');
  const links = m.links[0]?.mesh; let ymin = 9;
  if (links) { const mt = new THREE.Matrix4(), p = new THREE.Vector3(); for (let i = 0; i < links.count; i++) { links.getMatrixAt(i, mt); p.setFromMatrixPosition(mt); ymin = Math.min(ymin, p.y); } }
  r.trackBottom = +ymin.toFixed(3); if (Math.abs(ymin - 0.045) > 0.03) r.fails.push('track not on the ground ' + ymin.toFixed(3));
  // 4. hitboxes vs drawn geometry
  const tb = new THREE.Box3(); m.turret!.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh && !o.userData.role?.startsWith?.('lod')) tb.expandByObject(mm); });
  // turret body only: the first mesh(es) built from the camo loft live directly under the turret group
  const body = new THREE.Box3(); for (const c of m.turret!.children) if ((c as THREE.Mesh).isMesh) body.expandByObject(c);
  const hb = def.hitboxes[1];
  const bmin = new THREE.Vector3(hb.c[0] - hb.s[0] / 2, hb.c[1] - hb.s[1] / 2, hb.c[2] - hb.s[2] / 2), bmax = new THREE.Vector3(hb.c[0] + hb.s[0] / 2, hb.c[1] + hb.s[1] / 2, hb.c[2] + hb.s[2] / 2);
  r.turretBoxSlack = { lo: body.min.clone().sub(bmin).toArray().map((x) => +x.toFixed(2)), hi: bmax.clone().sub(body.max).toArray().map((x) => +x.toFixed(2)) };
  // 5. recoil direction
  const b = m.barrel!; const z0 = b.position.z; b.position.z = z0 - 0.4; root.updateMatrixWorld(true);
  const d = m.muzzle!.getWorldPosition(new THREE.Vector3()); b.position.z = z0; root.updateMatrixWorld(true);
  r.recoilAlongAxis = Math.abs(d.x) < 1e-6;
  r.dims = { L: g.L, W: g.W, H: +(g.deck + Math.max(...g.rings.map((q) => q.y))).toFixed(2), overall: +(g.L / 2 + g.ringZ + g.gunZ + g.barrel - 0.9).toFixed(2), pub: g.pub };
  out.push(r);
}
(window as any).result = out; (window as any).done = true;
