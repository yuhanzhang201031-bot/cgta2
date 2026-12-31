// Size of userData that three copies through JSON on every Object3D.clone / Material.clone, per vehicle instance.
import { installDom } from './dom.mts';
const { store, gfx } = installDom('high'); store['steelhorizon.settings.v1'] = JSON.stringify({ gfx });
const SRC = process.env.SRC!;
const { settings } = await import(SRC + '/client/settings.ts'); Object.assign(settings.gfx, gfx);
const { createModel } = await import(SRC + '/client/render/models.ts');
const { ALL_VEHICLES } = await import(SRC + '/shared/vehicles.ts');
const out: any[] = [];
for (const v of ALL_VEHICLES.filter((v: any) => (process.argv[2] ?? 'jet').split(',').includes(v.cls))) {
  const m = createModel(v.id, undefined, true); let obj = 0, mat = 0, worst = 0, wname = ''; const mats = new Set<any>();
  m.root.traverse((o: any) => { const n = JSON.stringify(o.userData).length; obj += n; if (n > worst) { worst = n; wname = o.name; } if (o.material) mats.add(o.material); });
  for (const x of mats) { const n = JSON.stringify(x.userData).length; mat += n; if (n > worst) { worst = n; wname = 'mat:' + x.name; } }
  out.push([v.id, obj, mat, worst, wname]);
}
out.sort((a, b) => b[1] + b[2] - a[1] - a[2]); console.log(JSON.stringify(out.slice(0, 8)));
