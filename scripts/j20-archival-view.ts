/** Image-only proof using the actual game mesh and its built-in CPU z-buffer. */
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { strict as A } from 'node:assert';
import { OrthoStudy } from '../src/client/render/ortho';
import { createModel,disposeModel } from '../src/client/render/models';
import * as T from 'three';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const out=process.argv[2];if(!out)throw Error('pass output directory for proofs');mkdirSync(out,{recursive:true});
const stats=[];
for(const id of ['j20','j35','f22','f35a']){
 const m=createModel(id,'factory',true,false);A.equal(m.kind,'air');
 const name=m.root.userData.air.appearance, near=m.lod[0],far=m.lodFar[0];
 const measure=(o:T.Object3D)=>{let tris=0,draws=0;o.traverse(o=>{if(!(o instanceof T.Mesh))return;const g=o.geometry, n=g.index?.count??g.attributes.position.count;tris+=n/3;draws++;});return {tris,draws};};
 const nearStats=measure(near), farStats=measure(far),views={};
 if(m.gear)m.gear.visible=false;
 m.flames.forEach(f=>f.visible=false);
 for (const [tag,az,elev,mode] of [['near-side',.19,.13,'near'],['near-quarter',.64,.42,'near'],['far-quarter',.64,.42,'far']] as const){
   near.visible=mode==='near';far.visible=mode==='far';
   const source=new OrthoStudy(m.root,m.root.userData.air.L,true);
   const c=createCanvas(1050,580);
   source.draw(c,{az,elev,zoom:1.2,dx:0,dy:0,fast:true});
   const buf=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
   A(buf.some((v,i)=>i%4===3&&v>0));
   views[tag]=createHash('sha256').update(buf).digest('hex');
   if(id==='j20')writeFileSync(out+'/'+id+'-'+tag+'.png',c.toBuffer('image/png'));
 }
 stats.push({id,name,nearStats,farStats,views});disposeModel(m);
}
writeFileSync(out+'/models.json',JSON.stringify(stats,null,2)+'\n');console.log(JSON.stringify(stats));
