import {strict as assert} from 'node:assert';
import {Quaternion,Vector3} from 'three';
import {mayUseFlow,practiceFlowStep} from '../src/client/practiceFlow';
assert(!mayUseFlow(31,false,false,false));
for(const [g,w,c] of [[true,false,false],[false,true,false],[false,false,true]])assert(!mayUseFlow(75,g,w,c));
assert(mayUseFlow(75,false,false,false));
const still=new Quaternion();practiceFlowStep(still,{roll:0,pitch:0},.2);assert(still.equals(new Quaternion()));
const left=new Quaternion(),right=new Quaternion();
for(let k=0;k<24;k++){practiceFlowStep(left,{roll:-1,pitch:.37},1/60);practiceFlowStep(right,{roll:1,pitch:.37},1/60);}
const R=new Vector3(0,1,0);
assert(R.clone().applyQuaternion(left).x>.21);
assert(R.clone().applyQuaternion(right).x<-.21);
const F=new Vector3(0,0,1).applyQuaternion(left);assert(F.y>.07&&Math.abs(F.x)>.01);
assert(Math.abs(left.length()-1)<1e-8);
console.log('Arcade-only flow: space/gear checks, live opposing stick inputs, no automatic motion.');

import {FlightPracticeState} from '../src/client/flightPracticeState';
import {buildWorld} from '../src/shared/world';
import {MAP_BY_ID} from '../src/shared/maps';
import {VEHICLES} from '../src/shared/vehicles';
import type {Input} from '../src/client/input';
const sim=buildWorld(MAP_BY_ID.desert,false);
const start=(flow:boolean,roll:number)=>{
 const mock={c:{throttleAxis:0,roll,pitch:.35,yaw:0,steer:0,brake:false},poll(){},takeActions:()=>[],consumeLook:()=>({dx:0,dy:0,w:0}),releaseAll(){}} as unknown as Input;
 const u=new FlightPracticeState(sim,VEHICLES.f14d,mock);
 const s=u.state;s.y+=360;s.onGround=false;s.gear=false;s.speed=132;u.throttle=.65;
 assert(u.flowAvailable);
 if(flow)u.toggleFlow();assert.equal(u.flow,flow);
 for(let i=0;i<28;i++)u.frame(1/60);
 assert(!u.state.crashed);
 return u;
};
const ordinary=start(false,-.62), freestyle=start(true,-.62), mirrored=start(true,.62);
assert(ordinary.state.q.angleTo(freestyle.state.q)>.10);
assert(freestyle.state.q.angleTo(mirrored.state.q)>.4);
assert(Math.hypot(ordinary.state.x-freestyle.state.x,ordinary.state.z-freestyle.state.z)>.03);
freestyle.reset('runway');assert(!freestyle.flow&&!freestyle.flowAvailable);
console.log('Unarmed practice entry state: manual flow changes the actual trajectory; landing reset clears it.');

import {PracticeTrick} from '../src/client/practiceFlow';
function drivenLeaf(hz:number,gust:number,held:number,release=false){
 const q=new Quaternion(),tr=new PracticeTrick();
 for(let i=0;i<hz;i++)tr.step(q,'leaf',{pitch:held?-.68:0,roll:i<hz/2?-held:held},1/hz,gust);
 if(release)for(let i=0;i<hz;i++)tr.step(q,'leaf',{roll:0,pitch:0},1/hz,gust);
 return q;
}
for(const hz of [30,60,120]){
 assert(drivenLeaf(hz,2,0).angleTo(new Quaternion())<1e-8,'neutral input must not fly the maneuver');
 assert(drivenLeaf(hz,0,1).angleTo(drivenLeaf(hz,0,-1))>.6,'opposing input must steer opposing poses');
 assert(drivenLeaf(hz,2,1).angleTo(drivenLeaf(hz,0,1))>.07,'held control must respond differently to gust');
 assert(drivenLeaf(hz,2,1).angleTo(drivenLeaf(120,2,1))<.06);
 assert(drivenLeaf(hz,2,1,true).angleTo(new Quaternion())<1e-7,'releasing control ends the movement');
}
freestyle.nextGust();assert.equal(freestyle.flowGust,0);
console.log('Manual leaf: neutral remains neutral, differing inputs create different poses, gust changes active movement, releasing returns; 30/60/120 Hz.');
