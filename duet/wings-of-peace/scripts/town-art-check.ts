/** Isolated client art checks. No room, simulation, firing, or WebGL. */
import {strict as ok} from 'node:assert';
import * as T from 'three';
import type {Building, BuildingType, World} from '../src/shared/world';
import type {Track} from '../src/client/street/routes';
import {CHIPS,FACES,crownArt,dressLot,plasterChunk} from '../src/client/street/lotArt';
import {Stride} from '../src/client/street/stride';
import {walker,Pool} from '../src/client/street/art';

const geo=plasterChunk(),p=geo.getAttribute('position'),v=new T.Vector3();
let hollow=0,branches=0,abrasions=0,patches=0,parts=0,plots=0,walks=0,contacts=0,slip=0,soleMin=1,soleMax=-1;
const kinds:BuildingType[]=['house','apartment','chalet','shed','mudhouse','warehouse','factory','tower','skyscraper'];
for(const type of kinds)for(let j=0;j<15;j++){
 const rot=j*.63,cs=Math.cos(rot),sn=Math.sin(rot);
 const tall=(type==='tower'||type==='skyscraper')&&j%2===0;
 const original=tall?98+2*j:type==='tower'||type==='skyscraper'?37:6+j;
 const b:Building={type,x:256,z:-153,y:3,w:j%2?5+j:45,d:j%2?39:6+j,h:original*.73,
      rot,cos:cs,sin:sn,color:0x788696};
 const local=(v:T.Vector3)=>{
  const X=v.x-b.x,Z=v.z-b.z;
  return v.set(cs*X-sn*Z,v.y-b.y,sn*X+cs*Z);
 };
 const before=JSON.stringify(b),stage=dressLot(b,original,j,1);
 ok.equal(JSON.stringify(b),before);
 ok.equal(stage.wear.length,FACES);ok(stage.chips.length<=CHIPS);
 ok.deepEqual(stage,dressLot(b,original,j,1));
 const {rows,step,gap}=crownArt(b,original);
 const facade=b.h-gap;
 if(rows){
  ok(stage.silhouette<=8&&stage.silhouette===5+rows);
  const mesh=new T.InstancedMesh(geo,new T.MeshBasicMaterial(),stage.chips.length);
  stage.chips.forEach(({m},i)=>mesh.setMatrixAt(i,m));
  const width=b.w*(tall?.74:1);
  for(let k=0;k<rows;k++){
   const y=b.y+facade+step*(.5+k);
   const through=(x:number)=>{
    const start=new T.Vector3(b.x+cs*x-sn*b.d,y,b.z-sn*x-cs*b.d);
    return !new T.Raycaster(start,new T.Vector3(sn,0,cs),0,2*b.d).intersectObject(mesh,false).length;
   };
   ok(!through(0),'empty interior lacks a dark centre');
   ok([-.29,-.26,.26,.29].some(x=>through(x*width)),'window bays completely sealed');
   hollow++;
  }
  mesh.material.dispose();mesh.dispose();
 }
 for(const [i,m] of stage.wear.entries()){
  const front=(i>>1)%2===0,upper=tall&&i%2!==0,edge=upper?.74:1;
  for(const a of [-.5,.5])for(const z of [-.5,.5]){
   const pos=local(v.set(a,z,0).applyMatrix4(m));
   const across=front?pos.x:pos.z,depth=front?pos.z:pos.x;
   ok(Math.abs(Math.abs(depth)-(front?b.d:b.w)*edge*.5-.035)<1e-5,'detached wall mark');
   ok(Math.abs(across)<(front?b.w:b.d)*edge*.5,'wall mark peeking around corner');
   ok(pos.y>0&&pos.y<facade,'mark above roof or below outline');
   if(tall)ok(upper?pos.y>facade-original*.38+.6:pos.y<facade-original*.38-.6,'straddled a setback');
  }
  patches++;
 }
 b.h=1.76;
 const finished=dressLot(b,original,j,2);
 ok.equal(finished.wear.length,2);ok.equal(finished.chips.length,CHIPS);
 ok.deepEqual(finished,dressLot(b,original,j,2));
 for(const mark of finished.wear){
  for(const a of [-.5,.5])for(const z of [-.5,.5]){
   const pos=local(v.set(a,z,0).applyMatrix4(mark));
   ok(Math.abs(pos.y-b.h-.026)<1e-5,'floating scrape');
   ok(Math.abs(pos.x)<b.w*.33&&Math.abs(pos.z)<b.d*.36,'scrape outside mineral bed');
  }
  abrasions++;
 }
 if(finished.chips.some(({c})=>c.getHex()===0xc39967)){
  ok(['house','chalet','apartment'].includes(b.type));
  ok(finished.chips.slice(-8).some(({c})=>c.getHex()===0x656845),'missing leaves');
  branches++;
 }
 for(const {m} of finished.chips){
  let min=Infinity;
  for(let k=0;k<p.count;k++){
   const pos=local(v.fromBufferAttribute(p,k).applyMatrix4(m));
   ok(Math.abs(pos.x)<b.w/2+1e-5&&Math.abs(pos.z)<b.d/2+1e-5,'crossed lot edge');
   min=Math.min(pos.y,min);
  }
  ok(min<b.h,'floating artwork');
  parts++;
 }
 plots++;
}
ok(hollow>0&&branches>0&&abrasions===plots*2,'incomplete art set');
const map={heightAt:(x:number,z:number)=>5+.096*x-.073*z} as World;
for(const dir of [0,.43,1.91,-2.5,Math.PI])for(const speed of [1.2,1.63,1.9]){
 const group=new T.Group(),gait=new Stride(group,1);
 const body=new Pool(group,'sample',walker(1),1);
 const dx=Math.sin(dir),dz=Math.cos(dir);
 const route={length:100,phase:0,speed,type:1,dx,dz} as Track;
 const step=.53+.145*(speed-1.2),m=new T.Matrix4();
 const last=[new T.Vector3(),new T.Vector3()];
 const bottom=gait.shoes.node.geometry.getAttribute('position');
 for(let i=0;i<240;i++){
  const dist=2*step*i/120;
  const x=22+dist*dx,z=-36+dist*dz,y=map.heightAt(x,z)+.025;
  body.node.count=gait.shoes.node.count=gait.limbs.node.count=0;
  gait.add(map,body,route,x,y,z,dir,dist/100,1);
  ok.equal(gait.shoes.node.count,2);ok.equal(gait.limbs.node.count,10);
  ok(gait.limbs.node.instanceMatrix.array.every(Number.isFinite));
  const foot=i%120<60?0:1;
  gait.shoes.node.getMatrixAt(foot,m);
  const pt=new T.Vector3().setFromMatrixPosition(m);
  if(i%60!==0){slip=Math.max(slip,pt.distanceTo(last[foot]));contacts++}
  last[foot].copy(pt);
  for(let k=0;k<bottom.count;k++){
   if(Math.abs(bottom.getY(k))>1e-5)continue;
   const pos=v.fromBufferAttribute(bottom,k).applyMatrix4(m);
   const gap=pos.y-map.heightAt(pos.x,pos.z);
   soleMin=Math.min(soleMin,gap);soleMax=Math.max(soleMax,gap);
  }
  walks++;
 }
}
ok(slip<1e-4,'planted shoe slides');
ok(soleMin>0&&soleMax<.01,'shoe not resting on the test pavement');
console.log(JSON.stringify({plots,hollow,branches,abrasions,patches,parts,walks,contacts,slip,soleMin,soleMax}));
