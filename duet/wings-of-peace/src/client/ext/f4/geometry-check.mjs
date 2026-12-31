import * as T from 'three';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {exhibits,makeExhibit,makeGalleryLOD,disposeExhibit} from './index.mjs';

const counts={}, shapes=new Set(), control=new T.PerspectiveCamera();
for(const {id} of exhibits){
  const lod=makeGalleryLOD(id);
  counts[id]=[];
  for (const [i,entry] of lod.levels.entries()){
    const art=entry.object;
    const digest=createHash('sha256');
    let triangles=0,vertices=0;
    for(const m of art.children){
      const g=m.geometry, xyz=g.attributes.position,ix=g.index.array;
      const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
      for(const attr of [xyz,g.attributes.uv,g.attributes.normal]){
        assert.equal(attr.count,xyz.count);assert.ok(attr.array.every(Number.isFinite));
      }
      for(const index of ix)assert.ok(index<xyz.count);
      for(let n=0;n<ix.length;n+=3){
        a.fromBufferAttribute(xyz,ix[n]);b.fromBufferAttribute(xyz,ix[n+1]);c.fromBufferAttribute(xyz,ix[n+2]);
        assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-20, id+'/'+i+'/'+m.name+' degenerate triangle '+n/3);
      }
      digest.update(Buffer.from(xyz.array.buffer));triangles+=ix.length/3;vertices+=xyz.count;
    }
    const hash=digest.digest('hex');
    assert.ok(!shapes.has(hash));shapes.add(hash);
    if(i)assert.ok(triangles<counts[id][i-1].triangles*.48);
    counts[id].push({triangles,vertices,meshes:art.children.length,positions:hash});
  }
  for(const [d,want] of [[7,0],[24,1],[53,2],[25,1],[8,0]]){
    control.position.z=d;control.updateMatrixWorld();lod.update(control);
    assert.equal(lod.getCurrentLevel(),want);
    assert.equal(lod.children.filter(o=>o.visible).length,1);
  }
  let disposed=0;
  lod.traverse(o=>{if(o.isMesh)o.geometry.addEventListener('dispose',()=>disposed++)});
  disposeExhibit(lod);assert.equal(disposed,counts[id].reduce((sum,r)=>sum+r.meshes,0));
}
assert.throws(()=>makeExhibit('mig29'));
assert.throws(()=>makeExhibit('mig31'));
assert.throws(()=>makeExhibit('mig29k',3));
console.log(JSON.stringify({three:T.REVISION,counts,autoChecks:15,invalidInputs:3},null,2));
