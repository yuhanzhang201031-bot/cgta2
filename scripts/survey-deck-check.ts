import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from 'three';
import {createModel,disposeModel} from '../src/client/render/models';
import {OrthoStudy} from '../src/client/render/ortho';
import {updateShipLod} from '../src/client/render/shipLod';
import {VEHICLES} from '../src/shared/vehicles';
import {WORKBOATS} from '../src/shared/fleet';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const dir=process.env.PROOF_DIR;
const baseline=process.argv.includes('--baseline');
const results=WORKBOATS.map(v=>{
  const m=createModel(v.id), model=m.root;
  assert(m.kind==='ship'&&m.bridge);
  assert.equal(m.mounts.length,0);
  assert.equal(VEHICLES[v.id].weapons.length,0);
  const fingerprint=()=>{
    const h=createHash('sha256');
    let draws=0,tri=0;
    model.traverseVisible(o=>{
      if(!(o instanceof T.Mesh))return;
      ++draws;
      const p=o.geometry.attributes.position;
      assert(Array.from(p.array).every(Number.isFinite));
      h.update(Buffer.from(p.array.buffer,p.array.byteOffset,p.array.byteLength));
      tri+=(o.geometry.index?.count??p.count)/3;
    });
    return {draws,tri,hash:h.digest('hex')};
  };
  const near=fingerprint();
  const bridge=m.bridge.position.toArray();
  if(v.id==='sh_lanternreef'&&dir){
    const art=new OrthoStudy(model,v.form.L,true);
    const sheet=createCanvas(860,500);
    const ctx=sheet.getContext('2d');
    for(const [i,az,elev,dx,dy] of [[0,-.72,.42,-.47,-.07],[1,-2.52,.42,.49,-.07]] as const){
      const c=createCanvas(430,500);
      art.draw(c,{az,elev,zoom:2.44,dx,dy});
      const g=ctx.createLinearGradient(0,0,0,500);
      g.addColorStop(0,'#172b3e');g.addColorStop(1,'#547681');
      ctx.fillStyle=g;ctx.fillRect(i*430,0,430,500);ctx.drawImage(c,i*430,0);
    }
    writeFileSync(dir+(baseline?'/before.jpg':'/after.jpg'),sheet.toBuffer('image/jpeg',95));
  }
  updateShipLod(m,'high',7000);
  const far=fingerprint();assert(far.tri<near.tri&&far.draws<=3);
  disposeModel(m);
  return {id:v.id,near,far,bridge};
});
const compact=JSON.stringify(results);
if(dir&&baseline)writeFileSync(dir+'/survey-base.json',compact);
if(dir&&!baseline){
  const before=JSON.parse(readFileSync(dir+'/survey-base.json','utf8')) as typeof results;
  for(const [i,r] of results.entries()){
    const b=before[i];assert.deepEqual(r.bridge,b.bridge);
    if(r.id!=='sh_lanternreef')assert.deepEqual(r,b);
    else {
      assert.notEqual(r.near.hash,b.near.hash);
      assert.equal(r.near.draws,b.near.draws);
      assert(r.near.tri>b.near.tri&&r.near.tri-b.near.tri<2500);
      assert.equal(r.far.draws,b.far.draws);
      assert(r.far.tri-b.far.tri<400);
    }
  }
}else if(!baseline)assert(results.find(r=>r.id==='sh_lanternreef')!.near.tri<9500);
console.log(compact);
