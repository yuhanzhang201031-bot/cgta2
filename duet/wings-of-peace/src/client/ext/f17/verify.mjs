// Offline check. Run with node verify.mjs [path/to/node_modules/three].
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {catalogue,createModel,createLOD,dispose} from './index.mjs';
import {exterior} from './an2/exterior.mjs';
const T=await import(process.argv[2]?pathToFileURL(resolve(process.argv[2],'build/three.module.js')):'three');
const ids=catalogue.map(item=>item.id);
assert.equal(ids.length,8);assert.equal(new Set(ids).size,8);
assert.throws(()=>createModel(T,'f17-unknown'),RangeError);
assert.throws(()=>createModel(T,ids[0],'bad'),RangeError);
assert.equal(exterior.length,89);
for(const [,v,f] of exterior)for(const p of f)assert.ok(p.every(i=>v[i]?.length===3));

function inspect(group){
  const hash=createHash('sha256');let triangles=0;
  for(const mesh of group.children){
    assert.ok(mesh.isMesh&&mesh.material.vertexColors);
    const {position:p,normal:n,color:c}=mesh.geometry.attributes;
    assert.ok(p.count===n.count&&n.count===c.count&&p.count%3===0);
    for(const attr of [p,n,c])assert.ok(attr.array.every(Number.isFinite));
    for(let j=0;j<n.count;j++){
      const len=Math.hypot(n.getX(j),n.getY(j),n.getZ(j));
      assert.ok(Math.abs(len-1)<.001,group.name+' invalid normal');
    }
    triangles+=p.count/3;
    hash.update(new Uint8Array(p.array.buffer));
  }
  return {triangles,meshes:group.children.length,positionSHA256:hash.digest('hex')};
}
const results=[];
for(const id of ids){
  const lod=createLOD(T,id);
  const [close,distant]=lod.levels.map(l=>l.object);
  const near=inspect(close),far=inspect(distant);
  assert.ok(near.triangles>far.triangles&&far.meshes===1);
  const size=obj=>new T.Box3().setFromObject(obj).getSize(new T.Vector3()).toArray();
  const a=size(close),b=size(distant);
  const maxAxisDelta=+Math.max(...a.map((v,i)=>Math.abs(b[i]/v-1))).toFixed(4);
  assert.ok(maxAxisDelta<.16);
  const camera=new T.PerspectiveCamera();
  for(const [z,level] of [[10,0],[48,1],[12,0]]){
    camera.position.z=z;camera.updateMatrixWorld();lod.updateMatrixWorld();lod.update(camera);
    assert.equal(lod.getCurrentLevel(),level);
    assert.equal(lod.levels[level].object.visible,true);
  }
  let freed=0;
  lod.traverse(n=>{if(n.isMesh)for(const res of [n.geometry,n.material])res.addEventListener('dispose',()=>freed++)});
  dispose(lod);assert.equal(freed,2*(near.meshes+far.meshes));
  results.push({id,near,far,maxAxisDelta});
}
for(const mode of ['near','far'])assert.equal(new Set(results.map(r=>r[mode].positionSHA256)).size,8);
console.log(JSON.stringify({three:T.REVISION,results},null,2));
