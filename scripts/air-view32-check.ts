import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {cockpitEye,showPilotHead,trimAirCamera} from '../src/client/airViewArt';
import {airStudyModel,studioProjection,studioPose,type SurfaceStudy,type StudyFocus} from '../src/client/render/airStudyMesh';
import {createModel,disposeModel} from '../src/client/render/models';
import {AIRCRAFT} from '../src/shared/vehicles';
import {animateAir} from '../src/client/render/airanim';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const p=new T.Vector3(0,12,0);
const w={groundAt:(x:number,z:number)=>z>-28&&z<-17?20:0};
let out=new T.Vector3(0,22,-40);trimAirCamera(out,p,w);
assert(out.z>-18&&out.z<0,'Blocked camera should stop on near side of the ridge');
out=new T.Vector3(0,9,-40);trimAirCamera(out,p,{groundAt:()=>0});
assert.equal(out.z,-40);
out=new T.Vector3(0,8,-40);trimAirCamera(out,p,{groundAt:()=>0,pointInBuilding:(_x,_y,z)=>z<-9&&z>-15});assert(out.z>-10&&out.z<0);
const live={cp:0,cr:0,cy:0,thr:.48,ab:false,gear:false,ground:false,speed:135,stall:50,t:0};
let eyes=0;
for(const def of AIRCRAFT){
 const m=createModel(def.id,'factory',true,false);
 if(!m.cockpit)continue;
 assert(m.pilotHead);
 m.root.position.set(30,1.4,-14);
 m.root.quaternion.setFromEuler(new T.Euler(.13,2.99,-.22,'YXZ'));
 m.root.updateMatrixWorld(true);
 showPilotHead(m.pilotHead,true);assert.equal(m.pilotHead.visible,false);
 const at=new T.Vector3(),q=new T.Quaternion();
 cockpitEye(at,q,m.cockpit,m.root.quaternion,0,0);
 assert(at.distanceTo(m.cockpit.getWorldPosition(new T.Vector3()))<.046);
 assert(new T.Vector3(0,0,-1).applyQuaternion(q).angleTo(new T.Vector3(0,0,1).applyQuaternion(m.root.quaternion))<1e-6);
 assert(at.y<3.25);
 showPilotHead(m.pilotHead,false);assert.equal(m.pilotHead.visible,true);eyes++;
 disposeModel(m);
}
const pair=(dir:number)=>{
 const m=createModel('f22','factory',true,false);
 for(let k=0;k<25;k++)animateAir(m,{...live,cp:dir},1/60);
 return m;
};
const lo=pair(-1),hi=pair(1);
assert(lo.noz.filter(n=>n.kind.startsWith('flap')).length===4);
for(const low of lo.noz.filter(n=>n.kind.startsWith('flap'))){
 const top=hi.noz.find(n=>n.o.userData.role===low.o.userData.role)!;
 assert(Math.abs(top.o.rotation.x-low.o.rotation.x)>.39);
}
assert(lo.flames[0].quaternion.angleTo(hi.flames[0].quaternion)>.39);
disposeModel(lo);disposeModel(hi);
const f=createModel('f14d','factory',true,false);
const sp=f.cs.filter(x=>x.kind==='spoiler');assert.equal(sp.length,4);
animateAir(f,{...live,cr:1},1/60);assert(sp.filter(x=>x.side<0).every(x=>x.o.rotation.x>.2));assert(sp.filter(x=>x.side>0).every(x=>Math.abs(x.o.rotation.x)<.01));
animateAir(f,{...live,cr:-1},1/60);assert(sp.filter(x=>x.side>0).every(x=>x.o.rotation.x>.2));
const base=f.swing.map(s=>s.o.rotation.y);animateAir(f,{...live,speed:300},1/60);assert(f.swing.every((s,i)=>Math.abs(s.o.rotation.y-base[i])>.7));
disposeModel(f);
const C=createCanvas(1480,900),ctx=C.getContext('2d');
ctx.fillStyle='#101e2b';ctx.fillRect(0,0,1480,900);
ctx.fillStyle='#87cbd3';ctx.font='bold 21px sans-serif';ctx.fillText('STEEL HORIZON  /  32',30,37);
ctx.fillStyle='#edf5fa';ctx.font='bold 38px sans-serif';ctx.fillText('Nozzle motion and wing surfaces',30,91);
const items:[string,SurfaceStudy,StudyFocus,string][]=[
 ['f22','up','detail','F-22 · pitch up'],['f22','down','detail','F-22 · pitch down'],
 ['f14d','bank','top','F-14 · raised wing spoilers'],['f14d','sweep','top','F-14 · swept wings']
];
const pixels:string[]=[];
for(const [i,[id,pose,focus,label]] of items.entries()){
 const x=i%2*730+26,y=Math.floor(i/2)*374+128,W=700,H=312;
 const view=airStudyModel(id,'factory',pose),frame=createCanvas(W,H);
 const ang=studioPose(focus,true);
 if(id==='f22'){ang.az=-1.0;ang.elev=.09;}else{ang.az=-.23;ang.elev=1.25;}
 view.model.draw(frame,studioProjection(view,{focus,...ang,zoom:id==='f22'?.81:1.1,dx:0,dy:0},W,H));
 const g=ctx.createLinearGradient(x,y,x,y+H);g.addColorStop(0,'#7f9aad');g.addColorStop(1,'#334e62');
 ctx.fillStyle=g;ctx.fillRect(x,y,W,H);ctx.drawImage(frame,x,y);
 ctx.fillStyle='#dceaf5';ctx.font='bold 23px sans-serif';ctx.fillText(label,x+9,y+H+40);
 pixels.push(frame.toBuffer('image/png').toString('base64'));
}
assert(pixels[0]!==pixels[1]&&pixels[2]!==pixels[3]);
writeFileSync('/tmp/steel-v32-surfaces.jpg',C.toBuffer('image/jpeg',94));
console.log({eyes,blockedCameraChecks:2,wingSpoilers:sp.length,independentVisibleArtPoses:pixels.length});
