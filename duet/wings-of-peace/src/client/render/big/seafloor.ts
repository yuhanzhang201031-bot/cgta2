// Depth of the sea for the water shader on the streamed map: a window round the camera, refilled a few rows a
// frame, and the whole map at 400 m beyond it (too coarse for shorelines: the shader draws no shallows there).
import * as THREE from 'three';
import { BASE_N, ROOT_HALF } from '../../../shared/big/format';
import type { BigWorld } from '../../../shared/big/bigworld';

const ROWS = 24;
const half = THREE.DataUtils.toHalfFloat;
const tex = (d: Uint16Array, n: number) => { const t = new THREE.DataTexture(d, n, n, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };

export class SeaFloor {
  near: THREE.DataTexture; far: THREE.DataTexture;
  /** centre x, centre z, half width, texel factor (N - 1) / N */
  win = new THREE.Vector4(0, 0, 1, 1);
  farWin = new THREE.Vector2();
  private work: Uint16Array; private row = -1; private next = { x: 0, z: 0, cell: 12.5 }; private at = { x: NaN, z: NaN, cell: 0, t: 0, seen: -1 };
  constructor(private w: BigWorld, private N: number) {
    this.work = new Uint16Array(N * N); this.win.w = (N - 1) / N;
    this.near = tex(new Uint16Array(N * N).fill(half(-40)), N);
    const step = 2, F = BASE_N / step + 1, d = new Uint16Array(F * F), b = w.store.base;
    for (let j = 0; j < F; j++) for (let i = 0; i < F; i++) {
      // shallowest of the neighbourhood would eat narrow sounds; take the node itself
      d[j * F + i] = half(b[j * step * (BASE_N + 1) + i * step] * 0.1);
    }
    this.far = tex(d, F); this.farWin.set(ROOT_HALF, (F - 1) / F);
  }

  follow(cam: THREE.Vector3) {
    const N = this.N;
    if (this.row < 0) {
      // a wider, coarser window from higher up
      const cell = (cam.y > 2400 ? 50 : cam.y > 500 ? 25 : 12.5), a = this.at, now = performance.now();
      const moved = Math.max(Math.abs(cam.x - a.x), Math.abs(cam.z - a.z)) > cell * N * 0.08;
      // tiles that arrive after the window was filled change its shoreline: fill it again now and then
      const loaded = this.w.store.stats.loaded;
      if (!(moved || cell !== a.cell || Number.isNaN(a.x) || (loaded !== a.seen && now - a.t > 1500))) return;
      a.seen = loaded; a.t = now;
      this.next = { x: Math.round(cam.x / cell) * cell, z: Math.round(cam.z / cell) * cell, cell }; this.row = 0;
    }
    const { x, z, cell } = this.next, x0 = x - (N - 1) / 2 * cell, z0 = z - (N - 1) / 2 * cell, s = this.w.store, end = Math.min(N, this.row + ROWS);
    for (let j = this.row; j < end; j++) for (let i = 0; i < N; i++) this.work[j * N + i] = half(Math.max(-300, Math.min(3000, s.height(x0 + i * cell, z0 + j * cell))));
    this.row = end;
    if (end < N) return;
    (this.near.image.data as Uint16Array).set(this.work); this.near.needsUpdate = true;
    this.win.set(x, z, (N - 1) / 2 * cell, (N - 1) / N);
    this.at.x = x; this.at.z = z; this.at.cell = cell; this.row = -1;
  }
  dispose() { this.near.dispose(); this.far.dispose(); }
}
