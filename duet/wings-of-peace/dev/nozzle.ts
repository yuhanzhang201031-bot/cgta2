// F-22 exhaust nozzle review page: the real aircraft model driven through the real animation code (animateAir)
// into one state, then rendered from fixed rear/side close-up cameras.
// ?state=off|dry|ab|vec  &cp=<pitch command -1..1 for vec>  &grey=1 (clay)  &id=f22  &views=rear,rq,side,wide
import * as THREE from 'three';
import { VEHICLES } from '../src/shared/vehicles';
import { createModel } from '../src/client/render/models';
import { animateAir } from '../src/client/render/airanim';
const q = new URLSearchParams(location.search);
const id = q.get('id') ?? 'f22', state = q.get('state') ?? 'off', cp = Number(q.get('cp') ?? 0), steps = Number(q.get('steps') ?? 120);
const def = VEHICLES[id];
const W = 1600, H = 900;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(q.get('bg') ?? '#8fa6bd');
const pm = new THREE.PMREMGenerator(r); const es = new THREE.Scene(); es.background = new THREE.Color(0xaabbd0); es.add(new THREE.HemisphereLight(0xffffff, 0x445566, 3));
scene.environment = pm.fromScene(es).texture;
const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(-20, 30, -25); scene.add(sun);
scene.add(new THREE.HemisphereLight(0xffffff, 0x505050, 0.5));
const m = createModel(id);
if (q.get('grey') === '1') { const clay = new THREE.MeshStandardMaterial({ color: 0xb8b4ac, roughness: 0.8 }); m.root.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh && !(mm.material as any).userData?.flame && !(mm.material as any).isShaderMaterial && !(mm.material as any).userData?.haze) mm.material = clay; }); }
scene.add(m.root);
const st = { off: { thr: 0, ab: false }, dry: { thr: 0.9, ab: false }, ab: { thr: 1, ab: true }, vec: { thr: 0.9, ab: false } }[state as 'off'] ?? { thr: 0, ab: false };
for (let i = 0; i < steps; i++) animateAir(m, { cp: state === 'vec' ? cp : 0, cr: 0, cy: 0, thr: st.thr, ab: st.ab, gear: false, ground: false, speed: 250, stall: def.stall ?? 50, t: i * 0.05, haze: false }, 0.05);
if (state === 'off') m.flames.forEach((f) => (f.visible = false));
m.root.updateMatrixWorld(true);
const tail = new THREE.Box3(); m.root.traverse((o) => { if (o.name.startsWith('nozzle2d')) tail.expandByObject(o); });
const c = new THREE.Vector3(); (tail.isEmpty() ? new THREE.Box3().setFromObject(m.root) : tail).getCenter(c);
if (tail.isEmpty()) c.set(0, 0, -def.size * 0.45);
if (q.get('cz')) c.set(Number(q.get('cx') ?? 0), Number(q.get('cy') ?? 0), Number(q.get('cz')));
const cams: Record<string, [number[], number]> = { rear: [[0, 0.2, -7.5], 30], rq: [[-3.6, 2.2, -5.2], 34], side: [[-5.8, 0.4, -0.6], 30], wide: [[-12, 5, -18], 40], low: [[2.8, -1.6, -4.6], 34] };
const views = (q.get('views') ?? 'rear,rq,side,wide').split(',');
const cols = 2, rows = Math.ceil(views.length / cols), tw = W / cols, th = H / rows;
r.setScissorTest(true); r.autoClear = false; r.clear();
const cam = new THREE.PerspectiveCamera(30, tw / th, 0.05, 2000);
views.forEach((v, k) => {
  const [o, fov] = cams[v];
  const vx = (k % cols) * tw, vy = H - (Math.floor(k / cols) + 1) * th;
  r.setViewport(vx, vy, tw, th); r.setScissor(vx, vy, tw, th);
  cam.fov = fov; cam.aspect = tw / th; cam.updateProjectionMatrix();
  const look = v === 'wide' ? new THREE.Vector3(0, 0, c.z - 4) : c;
  cam.position.set(c.x + o[0], c.y + o[1], c.z + o[2]); cam.lookAt(look);
  r.render(scene, cam);
});
const flaps = m.noz.filter((n) => n.kind.startsWith('flap')).map((n) => ({ kind: n.kind, rx: +n.o.rotation.x.toFixed(3) }));
(window as any).info = { center: c.toArray().map((v) => +v.toFixed(3)), state, flaps, flame: m.flames.map((f) => ({ visible: f.visible, rx: +f.rotation.x.toFixed(3) })), anim: m.anim };
(window as any).done = true;
