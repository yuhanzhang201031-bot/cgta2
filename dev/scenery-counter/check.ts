import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ScenicClock,kph,readTempo,type Tempo,STEP} from './pace';
import * as short from '../long-coast/land';
import * as long from '../two-islands-500/land';
const input={follow:true,pace:480,yaw:0,rise:0};
const test=(s:typeof short|typeof long,tempo:Tempo,wallFps:number)=>{
 const state=s.start(),clock=new ScenicClock();
 let steps=0,frames=0,cruise=0,up=0,xrange=0;
 for(;!state.finish&&frames<wallFps*2100;frames++){
  steps+=clock.update(1/wallFps,tempo,!state.finish,()=>state.distance,q=>s.advance(state,q,input));
  cruise=Math.max(cruise,kph(clock.measuredMps));
  if(frames===wallFps){up=state.y;xrange=state.distance;}
 }
 assert(state.finish&&cruise===1728);
 return {state,steps,cruise,wallSeconds:frames/wallFps,simSeconds:steps*STEP,oneWallSecond:{y:up,distance:xrange}};
};
assert.equal(kph(95),342);assert.equal(kph(290),1044);assert.equal(kph(480),1728);
assert.equal(readTempo(4),4);assert.equal(readTempo(0),1);
const baselines=[
 {s:short,min:119900,max:120100,viewport:'long-coast'},
 {s:long,min:524700,max:524900,viewport:'two-islands-500'}
];
for(const {s,min,max,viewport} of baselines){
 const [normal,fast]=[test(s,1,60),test(s,4,60)];
 assert.deepEqual(normal.state,fast.state);
 assert(normal.state.distance>min&&normal.state.distance<max);
 assert(Math.abs(normal.steps-fast.steps)<10);
 assert(Math.abs(normal.wallSeconds/fast.wallSeconds-4)<.01);
 const [a,b,c]=[test(s,1,30),test(s,2,60),test(s,4,120)];
 assert.deepEqual(a.state,b.state);assert.deepEqual(b.state,c.state);
 const state=s.start(),clock=new ScenicClock();for(let i=0;i<60;i++)
   clock.update(1/60,1,true,()=>state.distance,q=>s.advance(state,q,{...input,pace:290}));
 assert(kph(clock.measuredMps)===1044);
 // Pause resets measured speed, not slider/caps or movement.
 const prior=state.distance;
 clock.update(.075,4,false,()=>state.distance,q=>s.advance(state,q,input));
 assert.equal(prior,state.distance);assert.equal(kph(clock.measuredMps),0);
 // Viewer and model code consume the same meter and fixed clock at 1/2/4×.
 const html=readFileSync(new URL('../'+viewport+'/template.html',import.meta.url),'utf8');
 for(const q of ['id=pace-hud','id=ground-speed','id=clock-cue','id=selected-speed','id=tempo','id=speed min=95 max=480 value=290'])assert(html.includes(q));
 assert(html.includes('@media(max-width:620px)')&&html.includes('@media(max-height:420px)'));
 console.log(JSON.stringify({map:viewport,preciseDiameter:2*s.RADIUS,identicalEndState:true,distanceMeters:normal.state.distance,
  secondsOneX:normal.wallSeconds,secondsFourX:fast.wallSeconds,realTimeRatio:normal.wallSeconds/fast.wallSeconds,
  simulatedElapsedOneX:normal.simSeconds,simulatedElapsedFourX:fast.simSeconds,cruiseKPHinBoth:normal.cruise,
  defaultKPH:1044,pausedKPH:0,verifiedMixedViewClockRates:[30,60,120]},null,2));
}
