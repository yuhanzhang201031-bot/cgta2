// First build vs. later builds of the same vehicle type (a respawn of a type already seen), and the prototype alone.
import { installDom } from './dom.mts';
const [classes = 'jet'] = process.argv.slice(2);
const { store, gfx } = installDom('high'); store['steelhorizon.settings.v1'] = JSON.stringify({ gfx });
const SRC = process.env.SRC!;
const { settings } = await import(SRC + '/client/settings.ts'); Object.assign(settings.gfx, gfx);
const M = await import(SRC + '/client/render/models.ts');
const { ALL_VEHICLES } = await import(SRC + '/shared/vehicles.ts');
const ids = ALL_VEHICLES.filter((v: any) => classes.split(',').includes(v.cls)).map((v: any) => v.id);
let proto = 0, first = 0, again = 0; const rows: any[] = [];
for (const id of ids) {
  let t = performance.now(); M.warmModels([id]); const p = performance.now() - t;
  t = performance.now(); M.createModel(id, undefined, true); const f = performance.now() - t;
  t = performance.now(); M.createModel(id, undefined, true); const a = performance.now() - t;
  proto += p; first += f; again += a; rows.push([id, +p.toFixed(0), +f.toFixed(0), +a.toFixed(1)]);
}
console.log(JSON.stringify({ types: ids.length, protoAvgMs: +(proto / ids.length).toFixed(1), firstInstanceAvgMs: +(first / ids.length).toFixed(1), laterInstanceAvgMs: +(again / ids.length).toFixed(1), rows }));
