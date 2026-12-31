/** Run with Node.js. Argument 1 optionally points to a local Three.js ESM file. */
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {f8Catalog,createF8Shell} from './collection.mjs';
const T=await import(process.argv[2]?pathToFileURL(process.argv[2]).href:'three');
const rows=[],seen=new Set();
assert.equal(new Set(f8Catalog.map(x=>x.id)).size,4);
assert.throws(()=>createF8Shell(T,'av8b'),RangeError);
assert.throws(()=>createF8Shell(T,'f8-lavi','unknown'),RangeError);
for(const {id} of f8Catalog){
  let before;
  for(const lod of ['near','far']){
    const shell=createF8Shell(T,id,lod);
    const parent=new T.Group();parent.add(shell);
    let triangles=0,disposed=0,zero=0;
    const digest=createHash('sha256');
    assert.equal(shell.children.length,4);
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    for(const mesh of shell.children){
      const g=mesh.geometry;
      const pos=g.attributes.position;
      for(const attr of ['position','normal','color']){
        assert.equal(g.attributes[attr].count,pos.count);
        assert(g.attributes[attr].array.every(Number.isFinite));
      }
      const indices=g.index.array;
      assert(indices.every(i=>i>=0&&i<pos.count));
      assert.equal(indices.length%3,0);
      for(let i=0;i<indices.length;i+=3){
        a.fromBufferAttribute(pos,indices[i]);
        b.fromBufferAttribute(pos,indices[i+1]);
        c.fromBufferAttribute(pos,indices[i+2]);
        if(b.sub(a).cross(c.sub(a)).lengthSq()===0)zero++;
      }
      triangles+=indices.length/3;
      digest.update(pos.array);digest.update(indices);
      for(const r of [g,mesh.material]) r.addEventListener('dispose',()=>disposed++);
    }
    const shape=digest.digest('hex');
    assert(!seen.has(shape));seen.add(shape);
    assert.equal(zero,0);
    const bounds=new T.Box3().setFromObject(shell);
    if(lod==='near')before={triangles,bounds};
    else{
      assert(triangles<before.triangles/10);
      for(const side of ['min','max'])assert(bounds[side].distanceTo(before.bounds[side])<.08);
    }
    shell.dispose();shell.dispose();
    assert.equal(parent.children.length,0);assert.equal(disposed,8);
    rows.push({id,lod,triangles,zeroArea:zero,shape});
  }
}
console.log(JSON.stringify({threeRevision:T.REVISION,passed:rows.length,rows},null,2));
