// Aircraft model inspection sheet: orthographic side, top and front views with a 1 m / 5 m scale, plus close-ups of
// the intake face, the nozzles in afterburner, the underside (gear, pylons, stores) and the cockpit.
// ?id=f16c  [&ab=0] [&gear=1] [&brk=1 air brake out] [&cam=x,y,z,lookX,lookY,lookZ[,fov] one full-window close-up instead]
import * as THREE from 'three';
import { ALL_VEHICLES } from '../src/shared/vehicles';
import { createModel } from '../src/client/render/models';
import { animateAir } from '../src/client/render/airanim';
const q = new URLSearchParams(location.search);
const def = ALL_VEHICLES.find((v) => v.id === q.get('id'))!;
const W = 1800, H = 1050;
const r = new THREE.WebGLRenderer({ antialias: true });
r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fb6cc);
const pm = new THREE.PMREMGenerator(r), es = new THREE.Scene(); es.add(new THREE.HemisphereLight(0xffffff, 0x445566, 3));
scene.environment = pm.fromScene(es).texture; scene.environmentIntensity = 0.4;
const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(30, 50, 20); scene.add(sun);
scene.add(new THREE.HemisphereLight(0xffffff, 0x50555a, 1.1));
const m = createModel(def.id);
const gear = q.get('gear') !== '0', ab = q.get('ab') !== '0';
for (let i = 0; i < 120; i++) animateAir(m, { cp: 0, cr: 0, cy: 0, thr: 1, ab, gear, ground: false, speed: gear ? 90 : 250, stall: def.stall ?? 50, t: i / 30, haze: true, brk: q.get('brk') === '1' }, 1 / 30);
m.lod?.forEach((o: THREE.Object3D) => (o.visible = true)); m.lodFar?.forEach((o: THREE.Object3D) => (o.visible = false));
scene.add(m.root);
m.root.updateMatrixWorld(true);
const box = new THREE.Box3().setFromObject(m.root), sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
const L = Math.max(sz.z, sz.x);
// 1 m ticks (5 m red) under the aircraft along its length
const tick = new THREE.Group();
for (let z = Math.ceil(box.min.z); z <= box.max.z; z += 1) {
  const big = z % 5 === 0, b = new THREE.Mesh(new THREE.BoxGeometry(0.06, big ? 0.6 : 0.3, 0.06), new THREE.MeshBasicMaterial({ color: big ? 0xcc2222 : 0x222222 }));
  b.position.set(box.max.x + 1, box.min.y - 0.5, z); tick.add(b);
}
scene.add(tick);
r.setScissorTest(true); r.autoClear = false; r.clear();
const view = (x: number, y: number, w: number, h: number, cam: THREE.Camera) => { r.setViewport(x, H - y - h, w, h); r.setScissor(x, H - y - h, w, h); r.clear(); r.render(scene, cam); };
const ortho = (w: number, h: number, span: number) => { const a = w / h; return new THREE.OrthographicCamera(-span / 2, span / 2, span / 2 / a, -span / 2 / a, 0.1, 500); };
const pc = (pos: number[], look: number[], w: number, h: number, fov = 34) => { const k = new THREE.PerspectiveCamera(fov, w / h, 0.05, 500); k.position.set(pos[0], pos[1], pos[2]); k.lookAt(look[0], look[1], look[2]); return k; };
const cam = q.get('cam')?.split(',').map(Number);
if (cam) view(0, 0, W, H, pc(cam.slice(0, 3), cam.slice(3, 6), W, H, cam[6] ?? 30));
else {
// side (nose to the right), top (nose to the right), front
const c1 = ortho(900, 330, L * 1.12); c1.position.set(200, c.y, c.z); c1.lookAt(0, c.y, c.z); view(0, 0, 900, 330, c1);
const c2 = ortho(900, 400, L * 1.12); c2.position.set(c.x, 200, c.z); c2.up.set(-1, 0, 0); c2.lookAt(c.x, 0, c.z); view(0, 330, 900, 400, c2);
const c3 = ortho(450, 330, sz.x * 1.15); c3.position.set(0, c.y, 200); c3.lookAt(0, c.y, 0); view(900, 0, 450, 330, c3);
// rear (nozzles), from behind and a little above
view(1350, 0, 450, 330, pc([0, c.y + 1.2, box.min.z - L * 0.42], [0, c.y, box.min.z + L * 0.1], 450, 330, 36));
// intake close-up from front-left, low
view(900, 330, 450, 400, pc([-sz.x * 0.22, c.y - 0.9, box.max.z + L * 0.12], [0, c.y - 0.4, box.max.z - L * 0.32], 450, 400, 40));
// cockpit and canopy from front-right, high
view(1350, 330, 450, 400, pc([sz.x * 0.22, c.y + 2.6, box.max.z + L * 0.05], [0, c.y + 0.7, box.max.z - L * 0.3], 450, 400, 40));
// underside: gear, pylons, stores
view(0, 730, 900, 320, pc([sz.x * 0.55, box.min.y - 3.2, c.z + L * 0.45], [0, box.min.y + 0.4, c.z - L * 0.05], 900, 320, 46));
// 3/4 rear in afterburner
view(900, 730, 900, 320, pc([sz.x * 0.75, c.y + 3, box.min.z - L * 0.35], [0, c.y, c.z - L * 0.1], 900, 320, 38));
}
(window as any).done = true;
