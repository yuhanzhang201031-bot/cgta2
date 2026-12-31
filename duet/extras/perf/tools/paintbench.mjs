const dir = process.argv[2];
const { paintSkin, bodyProfile, SKIN } = await import(dir + '/missileModels.js');
const { MISSILES, missileSpec } = await import(dir + '/missileSpecs.js');
const ids = Object.keys(MISSILES);
const res = {};
for (const tier of ['near','medium','low']) {
  const [W,H] = SKIN[tier]; const t0 = performance.now(); let worst=0, wid='';
  for (const id of ids) { const sp = missileSpec(id), prof = bodyProfile(sp); const a=performance.now(); paintSkin(sp, prof, W, H, true); const d=performance.now()-a; if(d>worst){worst=d;wid=id;} }
  res[tier] = { types: ids.length, avgMs: +((performance.now()-t0)/ids.length).toFixed(1), worstMs: +worst.toFixed(1), worst: wid };
}
{ const [W,H]=SKIN.mid; const t0=performance.now(); for (const id of ids){const sp=missileSpec(id);paintSkin(sp,bodyProfile(sp),W,H,false);} res.mid={avgMs:+((performance.now()-t0)/ids.length).toFixed(1)}; }
console.log(JSON.stringify(res,null,1));
