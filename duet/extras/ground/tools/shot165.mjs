import './stubdom.mjs';
import {collect,render,save} from '../ground/tools/raster.mjs';
const SRC=process.env.SRC, out=process.argv[2], ids=process.argv.slice(3);
const {buildTank}=await import(SRC+'/client/render/models_tank.ts');
const {TANKS}=await import(SRC+'/shared/vehicles.ts');
import fs from 'node:fs'; fs.mkdirSync(out,{recursive:true});
for(const def of TANKS){ if(ids.length&&!ids.includes(def.id))continue;
  const m=buildTank(def); const T=collect(m.root);
  for(const v of [{name:'hero',az:35,el:14,fov:24,ground:true},{name:'side',az:90,el:0,fov:8,ground:false},{name:'front',az:0,el:3,fov:10,ground:false},{name:'top',az:0,el:89.9,fov:8,up:[0,0,1]}]){
    const t0=Date.now(); save(render(T,v,{W:800,H:480}),`${out}/${def.id}-${v.name}.png`); }
  console.log(def.id,'done');
}
