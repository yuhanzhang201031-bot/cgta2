import * as T from 'three';
import {F28,createShellLOD,disposeShell} from './index.js';
export function inspect(){
  const result=[],seen=new Set();
  const assert=(ok,message)=>{if(!ok)throw Error(message)};
  const cam=new T.PerspectiveCamera();
  for(const {id} of F28){
    const lod=createShellLOD(id);
    const record={id};
    lod.updateMatrixWorld(true);
    for(const [i,level] of ['near','far'].entries()){
      cam.position.set(0,0,i?60:8);cam.updateMatrixWorld(true);lod.update(cam);
      assert(lod.getCurrentLevel()===i && lod.levels[i].object.visible,id+' LOD');
      const obj=lod.levels[i].object;
      let tris=0,hash=2166136261,degenerate=0;
      const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
      for(const child of obj.children){
        const {position,normal,color,uv}=child.geometry.attributes;
        for(const attr of [position,normal,color,uv].filter(Boolean))
          assert(attr.array.every(Number.isFinite)&&attr.count===position.count,id+' invalid attribute');
        for(const n of position.array)hash=Math.imul(hash^Math.round(n*10000),16777619);
        for(let j=0;j<position.count;j+=3) {
          a.fromBufferAttribute(position,j);
          b.fromBufferAttribute(position,j+1).sub(a);
          c.fromBufferAttribute(position,j+2).sub(a);
          if(b.cross(c).lengthSq()<1e-17)degenerate++;
        }
        tris+=position.count/3;
      }
      assert(!degenerate,id+' zero-area faces '+degenerate);
      assert(!seen.has(hash),id+' duplicate mesh');seen.add(hash);
      const bounds=new T.Box3().setFromObject(obj);
      record[level]={tris,batches:obj.children.length,hash:(hash>>>0).toString(16),size:bounds.getSize(a).toArray().map(x=>+x.toFixed(3)),bottom:+bounds.min.y.toFixed(3)};
    }
    assert(record.near.tris>record.far.tris,id+' reduction');
    result.push(record);
    disposeShell(lod);
  }
  return result;
}
