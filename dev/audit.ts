// Asset audit sheet: one vehicle, fixed orthographic-style cameras (front, left side, rear, top, 3/4 and a close-up),
// a 1.8 m figure and a 1 m grid for scale. ?grey=1 replaces every material with clay to judge the bare geometry.
// Writes the measured bounding box and muzzle/turret data to window.audit for the audit JSON.
import * as THREE from 'three';
import { VEHICLES } from '../src/shared/vehicles';
import { createModel } from '../src/client/render/models';
const q = new URLSearchParams(location.search);
const id = q.get('id')!, grey = q.get('grey') === '1';
const def = VEHICLES[id];
const W = 1800, H = 1000;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
document.body.appendChild(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fb3c6);
const pm = new THREE.PMREMGenerator(r);
const es = new THREE.Scene(); es.background = new THREE.Color(0xaabbd0); es.add(new THREE.HemisphereLight(0xffffff, 0x445566, 3));
scene.environment = pm.fromScene(es).texture;
const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(40, 60, 30); scene.add(sun);
scene.add(new THREE.HemisphereLight(0xffffff, 0x505050, 0.6));
const m = createModel(id, q.get('skin') ?? undefined);
if (m.gear) m.gear.visible = true;
m.flames.forEach((f) => (f.visible = q.get('flames') === '1'));
if (m.turret) m.turret.rotation.y = Number(q.get('ty') ?? 0);
if (m.gun) m.gun.rotation.x = -Number(q.get('tp') ?? 0);
// ?wheelset=1: the merged static running gear that stands in for the turning wheels at range
// ?far=1: the merged stand-in drawn for ships at range
if (q.get('far') === '1' && m.far) { m.far.body.visible = true; m.far.turrets.forEach((t) => (t.f.visible = true)); m.far.hide.forEach((o) => (o.visible = false)); }
if (q.get('wheelset') === '1') { m.wheelSets.forEach((w) => (w.visible = true)); m.wheels.forEach((w) => { if (w?.parent?.userData.role === 'lod') w.visible = false; }); }
const clay = new THREE.MeshStandardMaterial({ color: 0xb8b4ac, roughness: 0.8, metalness: 0 });
if (grey) m.root.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) mm.material = clay; });
scene.add(m.root);
m.root.updateMatrixWorld(true);
const bb = new THREE.Box3().setFromObject(m.root);
const naval = ['battleship', 'cruiser', 'destroyer', 'frigate'].includes(def.cls);
const air = def.cls === 'jet';
// ground grid + figure for scale (ships: 10 m grid)
const step = naval ? 10 : 1, ext = Math.ceil(Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / step + 4) * step;
const grid = new THREE.GridHelper(ext * 2, ext * 2 / step, 0x445566, 0x6a7a8a); grid.position.y = naval ? 0 : air ? bb.min.y : 0.001; scene.add(grid);
const fig = new THREE.Group();
const fm = new THREE.MeshStandardMaterial({ color: 0xd04020 });
const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 1.0, 4, 8), fm); body.position.y = 0.95; fig.add(body);
const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), fm); head.position.y = 1.67; fig.add(head);
fig.position.set(bb.max.x + 1.2, grid.position.y, bb.max.z - 1); scene.add(fig);
const c = new THREE.Vector3(), sz = new THREE.Vector3(); bb.getCenter(c); bb.getSize(sz);
const S = Math.max(sz.x, sz.y, sz.z) * Number(q.get('zoom') ?? 1);
const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 100000);
const views: Record<string, [number, number, number]> = {
  front: [0, 0.15, 1], side: [-1, 0.06, 0], rear: [0, 0.2, -1], top: [0, 1, 0], iso: [-0.75, 0.45, 0.85], close: [-0.45, 0.25, 0.55],
};
const order = (q.get('views') ?? 'front,side,rear,top,iso,close').split(',');
const cols = 3, rows = Math.ceil(order.length / cols), tw = W / cols, th = H / rows;
r.setScissorTest(true); r.autoClear = false; r.clear();
const cl = new THREE.Vector3(...(q.get('cl') ?? '').split(',').filter(Boolean).map(Number) as [number, number, number]);
order.forEach((v, k) => {
  const d = new THREE.Vector3(...views[v]).normalize();
  const vx = (k % cols) * tw, vy = H - (Math.floor(k / cols) + 1) * th;
  r.setViewport(vx, vy, tw, th); r.setScissor(vx, vy, tw, th);
  cam.aspect = tw / th; cam.updateProjectionMatrix();
  const target = v === 'close' && q.get('cl') ? cl : c;
  const dist = (v === 'close' ? 0.42 : 1) * S / (2 * Math.tan((cam.fov * Math.PI) / 360)) * (v === 'top' || v === 'side' ? 1.05 : 1.2);
  cam.up.set(v === 'top' ? 1 : 0, v === 'top' ? 0 : 1, 0);
  cam.position.copy(target).addScaledVector(d, dist); cam.lookAt(target);
  r.render(scene, cam);
});
const mz = new THREE.Vector3(); m.muzzle?.getWorldPosition(mz);
let tris = 0; m.root.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh && mm.visible) { const g = mm.geometry; const n = (g.index ? g.index.count : g.attributes.position.count) / 3; tris += (mm as THREE.InstancedMesh).isInstancedMesh ? n * (mm as THREE.InstancedMesh).count : n; } });
(window as any).audit = { id, size: sz.toArray().map((x) => +x.toFixed(2)), min: bb.min.toArray().map((x) => +x.toFixed(2)), max: bb.max.toArray().map((x) => +x.toFixed(2)), muzzle: m.muzzle ? mz.toArray().map((x) => +x.toFixed(2)) : null, turretPos: def.turretPos, gunLen: def.gunLen, tris: Math.round(tris) };
(window as any).done = true;
