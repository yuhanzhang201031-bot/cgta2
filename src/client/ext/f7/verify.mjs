/** Offline art-only smoke tests. No browser, game source or runtime registration. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Box3, Vector3, REVISION } from 'three';
import { createF7, disposeF7, f7Exhibits } from './index.js';

const stamps=new Set();
const p=new Vector3(), q=new Vector3(), r=new Vector3();
assert.equal(f7Exhibits.length,3);
assert.throws(()=>createF7('mirage3c'),RangeError);
assert.throws(()=>createF7('mirage5','invalid'),RangeError);
console.log('THREE r'+REVISION);
for(const {key} of f7Exhibits){
  let previous=Infinity;
  for(const lod of ['near','mid','far']) {
    const root=createF7(key,lod);
    const hash=createHash('sha256');
    const b=new Box3().setFromObject(root);
    let count=0,disposed=0;
    assert.ok(root.isGroup&&root.children.length>0);
    assert.ok(Math.abs(b.min.x+b.max.x)<.00001);
    assert.ok(root.children.length<=16);
    assert.equal(new Set(root.children.map(m=>m.material)).size,root.children.length);
    for(const m of root.children){
      assert.ok(m.isMesh);
      const g=m.geometry, a=g.attributes.position, n=g.attributes.normal;
      g.addEventListener('dispose',()=>disposed++);
      m.material.addEventListener('dispose',()=>disposed++);
      for(const attr of Object.values(g.attributes)){
        assert.ok(attr.array.every(Number.isFinite));
        assert.equal(attr.count,a.count);
      }
      hash.update(a.array);
      for(let i=0;i<g.index.count;i+=3){
        const [ia,ib,ic]=g.index.array.subarray(i,i+3);
        assert.ok(Math.max(ia,ib,ic)<a.count);
        p.fromBufferAttribute(a,ia); q.fromBufferAttribute(a,ib); r.fromBufferAttribute(a,ic);
        assert.ok(q.sub(p).cross(r.sub(p)).lengthSq()>1e-21,key+'/'+lod+' degenerate '+m.name+' '+i);
        for(const j of [ia,ib,ic])assert.ok(Math.abs(p.fromBufferAttribute(n,j).length()-1)<.001);
        count++;
      }
    }
    const stamp=hash.digest('hex').slice(0,16);
    assert.ok(!stamps.has(stamp));stamps.add(stamp);
    assert.ok(count<previous);previous=count;
    const meshes=root.children.length;
    disposeF7(root);assert.equal(root.children.length,0);assert.equal(disposed,2*meshes);
    console.log(key,lod,count,meshes,stamp)
  }
}
console.log('PASS',stamps.size,'distinct geometry samples');
