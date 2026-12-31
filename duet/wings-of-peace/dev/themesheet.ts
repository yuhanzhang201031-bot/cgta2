// Special skin theme sheet: ?id=<vehicle>&skin=<theme>
// Left side, right side, top (aircraft) or front three-quarter (ground, ships) and a close-up, plus checks on every
// marking: placed on both sides, text reads left-to-right and upright from where it is seen (not mirrored), and how
// much the projection stretches the art on curved surfaces (1.0 = no stretch).
import * as THREE from 'three';
import { ALL_VEHICLES, isAir, isNaval } from '../src/shared/vehicles';
import { createModel } from '../src/client/render/models';
import { animateAir } from '../src/client/render/airanim';
const q = new URLSearchParams(location.search);
const W = 1800, H = 1050;
const r = new THREE.WebGLRenderer({ antialias: true });
r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fb6cc);
const pm = new THREE.PMREMGenerator(r), es = new THREE.Scene(); es.add(new THREE.HemisphereLight(0xffffff, 0x445566, 3));
scene.environment = pm.fromScene(es).texture; scene.environmentIntensity = 0.5;
const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(20, 50, 30); scene.add(sun);
scene.add(new THREE.HemisphereLight(0xffffff, 0x50555a, 1.0));
const label = (text: string, x: number, y: number, size = 20) => {
  const d = document.createElement('div'); d.textContent = text;
  Object.assign(d.style, { position: 'absolute', left: x + 'px', top: y + 'px', font: `600 ${size}px system-ui, sans-serif`, color: '#10161c', textShadow: '0 0 3px #fff' });
  document.body.appendChild(d);
};
r.setScissorTest(true); r.autoClear = false; r.clear();
const view = (x: number, y: number, w: number, h: number, cam: THREE.Camera) => { r.setViewport(x, H - y - h, w, h); r.setScissor(x, H - y - h, w, h); r.clear(); r.render(scene, cam); };
const def = ALL_VEHICLES.find((v) => v.id === q.get('id'))!;
const skin = q.get('skin') ?? 'factory';
const m = createModel(def.id, skin);
if (isAir(def.cls)) for (let i = 0; i < 90; i++) animateAir(m, { cp: 0, cr: 0, cy: 0, thr: 0.3, ab: false, gear: true, ground: true, speed: 0, stall: def.stall ?? 50, t: i / 30, haze: false }, 1 / 30);
m.lod?.forEach((o: THREE.Object3D) => (o.visible = true)); m.lodFar?.forEach((o: THREE.Object3D) => (o.visible = false));
scene.add(m.root); m.root.updateMatrixWorld(true);
const box = new THREE.Box3().setFromObject(m.root), sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
const L = Math.max(sz.z, sz.x), air = isAir(def.cls), ship = isNaval(def.cls);
const ortho = (pos: THREE.Vector3, up: THREE.Vector3, half: number, w: number, h: number) => {
  const k = new THREE.OrthographicCamera(-half, half, half * h / w, -half * h / w, 0.1, L * 6);
  k.position.copy(c).add(pos); k.up.copy(up); k.lookAt(c); return k;
};
const pc = (pos: THREE.Vector3, look: THREE.Vector3, w: number, h: number, fov = 30) => { const k = new THREE.PerspectiveCamera(fov, w / h, 0.1, L * 8); k.position.copy(pos); k.lookAt(look); return k; };
const hw = W / 2, hh = H / 2;
view(0, 0, hw, hh, ortho(new THREE.Vector3(L * 2, 0, 0), new THREE.Vector3(0, 1, 0), L * 0.56, hw, hh));
view(hw, 0, hw, hh, ortho(new THREE.Vector3(-L * 2, 0, 0), new THREE.Vector3(0, 1, 0), L * 0.56, hw, hh));
if (air) view(0, hh, hw, hh, ortho(new THREE.Vector3(0, L * 2, 0), new THREE.Vector3(0, 0, 1), L * 0.56, hw, hh));
else view(0, hh, hw, hh, pc(c.clone().add(new THREE.Vector3(L * 0.9, L * 0.45, L * 1.0)), c, hw, hh));
// close-up: the fin (aircraft), the bow (ships) or the turret (ground)
let fc: THREE.Vector3, fp: THREE.Vector3;
if (air) { fc = new THREE.Vector3(c.x, box.min.y + sz.y * 0.72, box.min.z + sz.z * 0.15); fp = fc.clone().add(new THREE.Vector3(L * 0.42, L * 0.06, L * 0.12)); }
else if (ship) { fc = new THREE.Vector3(c.x, sz.y * 0.12, box.min.z + sz.z * 0.86); fp = fc.clone().add(new THREE.Vector3(L * 0.3, L * 0.04, L * 0.12)); }
else { fc = new THREE.Vector3(c.x, box.min.y + sz.y * 0.7, c.z + sz.z * 0.05); fp = fc.clone().add(new THREE.Vector3(L * 0.75, L * 0.18, L * 0.35)); }
view(hw, hh, hw, hh, pc(fp, fc, hw, hh, 32));
label(`${def.name} · ${skin}`, 10, 8, 24);
label('left side', 10, 38); label('right side', hw + 10, 8); label(air ? 'top' : 'front three-quarter', 10, hh + 8); label('close-up', hw + 10, hh + 8);
// checks on every marking
const out: any = { id: def.id, skin, marks: [] };
const pa = new THREE.Vector3(), pb = new THREE.Vector3(), pcv = new THREE.Vector3();
m.root.traverse((o) => {
  const d = o.userData.decal; if (!d || typeof d !== 'object') return;
  const g = (o as THREE.Mesh).geometry; const P = g.attributes.position, U = g.attributes.uv;
  const T = new THREE.Vector3(), B = new THREE.Vector3(); let area = 0, uvArea = 0; const ratios: [number, number][] = [];
  for (let i = 0; i < P.count; i += 3) {
    pa.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); pb.fromBufferAttribute(P, i + 1).applyMatrix4(o.matrixWorld); pcv.fromBufferAttribute(P, i + 2).applyMatrix4(o.matrixWorld);
    const e1 = pb.clone().sub(pa), e2 = pcv.clone().sub(pa);
    const du1 = U.getX(i + 1) - U.getX(i), dv1 = U.getY(i + 1) - U.getY(i), du2 = U.getX(i + 2) - U.getX(i), dv2 = U.getY(i + 2) - U.getY(i);
    const det = du1 * dv2 - du2 * dv1; if (Math.abs(det) < 1e-9) continue;
    const a = e1.clone().cross(e2).length() / 2, ua = Math.abs(det) / 2 * d.w * d.h;
    T.addScaledVector(e1.clone().multiplyScalar(dv2).addScaledVector(e2, -dv1).divideScalar(det), a);
    B.addScaledVector(e2.clone().multiplyScalar(du1).addScaledVector(e1, -du2).divideScalar(det), a);
    area += a; uvArea += ua; if (ua > 1e-6) ratios.push([a / ua, a]);
  }
  const up = d.face === 'top' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const nOut = d.face === 'top' ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(d.side, 0, 0);
  const right = up.clone().cross(nOut);
  // area-weighted 95th percentile (slivers from clipping at the decal box edges carry no weight)
  ratios.sort((x, y) => x[0] - y[0]);
  let acc = 0, p95 = 0; for (const [r, a] of ratios) { acc += a; if (acc >= area * 0.95) { p95 = r; break; } }
  out.marks.push({ art: d.art, side: d.side > 0 ? 'left' : 'right', tris: P.count / 3, area: +area.toFixed(3),
    readsLeftToRight: (T.dot(right) > 0) !== d.mirror, upright: B.dot(up) > 0, mirroredOnPurpose: d.mirror,
    stretchMean: +(area / Math.max(1e-6, uvArea)).toFixed(2), stretchP95: +p95.toFixed(2) });
});
// one entry per art and side
const by: Record<string, any> = {};
for (const k of out.marks) { const key = k.art + ':' + k.side; const e = (by[key] ??= { art: k.art, side: k.side, pieces: 0, tris: 0, area: 0, readsLeftToRight: true, upright: true, stretchMean: 0, stretchP95: 0 }); e.pieces++; e.tris += k.tris; e.area += k.area; e.readsLeftToRight &&= k.readsLeftToRight; e.upright &&= k.upright; e.stretchMean = Math.max(e.stretchMean, k.stretchMean); e.stretchP95 = Math.max(e.stretchP95, k.stretchP95); }
out.byArt = Object.values(by).map((e: any) => ({ ...e, area: +e.area.toFixed(2) }));
out.paintStats = { roughness: (() => { let rr: number | null = null; m.root.traverse((o) => { const mm = (o as THREE.Mesh).material as THREE.MeshStandardMaterial; if (mm?.userData?.skinSlot && rr === null) rr = mm.roughness; }); return rr; })() };
(window as any).result = out; (window as any).done = true;
// ?probe=1: what a sideways ray meets along the fuselage (to tune where side markings can go)
if (q.get('probe')) {
  const ray = new THREE.Raycaster(); const rows: string[] = [];
  const meshes: THREE.Mesh[] = []; m.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.userData.decal) meshes.push(o as THREE.Mesh); });
  for (let fy = 0.85; fy >= 0.2; fy -= 0.05) {
    let row = fy.toFixed(2) + ' ';
    for (let fz = 0.1; fz <= 0.95; fz += 0.05) {
      ray.set(new THREE.Vector3(box.max.x + 2, box.min.y + fy * sz.y, box.min.z + fz * sz.z), new THREE.Vector3(-1, 0, 0));
      const h = ray.intersectObjects(meshes, false).find((x) => (x.object as THREE.Mesh).visible !== false);
      if (!h || !h.face) { row += '  .  '; continue; }
      const mt = (h.object as THREE.Mesh).material as THREE.Material;
      const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
      row += (mt.userData?.skinSlot ? 'P' : mt.transparent ? 'g' : 'o') + Math.round(Math.abs(n.x) * 9) + (h.point.x).toFixed(1).padStart(4) + ' ';
    }
    rows.push(row);
  }
  (window as any).probe = rows;
}
