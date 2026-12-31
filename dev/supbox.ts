// Superstructure hit boxes from the drawn ship models. For each ship: a 1 m height map of everything above the deck
// except the hull and the trainable mounts (turrets, guns, directors), a 3 m opening to drop masts, rails and
// yards, then a two-tier box decomposition along the ship: the wide low deckhouses and the narrow tall towers and
// funnels. Writes window.result = { id: [[cx, cy, cz, sx, sy, sz], ...] } in the ship's own coordinates.
import * as THREE from 'three';
import { VEHICLES, isNaval } from '../src/shared/vehicles';
import { createModel } from '../src/client/render/models';
import { hullForm, hullDeckY } from '../src/shared/hull';
const q = new URLSearchParams(location.search);
const ids = q.get('ids')?.split(',') ?? Object.values(VEHICLES).filter((d) => isNaval(d.cls) && typeof d.shape.L === 'number').map((d) => d.id);
const RES = 1, MIN_H = 1.2, TOL = 2;
const result: Record<string, number[][]> = {}, houses: Record<string, number[][]> = {};
const MOUNT = /^(myaw|mpitch|mbar|adv|adhead|fyaw|fpitch)/;
for (const id of ids) {
  const def = VEHICLES[id], form = hullForm(def), L = form.L;
  const m = createModel(id);
  m.root.updateMatrixWorld(true);
  const nx = Math.ceil(form.B * 1.3 / RES), nz = Math.ceil(L * 1.1 / RES), x0 = -nx * RES / 2, z0 = -nz * RES / 2;
  const Hm = new Float32Array(nx * nz).fill(-1e9);
  const deck = (z: number) => hullDeckY(form, (z + L / 2) / L);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();
  m.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    // near detail only, and nothing that trains or elevates
    for (let q: THREE.Object3D | null = o; q; q = q.parent) {
      const role = q.userData.role ?? '';
      if (MOUNT.test(role) || role === 'lodfar' || role === 'farbody' || role === 'wheelset' || !q.visible) return;
    }
    const g = mesh.geometry, pos = g.attributes.position, idx = g.index;
    const n = idx ? idx.count : pos.count;
    const mw = mesh.matrixWorld;
    const v = (i: number, out: THREE.Vector3) => out.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(mw);
    for (let i = 0; i + 2 < n; i += 3) {
      v(i, a); v(i + 1, b); v(i + 2, c);
      const span = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
      const k = Math.max(1, Math.ceil(span / (RES * 0.5)));
      for (let u = 0; u <= k; u++) for (let w = 0; w <= k - u; w++) {
        const s = u / k, t = w / k;
        p.copy(a).multiplyScalar(1 - s - t).addScaledVector(b, s).addScaledVector(c, t);
        if (p.y < deck(p.z) + 0.3) continue;
        const ix = Math.floor((p.x - x0) / RES), iz = Math.floor((p.z - z0) / RES);
        if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) continue;
        const j = iz * nx + ix; if (p.y > Hm[j]) Hm[j] = p.y;
      }
    }
  });
  // opening (erode then dilate, 3x3): thin masts, rails, yards and guns go, blocks and funnels stay
  const morph = (src: Float32Array, f: (x: number, y: number) => number, init: number) => {
    const out = new Float32Array(src.length);
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      let r = init;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const X = ix + dx, Z = iz + dz;
        r = f(r, X < 0 || Z < 0 || X >= nx || Z >= nz ? -1e9 : src[Z * nx + X]);
      }
      out[iz * nx + ix] = r;
    }
    return out;
  };
  const O = morph(morph(Hm, Math.min, 1e9), Math.max, -1e9);
  // per 1 m slice along the ship: the base tier (everything standing MIN_H above the deck) and the upper tier
  // (what stands 2.5 m above the base tier's typical height)
  type Row = { z: number; d: number; x0: number; x1: number; h: number } | null;
  const tier = (iz: number, floor: (zc: number) => number, pct: number): Row => {
    const zc = z0 + (iz + 0.5) * RES, d = deck(zc), f = floor(zc);
    const hs: number[] = []; let lo = Infinity, hi = -Infinity;
    for (let ix = 0; ix < nx; ix++) { const h = O[iz * nx + ix]; if (h > f) { hs.push(h); lo = Math.min(lo, ix); hi = Math.max(hi, ix); } }
    if (hs.length < 2) return null;
    hs.sort((p, q) => p - q);
    return { z: zc, d, x0: x0 + lo * RES, x1: x0 + (hi + 1) * RES, h: hs[Math.floor(hs.length * pct)] };
  };
  // tiers: each one takes what stands 1.5 m above the previous tier's typical (30th percentile) height, so a tower
  // that steps in as it rises becomes a stack of narrowing boxes
  const tiers: Row[][] = [];
  let prev: Row[] = Array.from({ length: nz }, () => null);
  for (let k = 0; k < 5; k++) {
    const rows: Row[] = [];
    for (let iz = 0; iz < nz; iz++) {
      const pr = prev[iz];
      rows.push(k === 0 ? tier(iz, (zc) => deck(zc) + MIN_H, 0.3) : pr ? tier(iz, () => pr.h + 1.5, k === 4 ? 0.5 : 0.3) : null);
    }
    if (rows.every((r) => !r)) break;
    tiers.push(rows); prev = rows;
  }
  const boxes: number[][] = [];
  const merge = (rows: Row[]) => {
    let cur: { z0: number; z1: number; x0: number; x1: number; h: number; d: number; n: number } | null = null;
    const flush = () => { if (cur && cur.z1 - cur.z0 >= 2 && (cur.x1 - cur.x0) * (cur.z1 - cur.z0) >= 8) boxes.push([(cur.x0 + cur.x1) / 2, (cur.d + cur.h) / 2, (cur.z0 + cur.z1) / 2, cur.x1 - cur.x0, cur.h - cur.d, cur.z1 - cur.z0].map((v) => Math.round(v * 10) / 10)); cur = null; };
    for (const r of rows) {
      if (!r) { flush(); continue; }
      if (cur && Math.abs(r.h - cur.h) < Math.max(TOL, 0.12 * (cur.h - cur.d)) && Math.abs(r.x0 - cur.x0) < TOL && Math.abs(r.x1 - cur.x1) < TOL) {
        cur.h = (cur.h * cur.n + r.h) / (cur.n + 1); cur.x0 = Math.min(cur.x0, r.x0); cur.x1 = Math.max(cur.x1, r.x1); cur.d = Math.min(cur.d, r.d - 0.3); cur.z1 = r.z + RES / 2; cur.n++;
      } else { flush(); cur = { z0: r.z - RES / 2, z1: r.z + RES / 2, x0: r.x0, x1: r.x1, h: r.h, d: r.d - 0.3, n: 1 }; }
    }
    flush();
  };
  for (const t of tiers) merge(t);
  result[id] = boxes;
  // main gun houses (the big mounts, as in the far stand-ins): a square box round each, sized between the house's
  // length and width so it stays a fair fit whichever way the turret is trained; barrels left out
  const gh: number[][] = [], bx = new THREE.Box3(), part = new THREE.Box3(), sz = new THREE.Vector3(), piv = new THREE.Vector3();
  m.root.traverse((o) => {
    if (!(o.userData.role as string | undefined)?.startsWith('myaw:') || !o.visible) return;
    if (bx.setFromObject(o).getSize(sz).length() / 2 < 7) return;
    part.makeEmpty();
    for (const ch of o.children) if (ch.visible && !(ch.userData.role as string | undefined)?.startsWith('mpitch:')) part.expandByObject(ch);
    if (part.isEmpty()) return;
    part.getSize(sz); o.getWorldPosition(piv);
    const side = (sz.x + sz.z) / 2, cz = (part.min.z + part.max.z) / 2;
    gh.push([piv.x, (part.min.y + part.max.y) / 2, (cz + piv.z) / 2, side, sz.y, side].map((v) => Math.round(v * 10) / 10));
  });
  houses[id] = gh;
}
(window as any).result = result;
(window as any).houses = houses;
(window as any).done = true;
