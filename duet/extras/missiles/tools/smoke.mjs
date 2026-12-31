import { MISSILES } from '/tmp/mwork/src/missileSpecs.js';
import { buildMissileModel } from '/tmp/mwork/src/missileModels.js';
let t0=performance.now();
for (const id of Object.keys(MISSILES)) {
  const a=performance.now(); const m = buildMissileModel(id); const b=performance.now();
  const tr = m.levels.map(l=>l.object.userData.tris);
  let bad=0; m.traverse(o=>{ if(o.isMesh){ const p=o.geometry.attributes.position.array; for(const v of p) if(!isFinite(v)) bad++; const n=o.geometry.attributes.normal.array; for(const v of n) if(!isFinite(v)) bad++; }});
  console.log(id.padEnd(10), tr.join('/'), (b-a).toFixed(0)+'ms', bad?('BAD '+bad):'');
}
console.log('total', (performance.now()-t0).toFixed(0));
