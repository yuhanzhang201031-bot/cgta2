/** Optional browser-side art audit. Run only in an isolated viewer build. */
import * as T from 'three';
import {createSovietStudy,exhibits} from './index';
function requireTrue(ok:boolean,message:string) {
  if(!ok)throw new Error(message);
}
function geometry(group:T.Group) {
  let triangles=0,meshes=0,vertices=0;
  group.traverse(node=>{
    if(!(node instanceof T.Mesh))return;
    const geo=node.geometry as T.BufferGeometry, pos=geo.getAttribute('position');
    const ix=geo.getIndex()!;
    requireTrue(!!ix&&ix.count%3===0,node.name+' invalid triangles');
    for(const attr of Object.values(geo.attributes)){
      requireTrue(attr.count===pos.count&&attr.array.every(Number.isFinite),node.name+' attribute');
    }
    requireTrue(ix.array.every(i=>i>=0&&i<pos.count),node.name+' index');
    if(node.material.map) {
      const uv=geo.getAttribute('uv');
      requireTrue(!!uv&&uv.array.every(f=>f>=0&&f<=1),node.name+' UV');
    }
    vertices+=pos.count;triangles+=ix.count/3;meshes++;
  });
  const bounds=new T.Box3().setFromObject(group,true);
  const size=bounds.getSize(new T.Vector3()).toArray().map(n=>+n.toFixed(3));
  return {meshes,vertices,triangles,size};
}
export function check(){
  const camera=new T.PerspectiveCamera();
  return exhibits.map(({id,length})=>{
    const obj=createSovietStudy(id);
    const near=geometry(obj.near),far=geometry(obj.far);
    requireTrue(near.triangles>far.triangles*2&&far.meshes>0,id+' LOD');
    requireTrue(Math.abs(near.size[2]-length)<.15,id+' centre');
    requireTrue(near.size.every((val,i)=>Math.abs(val-far.size[i])<.14),id+' size');
    for(const d of [12,65,12]){
      camera.position.z=d;camera.updateMatrixWorld();obj.root.update(camera);
      requireTrue(obj.near.visible===(d===12)&&obj.far.visible===(d===65),id+' LOD change');
    }
    obj.dispose();
    return {id,near,far};
  });
}

