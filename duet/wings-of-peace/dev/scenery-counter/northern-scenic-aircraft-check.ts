import assert from 'node:assert/strict';
import * as T from 'three';
import {newNorthernScenicAircraft} from './northern-scenic-aircraft';
import {isScenicAircraft} from './scenic-aircraft';
import {AIRCRAFT} from '../../src/shared/vehicles';

const output=[];
for(const id of ['mig31','f15ex'] as const){
 assert(AIRCRAFT.some(a=>a.id===id),'the original ordinary game already has this ID');
 // The candidate is additive; importing it cannot put a hidden ID in V144's picker.
 assert(!isScenicAircraft(id),'exact V144 should not pretend this is already available in Double Islands');
 const a=newNorthernScenicAircraft(id);
 const meshes=a.pose.children.filter(o=>o instanceof T.Mesh) as T.Mesh[];
 assert(meshes.length===7);
 let count=0;
 for(const m of meshes){
  assert(m.name.startsWith('exterior/'));
  const p=m.geometry.attributes.position,n=m.geometry.attributes.normal;
  assert.equal(p.count,n.count);
  for(let j=0;j<p.count;j+=3){
   const r=new T.Vector3().fromBufferAttribute(p,j),s=new T.Vector3().fromBufferAttribute(p,j+1),q=new T.Vector3().fromBufferAttribute(p,j+2);
   assert(r.toArray().every(Number.isFinite));
   assert(s.sub(r).cross(q.sub(r)).lengthSq()>1e-13,'all triangle faces have nonzero area');
  }
  count+=p.count/3;
 }
 assert(count>2000&&count<8500);
 for(let i=0;i<37;i++)a.motion(1/60,.51,.34,true,1);
 assert(a.pose.rotation.x<-.12&&a.pose.rotation.z>.019);
 const angle=a.pose.rotation.x;a.motion(.05,-1,-1,false,2);assert.equal(a.pose.rotation.x,angle);
 const frames=[];
 for(const [width,height] of [[320,520],[390,844],[844,205],[955,540],[1440,800]] as const){
  const cam=new T.PerspectiveCamera(57,width/height,3,20000);
  const p=[800,240,1000] as const,bearing=-2.71;
  const show=(x:number,z:number)=>{
   a.camera(cam,x,p[1],z,bearing);a.root.updateMatrixWorld(true);cam.updateMatrixWorld(true);
   const ext=new T.Box2(),world=new T.Vector3();
   for(const m of meshes)for(let j=0;j<m.geometry.attributes.position.count;j++){
    world.fromBufferAttribute(m.geometry.attributes.position,j).applyMatrix4(m.matrixWorld).project(cam);
    assert(world.z<1&&world.z>-1);
    ext.expandByPoint(new T.Vector2(world.x,world.y));
   }
   return [ext.min.x,ext.min.y,ext.max.x,ext.max.y];
  };
  const [x,y,X,Y]=show(p[0],p[2]),w=(X-x)*width*.5,h=(Y-y)*height*.5;
  assert(x>-.9&&X<.9&&y>-.86&&Y<.88&&w>40&&h>13);
  assert(show(p[0]-4096,p[2]+4096).every((k,i)=>Math.abs(k-[x,y,X,Y][i])<1e-10));
  frames.push({width,height,airframePx:[Math.round(w),Math.round(h)]});
 }
 a.resetPose();assert.equal(a.pose.rotation.x,0);assert.equal(a.pose.rotation.z,0);
 output.push({id,draws:meshes.length,triangles:count,frames});
}
console.log(JSON.stringify(output,null,2));
