import A from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {VEHICLES} from '../src/shared/vehicles';
import {gearHeight} from '../src/shared/physics';
import {localAircraft,deckReady} from '../src/client/flightRoster';
import {airSpec} from '../src/client/render/models_air';
import {airStudyModel,studioProjection,studioPose,type StudyFocus,type SurfaceStudy} from '../src/client/render/airStudyMesh';
import {createModel,disposeModel} from '../src/client/render/models';
import {animateAir} from '../src/client/render/airanim';
import {FlightPracticeState} from '../src/client/flightPracticeState';
import {buildPracticeWorld} from '../src/client/practiceFields';
import type {Input} from '../src/client/input';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});

for(const id of ['horizon','heron','manta']){
 const s=localAircraft[id],m=createModel(id,'factory',true,false);
 A(s&&!VEHICLES[id]&&!s.weapons.length&&!s.radar&&m.cockpit&&m.gear);
 A.equal(m.flames.length,id==='manta'?2:0);
 A.equal(m.fans.length,id==='manta'?2:4);
 const before=m.fans.map(n=>n.rotation.z);
 animateAir(m,{gear:true,ground:true,speed:0,stall:55,thr:.74,ab:false,t:1,cp:0,cr:0,cy:0,haze:false},1/60);
 A(m.fans.every((n,i)=>n.rotation.z!==before[i]));
const w=buildPracticeWorld(true,'mist');
const control={brake:false,pitch:0,throttleAxis:0,roll:0,yaw:0,steer:0};
const input={poll(){},takeActions:()=>[],c:control,consumeLook:()=>({dx:0,dy:0,w:0}),releaseAll:()=>Object.assign(control,{brake:false,pitch:0,throttleAxis:0,roll:0,yaw:0,steer:0})} as unknown as Input;
const state=new FlightPracticeState(w,s,input);
A.equal(state.stage,'parked');
const f=w.airfields[0];A.equal(state.state.y,f.y+gearHeight(s));
control.throttleAxis=1;control.pitch=1;
for(let i=0;i<1500&&state.state.onGround&&!state.state.crashed;i++)state.frame(1/60);
A(state.stage==='flying'&&!state.state.crashed);
state.reset('approach');
for(let i=0;i<1700&&state.stage!=='stopped'&&!state.state.crashed;i++){control.brake=state.state.onGround;state.frame(1/60);}
A(state.landed&&!state.state.crashed&&state.stage==='stopped');

 disposeModel(m);
}
const sheet=createCanvas(1500,1300),p=sheet.getContext('2d');
p.fillStyle='#101c29';p.fillRect(0,0,1500,920);
p.fillStyle='#8ddace';p.font='bold 19px sans-serif';p.fillText('STEEL HORIZON   /   AIRFRAME STUDIO',32,41);
p.fillStyle='#f2f8ff';p.font='bold 44px sans-serif';p.fillText('Horizon H-3 · Heron T-4 · Manta R-2',32,96);
const samples:[string,StudyFocus,SurfaceStudy,string][]=[['horizon','gallery','neutral','Horizon H-3 · four nacelles and radome'],['heron','gallery','neutral','Heron T-4 · high wing and propellers'],['horizon','top','neutral','Horizon H-3 · swept wing plan'],['heron','front','neutral','Heron T-4 · four distinct propellers'],['manta','gallery','neutral','Manta R-2 · tailless research airframe'],['manta','top','neutral','Manta R-2 · flying-wing planform']];
const signatures=new Set<string>();
for(const [i,[id,focus,pose,caption]] of samples.entries()){
 const x=30+(i%2)*732,y=134+389*Math.floor(i/2),cw=707,ch=342,f=createCanvas(cw,ch);
 const g=p.createLinearGradient(x,y,x+cw,y+ch);g.addColorStop(0,'#435b71');g.addColorStop(1,'#1a2b40');p.fillStyle=g;p.fillRect(x,y,cw,ch);
 const a=airStudyModel(id,'factory',pose);
 a.model.draw(f,studioProjection(a,{...studioPose(focus,true),zoom:.95,dx:0,dy:0,focus},cw,ch));
 const rgba=f.getContext('2d').getImageData(0,0,cw,ch).data;
 let n=0;for(let j=3;j<rgba.length;j+=4)if(rgba[j]>0)n++;
 A(n>6000,n+' solid pixels in '+focus);
 signatures.add(createHash('sha256').update(rgba).digest('hex'));
 p.drawImage(f,x,y);
 p.fillStyle='#ddebf2';p.font='bold 17px sans-serif';p.fillText(caption,x+8,y+371);
}
A.equal(signatures.size,samples.length);

if(process.argv[2])writeFileSync(process.argv[2],sheet.toBuffer('image/jpeg',90));
console.log({views:signatures.size,propellers:4,unarmed:true,soloTakeoffAndTouchdown:'passed'});
