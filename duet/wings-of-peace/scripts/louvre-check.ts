/** CPU artwork regression; same optional canvas harness as paint-check.ts. */
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import * as T from 'three';
import { REFIT, clearTrim } from '../src/client/render/boatyard';
import { createModel, disposeModel } from '../src/client/render/models';
import { louvre, wallFace } from '../src/client/render/louvre';
import { updateShipLod } from '../src/client/render/shipLod';
import { VEHICLES } from '../src/shared/vehicles';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});

for(const s of [-1,1])for(const [width,height,rows,slope] of [[.91,1.25,4,.069],[7.8,1.81,5,.025],[6.16,1.58,6,.147]]){
  const geom=louvre(wallFace(s,0,0,0,slope),width,height,rows);
  const p=geom.attributes.position,n=geom.attributes.normal;
  const depths=new Set<string>();
  assert(geom.index!.count/3<80);
  for(let i=0;i<p.count;i++){
    const depth=p.getX(i)*s+p.getY(i)*slope;
    assert(Math.abs(p.getY(i))<=height/2+.00001 && Math.abs(p.getZ(i))<=width/2+.00001);
    assert(depth>-.022 && depth<.19);
    depths.add(depth.toFixed(3));
    assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.0001);
  }
  assert(depths.size>=7);
  geom.dispose();
}

// Locate paired blade-edge vertices after rigid merging and compression.
// Duplicate port/starboard emitters used to draw two gratings in one plane.
function edges(model:ReturnType<typeof createModel>){
  const points=new Set<string>(),col=new T.Color();
  model.root.traverseVisible(o=>{
    if(!(o instanceof T.Mesh))return;
    const {color:c,position:p}=o.geometry.attributes;
    if(!c)return;
    for(let i=0;i<p.count;i++){
      if(col.fromBufferAttribute(c,i).getHex()!==0x92a2ac)continue;
      const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>x.toFixed(4)).join('/');
      assert(!points.has(key),'duplicated louvre at '+key);
      points.add(key);
    }
  });
  return points;
}
let count=0,grilled=0,blades=0;
for(const [id,[anchor,long,,,gate,kind]] of Object.entries(REFIT)){
  const L=Number(VEHICLES[id].shape.L),span=Math.min(8.5,long*.884);
  for(const z of [anchor*L,gate*L,gate*L-.599*span,gate*L+.4*span])assert(!clearTrim(id,L,z,.12));
  const game=createModel(id,undefined,true);
  assert.equal(updateShipLod(game,'high',10),'detail');
  const near=edges(game);
  const preview=createModel(id);
  assert.deepEqual(edges(preview),near);
  if(kind===1||['sh_tico','sh_sachsen','atago','kirov','type45'].includes(id))assert(near.size>0,id);
  if(near.size){
    for(const key of near)assert(near.has(key.startsWith('-')?key.slice(1):'-'+key),id+' missing opposite trim');
    grilled++;blades+=near.size/2;
  }
  for(const d of [1500,2100,12000]){
    updateShipLod(game,'high',d);assert.equal(edges(game).size,0,id+' fine trim leaked to distance');
  }
  assert.equal(updateShipLod(game,'high',12000,true),'detail');
  assert.deepEqual(edges(game),near);
  disposeModel(game);disposeModel(preview);count++;
}
console.log('Side trim OK:',{count,grilled,blades});
