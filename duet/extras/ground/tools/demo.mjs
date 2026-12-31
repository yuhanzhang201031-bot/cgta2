import {scenario,lot} from './sim.mjs';
import {collect,render,save} from '../ground/tools/raster.mjs';
import fs from 'node:fs';
const out='/tmp/gw/demo';
const S={
 apartment_missile:{lots:[lot(0,0,20,14,16,'apartment',0xc9b79c)],hits:[{t:.3,lot:0,x:10,y:1.6,z:0,e:500,r:9}],view:{az:62,el:24,fov:40,target:[2,6,0],dist:52}},
 apartment_naval_corner:{lots:[lot(0,0,20,14,16,'apartment',0xc9b79c)],hits:[{t:.3,lot:0,x:10,y:1.6,z:7,e:529,r:7},{t:2.0,lot:0,x:10,y:5,z:3,e:529,r:7}],view:{az:35,el:22,fov:40,target:[2,6,2],dist:52}},
 town_three_bombs:{lots:[lot(0,0,20,14,16,'apartment',0xc9b79c),lot(40,0,40,24,9,'warehouse',0x8a7a6a),lot(-35,10,12,10,9.6,'house',0xd8c8a8)],hits:[{t:.3,lot:0,x:0,y:2,z:7,e:500,r:9},{t:1.0,lot:1,x:40,y:5,z:12,e:500,r:9},{t:1.7,lot:2,x:-35,y:3,z:15,e:500,r:9}],view:{az:18,el:26,fov:50,target:[4,4,4],dist:95}},
 house_tank_shells:{lots:[lot(0,0,10,8,6.4,'house',0xd8c8a8)],hits:[0,1,2,3,4,5].map(i=>({t:.3+i*.6,lot:0,x:5,y:1.2+(i%2)*1.6,z:-2+i*.8,e:30,r:2.2})),view:{az:60,el:18,fov:40,target:[0,3,0],dist:26}},
};
const q=process.argv[2]||'medium';
for(const [name,sp] of Object.entries(S)){
  const step=6, frames=420;
  await scenario({lots:sp.lots,hits:sp.hits,frames,quality:q,cam:[40,20,60],render:async(col,f)=>{
    if(f%step)return; const T=collect(col.group); if(!T.p.length)return;
    save(render(T,{...sp.view,ground:true,fit:false},{W:480,H:300,SS:2,groundY:0,shadowBox:new (await import('three')).Box3(new (await import('three')).Vector3(-60,-1,-40),new (await import('three')).Vector3(80,30,50))}),`${out}/${name}-${String(f).padStart(4,'0')}.png`);}});
  console.log(name,'done');
}
