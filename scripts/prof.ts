import { MAPS } from '../src/shared/maps';
import { WorldGen } from '../src/shared/world';
const m = MAPS[1];
const g = new WorldGen(m, false);
const P = WorldGen.prototype as any;
for (const k of ['heightField','road','town','airfield','harbor','finalize','scatterTrees','scatterRocks','flattenRect','flattenCircle','building']) {
  const orig = P[k]; let tot = 0; P['_t_'+k] = () => tot;
  P[k] = function(...a: any[]) { const t = performance.now(); const r = orig.apply(this, a); tot += performance.now() - t; return r; };
}
const t0 = performance.now(); m.generate(g); console.log('total', performance.now() - t0);
for (const k of ['heightField','road','town','airfield','harbor','finalize','scatterTrees','scatterRocks','flattenRect','flattenCircle','building']) console.log(k, P['_t_'+k]().toFixed(0));
