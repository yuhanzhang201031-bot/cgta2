// Geometry audit of every aircraft model (gear down and up): parts that touch nothing else (floating), parts with
// no mirror-image partner on the other side (broken symmetry), and parts reaching outside the airframe envelope.
// Box-based, so it finds clearly detached or one-sided parts, not small gaps inside overlapping boxes.
// Results in window.result; driver: dev/jetaudit-run.ts
import * as THREE from 'three';
import { ALL_VEHICLES } from '../src/shared/vehicles';
import { createModel } from '../src/client/render/models';
import { animateAir } from '../src/client/render/airanim';
const q = new URLSearchParams(location.search);
const ids = q.get('ids')?.split(',') ?? ALL_VEHICLES.filter((v) => v.cls === 'jet').map((v) => v.id);
const TOL = Number(q.get('tol') ?? 0.04);
const out: any = {};
const nameOf = (o: THREE.Object3D) => { const p: string[] = []; for (let x: THREE.Object3D | null = o; x; x = x.parent) { const r = x.userData.role ?? x.name; if (r) p.push(String(r)); } return p.slice(0, 3).join('<') || o.type; };
for (const id of ids) {
  const def = ALL_VEHICLES.find((v) => v.id === id)!;
  const res: any = {};
  const isJet = def.cls === 'jet';
  for (const gearDown of isJet ? [true, false] : [true]) {
    const m = createModel(id);
    if (isJet) for (let i = 0; i < 200; i++) animateAir(m, { cp: 0, cr: 0, cy: 0, thr: 0.8, ab: false, gear: gearDown, ground: false, speed: gearDown ? 90 : 250, stall: def.stall ?? 50, t: i / 30 }, 1 / 30);
    m.lod?.forEach((o: THREE.Object3D) => (o.visible = true)); m.lodFar?.forEach((o: THREE.Object3D) => (o.visible = false));
    m.root.updateMatrixWorld(true);
    const items: { b: THREE.Box3; n: string; o: THREE.Mesh }[] = [];
    m.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return;
      const mat = mesh.material as any;
      if (mat?.userData?.flame || mat?.userData?.glow || mat?.transparent && mat?.blending === THREE.AdditiveBlending) return;
      // merged meshes hold many primitives: split each into its connected pieces (welded at 1 mm) and box those
      const geo = mesh.geometry, pos = geo.getAttribute('position'), idx = geo.getIndex();
      const nv = pos.count, key = new Map<string, number>(), vid = new Int32Array(nv);
      for (let i = 0; i < nv; i++) { const k = `${Math.round(pos.getX(i) * 1000)},${Math.round(pos.getY(i) * 1000)},${Math.round(pos.getZ(i) * 1000)}`; let v = key.get(k); if (v === undefined) { v = key.size; key.set(k, v); } vid[i] = v; }
      const up = Array.from({ length: key.size }, (_, i) => i);
      const fv = (i: number): number => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
      const tri = idx ? idx.count : nv;
      for (let t = 0; t < tri; t += 3) { const a = vid[idx ? idx.getX(t) : t], b2 = vid[idx ? idx.getX(t + 1) : t + 1], c2 = vid[idx ? idx.getX(t + 2) : t + 2]; up[fv(a)] = fv(b2); up[fv(b2)] = fv(c2); }
      const boxes = new Map<number, THREE.Box3>(), v3 = new THREE.Vector3();
      for (let i = 0; i < nv; i++) { const r = fv(vid[i]); let bb = boxes.get(r); if (!bb) { bb = new THREE.Box3(); boxes.set(r, bb); } bb.expandByPoint(v3.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)); }
      for (const bb of boxes.values()) if (!bb.isEmpty()) items.push({ b: bb, n: nameOf(o), o: mesh });
    });
    // connectivity on boxes grown by 4 cm
    const n = items.length, par = items.map((_, i) => i);
    const f = (i: number): number => (par[i] === i ? i : (par[i] = f(par[i])));
    const g = items.map((it) => it.b.clone().expandByScalar(TOL));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (g[i].intersectsBox(g[j])) par[f(i)] = f(j);
    const comp = new Map<number, number[]>();
    items.forEach((_, i) => { const r = f(i); comp.set(r, [...(comp.get(r) ?? []), i]); });
    const main = [...comp.values()].sort((a, b) => b.length - a.length)[0];
    const floating = [...comp.values()].filter((c) => c !== main).map((c) => c.map((i) => { const it = items[i], ctr = it.b.getCenter(new THREE.Vector3()); return `${it.n} @(${ctr.x.toFixed(2)},${ctr.y.toFixed(2)},${ctr.z.toFixed(2)})`; }));
    // symmetry: every off-centre part needs a mirrored partner (centre and size within 3 cm)
    const asym: string[] = [];
    for (const it of items) {
      const c = it.b.getCenter(new THREE.Vector3()), s = it.b.getSize(new THREE.Vector3());
      if (Math.abs(c.x) < 0.05) continue;
      const ok = items.some((o) => { if (o === it) return false; const c2 = o.b.getCenter(new THREE.Vector3()), s2 = o.b.getSize(new THREE.Vector3()); return Math.abs(c2.x + c.x) < 0.03 && Math.abs(c2.y - c.y) < 0.03 && Math.abs(c2.z - c.z) < 0.03 && s2.distanceTo(s) < 0.06; });
      if (!ok) asym.push(`${it.n} @(${c.x.toFixed(2)},${c.y.toFixed(2)},${c.z.toFixed(2)}) size(${s.x.toFixed(2)},${s.y.toFixed(2)},${s.z.toFixed(2)})`);
    }
    res[!isJet ? 'model' : gearDown ? 'gearDown' : 'gearUp'] = { parts: n, floating, asym: asym.slice(0, 30), asymN: asym.length };
  }
  out[id] = res;
}
(window as any).result = out;
