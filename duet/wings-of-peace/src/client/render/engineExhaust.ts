// Per-engine exhaust (ext/engines): flame colour by engine family, spool lag and afterburner light-up delay per
// engine type, and shock diamonds only where the jet can form them (afterburning engines in reheat, clearest low
// down). It takes the place of the generic plume cone inside each flame anchor; the anchors themselves (position,
// vectoring, visibility) stay driven by animateAir. Aircraft without engine data keep the generic plume.
import * as THREE from 'three';
import { BY_ID } from '../ext/engines/engineData.js';
import { abStep, spoolStep } from '../ext/engines/enginePerf.js';
import { buildExhaust, exhaustState, updateExhaust } from '../ext/engines/exhaust.js';

export interface EngineFx { id: string; spool: number; ab: number; items: { flame: THREE.Object3D; mesh: THREE.Mesh; R: number }[] }

/** Swap the generic plume for the per-engine one on a model instance (flames: its flame anchors in order). */
export function attachEngineExhaust(root: THREE.Object3D, flames: THREE.Object3D[], vid: string): EngineFx | undefined {
  if (!BY_ID[vid] || !flames.length) return undefined;
  const items: EngineFx['items'] = [];
  for (const f of flames) {
    const R = f?.userData.nozR as number | undefined;
    if (!R) continue;
    const mesh = buildExhaust(); mesh.visible = false; root.add(mesh);
    for (const c of f.children) c.visible = false;
    items.push({ flame: f, mesh, R });
  }
  return items.length ? { id: vid, spool: 0, ab: 0, items } : undefined;
}

/** Per frame, after animateAir has placed and shown the flame anchors. */
export function animateEngineExhaust(e: EngineFx, thr: number, ab: boolean, speed: number, alt: number, t: number, dt: number) {
  const h = Math.min(dt, 0.1);
  e.spool = spoolStep(e.id, e.spool, Math.max(0, Math.min(1, thr)), h);
  e.ab = abStep(e.id, e.ab, ab && e.spool > 0.95 ? 1 : 0, h);
  const st = exhaustState(e.id, { spool: e.spool, ab: e.ab, alt: Math.max(0, alt), mach: speed / 340 });
  for (const it of e.items) {
    it.mesh.position.copy(it.flame.position); it.mesh.quaternion.copy(it.flame.quaternion);
    updateExhaust(it.mesh, st, it.R, t);
    // rendered after missile smoke trails (5) so the additive flame is not covered by the alpha smoke
    it.mesh.renderOrder = 6;
    if (!it.flame.visible) it.mesh.visible = false;
  }
}

export function disposeEngineExhaust(e: EngineFx | undefined) {
  for (const it of e?.items ?? []) { if (!it.mesh.userData.sharedGeometry) it.mesh.geometry.dispose(); (it.mesh.material as THREE.Material).dispose(); it.mesh.removeFromParent(); }
}
