import assert from 'node:assert/strict';
import * as T from 'three';
import {MAPS} from '../src/shared/maps';
import {buildWorld,Surf} from '../src/shared/world';
import {apronPaint,craneFinish,containerDoors,hangarFront,pierDressing} from '../src/client/render/terminalArt';

let marks=0,piers=0,cranes=0,doors=0,hangars=0,airfields=0,paintedAirfields=0,triangles=0;
const verify=(g:T.BufferGeometry)=>{
 const arr=g.attributes.position.array;
 for(const n of arr)assert(Number.isFinite(n));
 triangles+=(g.index?.count??g.attributes.position.count)/3;
 g.dispose();
};
for(const def of MAPS){
 const w=buildWorld(def,true);
 const layout=JSON.stringify({p:w.piers,a:w.airfields,b:w.buildings});
 for(const af of w.airfields){
   airfields++;let count=0;
   apronPaint(af,w,(g)=>{
     const p=g.attributes.position,n=g.attributes.normal;
     for(let i=0;i<p.count;i++){
       const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
       const lateral=Math.cos(af.heading)*(x-af.x)-Math.sin(af.heading)*(z-af.z);
       assert(lateral>af.width/2+6);
       assert.equal(w.surfAt(x,z),Surf.Urban);
       assert(Math.abs(w.heightAt(x,z)+.16-y)<.001);
       assert(n.getY(i)>.3);
     }
     count++;marks+=p.count/3;verify(g);
   });
   if(count)paintedAirfields++;assert(count<=3);
 }
 for(const [i,p] of w.piers.entries()){piers++;pierDressing(p,i,verify);}
 for(const b of w.buildings){
   if(b.type==='crane'){cranes++;craneFinish(b,(_,g)=>verify(g),cranes%4);}
   if(b.type==='container'){doors++;containerDoors(b,(_,g)=>verify(g));}
   if(b.type==='hangar'){hangars++;hangarFront(b,(_,g)=>verify(g));}
 }
 assert.equal(JSON.stringify({p:w.piers,a:w.airfields,b:w.buildings}),layout,'No changes to physics data');
}
assert(airfields===8&&paintedAirfields===8&&marks>300&&piers>=10&&cranes>=10&&doors>=50&&hangars===40&&triangles<80000);
console.log({airfields,paintedAirfields,paintTriangles:marks,piers,cranes,containerStacks:doors,hangars,triangles});
if(process.argv[2]){
 const {createRequire}=await import('node:module');
 const {writeFileSync}=await import('node:fs');
 const {OrthoStudy}=await import('../src/client/render/ortho');
 const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
 Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
 const w=buildWorld(MAPS.find(m=>m.id==='metro')!,true);
 const port=new T.Group(),field=new T.Group();
 const crane=w.buildings.find(b=>b.type==='crane')!,p=w.piers[0],af=w.airfields[0];
 const pierY=p.y;
 const mesh=(s:T.Group,g:T.BufferGeometry,color:number,tx=0,ty=0,tz=0)=>s.add(new T.Mesh(g.translate(tx,ty,tz),new T.MeshStandardMaterial({color,roughness:.62,metalness:.17})));
 mesh(port,new T.BoxGeometry(p.w,10,p.d).rotateY(p.rot),0x82857d,p.x-crane.x,-5,p.z-crane.z);
 pierDressing(p,0,(g,k)=>mesh(port,g,k,-crane.x,-pierY,-crane.z));
 craneFinish(crane,(_,g,k)=>mesh(port,g.rotateY(crane.rot),k,0,crane.y-pierY,0),0);
 const cont=w.buildings.filter(b=>b.type==='container').sort((a,b)=>Math.hypot(a.x-crane.x,a.z-crane.z)-Math.hypot(b.x-crane.x,b.z-crane.z)).slice(0,6);
 for(const b of cont){
   const x=b.x-crane.x,y=b.y-pierY,z=b.z-crane.z;
   mesh(port,new T.BoxGeometry(b.w,b.h,b.d).rotateY(b.rot).translate(0,b.h/2,0),b.color,x,y,z);
   containerDoors(b,(_,g,k)=>mesh(port,g.rotateY(b.rot),k,x,y,z));
 }
 const c=Math.cos(af.heading),s=Math.sin(af.heading);
 const [ox,oz]=[af.x+c*150,af.z-s*150];
 mesh(field,new T.BoxGeometry(185,.64,860).rotateY(af.heading),0x92958f,0,-.37,0);
 apronPaint(af,w,(g,k)=>mesh(field,g,k,-ox,-af.y,-oz));
 for(const b of w.buildings.filter(b=>b.type==='hangar'&&Math.hypot(b.x-af.x,b.z-af.z)<310)){
   const g=new T.CylinderGeometry(b.w/2,b.w/2,b.d,20,1,false,-Math.PI/2,Math.PI).rotateX(-Math.PI/2).scale(1,b.h/(b.w/2),1);
   mesh(field,g.rotateY(b.rot),0x8a9096,b.x-ox,b.y-af.y,b.z-oz);
   hangarFront(b,(_,v,k)=>mesh(field,v.rotateY(b.rot),k,b.x-ox,b.y-af.y,b.z-oz));
 }
 const c0=createCanvas(1470,585),g=c0.getContext('2d');
 g.fillStyle='#10212b';g.fillRect(0,0,c0.width,c0.height);g.fillStyle='#abe0dc';g.font='bold 22px sans-serif';g.fillText('STEEL HORIZON  /  SCENERY UPDATE',40,43);
 g.fillStyle='#e0eff2';g.font='bold 33px sans-serif';g.fillText('A working waterfront and airfield service area',40,93);
 for(const [i,world,L,label] of [[0,port,165,'Port cranes, quay fittings and container doors'],[1,field,600,'Service apron paint and hangar façades']] as const){
   const x=32+i*717,y=124,image=createCanvas(690,389);
   const grad=g.createLinearGradient(0,y,0,y+389);grad.addColorStop(0,'#455e6f');grad.addColorStop(1,'#213d4b');
   g.fillStyle=grad;g.fillRect(x,y,690,389);
   new OrthoStudy(world,L,true).draw(image,{az:i===0?-.55:.34,elev:.43,zoom:i===0?.75:1});
   g.drawImage(image,x,y);g.font='bold 18px sans-serif';g.fillStyle='#cfe3eb';g.fillText(label,x,552);
 }
 writeFileSync(process.argv[2],c0.toBuffer('image/jpeg',89));
}
