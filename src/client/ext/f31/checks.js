import * as T from 'three';
import {catalogue,makeVehicleLOD,makeGeometry,disposeVehicle} from './index.js';
function check(ok,reason){if(!ok)throw Error(reason)}
export function verify(){
 const camera=new T.PerspectiveCamera(),results=[];
 check(new Set(catalogue.map(m=>m.id)).size===8,'Duplicate ID');
 for(const {id} of catalogue){
  const lod=makeVehicleLOD(id),tri=[],bounds=[];
  let disposed=0,textures=0,materials=0;
  lod.levels[0].object.material.addEventListener('dispose',()=>materials++);
  lod.levels[0].object.material.roughnessMap.addEventListener('dispose',()=>textures++);
  for(const {object:o} of lod.levels){
   const g=o.geometry,{position:p,normal:n,color:c,uv}=g.attributes;
   check(o.isMesh&&!Array.isArray(o.material)&&!g.index&&g.groups.length===0,id+' batch');
   check(p.count===n.count&&c.count===p.count&&uv.count===p.count&&p.count%3===0,id+' attributes');
   for(const a of [p,n,c,uv])check(a.array.every(Number.isFinite),id+' non-finite');
   for(const a of [c,uv])check(a.array.every(x=>x>=0&&x<=1),id+' colour/UV');
   for(let i=0;i<n.count;i++)check(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.001,id+' normal '+i);
   const {min,max}=g.boundingBox;
   check(Math.abs(min.y)<.001&&max.y>1,id+' ground '+min.y);
   tri.push(p.count/3);bounds.push([...min.toArray(),...max.toArray()].map(x=>+x.toFixed(3)));
   g.addEventListener('dispose',()=>disposed++);
  }
  check(tri[0]>tri[1]&&tri[1]>tri[2],id+' triangle order');
  const r=lod.levels[0].object.geometry.boundingSphere.radius;
  for(const [dist,level] of [[4,0],[12,1],[26,2],[24,2],[21,1],[9.7,1],[6,0]]){
   camera.position.z=dist*r;camera.updateMatrixWorld();lod.update(camera);
   check(lod.getCurrentLevel()===level&&lod.children.filter(o=>o.visible).length===1,id+' LOD');
  }
  disposeVehicle(lod);check(disposed===3&&textures===1&&materials===1,id+' cleanup');
  results.push({id,tri,bounds});
 }
 for(const [id,level] of [['f31-unknown',0],[catalogue[0].id,3]]){
  let ok=false;try{makeGeometry(id,level)}catch(e){ok=e instanceof RangeError}check(ok,'invalid input');
 }
 return results;
}
