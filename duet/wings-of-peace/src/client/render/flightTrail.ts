// Trajectory line for solo practice: a camera-facing ribbon along the smoothed path the aircraft actually flew
// (shared/flight/trajectory Trail). It fades with age and turns warm where the angle of attack was high, so a
// cobra shows as a straight line under a nose that stood up, and a kulbit as a tight knot.
import * as THREE from 'three';
import type { Trail } from '../../shared/flight/trajectory';

const MAX = 1200;

export class FlightTrail {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.BufferGeometry();
  private pos = new Float32Array(MAX * 2 * 3);
  private col = new Float32Array(MAX * 2 * 4);
  private pts: { p: { x: number; y: number; z: number }; age: number; alpha: number }[] = [];
  private side = new THREE.Vector3(); private dir = new THREE.Vector3(); private view = new THREE.Vector3();
  constructor() {
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 0; i < MAX - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
  }

  update(trail: Trail, cam: THREE.Camera, visible: boolean, width = 1.4) {
    this.mesh.visible = visible;
    if (!visible) return;
    const pts = trail.smooth(5, this.pts);
    const n = Math.min(pts.length, MAX);
    const off = pts.length - n;
    for (let i = 0; i < n; i++) {
      const a = pts[off + i], b = pts[off + Math.min(n - 1, i + 1)], c = pts[off + Math.max(0, i - 1)];
      this.dir.set(b.p.x - c.p.x, b.p.y - c.p.y, b.p.z - c.p.z).normalize();
      this.view.set(cam.position.x - a.p.x, cam.position.y - a.p.y, cam.position.z - a.p.z).normalize();
      this.side.crossVectors(this.dir, this.view).normalize().multiplyScalar(width * (0.4 + 0.6 * a.age));
      const k = i * 6;
      this.pos[k] = a.p.x + this.side.x; this.pos[k + 1] = a.p.y + this.side.y; this.pos[k + 2] = a.p.z + this.side.z;
      this.pos[k + 3] = a.p.x - this.side.x; this.pos[k + 4] = a.p.y - this.side.y; this.pos[k + 5] = a.p.z - this.side.z;
      // white → amber with angle of attack (0 → 60°+), alpha by age
      const hot = Math.min(1, Math.abs(a.alpha) / 1.05);
      const r = 1, g = 1 - 0.35 * hot, bl = 1 - 0.8 * hot, al = 0.55 * a.age * a.age;
      for (let s = 0; s < 2; s++) { const j = (i * 2 + s) * 4; this.col[j] = r; this.col[j + 1] = g; this.col[j + 2] = bl; this.col[j + 3] = al; }
    }
    this.geo.setDrawRange(0, Math.max(0, n - 1) * 6);
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose() { this.geo.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
