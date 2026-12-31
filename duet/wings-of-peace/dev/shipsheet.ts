// Ship model sheet: orthographic side elevation and top plan filling the width, orthographic bow and stern views,
// and two perspective close-ups (bow and stern quarters). Waterline and a 10 m grid for scale. ?grey=1 = clay.
// Writes window.sheet = { id, size, min, max, tris, meshes } when done.
import * as THREE from 'three';
import { VEHICLES } from '../src/shared/vehicles';
import { createModel } from '../src/client/render/models';
const q = new URLSearchParams(location.search);
const id = q.get('id')!, grey = q.get('grey') === '1';
const def = VEHICLES[id];
const W = 1800, H = 1100;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9bccd);
const pm = new THREE.PMREMGenerator(r);
const es = new THREE.Scene(); es.background = new THREE.Color(0xaabbd0); es.add(new THREE.HemisphereLight(0xffffff, 0x445566, 3));
scene.environment = pm.fromScene(es).texture;
const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(-60, 90, 50); scene.add(sun);
scene.add(new THREE.HemisphereLight(0xffffff, 0x505050, 0.5));
const m = createModel(id, q.get('skin') ?? undefined);
m.flames.forEach((f) => (f.visible = false));
const clay = new THREE.MeshStandardMaterial({ color: 0xbdb8ae, roughness: 0.85, metalness: 0 });
if (grey) m.root.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) mm.material = clay; });
scene.add(m.root);
m.root.updateMatrixWorld(true);
// ?boxes=1: the superstructure hit boxes as translucent red blocks with dark edges
if (q.get('boxes') === '1') for (const hb of def.hitboxes) if (hb.part === 'superstructure' || hb.part === 'gunhouse') {
  const g = new THREE.BoxGeometry(hb.s[0], hb.s[1], hb.s[2]).translate(hb.c[0], hb.c[1], hb.c[2]);
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: hb.part === 'gunhouse' ? 0x2060ff : 0xff2020, transparent: true, opacity: 0.28, depthWrite: false })));
  scene.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0x600000 })));
}
const bb = new THREE.Box3().setFromObject(m.root);
const c = new THREE.Vector3(), sz = new THREE.Vector3(); bb.getCenter(c); bb.getSize(sz);
// waterline: a thin translucent sheet at y = 0 and a 10 m grid just below it
const wl = new THREE.Mesh(new THREE.PlaneGeometry(sz.z * 1.6, sz.z * 1.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x40607a, transparent: true, opacity: 0.35, depthWrite: false }));
scene.add(wl);
const grid = new THREE.GridHelper(Math.ceil(sz.z * 1.6 / 10) * 10, Math.ceil(sz.z * 1.6 / 10), 0x334455, 0x5a6a7a); grid.position.y = -0.02; scene.add(grid);
const tiles: { v: string; x: number; y: number; w: number; h: number }[] = [
  { v: 'side', x: 0, y: 0, w: 1800, h: 340 }, { v: 'top', x: 0, y: 340, w: 1800, h: 260 },
  { v: 'front', x: 0, y: 600, w: 300, h: 500 }, { v: 'bow', x: 300, y: 600, w: 600, h: 500 },
  { v: 'stern', x: 900, y: 600, w: 600, h: 500 }, { v: 'rear', x: 1500, y: 600, w: 300, h: 500 },
];
r.setScissorTest(true); r.autoClear = false; r.clear();
for (const t of tiles) {
  const vy = H - t.y - t.h;
  r.setViewport(t.x, vy, t.w, t.h); r.setScissor(t.x, vy, t.w, t.h);
  const asp = t.w / t.h;
  let cam: THREE.Camera;
  if (['side', 'top', 'front', 'rear'].includes(t.v)) {
    // fit the relevant extents with a 4% margin
    const [ew, eh] = t.v === 'side' ? [sz.z, sz.y] : t.v === 'top' ? [sz.z, sz.x] : [sz.x, sz.y];
    const s = Math.max(ew / asp, eh) * 0.52;
    const oc = new THREE.OrthographicCamera(-s * asp, s * asp, s, -s, 0.1, 5000);
    if (t.v === 'side') { oc.position.set(c.x - 1000, c.y, c.z); oc.up.set(0, 1, 0); }
    else if (t.v === 'top') { oc.position.set(c.x, c.y + 1000, c.z); oc.up.set(-1, 0, 0); }
    else if (t.v === 'front') { oc.position.set(c.x, c.y, c.z + 1000); oc.up.set(0, 1, 0); }
    else { oc.position.set(c.x, c.y, c.z - 1000); oc.up.set(0, 1, 0); }
    oc.lookAt(c.x, c.y, c.z);
    cam = oc;
  } else {
    const pc = new THREE.PerspectiveCamera(28, asp, 0.5, 20000);
    const fwd = t.v === 'bow';
    const tgt = new THREE.Vector3(c.x, c.y * 0.6, fwd ? bb.max.z - sz.z * 0.3 : bb.min.z + sz.z * 0.3);
    const d = new THREE.Vector3(fwd ? -0.7 : -0.7, 0.42, fwd ? 0.75 : -0.75).normalize();
    pc.position.copy(tgt).addScaledVector(d, sz.z * 0.75); pc.lookAt(tgt);
    cam = pc;
  }
  r.render(scene, cam);
}
let tris = 0, meshes = 0;
m.root.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh && mm.visible) { meshes++; const g = mm.geometry; const n = (g.index ? g.index.count : g.attributes.position.count) / 3; tris += (mm as THREE.InstancedMesh).isInstancedMesh ? n * (mm as THREE.InstancedMesh).count : n; } });
(window as any).sheet = { id, size: sz.toArray().map((x) => +x.toFixed(2)), min: bb.min.toArray().map((x) => +x.toFixed(2)), max: bb.max.toArray().map((x) => +x.toFixed(2)), tris: Math.round(tris), meshes };
(window as any).done = true;
