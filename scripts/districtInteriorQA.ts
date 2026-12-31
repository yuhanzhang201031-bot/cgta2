import * as T from 'three';
import {createDistrictInterior} from '../src/client/districtInterior';
const results={};
for(const id of ['workshop','supply','inspection'] as const){
 const g=createDistrictInterior(id);
 let solid=0,tris=0,unlit=0,batches=0,minAbsX=Infinity,minY=Infinity,maxY=-Infinity,maxAbsZ=0;
 g.traverse(m=>{
  if(!(m instanceof T.InstancedMesh))return;
  batches++;const mt=new T.Matrix4(),geom=m.geometry;geom.computeBoundingBox();
  const b0=geom.boundingBox!;
  let lamp=m.material instanceof T.MeshBasicMaterial;
  for(let i=0;i<m.count;i++){
   m.getMatrixAt(i,mt);const aabb=b0.clone().applyMatrix4(mt);
   if(!mt.elements.every(Number.isFinite)||mt.determinant()<=0)throw Error(id+' invalid transform');
   if(aabb.min.x<6.2&&aabb.max.x>-6.2)throw Error(id+' obstructed travel lane');
   if(aabb.max.x>9.8||aabb.min.x< -9.8||aabb.min.y<-.001||aabb.max.y>=7||Math.max(Math.abs(aabb.min.z),Math.abs(aabb.max.z))>10.75) throw Error(id+' envelope '+i+' '+JSON.stringify([aabb.min,aabb.max]));
   minAbsX=Math.min(minAbsX,Math.abs(aabb.min.x),Math.abs(aabb.max.x));minY=Math.min(minY,aabb.min.y);maxY=Math.max(maxY,aabb.max.y);maxAbsZ=Math.max(maxAbsZ,Math.abs(aabb.min.z),Math.abs(aabb.max.z));
  }
  if (lamp)unlit+=m.count;else solid+=m.count;
  tris+=m.count*(geom.index?.count??geom.getAttribute('position').count)/3;
 });
 if(batches>3||tris>6500||solid<55||unlit<6)throw Error(id+' quota');
 console.log(JSON.stringify({id,solid,unlit,batches,tris,minAbsX:minAbsX.toFixed(3),minY:minY.toFixed(3),maxY:maxY.toFixed(3),maxAbsZ:maxAbsZ.toFixed(3)}));
}
