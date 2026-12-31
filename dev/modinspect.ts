// Modern-ship inspection sheet: ortho profile and plan with a 10 m scale, 3/4 views and gun close-ups.
// ?id=burke [&el=0.1] [&yaw=0] [&ad=0 to hide AD fits]
import * as THREE from 'three';
import { ALL_VEHICLES } from '../src/shared/vehicles';
import { createModel } from '../src/client/render/models';
import { barrelMuzzle, mountGeom } from '../src/shared/physics';
const q = new URLSearchParams(location.search);
const def = ALL_VEHICLES.find((v) => v.id === q.get('id'))!;
const W = 1800, H = 1100;
const r = new THREE.WebGLRenderer({ antialias: true });
r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fb6cc);
const pm = new THREE.PMREMGenerator(r), es = new THREE.Scene(); es.add(new THREE.HemisphereLight(0xffffff, 0x445566, 3));
scene.environment = pm.fromScene(es).texture; scene.environmentIntensity = 0.35;
const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(40, 60, 25); scene.add(sun);
scene.add(new THREE.HemisphereLight(0xffffff, 0x50555a, 1.1));
const m = createModel(def.id);
const el = Number(q.get('el') ?? 0), yo = Number(q.get('yaw') ?? 0);
m.mounts.forEach((l) => l?.forEach((mt) => { if (mt) { mt.yaw.rotation.y += yo; mt.pitch.rotation.x = -el; } }));
m.lod.forEach((o) => (o.visible = true)); m.lodFar.forEach((o) => (o.visible = false));
scene.add(m.root);
// muzzle check: drawn muzzle (barrel group origin + len along its z) against the shared barrelMuzzle()
{
  m.root.updateMatrixWorld(true);
  let err = 0, n = 0; const st: any = { x: 0, y: 0, z: 0, q: new THREE.Quaternion(), yaw: 0, mounts: [], mountsP: [] };
  def.weapons.forEach((w: any, wi) => { if (w.kind !== 'battery') return; st.mounts[wi] = w.turrets.map((t: any) => t.facing + yo); st.mountsP[wi] = w.turrets.map(() => el); });
  def.weapons.forEach((w: any, wi) => { if (w.kind !== 'battery') return; w.turrets.forEach((t: any, mi: number) => { const g = mountGeom(def, w, t); for (let b = 0; b < t.barrels; b++) {
    const bar = m.barrels.get(`${wi}:${mi}:${b}`); if (!bar) { err = 999; continue; }
    const drawn = bar.localToWorld(new THREE.Vector3(0, 0, g.len)); const ref = barrelMuzzle(st, def, wi, mi, b, new THREE.Vector3(), new THREE.Vector3());
    err = Math.max(err, drawn.distanceTo(ref)); n++;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff0000 })); dot.position.copy(ref); scene.add(dot);
  } }); });
  (window as any).muzzle = { n, err };
}
// triangle counts: main (outside lod groups) and detail
let main = 0, det = 0;
m.root.updateMatrixWorld(true);
m.root.traverse((o) => { const me = o as THREE.Mesh; if (!me.isMesh) return; let inLod = false; for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.userData.role === 'lod') inLod = true; const g = me.geometry; const n = (g.index ? g.index.count : g.attributes.position.count) / 3; if (inLod) det += n; else main += n; });
(window as any).tris = { main, det };
const L = def.shape.L as number, B = def.shape.B as number;
const tick = new THREE.Group();
for (let z = -Math.floor(L / 20) * 10; z <= L / 2; z += 10) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, z % 50 === 0 ? 6 : 3, 0.3), new THREE.MeshBasicMaterial({ color: z % 50 === 0 ? 0xcc2222 : 0x222222 }));
  b.position.set(B / 2 + 8, 0, z); tick.add(b);
}
for (let y = 0; y <= 50; y += 10) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 4), new THREE.MeshBasicMaterial({ color: 0x222222 })); b.position.set(B / 2 + 8, y, -L / 2 - 4); tick.add(b); }
const wl = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, L * 1.05), new THREE.MeshBasicMaterial({ color: 0x113355 })); wl.position.set(B / 2 + 8, 0, 0); tick.add(wl);
scene.add(tick);
r.setScissorTest(true); r.autoClear = false; r.clear();
const view = (x: number, y: number, w: number, h: number, cam: THREE.Camera) => { r.setViewport(x, H - y - h, w, h); r.setScissor(x, H - y - h, w, h); r.clear(); r.render(scene, cam); };
const ortho = (w: number, h: number, span: number) => { const a = w / h; return new THREE.OrthographicCamera(-span / 2, span / 2, span / 2 / a, -span / 2 / a, 0.1, 5000); };
const gunSheet = q.get('gun') === '1';
const bat = def.weapons.find((w) => w.kind === 'battery') as any;
const t0 = bat?.turrets[0];
const pc = (pos: number[], look: number[], fov = 34, a = 450 / 500) => { const c = new THREE.PerspectiveCamera(fov, a, 0.3, 5000); c.position.set(pos[0], pos[1], pos[2]); c.lookAt(look[0], look[1], look[2]); return c; };
if (q.get('close') === '1') {
  const D = def.shape.H as number, v3 = (a: number[], b: number[], f = 40) => pc(a, b, f, 600 / 550);
  view(0, 0, 600, 550, v3([24, D + 22, L * 0.3], [0, D + 8, L * 0.1]));
  view(600, 0, 600, 550, v3([28, D + 18, 0], [0, D + 8, -L * 0.05]));
  view(1200, 0, 600, 550, v3([24, D + 18, -L * 0.42], [0, D + 5, -L * 0.25]));
  view(0, 550, 600, 550, v3([-24, D + 20, L * 0.25], [0, D + 10, L * 0.05]));
  view(600, 550, 600, 550, v3([-26, D + 26, -L * 0.15], [0, D + 6, -L * 0.15]));
  view(1200, 550, 600, 550, v3([14, D + 40, L * 0.16], [0, D + 22, L * 0.06]));
} else if (gunSheet && t0) {
  const d = Math.cos(t0.facing) >= 0 ? 1 : -1, g = mountGeom(def, bat, t0), span = g.len + 9;
  const cs = ortho(900, 550, span); cs.position.set(t0.x + 400, t0.y + 1.5, t0.z + d * g.len * 0.35); cs.lookAt(t0.x, t0.y + 1.5, t0.z + d * g.len * 0.35); view(0, 0, 900, 550, cs);
  const ct = ortho(900, 550, span); ct.position.set(t0.x, t0.y + 400, t0.z + d * g.len * 0.35); ct.up.set(-1, 0, 0); ct.lookAt(t0.x, t0.y, t0.z + d * g.len * 0.35); view(900, 0, 900, 550, ct);
  view(0, 550, 900, 550, pc([t0.x + 7, t0.y + 4, t0.z + d * 9], [t0.x, t0.y + 0.6, t0.z + d * 1.5], 45, 900 / 550));
  view(900, 550, 900, 550, pc([t0.x - 6, t0.y + 3.5, t0.z - d * 7], [t0.x, t0.y + 0.8, t0.z], 45, 900 / 550));
} else {
const c1 = ortho(W, 430, L * 1.06); c1.position.set(800, 20, 0); c1.lookAt(0, 20, 0); view(0, 0, W, 430, c1);
const c2 = ortho(W, 220, L * 1.06); c2.position.set(0, 800, 0); c2.up.set(-1, 0, 0); c2.lookAt(0, 0, 0); view(0, 430, W, 220, c2);
view(0, 650, 450, 450, pc([L * 0.36, L * 0.17, L * 0.44], [0, 13, L * 0.04], 40, 1));
view(450, 650, 450, 450, pc([L * 0.36, L * 0.19, -L * 0.44], [0, 12, -L * 0.1], 40, 1));
if (t0) {
  const d = Math.cos(t0.facing) >= 0 ? 1 : -1;
  const c = ortho(450, 450, 16); c.position.set(t0.x + 400, t0.y + 1.5, t0.z + d * 4); c.lookAt(t0.x, t0.y + 1.5, t0.z + d * 4); view(900, 650, 450, 450, c);
  view(1350, 650, 450, 450, pc([t0.x + 9, t0.y + 5, t0.z + d * 12], [t0.x, t0.y + 0.5, t0.z + d * 2], 40, 1));
}
}
(window as any).done = true;
