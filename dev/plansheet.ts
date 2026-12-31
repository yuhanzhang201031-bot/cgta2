// Stores hung from station plans on the offline-only airframes: 3/4 view from below-front and a front view.
import * as THREE from 'three';
import { createModel } from '../src/client/render/models';
import { animateAir } from '../src/client/render/airanim';
import { armedDef, autoPlan, planItems, setStationPlan, itemsCode, PlanRole } from '../src/shared/armory';
import { VEHICLES } from '../src/shared/vehicles';
const q = new URLSearchParams(location.search);
const ids = q.get('ids')!.split(','), role = (q.get('role') ?? 'ground') as PlanRole, S = 340;
const custom = q.get('plan');
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(S * 3, S); document.body.append(r.domElement);
const out: Record<string, string> = {};
for (const id of ids) {
  const def = armedDef(id) ?? VEHICLES[id];
  const plan = custom ? custom.split('.') : autoPlan(def, role);
  setStationPlan(id, plan);
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0xa9bccb);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x556677, 2.4)); const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(20, 40, 30); sc.add(d);
  const m: any = createModel(id, undefined, true, false);
  for (let i = 0; i < 90; i++) animateAir(m, { cp: 0, cr: 0, cy: 0, thr: 0.8, ab: false, gear: false, ground: false, speed: 250, stall: 50, t: i / 30 }, 1 / 30);
  m.lod?.forEach((o: any) => (o.visible = true)); m.lodFar?.forEach((o: any) => (o.visible = false));
  m.setStores?.(itemsCode(planItems(def, plan)));
  sc.add(m.root); m.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m.root), c = box.getCenter(new THREE.Vector3()), R = box.getSize(new THREE.Vector3()).length() * 0.42;
  const views = [[1.0, -0.55, 1.1, R], [0, -0.05, 1, R * 0.62], [0.9, 0.2, -0.4, R * 0.55]];
  r.setScissorTest(true);
  views.forEach((v, i) => {
    const cam = new THREE.OrthographicCamera(-v[3], v[3], v[3], -v[3], 0.1, 1000);
    cam.position.set(c.x + v[0] * 100, c.y + v[1] * 100, c.z + v[2] * 100); cam.lookAt(c);
    r.setViewport(i * S, 0, S, S); r.setScissor(i * S, 0, S, S); r.render(sc, cam);
  });
  out[id] = r.domElement.toDataURL('image/jpeg', 0.88) + '|' + (m.storeInfo?.code ?? 'no stores') + '|' + plan.join('.');
}
(window as any).result = out;
