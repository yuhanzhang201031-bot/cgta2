/** Renders real client airframe geometry (not a drawing of the feature). Baseline: --baseline
 * on the unmodified checkout, candidate: same command without the flag, same QA_DIR. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import * as T from 'three';
import {createModel,disposeModel} from '../src/client/render/models';
import {OrthoStudy} from '../src/client/render/ortho';
const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const out=process.env.QA_DIR??'proof';mkdirSync(out,{recursive:true});
const baseline=process.argv.includes('--baseline');
const stats:Record<string,any>={};
for(const id of ['heron','horizon']){
  const m=createModel(id,'factory',true,false),root=m.root;
  m.flames.forEach(o=>o.visible=false);if(m.gear)m.gear.visible=false;if(m.stores)m.stores.visible=false;
  const near=root.children.find(o=>o.userData.role==='lod')!,far=root.children.find(o=>o.userData.role==='lodfar')!;
  for(const [tier,draw] of [['near',near],['far',far]] as const){
    near.visible=tier==='near';far.visible=tier==='far';
    let meshes=0,tris=0;draw.traverseVisible(o=>{if(o instanceof T.Mesh){meshes++;tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});stats[id+tier]={meshes,tris};
    const length=root.userData.air.L;const art=new OrthoStudy(root,length,true);
    for(const mobile of (tier==='near'&&id==='heron'?[false,true]:[false])){
      const W=mobile?390:840,H=mobile?260:420,az=.23,elev=-.53;
      const sc=tier==='near'?W/7.4:W/48;
      const target=tier==='near'?[1.16,-1.26,4.65]:[0,0,0];
      const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(elev),se=Math.sin(elev);
      const cx=.5-sc*(sa*target[0]-ca*target[2])/W,cy=.5-sc*(se*(ca*target[0]+sa*target[2])-ce*target[1])/H;
      const c=createCanvas(W,H);art.draw(c,{az,elev,frame:[cx-sc*length/(2*W),cx+sc*length/(2*W),cy]});
      const k=id+'-'+tier+(mobile?'-mobile':''),file=out+'/'+k;
      writeFileSync(file+(baseline?'-before':'-after')+'.png',c.toBuffer('image/png'));
      if(!baseline){
        const o=createCanvas(W,H),a=o.getContext('2d');a.drawImage(await loadImage(file+'-before.png'),0,0);
        const x=a.getImageData(0,0,W,H).data,y=c.getContext('2d').getImageData(0,0,W,H).data;let delta=0;
        for(let i=0;i<x.length;i+=4)if(Math.max(...[0,1,2,3].map(j=>Math.abs(x[i+j]-y[i+j])))>=10)delta++;
        stats[k]={delta};if(id!=='heron'||tier==='far')assert.equal(delta,0);else assert(delta>(mobile?100:450));
      }
    }
  }
  disposeModel(m);
}
if(!baseline){
  const b=JSON.parse(readFileSync(out+'/before.json','utf8'));
  assert.deepEqual(b.heronfar,stats.heronfar);assert.deepEqual(b.horizonfar,stats.horizonfar);assert.deepEqual(b.horizonnear,stats.horizonnear);
  assert.equal(b.heronnear.meshes+1,stats.heronnear.meshes);const d=stats.heronnear.tris-b.heronnear.tris;assert(d>100&&d<1400);stats.addedNearTriangles=d;
}
writeFileSync(out+'/'+(baseline?'before':'after')+'.json',JSON.stringify(stats,null,2));console.log(JSON.stringify(stats));
