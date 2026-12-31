/** Opt-in, geometry-only regression check. No DOM, renderer or game runtime.
 * Invoke checkVehicles() from an isolated harness, never from the frame loop. */
import * as T from 'three';
import {ids,makeVehicleLOD,disposeVehicle,stock} from './index';
import {harborSedan} from '../../street/harborSedan';
import {smallCar,Pool} from '../../street/art';
import {coach} from '../../street/railArt';
import {detailCoach,detailSedan} from './detail';

function assert(ok:boolean,context:string){
 if(!ok)throw new Error('E14 check failed: '+context);
}
function checkGeometry(g:T.BufferGeometry,tag:string,finish:boolean){
 const count=g.attributes.position.count;
 const expected=finish?['position','normal','color','e14Finish']:['position','normal','color'];
 assert(g.index===null&&count>0&&count%3===0,tag+' triangle list');
 assert(g.groups.length===0,tag+' single batch');
 for(const name of expected){
  const a=g.attributes[name];
  assert(a?.count===count&&a.itemSize===(name==='e14Finish'?2:3),tag+' '+name);
  assert(a.array.every(Number.isFinite),tag+' finite '+name);
  if(name==='color'||name==='e14Finish')assert(a.array.every(v=>v>=0&&v<=1),tag+' range '+name);
 }
 const normal=g.attributes.normal;
 for(let i=0;i<count;i++)assert(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<.001,tag+' normal '+i);
 g.computeBoundingBox();
 const box=g.boundingBox!;
 assert(Math.abs(box.min.y)<.0001,tag+' ground');
 assert(Math.abs(box.max.x+box.min.x)<.1,tag+' centered');
 if(tag.startsWith('cab/')||tag.startsWith('coach/'))assert(Math.max(box.max.z,-box.min.z)<7.301,tag+' pitch');
 return count/3;
}
export function checkVehicles(){
 const rows=[];
 const camera=new T.PerspectiveCamera(45,1,.1,1000);
 for(const id of ids){
  const lod=makeVehicleLOD(id);
  const tris:number[]=[];
  let disposed=0;
  for(const [j,entry] of lod.levels.entries()){
   const mesh=entry.object as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
   assert(mesh.isMesh&&mesh.material.isMeshStandardMaterial,id+' single material');
   tris.push(checkGeometry(mesh.geometry,id+'/'+j,!stock(id)));
   mesh.geometry.addEventListener('dispose',()=>disposed++);
   mesh.material.addEventListener('dispose',()=>disposed++);
  }
  assert(tris.length===3&&tris[0]>tris[1]&&tris[1]>tris[2],id+' strictly decreasing');
  for(const level of [0,1,2,1,0]){
   const z=lod.levels[level].distance*1.15+1;
   camera.position.set(0,0,z);camera.updateMatrixWorld();
   lod.update(camera);
   assert(lod.getCurrentLevel()===level&&lod.children.filter(x=>x.visible).length===1,id+' LOD '+level);
  }
  disposeVehicle(lod);assert(disposed===6,id+' disposal');
  rows.push({id,triangles:tris});
 }
 // Exercise the original, unmodified street pooling API, including its per-instance fade attribute.
 const src=[detailSedan(harborSedan()),detailCoach(coach(true,false),true),detailCoach(coach(false,false),false)];
 const batches=src.map((g,i)=>{
  const count=g.attributes.position.count/3;
  const p=new Pool(new T.Group(),'e14-test-'+i,g,2);
  p.add(new T.Matrix4(),1);p.add(new T.Matrix4().makeTranslation(0,0,17),.625);p.update();
  assert(p.node.visible&&p.node.count===2&&g.attributes.districtAlpha.getX(1)===.625,'pool '+i);
  p.node.dispose();g.dispose();
  (p.node.material as T.Material).dispose();
  return count;
 });
 // These calls also check that the optional hook leaves all other body types available.
 for(const low of [true,false])for(let i=0;i<6;i++){
  const g=smallCar(i,!low,true);
  assert(g.attributes.position.count>0,'stock car '+i);g.dispose();
 }
 return {rows,batches};
}
