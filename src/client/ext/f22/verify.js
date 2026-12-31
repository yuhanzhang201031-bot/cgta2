// Standalone checks. Run from the preview console: (await import('./verify.js')).checkF22()
import * as T from 'three';
import {makeF22,makeF22LOD,disposeF22,vessels,levels} from './index.js';

function assert(ok,why){
  if(!ok)throw new Error('F22: '+why);
}
export function checkF22(){
  const stats=[];
  const camera=new T.PerspectiveCamera(29,1.6,.1,300);
  const scene=new T.Scene();
  for(const {id} of vessels){
    const lod=makeF22LOD(id);
    scene.add(lod);lod.updateMatrixWorld(true);
    let prev=Infinity,released=0,owned=0;
    for(let i=0;i<levels.length;i++){
      const level=levels[i];
      camera.position.set(0,0,[12,45,98][i]);
      camera.updateMatrixWorld(true);
      lod.update(camera);
      const root=lod.levels[i].object;
      assert(root.visible&&lod.children.filter(c=>c.visible).length===1,'visibility '+root.name);
      assert(root.userData.level===level,'level mismatch');
      let triangles=0;
      for(const m of root.children){
        const g=m.geometry;
        assert(m.isMesh&&m.material.isMeshStandardMaterial,'mesh');
        const a=g.attributes;
        assert(a.position.count===a.normal.count&&a.color.count===a.position.count,'attribute sizes');
        assert(a.position.count%3===0,'triangle buffer');
        for(const attr of Object.values(a))assert(attr.array.every(Number.isFinite),'finite');
        for(let k=0;k<a.normal.count;k++){
          const mag=Math.hypot(a.normal.getX(k),a.normal.getY(k),a.normal.getZ(k));
          assert(Math.abs(mag-1)<.001,'normal '+m.name+' '+k);
        }
        triangles+=a.position.count/3;
        for(const resource of [m.geometry,m.material]){
          resource.addEventListener('dispose',()=>released++);
          owned++;
        }
      }
      assert(triangles>0&&triangles<prev,'LOD reduction '+id);
      assert(root.children.length<=3,'batch count');
      prev=triangles;
      const bounds=new T.Box3().setFromObject(root);
      assert(bounds.min.y<0&&bounds.max.y>1&&bounds.max.z>5&&bounds.min.z< -5,'orientation');
      const size=bounds.getSize(new T.Vector3()).toArray().map(v=>+v.toFixed(3));
      stats.push({id,level,triangles,meshes:root.children.length,size});
    }
    disposeF22(lod);
    assert(scene.children.length===0&&released===owned&&lod.levels.length===0,'dispose');
  }
  for(const fn of [()=>makeF22('unknown'),()=>makeF22('america','invalid'),()=>makeF22LOD('zumwalt',80,65)]){
    let caught=false;
    try{fn();}catch(e){caught=e instanceof RangeError;}
    assert(caught,'invalid input');
  }
  return {three:T.REVISION,stats};
}
