import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import {Group} from 'three';
import {CondensationFX,SonicPuffs,condensationMesh,condensationPose} from '../src/client/render/condensation';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
const rates=[30,60,120];
const counts=rates.map(hz=>{
 const p=new SonicPuffs();let events=0,peak=0,was=false,blank=0;
 for(let j=0;j<6*hz;j++){
   const strength=p.step(1.12,1/hz,true);const live=condensationPose(strength,0).visible;
   if(live&&!was)events++;
   if(!live)blank++;
   peak=Math.max(peak,strength);was=live;
 }
 assert.equal(events,5);
 assert(peak>.99&&blank>2*hz);
 const before=p.step(1.12,1/hz,true);
 p.step(.8,1/hz,true);
 for(let j=0;j<Math.ceil(.28*hz);j++)p.step(.8,1/hz,true);
 assert.equal(p.step(.8,1/hz,true),0);
 assert.equal(p.step(1.2,1/hz,false),0);
 assert(before>=0);
 return events;
});
for(const hz of rates){
 const p=new SonicPuffs();
 for(let i=0;i<Math.ceil(.13*hz);i++)p.step(1.12,1/hz,true);
 const b=p.step(1.12,1/hz,true);
 const c=p.step(.83,1/hz,true);
 assert(b>.9&&c<b&&c>0,'slowing starts a finite fade');
 for(let i=0;i<Math.ceil(.28*hz);i++)p.step(.82,1/hz,true);
 assert.equal(p.step(.82,1/hz,true),0);
 assert(p.step(.99,.10,true)>.8,'above-gate re-entry starts one new puff');
}
const fx=new CondensationFX(),r=new Group(),s=new Group();
fx.draw(r,20,1.18,1000,0,.8,.10,true,2,1);
assert.equal(r.children.length,1);
for(let j=0;j<160;j++)fx.draw(r,20,1.18,1000,0,.8,1/60,true,j/60,1);
assert.equal(r.children.length,1,'bursts reuse a mesh');
fx.draw(s,24,1.18,1000,0,.8,.10,true,2,1);
assert.equal(r.children.length,0);assert.equal(s.children.length,1);
fx.dispose();assert.equal(s.children.length,0);
const a=condensationMesh(20),b=condensationMesh(20);
assert(a.material.map&&b.material.map&&a.material.map!==b.material.map);
assert(a.geometry.attributes.position.array.every(Number.isFinite));
assert((a.geometry.index?.count??0)/3<=1100);
assert(condensationPose(.93,14).opacity>.65);
const ctx=a.material.map.image.getContext('2d'),rgba=ctx.getImageData(0,0,192,96).data;
const band=(f:number)=>Array.from({length:192},(_,i)=>rgba[(Math.round((1-f)*95)*192+i)*4+3]).reduce((a,b)=>a+b,0)/192;
assert(band(.3)>band(.07)&&band(.3)>band(.8)&&band(.3)>100);
a.material.map.dispose();b.material.map.dispose();a.material.dispose();b.material.dispose();a.geometry.dispose();b.geometry.dispose();
console.log({passesAt30_60_120Hz:counts,alpha:band(.3),clearWithin:.28,reusableMesh:true,independentTextureOffsets:true});

import {Mesh,MeshBasicMaterial} from 'three';
for(const hz of rates){
 const enhanced=new CondensationFX(true),normal=new CondensationFX(),near=new Group(),prior=new Group();
 let bursts=0,was=false,maxOpacity=0,oldOpacity=0;
 for(let j=0;j<6*hz;j++){
  enhanced.draw(near,20,1.14,7000,0,0,1/hz,true,j/hz,0);
  normal.draw(prior,20,1.14,7000,0,0,1/hz,true,j/hz,0);
  const a=near.children[0] as Mesh|undefined,b=prior.children[0] as Mesh|undefined;
  if(a?.visible&&!was)bursts++;was=!!a?.visible;
  if(a&&b){
    assert.equal(a.geometry.index?.count,b.geometry.index?.count);
    assert(Math.abs(a.scale.x/b.scale.x-1.31)<1e-9);
    maxOpacity=Math.max(maxOpacity,(a.material as MeshBasicMaterial).opacity);
    oldOpacity=Math.max(oldOpacity,(b.material as MeshBasicMaterial).opacity);
  }
 }
 assert.equal(bursts,5);assert(maxOpacity>.86&&oldOpacity<.25);assert.equal(near.children.length,1);
 for(let j=0;j<Math.ceil(.3*hz);j++)enhanced.draw(near,20,.77,7000,0,0,1/hz,true,6+j/hz,0);
 assert(!near.children[0].visible);
 enhanced.dispose();normal.dispose();assert.equal(near.children.length,0);
 console.log({rate:hz,bursts,practiceOpacity:maxOpacity,ordinaryProfile:oldOpacity,singleMesh:true});
}
