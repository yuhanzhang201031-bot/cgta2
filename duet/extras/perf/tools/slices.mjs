const dir=process.argv[2]; const m=await import(dir+'/missileModels.js'); const s=await import(dir+'/missileSpecs.js');
let worst=0, steps=0, n=0; const all=[]; const byIdx={};
for (const id of Object.keys(s.MISSILES)) { const sp=s.missileSpec(id); const g=m.paintSkinSteps(sp,m.bodyProfile(sp),2048,256,true); let r, k=0; do { const t=performance.now(); r=g.next(); const d=performance.now()-t; if(n>2){all.push(d); worst=Math.max(worst,d); byIdx[k]=Math.max(byIdx[k]||0,d);} steps++; k++; } while(!r.done); n++; }
all.sort((a,b)=>a-b);
console.log(Object.entries(byIdx).sort((a,b)=>b[1]-a[1]).slice(0,5)); console.log(JSON.stringify({types:n, stepsPerType:+(steps/n).toFixed(1), p50:+all[all.length>>1].toFixed(2), p95:+all[Math.floor(all.length*.95)].toFixed(2), worstMs:+worst.toFixed(2)}));
