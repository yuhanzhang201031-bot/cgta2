import assert from 'node:assert/strict';
import * as T from 'three';
import {newCaliperSurvey} from './caliper-survey';
import {newNorthernScenicAircraft} from './northern-scenic-aircraft';
const a=newCaliperSurvey(),old=newNorthernScenicAircraft('f15ex');
const meshes=(o:T.Group)=>o.children.filter(x=>x instanceof T.Mesh) as T.Mesh[];
const extent=(o:T.Group)=>new T.Box3().setFromObject(o).getSize(new T.Vector3());
const e=extent(a.pose),prior=extent(old.pose);
const physical=meshes(a.pose);assert.equal(physical.length,7);
const v=new T.Vector3(),u=new T.Vector3(),w=new T.Vector3(),tri_count=physical.reduce((s,m)=>s+m.geometry.attributes.position.count/3,0);assert(tri_count>2000);
for(const m of physical){
 const {position:p,normal:n}=m.geometry.attributes;assert.equal(n.count,p.count);
 for(let i=0;i<p.count;i+=3){
  v.fromBufferAttribute(p,i);u.fromBufferAttribute(p,i+1).sub(v);w.fromBufferAttribute(p,i+2).sub(v);
  assert(u.cross(w).lengthSq()>1e-15);assert(v.toArray().every(Number.isFinite));
 }
}
assert(e.z/e.x>1.55 && prior.z/prior.x<1.08,'large span and short body visibly distinguish the survey design');
function mask(o:T.Group){
 const m=new Set<number>();
 for(const mesh of meshes(o)){
  const p=mesh.geometry.attributes.position;
  const grid=(i:number)=>[Math.round(64+p.getZ(i)*4.5),Math.round(54-p.getX(i)*4.5)];
  for(let i=0;i<p.count;i+=3){
   const [a,b,c]=[grid(i),grid(i+1),grid(i+2)];
   const side=(s:number[],t:number[],x:number,y:number)=>(t[0]-s[0])*(y-s[1])-(t[1]-s[1])*(x-s[0]);
   if(!side(a,b,c[0],c[1]))continue;
   for(let y=Math.min(a[1],b[1],c[1]);y<=Math.max(a[1],b[1],c[1]);y++)for(let x=Math.min(a[0],b[0],c[0]);x<=Math.max(a[0],b[0],c[0]);x++){
    const vals=[side(a,b,x,y),side(b,c,x,y),side(c,a,x,y)];if(vals.every(v=>v>=0)||vals.every(v=>v<=0))m.add(y*128+x);
   }
  }
 }
 return m;
}
const prev=mask(old.pose),next=mask(a.pose),overlap=[...prev].filter(x=>next.has(x)).length;
const diff=1-overlap/(prev.size+next.size-overlap);assert(diff>.39);
for(let i=0;i<65;i++)a.motion(1/60,.56,.52,true,1);
const projection=[];
for(const [width,height] of [[320,520],[844,260],[1360,760]]){
 const cam=new T.PerspectiveCamera(57,width/height,3,20000);
 a.camera(cam,1000,340,-200,.56);cam.updateMatrixWorld(true);a.root.updateMatrixWorld(true);
 const box=new T.Box2();
 for(const mesh of physical){const p=mesh.geometry.attributes.position;for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).project(cam);box.expandByPoint(new T.Vector2(v.x,v.y));assert(v.z>-1&&v.z<1);
 }}
 assert(box.min.x>-.95&&box.max.x<.95&&box.min.y>-.92&&box.max.y<.92);
 const span=box.getSize(new T.Vector2());const px=[Math.round(span.x*width/2),Math.round(span.y*height/2)];
 assert(px[0]>100&&px[1]>12);projection.push({viewport:[width,height],px});
}
console.log(JSON.stringify({id:'caliper',batches:physical.length,triangles:tri_count,topSilhouetteDifference:Number(diff.toFixed(3)),projection,softwareProjection:true}));
