// Gun sweep audit: every battery mount is trained through its whole arc (2.5 degree steps) at its lowest elevation
// and at level, and each barrel (trunnion to muzzle) is tested against the ship's fixed structure (hull, decks,
// superstructure, masts, funnels) and against the other mounts in their rest positions. A hit means the barrel would
// pass through something at that bearing. Results in window.result; driver: dev/gunsweep-run.ts
import * as THREE from 'three';
import { ALL_VEHICLES, isNaval } from '../src/shared/vehicles';
import { mountGeom, mountLoAt } from '../src/shared/physics';
import { createModel } from '../src/client/render/models';
const q = new URLSearchParams(location.search);
const ids = q.get('ids')?.split(',') ?? ALL_VEHICLES.filter((v) => isNaval(v.cls)).map((v) => v.id);
const STEP = (2.5 * Math.PI) / 180;
const visible = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; };
const skipMat = (m: any) => !m || Array.isArray(m) || m.userData?.flame || m.userData?.glow || m.userData?.haze || m.transparent;
const out: any = {};
for (const id of ids) {
  const def = ALL_VEHICLES.find((v) => v.id === id)!;
  const m = createModel(id);
  m.lod?.forEach((o) => (o.visible = true)); m.lodFar?.forEach((o) => (o.visible = false));
  m.root.updateMatrixWorld(true);
  const ownOf = new Map<THREE.Object3D, string>();
  m.mounts.forEach((row, wi) => row?.forEach((mt, mi) => mt?.yaw?.traverse((o) => ownOf.set(o, wi + ':' + mi))));
  const turning = new Set<THREE.Object3D>();
  [...m.dirs, ...m.radars.filter(Boolean), ...m.adHeads.values()].forEach((g) => g.traverse((o) => turning.add(o)));
  const rows: any[] = [];
  // every candidate triangle in world space once, tagged with what it belongs to
  type Tri = { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; own: string; what: string; cx: number; cz: number; r: number; y0: number; y1: number };
  const tris: Tri[] = [];
  m.root.traverse((o) => {
    const mesh = o as THREE.Mesh; if (!mesh.isMesh || !visible(mesh) || skipMat(mesh.material) || turning.has(mesh)) return;
    if ((mesh as THREE.InstancedMesh).isInstancedMesh) return;
    const pos = mesh.geometry.getAttribute('position'), idx = mesh.geometry.getIndex(), nt = (idx ? idx.count : pos.count) / 3;
    const own = ownOf.get(mesh) ?? '', what = own ? 'mount ' + own : String(mesh.userData.role ?? mesh.parent?.userData.role ?? mesh.name ?? '') || 'structure';
    for (let t = 0; t < nt; t++) {
      const v = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(t * 3 + k) : t * 3 + k).applyMatrix4(mesh.matrixWorld));
      const cx = (v[0].x + v[1].x + v[2].x) / 3, cz = (v[0].z + v[1].z + v[2].z) / 3;
      const r = Math.max(...v.map((p) => Math.hypot(p.x - cx, p.z - cz)));
      tris.push({ a: v[0], b: v[1], c: v[2], own, what, cx, cz, r, y0: Math.min(v[0].y, v[1].y, v[2].y), y1: Math.max(v[0].y, v[1].y, v[2].y) });
    }
  });
  console.log(id, 'triangles', tris.length, performance.now().toFixed(0));
  const ray = new THREE.Ray(), hp = new THREE.Vector3();
  def.weapons.forEach((w, wi) => {
    if (w.kind !== 'battery') return;
    w.turrets.forEach((t, mi) => {
      const mt = m.mounts[wi]?.[mi]; if (!mt?.yaw || !mt.pitch) return;
      const g = mountGeom(def, w, t), own = wi + ':' + mi;
      // triangles the barrels can reach: within the swept radius of the mount and near the trunnion height
      mt.yaw.rotation.set(0, t.facing, 0); mt.pitch.rotation.x = 0; mt.yaw.updateMatrixWorld(true);
      const piv = mt.pitch.getWorldPosition(new THREE.Vector3()), R = Math.abs(g.fwd) + g.len + 2;
      const near = tris.filter((q) => q.own !== own && Math.hypot(q.cx - piv.x, q.cz - piv.z) - q.r <= R && q.y1 >= piv.y - g.len * Math.sin(Math.abs(g.lo)) - 1 && q.y0 <= piv.y + 1.5);
      console.log(id, own, 'near', near.length, performance.now().toFixed(0));
      const hits: { brg: number; el: number; what: string; at: number }[] = [], fits: number[] = [];
      const n = Math.max(1, Math.round((2 * t.arc) / STEP));
      /** nearest solid hit of any barrel at this bearing and elevation (thin fittings noted apart) */
      const probe = (rel: number, el: number) => {
        mt.yaw.rotation.set(0, t.facing + rel, 0); mt.pitch.rotation.x = -el;
        mt.yaw.updateMatrixWorld(true);
        let best: { what: string; at: number; y: number } | null = null, fit = false;
        for (let b = 0; b < t.barrels; b++) {
          const bar = m.barrels.get(wi + ':' + mi + ':' + b); if (!bar) continue;
          const a = bar.localToWorld(new THREE.Vector3(0, 0, 0)), e = bar.localToWorld(new THREE.Vector3(0, 0, g.len));
          const d = e.clone().sub(a), len = d.length(); d.normalize(); ray.set(a, d);
          for (const q of near) {
            if (!ray.intersectTriangle(q.a, q.b, q.c, false, hp)) continue;
            const dist = hp.distanceTo(a); if (dist > len) continue;
            // thin fittings (rails, ladders, aerials: the detail layer 'lod') are reported apart
            if (q.what === 'lod') { fit = true; continue; }
            if (!best || dist < best.at) best = { what: q.what, at: dist, y: hp.y };
          }
        }
        return { best, fit };
      };
      const need: { rel: number; el: number }[] = [];
      for (let k = 0; k <= n; k++) {
        const rel = -t.arc + (2 * t.arc * k) / n, lo = mountLoAt(g.lo, t, rel);
        for (const el of lo < 0 ? [lo, 0] : [lo]) {
          const { best, fit } = probe(rel, el);
          if (best) hits.push({ brg: +((rel * 180) / Math.PI).toFixed(1), el: +el.toFixed(3), what: best.what, at: +best.at.toFixed(2), y: +best.y.toFixed(2) } as any);
          else if (fit) fits.push(+((rel * 180) / Math.PI).toFixed(1));
        }
        // lowest elevation that clears at this bearing (for a firing cut-out)
        if (probe(rel, lo).best) { let e = lo; while (e < g.hi && probe(rel, e).best) e += 0.005; need.push({ rel, el: e }); }
      }
      mt.yaw.rotation.set(0, t.facing, 0); mt.pitch.rotation.x = 0; mt.yaw.updateMatrixWorld(true);
      const brgs = [...new Set(hits.map((h) => h.brg))].sort((x, y) => x - y);
      const fb = [...new Set(fits)].sort((x, y) => x - y);
      // suggested cut-outs: runs of neighbouring blocked bearings, each with the highest clearing elevation + 0.01
      const cuts: [number, number, number][] = [];
      for (const q of need) {
        const last = cuts[cuts.length - 1];
        if (last && q.rel - last[1] <= STEP * 1.01) { last[1] = q.rel; last[2] = Math.max(last[2], q.el); } else cuts.push([q.rel, q.rel, q.el]);
      }
      const sugg = cuts.map(([a, b, e]) => [+(a - STEP / 2).toFixed(3), +(b + STEP / 2).toFixed(3), +(e + 0.01).toFixed(3)]);
      rows.push({ weapon: w.name, wi, mi, facing: +t.facing.toFixed(2), arcDeg: +((t.arc * 180) / Math.PI).toFixed(1), blockedBearings: brgs.length, ranges: ranges(brgs), samples: hits.slice(0, 6), fittingBearings: ranges(fb), suggestedCuts: sugg });
    });
  });
  out[id] = rows;
}
/** Contiguous runs of blocked bearings (2.5 degree steps) as "from..to" strings. */
function ranges(b: number[]) {
  const r: string[] = []; let s = b[0], p = b[0];
  for (let i = 1; i <= b.length; i++) { if (i < b.length && b[i] - p <= 2.6) { p = b[i]; continue; } if (s !== undefined) r.push(s === p ? `${s}` : `${s}..${p}`); s = b[i]; p = b[i]; }
  return r;
}
(window as any).result = out; (window as any).done = true;
