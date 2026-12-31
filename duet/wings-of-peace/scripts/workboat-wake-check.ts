import {strict as A} from 'node:assert';
import {createRequire} from 'node:module';
import {VEHICLES} from '../src/shared/vehicles';
import {Wakes} from '../src/client/render/water';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
let joins=0,retained=0,direct=0;
for(const id of ['sh_ternlight','sh_lanternreef','sh_borealis']){
 const def=VEHICLES[id], L=Number(def.shape.L), B=Number(def.shape.B);
 A.equal(def.shape.kind,'workboat');
 for(const preset of ['low','medium','high'] as const)for(const hz of [30,60,120]){
  const a=new Wakes(), base=new Wakes();
  const dt=1/hz, bearing=.37;
  a.setQuality(preset);base.setQuality(preset);
  const emit=(z:number,speed:number)=>{
   for(const [w,flag] of [[a,true],[base,false]] as const){
    w.track(0,Math.sin(bearing)*z,Math.cos(bearing)*z,bearing,speed,B,L,flag);
    w.update(dt);
   }
  };
  for(let i=0;i<5*hz;i++)emit(i*6*dt,6);
  const trail=a.trails.get(0)!, old=base.trails.get(0)!;
  const arr=(w:typeof trail)=>Array.from(w.geo.index!.array.slice(0,w.geo.drawRange.count));
  A.deepEqual(arr(trail),arr(old),'forward geometry uses exactly the original indices');
  for(const name of ['color','position','uv'])A.deepEqual(trail.geo.attributes[name].array,old.geo.attributes[name].array);
  ++direct;
  for(let i=0;i<4*hz;i++)emit(30-i*5*dt,-5);
  A.equal(a.group.children.length,1,'no second draw mesh');
  const indexes=arr(trail), row=(v:number)=>Math.floor(v/9);
  for(let i=0;i<indexes.length;i+=3){
   const p=trail.pts[row(indexes[i])].pass;
   A.equal(p,trail.pts[row(indexes[i+1])].pass);
   A.equal(p,trail.pts[row(indexes[i+2])].pass);
  }
  const before=trail.pts.findIndex(s=>s.pass===0);
  A(before>=2 && trail.pts.slice(before).some(s=>s.run>8));
  A(indexes.some(v=>row(v)<before) && indexes.some(v=>row(v)>=before),'previous and new foam both visible');
  ++retained;
  if(L<110){
   const oldI=arr(old), pos=old.geo.attributes.position;
   let max=0;
   for(let i=0;i<oldI.length;i+=3){
    const d=(x:number,y:number)=>Math.hypot(pos.getX(oldI[x])-pos.getX(oldI[y]),pos.getZ(oldI[x])-pos.getZ(oldI[y]));
    max=Math.max(max,d(i,i+1),d(i+1,i+2),d(i,i+2));
   }
   A(max>75,'previous code made a long triangle across the hull');++joins;
  }
  a.update(31);A(!a.trails.size);A(!a.group.children.length);
  a.dispose();base.dispose();
 }
}
console.log({originalCrossHullCases:joins,forwardPixelInputsIdentical:direct,reversalsPreservingBothRuns:retained});
