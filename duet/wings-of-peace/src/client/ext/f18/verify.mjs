// Usage: node verify.mjs [path to three.module.js]
import {strict as assert} from 'node:assert';
import {pathToFileURL} from 'node:url';
import {catalogue,levels,buildF18,disposeF18} from './index.mjs';
const T=await import(process.argv[2]?pathToFileURL(process.argv[2]).href:'three');
assert.equal(new Set(catalogue.map(e=>e.id)).size,8);
assert.throws(()=>buildF18(T,'__unknown__'),RangeError);
assert.throws(()=>buildF18(T,catalogue[0].id,'none'),RangeError);
const result=[];
for(const entry of catalogue){
  let last=Infinity;
  for(const level of levels){
    const model=buildF18(T,entry.id,level);
    const holder=new T.Group();holder.add(model);
    let count=0,disposals=0;
    assert(model.children.length>0&&model.children.length<=3);
    for(const m of model.children){
      const g=m.geometry,a=g.attributes,ix=g.index.array;
      assert(m.isMesh&&m.material.vertexColors&&m.castShadow&&m.receiveShadow);
      assert(g.boundingSphere.radius>0&&Number.isFinite(g.boundingSphere.radius));
      assert(ix.length>0&&ix.length%3===0);
      for(const v of [a.position,a.normal,a.color]){
        assert.equal(v.count,a.position.count);assert(v.array.every(Number.isFinite));
      }
      assert(ix.every(i=>i>=0&&i<a.position.count));
      const A=new T.Vector3(),B=A.clone(),C=A.clone();
      for(let j=0;j<a.normal.count;j++){
        assert(Math.abs(A.fromBufferAttribute(a.normal,j).length()-1)<.00001);
      }
      for(let j=0;j<ix.length;j+=3){
        A.fromBufferAttribute(a.position,ix[j]);
        B.fromBufferAttribute(a.position,ix[j+1]);
        C.fromBufferAttribute(a.position,ix[j+2]);
        assert(B.sub(A).cross(C.sub(A)).length()>1e-10,entry.id+' '+level+' degenerate face');
      }
      count+=ix.length/3;
      for(const o of [g,m.material])o.addEventListener('dispose',()=>disposals++);
    }
    assert(count<last);last=count;
    const size=new T.Box3().setFromObject(model).getSize(new T.Vector3());
    assert(size.toArray().every(v=>v>0&&Number.isFinite(v)));
    disposeF18(model);
    assert.equal(holder.children.length,0);assert.equal(disposals,2*model.children.length);
    result.push({id:entry.id,level,triangles:count,meshes:model.children.length});
  }
}
console.log(JSON.stringify({three:T.REVISION,checked:result.length,result},null,2));
