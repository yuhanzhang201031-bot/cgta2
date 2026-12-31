import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {MAPS} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {pierBollard} from '../src/client/render/terminalArt';
import {OrthoStudy} from '../src/client/render/ortho';
const old=new T.CylinderGeometry(.35,.45,.9,8);
const model=pierBollard();
model.computeBoundingBox(); const {min,max}=model.boundingBox!;
assert(Math.abs(min.y+.45)<1e-6&&max.y<.48,'model sits flush and remains under 1 m tall');
assert(max.z>.60&&max.x<.27,'T head follows quay rather than protruding toward passing boats');
assert([...model.attributes.position.array,...model.attributes.normal.array].every(Number.isFinite));
const tris=model.attributes.position.count/3;
assert(tris<=110);
let instances=0,piers=0,maxAdded=0,axis=0;
for(const def of MAPS){
 const w=buildWorld(def,true);const before=JSON.stringify(w.piers);
 let count=0;
 for(const p of w.piers){
  piers++; const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),p.rot);
  const n=Math.floor(p.d/25),along=new T.Vector3(0,0,1).applyQuaternion(q);
  for(let i=0;i<n;i++)for(const side of [-1,1]){
   count++;
   const center=new T.Vector3(side*(p.w/2-1),0,-p.d/2+(i+.5)*p.d/n).applyQuaternion(q)
    .add(new T.Vector3(p.x,p.y+.45,p.z));
   const m=new T.Matrix4().makeRotationFromQuaternion(q).setPosition(center);
   const port=new T.Vector3(0,.29,-.5).applyMatrix4(m),star=new T.Vector3(0,.29,.5).applyMatrix4(m);
   assert(star.clone().sub(port).distanceTo(along)<1e-9);axis++;
   assert(Math.abs(center.y+min.y-p.y)<1e-7);
  }
 }
 assert.equal(JSON.stringify(w.piers),before);
 instances+=count;maxAdded=Math.max(maxAdded,count*(tris-old.index!.count/3));
}
assert.equal(piers,12);assert.equal(instances,216);assert(maxAdded<5600);
console.log({piers,instances,checkedAlignments:axis,oldTriangles:old.index!.count/3,newTriangles:tris,maxAddedTrianglesPerMap:maxAdded});
if(process.argv[2]){
 const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
 Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
 const p=buildWorld(MAPS.find(m=>m.id==='metro')!,true).piers[0];
 // Quay edge detail at game scale; surrounding scenery omitted for this study.
 const c=createCanvas(1080,470),out=c.getContext('2d');
 out.fillStyle='#17252d';out.fillRect(0,0,1080,470);
 out.font='bold 23px sans-serif';out.fillStyle='#dae8ef';out.fillText('STEEL HORIZON   /   CIVIL QUAY   /   GEOMETRY STUDY',26,41);
 const mesh=(s:T.Group,g:T.BufferGeometry,color:number)=>{
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color,metalness:.5,roughness:.6}));s.add(m);return m;
 };
 for(const [i,g] of [old,model].entries()){
  const group=new T.Group(); // Pier-local reference frame; view pose identical before/after.
  const art=(gg:T.BufferGeometry,k:number)=>mesh(group,gg,k);
  art(new T.BoxGeometry(7,3,9).translate(2.5,-1.5,0),0x8e8c86);
  art(new T.BoxGeometry(.24,.16,9).translate(-.88,-.06,0),0xb3b2a6);
  art(new T.BoxGeometry(.24,.022,9).translate(-.15,.013,0),0xcdb274);
  art(new T.BoxGeometry(8,.06,9).translate(-5,-Math.min(2,p.y),0),0x41667b);
  art(g.clone().translate(0,.45,0),0x2a2a2a);
  const image=createCanvas(508,340),ctx=image.getContext('2d');
  ctx.fillStyle='#849aa5';ctx.fillRect(0,0,508,340);
  new OrthoStudy(group,4.5,true).draw(image,{az:-.72,elev:.41,zoom:.9});
  out.drawImage(image,24+i*524,60);
  out.fillStyle='#d2dce3';out.font='bold 18px sans-serif';
  out.fillText(i?'AFTER   /   HORNED MOORING FITTING':'BEFORE   /   PLAIN POST',24+i*524,432);
 }
 writeFileSync(process.argv[2],c.toBuffer('image/jpeg',89));
}
