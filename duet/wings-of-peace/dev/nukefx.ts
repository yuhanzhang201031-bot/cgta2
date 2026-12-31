// Frames of the nuclear burst effect seen from 7 km: flash, fireball, shock ring, mushroom cloud.
import * as THREE from 'three';
import { NukeFx } from '../src/client/render/nukefx';
const W = 640, H = 360, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W * 3, H * 2); document.body.append(r.domElement);
const sc = new THREE.Scene(); sc.background = new THREE.Color(0x9cc3e2); sc.fog = new THREE.Fog(0x9cc3e2, 4000, 30000);
sc.add(new THREE.HemisphereLight(0xffffff, 0x4b5b3a, 1.6)); const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(1, 2, 1); sc.add(sun);
const g = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5f7d45, roughness: 1 })); sc.add(g);
const fx = new NukeFx(sc); fx.add(0, 420, 0, 1200, 0);
const cam = new THREE.PerspectiveCamera(55, W / H, 5, 60000); cam.position.set(-11000, 900, 3500); cam.lookAt(0, 1800, 0);
const times = [0.3, 2, 6, 14, 28, 50]; let t = 0; r.setScissorTest(true);
times.forEach((T, i) => { while (t < T) { fx.update(0.05); t += 0.05; } const x = (i % 3) * W, y = (1 - Math.floor(i / 3)) * H; r.setViewport(x, y, W, H); r.setScissor(x, y, W, H); r.render(sc, cam); });
(window as any).result = r.domElement.toDataURL('image/jpeg', 0.88);
