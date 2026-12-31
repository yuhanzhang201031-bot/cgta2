// Ship model inspection sheet: orthographic profile and plan with a 10 m scale, plus close-ups of the guns.
// ?id=iowa  [&el=0.15 elevation of every mount]  [&yaw=0 traverse offset]
import * as THREE from 'three';
import { ALL_VEHICLES } from '../src/shared/vehicles';
import { createModel } from '../src/client/render/models';
const q = new URLSearchParams(location.search);
const def = ALL_VEHICLES.find((v) => v.id === q.get('id'))!;
const W = 1800, H = 1050;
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
const L = def.shape.L as number, B = def.shape.B as number;
// 10 m scale ticks along the waterline and a waterline plane edge
const tick = new THREE.Group();
for (let z = -Math.floor(L / 20) * 10; z <= L / 2; z += 10) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, z % 50 === 0 ? 6 : 3, 0.3), new THREE.MeshBasicMaterial({ color: z % 50 === 0 ? 0xcc2222 : 0x222222 }));
  b.position.set(B / 2 + 8, 0, z); tick.add(b);
}
const wl = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, L * 1.05), new THREE.MeshBasicMaterial({ color: 0x113355 })); wl.position.set(B / 2 + 8, 0, 0); tick.add(wl);
scene.add(tick);
r.setScissorTest(true); r.autoClear = false; r.clear();
const view = (x: number, y: number, w: number, h: number, cam: THREE.Camera) => { r.setViewport(x, H - y - h, w, h); r.setScissor(x, H - y - h, w, h); r.clear(); r.render(scene, cam); };
const ortho = (w: number, h: number, span: number) => { const a = w / h; return new THREE.OrthographicCamera(-span / 2, span / 2, span / 2 / a, -span / 2 / a, 0.1, 5000); };
// 1: profile from starboard (bow to the right)
const c1 = ortho(W, 330, L * 1.06); c1.position.set(800, 22, 0); c1.lookAt(0, 22, 0); view(0, 0, W, 330, c1);
// 2: plan view (bow to the right)
const c2 = ortho(W, 230, L * 1.06); c2.position.set(0, 800, 0); c2.up.set(-1, 0, 0); c2.lookAt(0, 0, 0); view(0, 330, W, 230, c2);
// 3..5: close-ups of the first main mount, a superfiring/after mount, and a secondary mount
const bat = def.weapons.filter((w) => w.kind === 'battery') as any[];
const mains = bat.find((w) => !w.secondary)?.turrets ?? [], secs = bat.find((w) => w.secondary)?.turrets ?? [];
const pc = (pos: number[], look: number[], fov = 34) => { const c = new THREE.PerspectiveCamera(fov, 600 / 490, 0.3, 5000); c.position.set(pos[0], pos[1], pos[2]); c.lookAt(look[0], look[1], look[2]); return c; };
const t0 = mains[0], t1 = mains[mains.length - 1], s0 = secs.find((t: any) => t.x > 0) ?? secs[0];
if (t0) view(0, 560, 600, 490, pc([t0.x + 30, t0.y + 9, t0.z + 30], [t0.x, t0.y, t0.z + 6]));
if (t0) { const c = ortho(600, 490, 52); c.position.set(t0.x + 400, t0.y + 1, t0.z + 8); c.lookAt(t0.x, t0.y + 1, t0.z + 8); view(600, 560, 600, 490, c); }
if (s0) view(1200, 560, 600, 245, pc([s0.x + 16, s0.y + 7, s0.z + 14], [s0.x, s0.y, s0.z], 40));
if (t1) view(1200, 805, 600, 245, pc([t1.x + 32, t1.y + 14, t1.z - 34], [t1.x, t1.y, t1.z - 6], 40));
(window as any).done = true;
