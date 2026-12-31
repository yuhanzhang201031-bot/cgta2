import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {newScenicAircraft,type ScenicAircraftId} from './scenic-aircraft';
import {start as start131} from '../long-coast/land';
import {start as start500} from '../two-islands-500/land';

function geometryFor(a:ReturnType<typeof newScenicAircraft>){
 const res:T.Mesh[]=[];
 a.root.traverse(o=>{if(o instanceof T.Mesh)res.push(o);});
 return res;
}
function stats(a:ReturnType<typeof newScenicAircraft>){
 const parts=geometryFor(a);let vertices=0,tris=0,bad=0;
 for(const m of parts){
  const p=m.geometry.getAttribute('position'),n=m.geometry.getAttribute('normal');assert.equal(p.count,n.count);
  const inds=m.geometry.index;const faces=inds?.count??p.count;
  assert.equal(faces%3,0);
  for(let i=0;i<p.count;i++)if(!Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)))bad++;
  tris+=faces/3;vertices+=p.count;
 }
 assert.equal(bad,0);assert(parts.length<=18&&tris>1500&&tris<11500);
 return {draws:parts.length,vertices,tris};
}
function measure(a:ReturnType<typeof newScenicAircraft>,camera:T.PerspectiveCamera){
 a.root.updateMatrixWorld(true);camera.updateMatrixWorld(true);
 const box=new T.Box2(),v=new T.Vector3(),depth=[];
 for(const m of geometryFor(a)){
  const p=m.geometry.getAttribute('position');
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).project(camera);
   assert(v.z<1&&v.z>-1);depth.push(v.z);
   box.expandByPoint(new T.Vector2(v.x,v.y));
  }
 }
 return [box.min.x,box.max.x,box.min.y,box.max.y,Math.min(...depth),Math.max(...depth)];
}
const rows=[];
for(const id of ['tern','arclight'] as const){
 const a=newScenicAircraft(id),baseline=stats(a),initial=a.pose.rotation.x,cam=new T.PerspectiveCamera(57,1,3,20000);
 for(let i=0;i<55;i++)a.motion(1/60,.6,.45,true,1);
 assert(a.pose.rotation.x<-.2&&a.pose.rotation.z>.04&&a.pose.rotation.x!==initial);
 const turn=a.pose.rotation.x,wings=a.pose.getObjectByName('aileron-red')!.rotation.z;
 assert(Math.abs(wings)>.025);
 const angle=a.pose.getObjectByName('decorative-rotor-1')!.rotation.x;
 for(let i=0;i<60;i++)a.motion(1/60,-1,-1,false,4);
 assert.equal(a.pose.rotation.x,turn);assert.equal(a.pose.getObjectByName('decorative-rotor-1')!.rotation.x,angle);
 const layout=[];
 for(const [w,h] of [[320,520],[320,256],[844,205],[955,540]]){
  cam.aspect=w/h;cam.updateProjectionMatrix();
  a.camera(cam,256,1610,-682,-2.71);
  const pre=measure(a,cam);
  assert(pre[0]>=-.86&&pre[1]<=.86&&pre[2]>=-.76&&pre[3]<=.83);
  assert((pre[1]-pre[0])*w/2>58&&(pre[3]-pre[2])*h/2>37);
  a.camera(cam,256-4096,1610,-682+4096,-2.71);
  const post=measure(a,cam);
  assert(post.every((v,i)=>Math.abs(v-pre[i])<1e-11));
  layout.push({viewport:[w,h],screenBounds:pre.slice(0,4),pixelWidth:Math.round((pre[1]-pre[0])*w/2),
               pixelHeight:Math.round((pre[3]-pre[2])*h/2),floatingOriginShift:true});
 }
 a.resetPose();assert.equal(a.pose.rotation.x,0);
 assert.equal(a.pose.getObjectByName('decorative-rotor-1')!.rotation.x,0);
 rows.push({id,...baseline,layout,manualRoll:-.2,pausedPoseFrozen:true});
}
console.log(JSON.stringify(rows,null,2));
const target=process.argv[2];
if(target){
 const shots=[
  {id:'tern',file:'01-tern-chase',route:start131(),dims:[1050,590],turn:.33,rise:.25},
  {id:'arclight',file:'02-arclight-chase',route:start500(),dims:[1050,590],turn:-.46,rise:.3},
  {id:'tern',file:'03-tern-portrait',route:start131(true),dims:[520,690],turn:-.8,rise:.49},
  {id:'arclight',file:'04-arclight-portrait',route:start500(true),dims:[520,690],turn:.68,rise:.28},
 ] as const;
 const result=shots.map(({id,file,route,dims,turn,rise})=>{
  const a=newScenicAircraft(id),cam=new T.PerspectiveCamera(57,dims[0]/dims[1],3,20000);
  for(let i=0;i<46;i++)a.motion(1/60,turn,rise,true,1);
  a.camera(cam,0,1500,0,route.heading);a.root.updateMatrixWorld(true);cam.updateMatrixWorld(true);
  const parts=geometryFor(a).map(m=>{
   const v:number[][]=[],f:number[][]=[],p=m.geometry.getAttribute('position');
   for(let i=0;i<p.count;i++)v.push(new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).toArray());
   const index=m.geometry.index;for(let i=0;i<(index?.count??p.count);i+=3)
      f.push(index?[index.getX(i),index.getX(i+1),index.getX(i+2)]:[i,i+1,i+2]);
   return {name:m.name,color:(m.material as T.MeshBasicMaterial).color.toArray(),v,f};
  });
  return {id,file,dims,position:cam.position.toArray(),quaternion:cam.quaternion.toArray(),parts};
 });
 fs.writeFileSync(target,JSON.stringify(result));
}
