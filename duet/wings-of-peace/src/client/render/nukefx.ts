// Nuclear air-burst effect (game visual, not a physical model): white flash, a rising fireball that cools from
// white to orange to dark red, a condensation dome, a ground shockwave ring, a base surge of dust and a billowing
// mushroom cloud (lumpy puffs for the cap, the rolling skirt and the stem) that climbs for about 40 s and drifts off.
// Everything is created per blast and disposed when it ends.
import * as THREE from 'three';

const LIFE = 90;
const smooth = (a: number, b: number, t: number) => THREE.MathUtils.smoothstep(t, a, b);

/** A lumpy cloud puff: an icosphere pushed in and out by a few sine waves. */
function lumpy(seed: number) {
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 3.1 + seed) * Math.sin(v.y * 2.7 + seed * 1.7) * Math.sin(v.z * 3.3 + seed * 0.6);
    v.multiplyScalar(1 + 0.22 * n + 0.08 * Math.sin(v.x * 7 + v.z * 5 + seed));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const PUFFS = [0, 1, 2, 3].map((k) => lumpy(k * 2.3 + 0.7));
const sphere = new THREE.SphereGeometry(1, 32, 20);
const ringGeo = new THREE.RingGeometry(0.93, 1, 128).rotateX(-Math.PI / 2);

interface Puff { m: THREE.Mesh; base: THREE.Vector3; s: number; ph: number }
interface Blast {
  t: number; x: number; y: number; z: number; gy: number; R: number;
  g: THREE.Group; light: THREE.PointLight;
  flash: THREE.Mesh; halo: THREE.Mesh; ball: THREE.Mesh; dome: THREE.Mesh; ring: THREE.Mesh;
  cap: THREE.Group; capPuffs: Puff[]; stem: THREE.Group; stemPuffs: Puff[]; surge: THREE.Group; surgePuffs: Puff[];
  smoke: THREE.MeshStandardMaterial; dark: THREE.MeshStandardMaterial; dust: THREE.MeshStandardMaterial;
  mats: THREE.Material[];
}

export class NukeFx {
  private list: Blast[] = [];
  constructor(private scene: THREE.Scene) {}

  add(x: number, y: number, z: number, R: number, groundY: number) {
    const g = new THREE.Group(); this.scene.add(g);
    const glow = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const cloud = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0, transparent: true, depthWrite: false, flatShading: false });
    const flashM = glow(0xffffff), haloM = glow(0xfff0c8), ballM = glow(0xffd28a);
    const domeM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const ringM = new THREE.MeshBasicMaterial({ color: 0xf6eedd, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const smoke = cloud(0xb3a493), dark = cloud(0x8a7a6a), dust = cloud(0xa89a84);
    const mesh = (geo: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = g) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; parent.add(o); return o; };
    const flash = mesh(sphere, flashM), halo = mesh(sphere, haloM), ball = mesh(sphere, ballM), dome = mesh(sphere, domeM), ring = mesh(ringGeo, ringM);
    for (const o of [flash, halo, ball, dome]) o.position.set(x, y, z);
    ring.position.set(x, groundY + 3, z);
    const rnd = (() => { let s = 1234; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    const puffs = (parent: THREE.Group, list: [number, number, number, number][], m: THREE.Material) => list.map(([px, py, pz, s], i) => {
      const o = mesh(PUFFS[i % 4], m, parent); o.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
      return { m: o, base: new THREE.Vector3(px, py, pz), s, ph: rnd() * 6.28 };
    });
    // cap: a domed crown of puffs over a rolling torus of puffs (unit radius, scaled per frame)
    const cap = new THREE.Group(); g.add(cap); cap.position.set(x, y, z);
    const capList: [number, number, number, number][] = [[0, 0.35, 0, 0.62]];
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; capList.push([Math.cos(a) * 0.38, 0.28 + rnd() * 0.1, Math.sin(a) * 0.38, 0.45]); }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283 + 0.2; capList.push([Math.cos(a) * 0.78, -0.02 + rnd() * 0.08, Math.sin(a) * 0.78, 0.36]); }
    const capPuffs = puffs(cap, capList, smoke);
    // the skirt under the crown is darker, the stem lighter and narrower toward the top
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + 0.4; capPuffs.push(...puffs(cap, [[Math.cos(a) * 0.62, -0.2, Math.sin(a) * 0.62, 0.3]], dark)); }
    const stem = new THREE.Group(); g.add(stem); stem.position.set(x, groundY, z);
    const stemList: [number, number, number, number][] = [];
    for (let i = 0; i < 12; i++) { const h = i / 11; stemList.push([(rnd() - 0.5) * 0.15, h, (rnd() - 0.5) * 0.15, 1 - 0.45 * h]); }
    const stemPuffs = puffs(stem, stemList, smoke);
    // base surge: a ring of dust rolling outward over the ground
    const surge = new THREE.Group(); g.add(surge); surge.position.set(x, groundY, z);
    const surgeList: [number, number, number, number][] = [];
    for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; surgeList.push([Math.cos(a), 0.05, Math.sin(a), 0.16 + rnd() * 0.08]); }
    const surgePuffs = puffs(surge, surgeList, dust);
    const light = new THREE.PointLight(0xfff1d0, 0, R * 14, 1.2); light.position.set(x, y, z); g.add(light);
    this.list.push({ t: 0, x, y, z, gy: groundY, R, g, light, flash, halo, ball, dome, ring, cap, capPuffs, stem, stemPuffs, surge, surgePuffs, smoke, dark, dust,
      mats: [flashM, haloM, ballM, domeM, ringM, smoke, dark, dust] });
  }

  update(dt: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i]; b.t += dt;
      const t = b.t, R = b.R;
      if (t > LIFE) { this.scene.remove(b.g); b.mats.forEach((m) => m.dispose()); b.light.dispose(); this.list.splice(i, 1); continue; }
      const op = (m: THREE.Mesh | THREE.Material, v: number) => {
        const mat = (m as THREE.Mesh).isMesh ? (m as THREE.Mesh).material as THREE.Material & { opacity: number } : m as THREE.Material & { opacity: number };
        mat.opacity = Math.max(0, Math.min(1, v)); if ((m as THREE.Mesh).isMesh) (m as THREE.Mesh).visible = v > 0.003;
      };
      // flash and halo: a white ball and a wide glow that swell in half a second and fade
      b.flash.scale.setScalar(R * 0.35 * smooth(0, 0.4, t) + 1); op(b.flash, 1 - smooth(0.15, 1.8, t));
      b.halo.scale.setScalar(R * 1.6 * smooth(0, 0.8, t) + 1); op(b.halo, 0.45 * (1 - smooth(0.2, 3, t)));
      b.light.intensity = 1.2e7 * (1 - smooth(0, 3, t)) + 5e5 * (1 - smooth(3, 16, t));
      // the cloud head climbs about 3.5 km in 40 s
      const head = b.y + 3500 * smooth(0, 40, t) ** 0.8;
      b.ball.position.y = head;
      b.ball.scale.setScalar(R * (0.14 + 0.16 * smooth(0, 4, t)));
      (b.ball.material as THREE.MeshBasicMaterial).color.setRGB(1, 0.88 - 0.6 * smooth(1, 10, t), 0.6 - 0.55 * smooth(0.5, 6, t));
      op(b.ball, 1 - smooth(8, 22, t));
      // condensation dome and ground shock ring
      b.dome.scale.setScalar(R * 1.0 * smooth(0, 1.4, t) + 1); op(b.dome, 0.3 * (1 - smooth(0.4, 1.8, t)));
      b.ring.scale.setScalar(R * 2.2 * smooth(0, 6, t) + 1); op(b.ring, 0.8 * (1 - smooth(1, 6.5, t)));
      // mushroom cloud
      const fade = 1 - smooth(55, LIFE, t);
      const capR = R * (0.25 + 1.05 * smooth(0.5, 40, t));
      b.cap.position.y = head; b.cap.scale.set(capR, capR * 0.8, capR);
      const roll = t * 0.25;
      for (const p of b.capPuffs) {
        // puffs churn slowly about their place and swell as the cap grows
        p.m.position.set(p.base.x + 0.03 * Math.sin(roll + p.ph), p.base.y + 0.03 * Math.cos(roll * 1.3 + p.ph), p.base.z + 0.03 * Math.cos(roll + p.ph));
        p.m.scale.setScalar(p.s * (0.9 + 0.12 * Math.sin(roll * 0.7 + p.ph)));
        p.m.rotation.y += dt * 0.05;
      }
      op(b.smoke, 0.95 * smooth(0.5, 3, t) * fade); op(b.dark, 0.9 * smooth(1, 4, t) * fade);
      for (const p of b.capPuffs) p.m.visible = b.smoke.opacity > 0.003;
      const stemH = Math.max(1, head - b.gy - capR * 0.35), stemR = R * (0.13 + 0.2 * smooth(2, 30, t));
      b.stem.scale.set(stemR, stemH, stemR);
      for (const p of b.stemPuffs) { p.m.position.copy(p.base); p.m.scale.set(p.s, (p.s / Math.max(1, stemH / stemR)) * 2.2, p.s); p.m.visible = b.smoke.opacity > 0.003 && t > 1.5; }
      // base surge rolls out to about the blast radius and settles
      const sr = R * (0.2 + 1.3 * smooth(0.5, 12, t));
      b.surge.scale.set(sr, R * 0.9, sr);
      for (const p of b.surgePuffs) { p.m.position.copy(p.base); p.m.scale.set(p.s, p.s * 0.6, p.s); }
      op(b.dust, 0.85 * smooth(0.6, 3, t) * (1 - smooth(25, 60, t)));
      for (const p of b.surgePuffs) p.m.visible = b.dust.opacity > 0.003;
      // glow from inside the young cloud
      const hot = 1 - smooth(4, 20, t);
      for (const m of [b.smoke, b.dark]) m.emissive.setRGB(0.95 * hot, 0.4 * hot, 0.1 * hot);
      // drift with the wind
      b.g.position.x = 4 * Math.max(0, t - 12);
    }
  }
}
