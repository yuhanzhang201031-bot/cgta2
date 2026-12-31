// Time the first build of every vehicle prototype of some classes (what a first spawn of that type costs mid-battle),
// and of every missile template (carried + in flight), on this machine.
import { installDom } from './dom.mts';
const [classes = 'jet', preset = 'high'] = process.argv.slice(2);
const SRC = process.env.SRC!;
const { store, gfx } = installDom(preset);
store['steelhorizon.settings.v1'] = JSON.stringify({ gfx });
const { settings } = await import(SRC + '/client/settings.ts'); Object.assign(settings.gfx, gfx);
const { createModel } = await import(SRC + '/client/render/models.ts');
const { ALL_VEHICLES } = await import(SRC + '/shared/vehicles.ts');
const ids = ALL_VEHICLES.filter((v: any) => classes.split(',').includes(v.cls)).map((v: any) => v.id);
const rows: any[] = [];
for (const id of ids) { const t = performance.now(); let m: any; try { m = createModel(id, undefined, true); } catch (e) { rows.push({ id, err: String(e) }); continue; } const ms = +(performance.now() - t).toFixed(1); rows.push({ id, ms, detailMs: +(m?.root?.userData?.airframeDetail?.ms ?? 0).toFixed(1) }); }
const ms = rows.filter((r) => r.ms).map((r) => r.ms);
const dm = rows.map((r) => r.detailMs ?? 0); console.log(JSON.stringify({ detailTotalMs: Math.round(dm.reduce((a, b) => a + b, 0)), classes, types: ids.length, totalMs: Math.round(ms.reduce((a, b) => a + b, 0)), avgMs: +(ms.reduce((a, b) => a + b, 0) / ms.length).toFixed(1), maxMs: Math.max(...ms), over50: ms.filter((x) => x > 50).length, rows }));
