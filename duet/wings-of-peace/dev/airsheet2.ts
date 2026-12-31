// Contact sheet of aircraft models: per id, 4 views (3/4 front, top, side, rear-low) gear up in flight pose.
import * as THREE from 'three';
import { createModel } from '../src/client/render/models';
import { animateAir } from '../src/client/render/airanim';
import { formalAirframes } from '../src/client/formalAirLooks';
const q = new URLSearchParams(location.search);
const ids = q.get('ids')?.split(',') ?? formalAirframes.map((v) => v.id);
const gear = q.get('gear') === '1', S = Number(q.get('s') ?? 260);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(S * 4, S); document.body.append(r.domElement);
const out: Record<string, string> = {};
for (const id of ids) {
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x9fb3c4);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2)); const d = new THREE.DirectionalLight(0xffffff, 2.5); d.position.set(30, 60, 20); sc.add(d);
  let m: any;
  try { m = createModel(id, undefined, true, false); } catch (e) { out[id] = 'ERR ' + e; continue; }
  const def = formalAirframes.find((v) => v.id === id) as any;
  for (let i = 0; i < 120; i++) try { animateAir(m, { cp: 0, cr: 0, cy: 0, thr: 0.8, ab: false, gear, ground: false, speed: gear ? 90 : 250, stall: def?.stall ?? 50, t: i / 30 }, 1 / 30); } catch { break; }
  m.lod?.forEach((o: THREE.Object3D) => (o.visible = true)); m.lodFar?.forEach((o: THREE.Object3D) => (o.visible = false));
  sc.add(m.root); m.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m.root), c = box.getCenter(new THREE.Vector3()), R = box.getSize(new THREE.Vector3()).length() * 0.55;
  const cam = new THREE.OrthographicCamera(-R, R, R, -R, 0.1, 1000);
  const views = [[1, 0.6, 1.2], [0, 1, 0.0001], [1, 0, 0], [-0.6, -0.35, -1.2]];
  r.setScissorTest(true);
  views.forEach((v, i) => {
    cam.position.set(c.x + v[0] * 100, c.y + v[1] * 100, c.z + v[2] * 100); cam.up.set(0, i === 1 ? 0 : 1, i === 1 ? -1 : 0); cam.lookAt(c);
    r.setViewport(i * S, 0, S, S); r.setScissor(i * S, 0, S, S); r.render(sc, cam);
  });
  out[id] = r.domElement.toDataURL('image/jpeg', 0.85);
}
(window as any).result = out;
