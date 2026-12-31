// Hash every jet prototype's geometry (positions, aSkin, index) to prove an optimisation changed no output.
import { createHash } from 'node:crypto';
import { installDom } from './dom.mts';
const { store, gfx } = installDom('high'); store['steelhorizon.settings.v1'] = JSON.stringify({ gfx });
const SRC = process.env.SRC!;
const { settings } = await import(SRC + '/client/settings.ts'); Object.assign(settings.gfx, gfx);
const { createModel } = await import(SRC + '/client/render/models.ts');
const { ALL_VEHICLES } = await import(SRC + '/shared/vehicles.ts');
const h = createHash('sha1'); let detail = 0; const t0 = performance.now();
for (const v of ALL_VEHICLES.filter((v: any) => (process.argv[2] ?? 'jet').split(',').includes(v.cls))) {
  const m = createModel(v.id, undefined, true); detail += m.root.userData.airframeDetail?.ms ?? 0;
  m.root.traverse((o: any) => { if (!o.isMesh) return; const g = o.geometry; for (const k of Object.keys(g.attributes).sort()) { h.update(k); h.update(new Uint8Array(g.attributes[k].array.buffer, g.attributes[k].array.byteOffset, g.attributes[k].array.byteLength)); } if (g.index) h.update(new Uint8Array(g.index.array.buffer, g.index.array.byteOffset, g.index.array.byteLength)); h.update(o.material?.name ?? ''); });
}
console.log(JSON.stringify({ hash: h.digest('hex'), detailMs: Math.round(detail), totalMs: Math.round(performance.now() - t0) }));
