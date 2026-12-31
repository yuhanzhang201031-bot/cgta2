// Store and missile sheets.
//  ?id=f16c&stores=pl10:2,r77m:4  aircraft with a loadout: front, underside and side views, plus a spacing check
//                                  (store-to-store overlaps between stations, ground clearance with the gear down)
//  ?sheet=missiles                  every missile class as flown (body, nose, fins, intakes, exhaust) with its name
import * as THREE from 'three';
import { ALL_VEHICLES } from '../src/shared/vehicles';
import { createModel } from '../src/client/render/models';
import { animateAir } from '../src/client/render/airanim';
import { flightModel } from '../src/client/render/stores';
import { ROLES, MissileRole, missile } from '../src/shared/missiles';
import { STORE_BY_ID } from '../src/shared/armory';
const q = new URLSearchParams(location.search);
const W = 1800, H = 1050;
const r = new THREE.WebGLRenderer({ antialias: true });
r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fb6cc);
const pm = new THREE.PMREMGenerator(r), es = new THREE.Scene(); es.add(new THREE.HemisphereLight(0xffffff, 0x445566, 3));
scene.environment = pm.fromScene(es).texture; scene.environmentIntensity = 0.4;
const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(30, 50, 20); scene.add(sun);
scene.add(new THREE.HemisphereLight(0xffffff, 0x50555a, 1.1));
const out: any = {};
const label = (text: string, x: number, y: number, size = 22) => {
  const d = document.createElement('div'); d.textContent = text;
  Object.assign(d.style, { position: 'absolute', left: x + 'px', top: y + 'px', font: `600 ${size}px system-ui, sans-serif`, color: '#10161c', textShadow: '0 0 3px #fff' });
  document.body.appendChild(d);
};
r.setScissorTest(true); r.autoClear = false; r.clear();
const view = (x: number, y: number, w: number, h: number, cam: THREE.Camera) => { r.setViewport(x, H - y - h, w, h); r.setScissor(x, H - y - h, w, h); r.clear(); r.render(scene, cam); };
const pc = (pos: number[], look: number[], w: number, h: number, fov = 34) => { const k = new THREE.PerspectiveCamera(fov, w / h, 0.05, 800); k.position.set(pos[0], pos[1], pos[2]); k.lookAt(look[0], look[1], look[2]); return k; };
if (q.get('sheet') === 'missiles') {
  // one representative per class, flown (wings out, flame on), nose to the right
  const reps: [MissileRole, string][] = [['srAAM', 'aim9x'], ['mrAAM', 'aim120'], ['lrAAM', 'aim54'], ['lightAShM', 'agm84'], ['heavyAShM', 'lrasm'], ['fastAShM', 'yj12'], ['pgm', 'agm65'], ['sam', ''], ['glideBomb', 'gbu31'], ['pointDef', ''], ['atgm', ''], ['torpedo', '']];
  const cols = 4, cw = W / cols, ch = H / 3;
  reps.forEach(([role, id], i) => {
    const sp = (id && STORE_BY_ID.get(id)) || missile(role, role, ROLES[role].label);
    const fm = flightModel(sp);
    const g = fm.g; g.rotation.y = Math.PI / 2; // nose to +x
    scene.add(g);
    const len = (ROLES[role].look.len) * fm.scale;
    const cam = new THREE.OrthographicCamera(-len * 0.75, len * 0.75, len * 0.75 * ch / cw, -len * 0.75 * ch / cw, 0.1, 100);
    cam.position.set(len * 0.15, len * 0.55, len * 1.3); cam.lookAt(0, 0, 0);
    const cx = (i % cols) * cw, cy = Math.floor(i / cols) * ch;
    view(cx, cy, cw, ch, cam);
    scene.remove(g);
    label(`${i + 1}. ${ROLES[role].label}`, cx + 10, cy + 8, 18);
    label(sp.name === ROLES[role].label ? '' : sp.name, cx + 10, cy + 32, 15);
  });
  out.ok = true;
} else {
  const def = ALL_VEHICLES.find((v) => v.id === q.get('id'))!;
  const m = createModel(def.id);
  if (q.get('stores') !== null) m.setStores?.(q.get('stores')!);
  for (let i = 0; i < 90; i++) animateAir(m, { cp: 0, cr: 0, cy: 0, thr: 0.3, ab: false, gear: true, ground: true, speed: 0, stall: def.stall ?? 50, t: i / 30, haze: false }, 1 / 30);
  m.lod?.forEach((o: THREE.Object3D) => (o.visible = true)); m.lodFar?.forEach((o: THREE.Object3D) => (o.visible = false));
  scene.add(m.root); m.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m.root), sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const L = Math.max(sz.z, sz.x);
  // spacing: every visible store's box; overlaps between stores on different stations; lowest point vs. the wheels
  const stores: { box: THREE.Box3; st: THREE.Object3D; id: string }[] = [];
  m.stores?.traverse((o) => { if (o.userData.store && o.visible) stores.push({ box: new THREE.Box3().setFromObject(o), st: o.parent!, id: o.userData.store }); });
  const overlaps: string[] = [];
  let minGap = Infinity;
  for (let i = 0; i < stores.length; i++) for (let j = i + 1; j < stores.length; j++) {
    const a = stores[i], b = stores[j];
    const gap = Math.max(a.box.min.x - b.box.max.x, b.box.min.x - a.box.max.x, a.box.min.y - b.box.max.y, b.box.min.y - a.box.max.y, a.box.min.z - b.box.max.z, b.box.min.z - a.box.max.z);
    if (a.st !== b.st) { minGap = Math.min(minGap, gap); if (gap < 0) overlaps.push(`${a.id}/${b.id} ${gap.toFixed(2)} m`); }
  }
  let wheelY = Infinity;
  m.gearParts.forEach((g) => { const bb = new THREE.Box3().setFromObject(g.o); if (!g.door) wheelY = Math.min(wheelY, bb.min.y); });
  const lowest = stores.reduce((a, s) => Math.min(a, s.box.min.y), Infinity);
  out.stores = stores.length; out.overlaps = overlaps; out.minGap = minGap; out.groundClear = lowest - wheelY; out.code = m.storeInfo?.code;
  // front, underside 3/4, side (nose right)
  view(0, 0, 900, 520, pc([0, c.y - 0.4, box.max.z + L * 0.95], [0, c.y - 0.6, c.z], 900, 520, 30));
  view(900, 0, 900, 520, pc([sz.x * 0.55, box.min.y - 2.4, c.z + L * 0.5], [0, box.min.y + 0.4, c.z - L * 0.05], 900, 520, 44));
  const side = new THREE.OrthographicCamera(-L * 0.56, L * 0.56, L * 0.56 * 530 / 1800, -L * 0.56 * 530 / 1800, 0.1, 500); side.position.set(200, c.y, c.z); side.lookAt(0, c.y, c.z);
  view(0, 520, 1800, 530, side);
  label(`${def.name}: ${q.get('stores')}`, 12, 8);
  label(`stores drawn ${out.stores}, overlaps ${overlaps.length}, min gap ${minGap === Infinity ? '-' : minGap.toFixed(2) + ' m'}, ground clearance ${out.groundClear.toFixed(2)} m`, 12, 36, 16);
}
(window as any).out = out;
(window as any).done = true;
