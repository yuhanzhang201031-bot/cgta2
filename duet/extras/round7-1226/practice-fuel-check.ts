// Fuel burn in solo practice: off by default; on: drains, engine stops when dry, ground inspection refuels.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)},window:globalThis,localStorage:{getItem:()=>null,setItem:()=>{}}});
const {FlightPracticeState}=await import('../src/client/flightPracticeState');
const {buildPracticeWorld}=await import('../src/client/practiceFields');
const {practiceAircraft}=await import('../src/client/flightRoster');
const {settings}=await import('../src/client/settings');
const world=buildPracticeWorld(true,'isles');
const def=practiceAircraft.find(a=>a.id==='f16c')!;
const input:any={releaseAll(){},consume:()=>[],c:{pitch:0,roll:0,yaw:0,steer:0,brake:false,throttleAxis:0},look:()=>({dx:0,dy:0,w:0}),poll(){return this.c;}};
const off=new FlightPracticeState(world,def,input,{physics:true});
assert.equal(off.fuelFraction,undefined,'off by default');
assert.equal(settings.practiceFuel,undefined,'setting default off');
const on=new FlightPracticeState(world,def,input,{physics:true,load:'clean',fuel:true});
assert.equal(on.fuelFraction,.5,'clean load starts half full');
// burn directly through the private step used by the flight loop
const burn=(on as any).burn.bind(on);
let t=0;while(!on.engineOut&&t<3600){burn(1,false,1);t++;}
console.log('F-16C military power, half tanks:',t,'s until dry (',(t/60).toFixed(1),'min)');
assert(on.engineOut&&on.fuel===0);
(on as any).refuel();assert(!on.engineOut&&on.fuelFraction===.5);
let t2=0;while(!on.engineOut&&t2<3600){burn(1,true,1);t2++;}
console.log('afterburner, half tanks:',t2,'s');
assert(t2<t/2);
on.reset('runway');assert(!on.engineOut&&on.fuelFraction===.5,'reset refuels');
const classic=new FlightPracticeState(world,def,input,{fuel:true});assert.equal(classic.fuelFraction,1,'classic starts full');
const trainer=new FlightPracticeState(world,practiceAircraft.find(a=>a.id==='kestrel')!,input,{fuel:true});assert.equal(trainer.fuelFraction,undefined,'no data, no fuel sim');
console.log('fuel: all passed');
// integrated: arcade checkpoint in the air at full throttle; dry tanks cut thrust in the real frame loop
const mk=(fuel:boolean)=>{const inp:any={releaseAll(){},cancelPracticeDrag(){},poll(){},takeActions:()=>[],consumeLook:()=>({dx:0,dy:0,w:0}),touchActive:false,c:{pitch:0,roll:0,yaw:0,steer:0,brake:false,throttleAxis:1}};
 const st=new FlightPracticeState(world,def,inp,{physics:false,fuel});st.reset('arcade');st.throttle=1;return st;};
const a=mk(false),b=mk(true);b.fuel=b.fuelCap*.002;
for(let i=0;i<60*40;i++){a.frame(1/60);b.frame(1/60);}
console.log('after 40 s full throttle: with fuel',a.state.speed.toFixed(0),'m/s; dry tanks',b.state.speed.toFixed(0),'m/s, engineOut',b.engineOut,'crashed',b.state.crashed);
assert(b.engineOut);assert(b.state.speed<a.state.speed||b.state.crashed);
console.log('fuel integrated: passed');
