// Headless demo of the landing repair: runs the real LandRepair (sim) and RepairCrews (client) modules frame by
// frame, as the game loop would, and draws the frames with a small software rasteriser (no browser or GPU here).
// Run: npx tsx scripts/repairDemo.ts <outDir> [grade|all] [fps] [W] [H]
// Writes PNG frames per scenario plus frames.json (HUD values per frame) for the sheet/video tools.
import * as THREE from 'three';
import { PNG } from 'pngjs';
import fs from 'node:fs';
import path from 'node:path';
import { LandRepair, crewGradeFromFlags, type Damageable } from '../src/shared/landRepair';
import { RepairCrews, type CrewQuality } from '../src/client/render/repairCrew';
// @ts-ignore plain JS module from the new-jets workstream (copied next to this script for the demo only)
import { buildJet } from '../.demo/newjets/buildJet.js';
// @ts-ignore
import { SPECS } from '../.demo/newjets/specs.js';

const out = process.argv[2] ?? 'demo-out';
const only = process.argv[3] ?? 'all';
const FPS = Number(process.argv[4] ?? 10);
const W = Number(process.argv[5] ?? 640), H = Number(process.argv[6] ?? 360);
const TICK = 1 / 40;

// ------------------------------------------------------------------ rasteriser
const SUN = new THREE.Vector3(-0.45, 0.85, 0.3).normalize();
class Raster {
  col = new Float32Array(W * H * 3); z = new Float32Array(W * H); shadow = new Uint8Array(W * H);
  vp = new THREE.Matrix4(); cam = new THREE.Vector3();
  setCamera(pos: THREE.Vector3, look: THREE.Vector3, fov = 38) {
    const c = new THREE.PerspectiveCamera(fov, W / H, 0.1, 3000); c.position.copy(pos); c.lookAt(look); c.updateMatrixWorld(); c.updateProjectionMatrix();
    this.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.cam.copy(pos);
  }
  clear() {
    const inv = this.vp.clone().invert(), v = new THREE.Vector3();
    this.shadow.fill(0);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      v.set((x + 0.5) / W * 2 - 1, 1 - (y + 0.5) / H * 2, 0.5).applyMatrix4(inv).sub(this.cam).normalize();
      const i = (y * W + x) * 3, k = y * W + x;
      if (v.y < -0.001) {
        const t = -this.cam.y / v.y, gx = this.cam.x + v.x * t, gz = this.cam.z + v.z * t;
        // concrete apron with expansion joints, fading to grass
        const joint = (Math.abs(((gx % 7.5) + 7.5) % 7.5 - 3.75) > 3.68 || Math.abs(((gz % 7.5) + 7.5) % 7.5 - 3.75) > 3.68) ? 0.86 : 1;
        const apron = Math.max(0, Math.min(1, (60 - Math.hypot(gx, gz)) / 15));
        const fog = 1 - Math.exp(-t * 0.004);
        const base = [0.5 * apron + 0.3 * (1 - apron), 0.5 * apron + 0.42 * (1 - apron), 0.48 * apron + 0.22 * (1 - apron)];
        for (let c = 0; c < 3; c++) this.col[i + c] = base[c] * joint * (1 - fog) + [0.72, 0.8, 0.88][c] * fog;
        const p = new THREE.Vector4(gx, 0, gz, 1).applyMatrix4(this.vp); this.z[k] = p.z / p.w;
      } else {
        const s = Math.pow(Math.max(0, v.y), 0.5);
        this.col[i] = 0.75 + (0.4 - 0.75) * s; this.col[i + 1] = 0.82 + (0.58 - 0.82) * s; this.col[i + 2] = 0.9 + (0.82 - 0.9) * s; this.z[k] = 2;
      }
    }
  }
  private proj(p: THREE.Vector3) { const v = new THREE.Vector4(p.x, p.y, p.z, 1).applyMatrix4(this.vp); return v; }
  private tri(a: THREE.Vector4, b: THREE.Vector4, c: THREE.Vector4, shade: number[] | null) {
    if (a.w < 0.1 || b.w < 0.1 || c.w < 0.1) return;
    const sx = (v: THREE.Vector4) => (v.x / v.w * 0.5 + 0.5) * W, sy = (v: THREE.Vector4) => (1 - (v.y / v.w * 0.5 + 0.5)) * H;
    const x0 = sx(a), y0 = sy(a), x1 = sx(b), y1 = sy(b), x2 = sx(c), y2 = sy(c);
    const z0 = a.z / a.w, z1 = b.z / b.w, z2 = c.z / c.w;
    const area = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0); if (Math.abs(area) < 1e-9) return;
    const minx = Math.max(0, Math.floor(Math.min(x0, x1, x2))), maxx = Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2)));
    const miny = Math.max(0, Math.floor(Math.min(y0, y1, y2))), maxy = Math.min(H - 1, Math.ceil(Math.max(y0, y1, y2)));
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = ((x1 - px) * (y2 - py) - (y1 - py) * (x2 - px)) / area, w1 = ((x2 - px) * (y0 - py) - (y2 - py) * (x0 - px)) / area, w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const k = y * W + x;
      if (!shade) { if (this.z[k] > 0.9999 || this.z[k] < 2) this.shadow[k] = 1; continue; }
      const z = w0 * z0 + w1 * z1 + w2 * z2; if (z >= this.z[k]) continue;
      this.z[k] = z; const i = k * 3; this.col[i] = shade[0]; this.col[i + 1] = shade[1]; this.col[i + 2] = shade[2];
    }
  }
  /** pass 0: planar shadows on the ground, pass 1: shaded geometry */
  draw(scene: THREE.Object3D, pass: 0 | 1) {
    scene.updateMatrixWorld(true);
    const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), n = new THREE.Vector3(), col = new THREE.Color(), ic = new THREE.Color(1, 1, 1);
    const M = new THREE.Matrix4(), IM = new THREE.Matrix4();
    const flat = (p: THREE.Vector3) => p.set(p.x - SUN.x * p.y / SUN.y, 0.01, p.z - SUN.z * p.y / SUN.y);
    scene.traverseVisible((o: any) => {
      if (!o.isMesh) return;
      const g = o.geometry as THREE.BufferGeometry, pos = g.attributes.position, vc = g.attributes.color, idx = g.index;
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      const base = mat.color ? mat.color : new THREE.Color(1, 1, 1);
      const inst = o.isInstancedMesh ? o.count : 1;
      const ntri = (idx ? idx.count : pos.count) / 3;
      for (let j = 0; j < inst; j++) {
        if (o.isInstancedMesh) { o.getMatrixAt(j, IM); M.multiplyMatrices(o.matrixWorld, IM); if (o.instanceColor) o.getColorAt(j, ic); else ic.setRGB(1, 1, 1); } else { M.copy(o.matrixWorld); ic.setRGB(1, 1, 1); }
        for (let t = 0; t < ntri; t++) {
          const ia = idx ? idx.getX(t * 3) : t * 3, ib = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, ic2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
          A.fromBufferAttribute(pos, ia).applyMatrix4(M); B.fromBufferAttribute(pos, ib).applyMatrix4(M); C.fromBufferAttribute(pos, ic2).applyMatrix4(M);
          if (pass === 0) { if (A.y < 0.05 && B.y < 0.05 && C.y < 0.05) continue; this.tri(this.proj(flat(A)), this.proj(flat(B)), this.proj(flat(C)), null); continue; }
          n.subVectors(B, A).cross(new THREE.Vector3().subVectors(C, A)).normalize();
          const mid = new THREE.Vector3().addVectors(A, B).add(C).multiplyScalar(1 / 3);
          if (n.dot(new THREE.Vector3().subVectors(this.cam, mid)) < 0) n.negate(); // two-sided lighting
          if (vc) col.setRGB((vc.getX(ia) + vc.getX(ib) + vc.getX(ic2)) / 3, (vc.getY(ia) + vc.getY(ib) + vc.getY(ic2)) / 3, (vc.getZ(ia) + vc.getZ(ib) + vc.getZ(ic2)) / 3); else col.setRGB(1, 1, 1);
          col.multiply(base).multiply(ic);
          const l = 0.42 + 0.25 * (n.y * 0.5 + 0.5) + 0.7 * Math.max(0, n.dot(SUN));
          const fog = 1 - Math.exp(-mid.distanceTo(this.cam) * 0.004);
          this.tri(this.proj(A), this.proj(B), this.proj(C), [col.r * l * (1 - fog) + 0.72 * fog, col.g * l * (1 - fog) + 0.8 * fog, col.b * l * (1 - fog) + 0.88 * fog]);
        }
      }
    });
    if (pass === 0) for (let k = 0; k < W * H; k++) if (this.shadow[k]) { const i = k * 3; this.col[i] *= 0.55; this.col[i + 1] *= 0.56; this.col[i + 2] *= 0.6; }
  }
  save(file: string) {
    const png = new PNG({ width: W, height: H });
    const enc = (c: number) => Math.max(0, Math.min(255, Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 0.92)));
    for (let k = 0; k < W * H; k++) { png.data[k * 4] = enc(this.col[k * 3] ** 2.2); png.data[k * 4 + 1] = enc(this.col[k * 3 + 1] ** 2.2); png.data[k * 4 + 2] = enc(this.col[k * 3 + 2] ** 2.2); png.data[k * 4 + 3] = 255; }
    fs.writeFileSync(file, PNG.sync.write(png));
  }
}

// ------------------------------------------------------------------ scene
const spec = SPECS.find((s: any) => s.id === 'mig29');
const jet: THREE.Object3D = buildJet(spec).root;
jet.traverse((o: any) => { if (o.userData?.role === 'lodfar') o.visible = false; });
const bb = new THREE.Box3().setFromObject(jet);
const plane = { len: spec.real.L, span: spec.real.span };
const holder = new THREE.Group(); holder.add(jet); jet.position.y = -bb.min.y;

interface Scenario { id: string; label: string; damage: () => Damageable; secs: number; thrAt?: number; quality?: CrewQuality; cams: [number, number, number][] }
const scen: Scenario[] = [
  { id: 'minor', label: '小修', damage: () => ({ hp: 230, maxHp: 250, mods: { engine: 1, control: 1, wing: 1 }, fire: 0 }), secs: 4 },
  { id: 'medium', label: '中修', damage: () => ({ hp: 180, maxHp: 250, mods: { engine: 1, control: 1, wing: 0.5 }, fire: 0 }), secs: 8 },
  { id: 'major', label: '大修', damage: () => ({ hp: 80, maxHp: 250, mods: { engine: 0, control: 0.5, wing: 1 }, fire: 4 }), secs: 13 },
  { id: 'cancel', label: '中途推油门', damage: () => ({ hp: 160, maxHp: 250, mods: { engine: 1, control: 1, wing: 1 }, fire: 0 }), secs: 6, thrAt: 3 },
  { id: 'major-low', label: '大修·低画质', damage: () => ({ hp: 80, maxHp: 250, mods: { engine: 0, control: 1, wing: 1 }, fire: 0 }), secs: 12, quality: 'low' },
];

fs.mkdirSync(out, { recursive: true });
const rs = new Raster();
const meta: any = {};
for (const sc of scen) {
  if (only !== 'all' && only !== sc.id) continue;
  const dir = path.join(out, sc.id); fs.mkdirSync(dir, { recursive: true });
  const scene = new THREE.Scene(); scene.add(holder);
  const crews = new RepairCrews(sc.quality ?? 'high'); scene.add(crews.group);
  const rep = new LandRepair(); const dmg = sc.damage();
  const CAM = process.env.CAM ?? 'wide';
  const camPos = CAM === 'close' ? new THREE.Vector3(11, 3.2, 9) : CAM === 'rear' ? new THREE.Vector3(-14, 5, -17) : CAM === 'phone' ? new THREE.Vector3(0, 7, -32) : new THREE.Vector3(20, 8.5, 15);
  const look = CAM === 'close' ? new THREE.Vector3(0, 1.0, 0.5) : CAM === 'phone' ? new THREE.Vector3(0, 2.5, 0) : new THREE.Vector3(0, 1.0, -1.0);
  const frames: any[] = [];
  // 1.6 s landing roll to a stop, then the repair; time 0 = the moment it stops
  const pre = 1.6, total = pre + sc.secs, every = Math.round(1 / FPS / TICK);
  let speed = 14;
  for (let i = 0, t = -pre; t < sc.secs; i++, t += TICK) {
    speed = t < 0 ? Math.max(0, 14 * (-t / pre)) : 0;
    const thr = sc.thrAt !== undefined && t >= sc.thrAt ? 0.7 : 0;
    // rolls forward (+Z) to the origin
    const zpos = t < 0 ? -0.5 * 14 / pre * t * t : 0, pz = t >= (sc.thrAt ?? 1e9) ? 0.5 * 3 * (t - sc.thrAt!) ** 2 : zpos;
    const sp = t >= (sc.thrAt ?? 1e9) ? 3 * (t - sc.thrAt!) : speed;
    holder.position.set(0, 0, sc.thrAt !== undefined && t >= sc.thrAt ? pz : zpos);
    const ev = rep.update({ damage: dmg, onGround: true, speed: sp, throttle: thr, dt: TICK });
    const flags = rep.flags();
    crews.track(1, crewGradeFromFlags(flags), sp < 3, holder.position, 0, 0, plane);
    crews.update(TICK, camPos);
    if (i % every === 0) {
      rs.setCamera(camPos, look); rs.clear(); rs.draw(scene, 0); rs.draw(scene, 1);
      const n = String(frames.length).padStart(4, '0'); rs.save(path.join(dir, `f${n}.png`));
      frames.push({ t: +t.toFixed(3), hud: rep.hud(), people: crews.drawnPeople, ev: ev?.type ?? null, hp: Math.round(dmg.hp) });
    }
  }
  meta[sc.id] = { label: sc.label, fps: FPS, frames };
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta[sc.id]));
  crews.dispose();
  console.log(sc.id, frames.length, 'frames');
}
fs.writeFileSync(path.join(out, 'frames.json'), JSON.stringify(meta));
