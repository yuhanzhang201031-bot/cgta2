import { createHash } from 'node:crypto';
const [A,B]=process.argv.slice(2);
const run=async(dir)=>{ const m=await import(dir+'/missileModels.js'); const s=await import(dir+'/missileSpecs.js'); return {m,s}; };
const a=await run(A), b=await run(B);
const ids=Object.keys(a.s.MISSILES); let diff=0, n=0; const ta={},tb={};
for (const tier of ['near','medium','low','mid']) { const [W,H]=a.m.SKIN[tier]; ta[tier]=tb[tier]=0;
 for (const id of ids){ const sp=a.s.missileSpec(id); if(!sp) continue; const p=a.m.bodyProfile(sp);
  let t=performance.now(); const x=a.m.paintSkin(sp,p,W,H,tier!=='mid'); ta[tier]+=performance.now()-t;
  t=performance.now(); const y=b.m.paintSkin(b.s.missileSpec(id),b.m.bodyProfile(b.s.missileSpec(id)),W,H,tier!=='mid'); tb[tier]+=performance.now()-t;
  const h=(o)=>createHash('sha1').update(o.albedo).update(o.normal??new Uint8Array()).digest('hex'); n++; if(h(x)!==h(y)){diff++; console.log('DIFF',tier,id);} } }
for (const k in ta){ta[k]=+(ta[k]/ids.length).toFixed(1); tb[k]=+(tb[k]/ids.length).toFixed(1);}
console.log(JSON.stringify({compared:n, different:diff, avgMsBefore:ta, avgMsAfter:tb}));
