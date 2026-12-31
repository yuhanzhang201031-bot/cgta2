import * as THREE from 'three';
import { ALL_VEHICLES } from '../src/shared/vehicles';
import { createModel } from '../src/client/render/models';
import { skinsFor } from '../src/shared/skins';
const params = new URLSearchParams(location.search);
const filter = params.get('cls');
const view = params.get('view') ?? 'iso';
const r = new THREE.WebGLRenderer({ antialias: true });
r.setSize(1600, 1000); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
document.body.appendChild(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8aa4c0);
const pm = new THREE.PMREMGenerator(r);
const envScene = new THREE.Scene(); envScene.background = new THREE.Color(0x9ab4d0);
const h = new THREE.HemisphereLight(0xffffff, 0x445566, 3); envScene.add(h);
scene.environment = pm.fromScene(envScene).texture;
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.position.set(30, 50, 20); scene.add(sun);
scene.add(new THREE.HemisphereLight(0xffffff, 0x404040, 0.5));
const ids = params.get('ids')?.split(',');
const base = ALL_VEHICLES.filter(v => ids ? ids.includes(v.id) : !filter || v.cls === filter || (filter === 'ground' && ['tank','atgm','laser'].includes(v.cls)));
// ?skins=1 lays out every paint scheme of the listed vehicles; ?skin=<id> paints all of them in one scheme
const allSkins = params.get('skins') === '1';
const entries = base.flatMap(v => allSkins ? skinsFor(v).map(sk => ({ v, sk })) : [{ v, sk: params.get('skin') ?? undefined }]);
const list = entries.map(e => e.v);
const cols = Math.ceil(Math.sqrt(list.length * 1.6));
const size = Math.max(...list.map(v => v.cls === 'battleship' || v.cls === 'destroyer' ? 280 : v.size)) * 1.15;
entries.forEach(({ v, sk }, i) => {
  const m = createModel(v.id, sk);
  const x = (i % cols) * size, z = -Math.floor(i / cols) * size;
  m.root.position.set(x, 0, z);
  if (m.gear) m.gear.visible = true;
  m.flames.forEach(f => f.visible = true);
  if (m.turret) m.turret.rotation.y = 0.5;
  if (m.gun) m.gun.rotation.x = -0.15;
  scene.add(m.root);
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.font = '28px sans-serif'; g.fillText(v.name + (allSkins ? ' · ' + sk : ''), 4, 40);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) })); sp.scale.set(size * 0.8, size * 0.2, 1); sp.position.set(x, size * 0.45, z); if (params.get('tiles') !== '1') scene.add(sp);
});
const rows = Math.ceil(list.length / cols);
const cx = (cols - 1) * size / 2, cz = -(rows - 1) * size / 2;
const cam = new THREE.PerspectiveCamera(40, 1.6, 1, 50000);
const D = Math.max(cols, rows) * size * 1.25;
if (view === 'top') cam.position.set(cx, D * 1.2, cz + 1); else if (view === 'side') cam.position.set(cx + D * 1.1, size * 0.3, cz); else if (view === 'front') cam.position.set(cx, D * 0.3, cz + D); else cam.position.set(cx + D * 0.6, D * 0.55, cz + D * 0.7);
cam.lookAt(cx, 0, cz);
if (params.get('tiles') === '1') {
  // one viewport per vehicle, each framed on its own model (?view=iso|top|side|front|rear)
  const n = list.length, tc = Math.ceil(Math.sqrt(n * 1.6)), tr = Math.ceil(n / tc);
  const tw = Math.floor(1600 / tc), th = Math.floor(1000 / tr);
  r.setScissorTest(true); r.autoClear = false; r.clear();
  entries.forEach(({ v }, i) => {
    const x = (i % cols) * size, z = -Math.floor(i / cols) * size;
    const S = ((v.cls === 'battleship' || v.cls === 'destroyer' || v.cls === 'cruiser' || v.cls === 'frigate') ? (v.shape.L as number) * 0.75 : v.size * 1.15) * Number(params.get('zoom') ?? 1);
    const vx = (i % tc) * tw, vy = 1000 - (Math.floor(i / tc) + 1) * th;
    r.setViewport(vx, vy, tw, th); r.setScissor(vx, vy, tw, th);
    cam.aspect = tw / th; cam.updateProjectionMatrix();
    const o: Record<string, [number, number, number]> = { iso: [S * 0.8, S * 0.45, S * 0.75], top: [0.01, S * 1.5, 0], side: [S * 1.45, S * 0.02, 0], front: [S * 0.25, S * 0.15, S * 1.3], rear: [-S * 0.5, S * 0.3, -S * 1.1], low: [S * 0.8, -S * 0.25, S * 0.6] };
    const vv = o[view] ?? o.iso;
    cam.position.set(x + vv[0], vv[1] + (v.cls === 'jet' ? 0 : S * 0.05), z + vv[2]); cam.lookAt(x, v.cls === 'jet' ? 0 : S * 0.06, z);
    r.render(scene, cam);
  });
} else if (params.get('cams')) {
  // ?cams=px,py,pz,lx,ly,lz,fov;... renders up to four custom close-up views of the first vehicle
  const cs = params.get('cams')!.split(';').map((c) => c.split(',').map(Number));
  const n = cs.length, tc = n > 1 ? 2 : 1, trr = Math.ceil(n / tc), tw = 1600 / tc, th = 1000 / trr;
  r.setScissorTest(true); r.autoClear = false; r.clear();
  cs.forEach((c, k) => {
    const vx = (k % tc) * tw, vy = 1000 - (Math.floor(k / tc) + 1) * th;
    r.setViewport(vx, vy, tw, th); r.setScissor(vx, vy, tw, th);
    cam.fov = c[6] || 40; cam.near = 0.2; cam.aspect = tw / th; cam.updateProjectionMatrix();
    cam.position.set(c[0], c[1], c[2]); cam.lookAt(c[3], c[4], c[5]);
    r.render(scene, cam);
  });
} else if (list.length === 1 && !allSkins) {
  const v = list[0]; const S = ((v.cls === 'battleship' || v.cls === 'destroyer') ? 280 : v.size) * Number(params.get('zoom') ?? 1);
  const views: [number, number, number][] = [[S * 0.9, S * 0.55, S * 0.9], [0.01, S * 1.6, 0], [S * 1.4, S * 0.05, 0], [0, S * 0.2, S * 1.3]];
  r.setScissorTest(true); r.autoClear = false; r.clear();
  views.forEach((vv, k) => {
    const x = (k % 2) * 800, y = (k < 2 ? 500 : 0);
    r.setViewport(x, y, 800, 500); r.setScissor(x, y, 800, 500);
    cam.aspect = 1.6; cam.updateProjectionMatrix();
    const oz = Number(params.get('cz') ?? 0); cam.position.set(vv[0], vv[1] + (v.cls === 'jet' ? 0 : S * 0.05), vv[2] + oz); cam.lookAt(0, v.cls === 'jet' ? 0 : S * 0.06, oz);
    r.render(scene, cam);
  });
} else r.render(scene, cam);
(window as any).done = true;
