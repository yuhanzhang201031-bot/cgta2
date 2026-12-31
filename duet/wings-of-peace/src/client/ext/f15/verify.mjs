// Run with node verify.mjs [path/to/three.module.js] in the extension directory.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {catalogue,createF15,createF15LOD,disposeF15} from './index.mjs';
const T=await import(process.argv[2]?pathToFileURL(process.argv[2]).href:'three');
assert.equal(catalogue.length,8);
assert.equal(new Set(catalogue.map(m=>m.id)).size,8);
assert.throws(()=>createF15(T,'invalid'),RangeError);
assert.throws(()=>createF15(T,catalogue[0].id,'low'),RangeError);
assert.throws(()=>createF15LOD(T,catalogue[0].id,0),RangeError);
const cam=new T.PerspectiveCamera(), results=[],seen=new Set();
function inspect(root){
  const hash=createHash('sha256');
  let triangles=0;
  const v=new T.Vector3(),w=v.clone(),u=v.clone();
  for(const mesh of root.children){
    const g=mesh.geometry;
    assert(mesh.isMesh&&mesh.material.vertexColors);
    for(const key of ['position','normal','color']){
      const attr=g.getAttribute(key);
      assert.equal(attr.itemSize,3);
      assert.equal(attr.count,g.attributes.position.count);
      assert(attr.array.every(Number.isFinite));
    }
    const ids=g.index.array,pos=g.attributes.position;
    assert(ids.every(k=>k<pos.count));assert.equal(ids.length%3,0);
    hash.update(new Uint8Array(pos.array.buffer));
    for(let i=0;i<ids.length;i+=3){
      v.fromBufferAttribute(pos,ids[i]);w.fromBufferAttribute(pos,ids[i+1]);u.fromBufferAttribute(pos,ids[i+2]);
      assert(w.sub(v).cross(u.sub(v)).lengthSq()>1e-21,root.name+' collapsed triangle '+i/3);
    }
    triangles+=ids.length/3;
  }
  const digest=hash.digest('hex');
  assert(!seen.has(digest));seen.add(digest);
  const size=new T.Box3().setFromObject(root).getSize(new T.Vector3()).toArray();
  return {triangles,meshes:root.children.length,size,positionSHA256:digest};
}
for(const row of catalogue){
  assert(row.year>=1910&&row.year<=1924);
  const lod=createF15LOD(T,row.id);
  const [near,far]=lod.levels.map(l=>inspect(l.object));
  assert(near.triangles>far.triangles);assert.equal(far.meshes,1);
  const drift=Math.max(...near.size.map((n,i)=>Math.abs(far.size[i]/n-1)));
  assert(drift<.04);
  for(const [z,k] of [[10,0],[60,1],[35,1],[25,0]]){
    cam.position.z=z;cam.updateMatrixWorld();lod.update(cam);
    assert.equal(lod.getCurrentLevel(),k);
    assert(lod.levels.every((l,i)=>l.object.visible===(i===k)));
  }
  let disposed=0;
  lod.traverse(m=>{if(m.isMesh)for(const obj of [m.geometry,m.material])obj.addEventListener('dispose',()=>disposed++)});
  disposeF15(lod);assert.equal(disposed,2*(near.meshes+far.meshes));
  results.push({id:row.id,near,far,drift});
}
console.log(JSON.stringify({three:T.REVISION,results},null,2));
