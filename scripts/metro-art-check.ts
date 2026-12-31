import assert from 'node:assert/strict';
import * as T from 'three';
import {buildWorld} from '../src/shared/world';
import {MAP_BY_ID} from '../src/shared/maps';
import {metroBuilding,metroStyle} from '../src/client/street/metroArt';
import {smallCar,carLengths,carWidths} from '../src/client/street/art';
import {planStreets} from '../src/client/street/routes';
import {streetReserve} from '../src/client/street/grid';
const w=buildWorld(MAP_BY_ID.metro,true),types:Record<string,number>={};
const towers=w.buildings.filter(b=>b.type==='skyscraper'||b.type==='tower'||(b.type==='apartment'&&Math.hypot(b.x-450,b.z-100)<1000));
let n=0,meshes=0,highest=0,podiums=0,podiumFaces=0;
for(const b of towers){
 const k=metroStyle(b);types[k]=(types[k]??0)+1;highest=Math.max(highest,b.h);
 let canopies=0;
 const footprint=[b.x,b.y,b.z,b.w,b.h,b.d];
 metroBuilding(b,(_,key,g,color)=>{
  assert(Number.isInteger(color)&&['plain','office','apartment','metal','glass'].includes(key));
  for(const k of ['position','normal','uv']){
   const a=g.getAttribute(k);
   assert(a,k+' missing on '+key);
   for(const x of a.array)assert(Number.isFinite(x),k+' not finite');
  }
  g.computeBoundingBox();
  const bb=g.boundingBox!;
  assert(bb.min.y>=-.01&&bb.max.y<=b.h+.01&&bb.min.x>=-b.w*.56&&bb.max.x<=b.w*.56&&bb.min.z>=-b.d*.56&&bb.max.z<=b.d*.56, JSON.stringify({bb,w:b.w,d:b.d,h:b.h,key,k}));
  if(key==='metal'&&g.index?.count===36&&bb.max.y<4.51&&bb.max.y-bb.min.y<.20&&bb.max.y-bb.min.y>.18&&bb.max.x-bb.min.x>b.w*.70){
   assert(bb.min.y>=2.7&&Math.max(Math.abs(bb.min.z),Math.abs(bb.max.z))>b.d*.5,'canopy above street-level glass');
   canopies++;podiumFaces+=12;
  }
  if(key==='office'&&n<2){const a=g.getAttribute('normal');assert(a.getZ(0)>.7,'main face must point outward');}
  n+=Math.round((g.index?.count??g.getAttribute('position').count)/3);meshes++;g.dispose();
 });
 const targeted=b.w>=22&&b.d>=16&&Math.hypot(b.x-450,b.z-100)<310&&Math.min(4.4,b.h*(b.h<60?.22:.1)-.65)>=2.8;
 assert.equal(canopies,targeted?2:0);
 podiums+=canopies/2;
 assert.deepEqual([b.x,b.y,b.z,b.w,b.h,b.d],footprint,'no change to physics or lot');
}
assert(podiums>=8&&podiums<=20);
assert.equal(podiumFaces,podiums*24);
assert(towers.length>=15&&highest>=200&&types.twist>0&&Object.keys(types).length===5);
const frames=new Set();
for(const [i,L] of carLengths.entries()){
 const g=smallCar(i);g.computeBoundingBox();const bb=g.boundingBox!,size=bb.getSize(new T.Vector3());
 assert(size.x>=carWidths[i]*2&&size.x<carWidths[i]*2+.30);
 assert(bb.max.z>=L&&bb.min.z<=-L&&bb.min.y>=.20&&size.y<2.3);
 const a=g.getAttribute('position').array;
 frames.add([...a].join(','));
 g.dispose();
}
assert.equal(frames.size,6);
const layout=planStreets(streetReserve(w,true),true,.85);
const first=new Set(layout.trails.filter(q=>!q.walk).map(q=>q.type));
assert.equal(first.size,6);
assert(layout.trails.filter(q=>q.walk).every(q=>q.type<3));
console.log({towers:towers.length,highest,types,podiums,cityBuildingParts:meshes,cityBuildingTriangles:n,distinctTrafficBodies:frames.size,movingCarVariants:first.size,parkedVariants:new Set(layout.bays.map(q=>q.type)).size});
if(process.argv[2]){
 const {createRequire}=await import('node:module');
 const {writeFileSync}=await import('node:fs');
 const {OrthoStudy}=await import('../src/client/render/ortho');
 const {facadeTexture}=await import('../src/client/render/textures');
 const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
 Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
 const stage=new T.Group();
 const m = (c:number,k:string)=>new T.MeshStandardMaterial({color:c,roughness:.62,metalness:.17,map:k==='office'||k==='apartment'?facadeTexture(k):null});
 const chosen=towers.filter(b=>Math.abs(b.x-450)<530&&Math.abs(b.z-100)<500);
 for(const b of chosen)metroBuilding(b,(_,key,g,color)=>{
  g.rotateY(b.rot);g.translate(b.x-450,0,b.z-100);
  stage.add(new T.Mesh(g,m(color,key)));
 });
 const c=createCanvas(1460,850),ctx=c.getContext('2d');
 ctx.fillStyle='#101b28';ctx.fillRect(0,0,1460,850);
 ctx.fillStyle='#85d6cb';ctx.font='bold 20px sans-serif';ctx.fillText('STEEL HORIZON  /  COASTAL METROPOLIS',40,42);
 ctx.fillStyle='#e6f2f7';ctx.font='bold 35px sans-serif';ctx.fillText('A waterfront skyline with room to breathe',40,91);
 const grad=ctx.createLinearGradient(0,123,0,540);grad.addColorStop(0,'#596b82');grad.addColorStop(1,'#293b4b');
 ctx.fillStyle=grad;ctx.fillRect(33,116,1394,445);
 const skyline=createCanvas(1394,445);
 new OrthoStudy(stage,1320,true).draw(skyline,{az:.77,elev:.26,zoom:.92});
 ctx.drawImage(skyline,33,116);
 const labels=['Sedan','Delivery van','Taxi','Hatchback','Crossover','Electric fastback'];
 for(let i=0;i<labels.length;i++){
  const x=35+i*232,g=new T.Group(),geo=smallCar(i),r=createCanvas(222,173);
  g.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true})));
  const tire=new T.MeshStandardMaterial({color:0x222c34});
  for(const sx of [-1,1])for(const sz of [-1,1]){
   const wheel=new T.Mesh(new T.CylinderGeometry(.346,.346,.18,14).rotateZ(Math.PI/2),tire);
   wheel.position.set(sx*(carWidths[i]-.06),.346,sz*(carLengths[i]-.64));g.add(wheel);
  }
  new OrthoStudy(g,5,true).draw(r,{az:.67,elev:.31,zoom:1.1});
  ctx.fillStyle='#283b4c';ctx.fillRect(x,608,222,173);ctx.drawImage(r,x,608);
  ctx.fillStyle='#c2dde3';ctx.font='bold 16px sans-serif';ctx.fillText(labels[i],x+8,810);
 }
 writeFileSync(process.argv[2],c.toBuffer('image/jpeg',89));
}
