// Hash every decal mesh built for every jet in every skin (geometry, parent, art) and time it: proves the decal
// placement gives the same result after an optimisation.
import { createHash } from 'node:crypto';
import { installDom } from './dom.mts';
const { store, gfx } = installDom('high'); store['steelhorizon.settings.v1'] = JSON.stringify({ gfx });
const SRC = process.env.SRC!;
const { settings } = await import(SRC + '/client/settings.ts'); Object.assign(settings.gfx, gfx);
const { createModel, warmModels } = await import(SRC + '/client/render/models.ts');
const { ALL_VEHICLES } = await import(SRC + '/shared/vehicles.ts');
const { skinsFor } = await import(SRC + '/shared/skins.ts');
const h = createHash('sha1'); const ts: number[] = []; let decals = 0;
for (const v of ALL_VEHICLES.filter((v: any) => (process.argv[2] ?? 'jet').split(',').includes(v.cls))) {
  warmModels([v.id]); createModel(v.id, undefined, true);
  for (const sk of skinsFor(v)) {
    const t = performance.now(); const m = createModel(v.id, sk, true); ts.push(performance.now() - t);
    m.root.traverse((o: any) => { if (!o.userData?.decal) return; decals++; h.update(v.id + sk + (o.parent?.name ?? '') + JSON.stringify(o.userData.decal)); const g = o.geometry; for (const k of Object.keys(g.attributes).sort()) h.update(new Uint8Array(g.attributes[k].array.buffer, g.attributes[k].array.byteOffset, g.attributes[k].array.byteLength)); });
  }
}
ts.sort((a, b) => a - b);
console.log(JSON.stringify({ hash: h.digest('hex'), combos: ts.length, decals, totalMs: Math.round(ts.reduce((a, b) => a + b, 0)), p50: +ts[ts.length >> 1].toFixed(1), p90: +ts[Math.floor(ts.length * .9)].toFixed(1), max: +ts[ts.length - 1].toFixed(1), over30: ts.filter((x) => x > 30).length }));
