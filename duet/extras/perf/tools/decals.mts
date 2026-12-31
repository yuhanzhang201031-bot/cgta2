// First-time cost of theme/livery decals per (aircraft type, skin): what a bot spawning in a new skin costs.
import { installDom } from './dom.mts';
const { store, gfx } = installDom('high'); store['steelhorizon.settings.v1'] = JSON.stringify({ gfx });
const SRC = process.env.SRC!;
const { settings } = await import(SRC + '/client/settings.ts'); Object.assign(settings.gfx, gfx);
const { createModel, warmModels } = await import(SRC + '/client/render/models.ts');
const { ALL_VEHICLES } = await import(SRC + '/shared/vehicles.ts');
const { skinsFor } = await import(SRC + '/shared/skins.ts');
const ts: number[] = []; let combos = 0;
for (const v of ALL_VEHICLES.filter((v: any) => v.cls === 'jet')) {
  warmModels([v.id]); createModel(v.id, undefined, true);
  for (const sk of skinsFor(v)) { const t = performance.now(); createModel(v.id, sk, true); ts.push(performance.now() - t); combos++; }
}
ts.sort((a, b) => a - b);
console.log(JSON.stringify({ combos, avgMs: +(ts.reduce((a, b) => a + b, 0) / ts.length).toFixed(1), p50: +ts[ts.length >> 1].toFixed(1), p90: +ts[Math.floor(ts.length * .9)].toFixed(1), max: +ts[ts.length - 1].toFixed(1), over30: ts.filter((x) => x > 30).length }));
