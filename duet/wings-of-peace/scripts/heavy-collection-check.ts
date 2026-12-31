import A from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {VEHICLES} from '../src/shared/vehicles';
import {heavyAir,heavyIds,museumSweep} from '../src/client/heavyCatalog';
import {localAircraft,deckReady} from '../src/client/flightRoster';
import {airSpec} from '../src/client/render/models_air';
import {airStudyModel,studioProjection,studioPose,studyJets,type StudyFocus,type SurfaceStudy} from '../src/client/render/airStudyMesh';
import {createModel,disposeModel} from '../src/client/render/models';
import {animateAir} from '../src/client/render/airanim';
import {FlightPracticeState} from '../src/client/flightPracticeState';
import {buildPracticeWorld} from '../src/client/practiceFields';
import type {Input} from '../src/client/input';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const w=buildPracticeWorld(true,'mist');
const ctrl={brake:false,pitch:0,throttleAxis:0,roll:0,yaw:0,steer:0};
const input={poll(){},takeActions:()=>[],c:ctrl,consumeLook:()=>({dx:0,dy:0,w:0}),releaseAll:()=>Object.assign(ctrl,{brake:false,pitch:0,throttleAxis:0,roll:0,yaw:0,steer:0})} as unknown as Input;
const imgs=new Set<string>();
const sheet=createCanvas(1680,1175),ctx=sheet.getContext('2d');
ctx.fillStyle='#101c2a';ctx.fillRect(0,0,sheet.width,sheet.height);
ctx.fillStyle='#86d3cb';ctx.font='bold 20px sans-serif';ctx.fillText('STEEL HORIZON   /   V40',36,37);
ctx.fillStyle='#f2f8ff';ctx.font='bold 43px sans-serif';ctx.fillText('Eight heavy aircraft · Exterior studies',36,95);
let airframes=0,landings=0,wingChecks=0;
for(const [i,id] of heavyIds.entries()){
 const d=localAircraft[id],m=createModel(id,'factory',true,false);
 A(d&&!VEHICLES[id]&&!d.weapons.length&&!d.radar&&m.gear&&m.cockpit&&m.cs.length);
 A(studyJets.includes(id)&&!deckReady(id));
 A.notEqual(airSpec(id),airSpec('f16'));
 if(museumSweep(id)){
   A(m.swing.length>=2,id+' sweep handles');
   const before=m.swing.map(p=>p.o.rotation.y);
   for(let j=0;j<30;j++)animateAir(m,{gear:false,ground:false,speed:360,stall:55,thr:.55,ab:false,t:j/60,cp:0,cr:0,cy:0,haze:false},1/60);
   A(m.swing.every((p,k)=>Math.abs(p.o.rotation.y-before[k])>.2));wingChecks++;
 }
 m.root.updateMatrixWorld(true);
 m.root.traverse(o=>A(o.matrixWorld.elements.every(Number.isFinite)));
 const clock=new FlightPracticeState(w,d,input);clock.reset('runway');
 ctrl.pitch=1;ctrl.throttleAxis=1;
 for(let j=0;j<1800&&clock.state.onGround&&!clock.state.crashed;j++)clock.frame(1/60);
 A(clock.stage==='flying'&&!clock.state.crashed,id+' liftoff');
 clock.reset('approach');
 for(let j=0;j<1500&&!(clock.state.crashed||clock.stage==='stopped');j++){ctrl.brake=clock.state.onGround;clock.frame(1/60);}
 A(clock.landed&&!clock.state.crashed&&clock.stage==='stopped',id+' touchdown + stop');landings++;
 disposeModel(m);
 for(const focus of ['gallery','top'] as StudyFocus[]){
   const a=airStudyModel(id,'factory','neutral'),W=385,H=365,f=createCanvas(W,H);
   a.model.draw(f,studioProjection(a,{...studioPose(focus,true),focus,zoom:.89,dx:0,dy:0},W,H));
   const data=f.getContext('2d').getImageData(0,0,W,H).data;
   const opaque=data.filter((n:number,j:number)=>j%4===3&&n>12).length;
   A(opaque>1200,id+' rendered pixels '+opaque);
   imgs.add(createHash('sha256').update(data).digest('hex'));
   if(focus==='gallery'){
     const x=i%4*410+29,y=Math.floor(i/4)*510+140;
     const g=ctx.createLinearGradient(x,y,x+385,y+365);g.addColorStop(0,'#426478');g.addColorStop(1,'#192c42');
     ctx.fillStyle=g;ctx.fillRect(x,y,385,365);ctx.drawImage(f,x,y);
     ctx.fillStyle='#d9eef7';ctx.font='bold 21px sans-serif';ctx.fillText(heavyAir[id].en,x+12,y+401);
   }
 }
 airframes++;
}
A.equal(imgs.size,16);A.equal(airframes,8);A.equal(wingChecks,3);
if(process.argv[2])writeFileSync(process.argv[2],sheet.toBuffer('image/jpeg',90));
console.log({airframes,uniqueRenders:imgs.size,soloLiftoffLandAndStop:landings,sweptWingChecks:wingChecks});
