import './stubdom.mjs';
import {collect,render,save} from '../ground/tools/raster.mjs';
const SRC=process.env.SRC, out=process.argv[2];
const {buildTank}=await import(SRC+'/client/render/models_tank.ts');
const {TANKS}=await import(SRC+'/shared/vehicles.ts');
for(const def of TANKS){const T=collect(buildTank(def).root);save(render(T,{az:38,el:16,fov:24,ground:true},{W:480,H:300}),`${out}/${def.id}.png`);save(render(T,{az:90,el:0,fov:8,ground:false},{W:480,H:220}),`${out}/${def.id}-side.png`)}
