import assert from 'node:assert/strict';
import * as T from 'three';
import {geometry,species,patch} from './index.mjs';
import {ground} from './land.mjs';

const table={},results={table};
for(const id of species){
  const count=[];
  for(const band of [0,1,2]){
    const variants=[];
    for(const k of [0,1,2]){
      const g=geometry(id,band,k);
      const {position,normal,uv,color}=g.attributes;
      for(const a of [position,normal,color,uv]){
        assert.equal(a.count,position.count);
        assert(a.array.every(Number.isFinite));
      }
      assert(uv.array.every(v=>v>=0&&v<=1));
      assert(g.index.array.every(i=>i<position.count));
      assert(g.boundingBox.min.y<.001&&g.boundingBox.max.y>.5);
      assert(g.boundingSphere.radius>0);
      const a=new T.Vector3(),b=a.clone(),c=a.clone();
      let degenerate=0;
      for(let i=0;i<g.index.count;i+=3){
        for(const [j,p] of [a,b,c].entries())p.fromBufferAttribute(position,g.index.getX(i+j));
        b.sub(a);c.sub(a);
        if(b.cross(c).lengthSq()<1e-20)degenerate++;
      }
      assert.equal(degenerate,0,id+'/'+band+'/'+k);
      variants.push(g.index.count/3);g.dispose();
    }
    assert.equal(new Set(variants).size,1);count.push(variants[0]);
  }
  const seeded=patch(id,{ground});
  assert.deepEqual(seeded,patch(id,{ground}));
  assert(seeded.every(p=>p.y===ground(p.x,p.z)));
  assert(count[0]>count[1]&&count[1]>count[2]);
  table[id]=count;
}
for(const [id,n] of [['cecropia',648],['araucaria',720]])assert.equal(geometry(id,'source').index.count/3,n);
assert.throws(()=>geometry('unknown',0),RangeError);
assert.throws(()=>geometry('sunflower','source'),RangeError);
results.geometries=45;
results.seededGroundSamples=210;
results.three=T.REVISION;
console.log(JSON.stringify(results,null,2));
