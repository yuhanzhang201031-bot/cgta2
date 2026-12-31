import {strict as assert} from 'node:assert';
import {FlightPracticeState} from '../src/client/flightPracticeState';
import {buildPracticeWorld} from '../src/client/practiceFields';
import {localAircraft} from '../src/client/flightRoster';
import {deckPoint} from '../src/client/carrierPractice';
import type {Input} from '../src/client/input';
const world=buildPracticeWorld(false,'isles');
const control=()=>({
 c:{throttleAxis:1,roll:0,pitch:0,yaw:0,steer:0,brake:false},
 poll(){},takeActions:()=>[],consumeLook:()=>({dx:0,dy:0,w:0}),releaseAll(){}
});
const a=localAircraft.kestrel;
function run(field:number,hz:number,mode:boolean,early:boolean,boost=false){
 const c=control();const p=new FlightPracticeState(world,a,c as unknown as Input);
 p.selectField(field);
 assert(p.longRollAvailable);
 assert(p.runwayPowerAvailable&&!p.takeoffBoost);
 if(boost){p.toggleTakeoffBoost();assert(p.takeoffBoost);}
 const mark=deckPoint(p.field,p.state.x,p.state.z).along;
 if(mode){assert(p.startLongRoll());assert(!p.startLongRoll());}
 const trace=[];
 let cueSeen=false;
 for(let i=0;i<hz*50;i++){
  const along=deckPoint(p.field,p.state.x,p.state.z).along;
  c.c.pitch=early||along>=-.14*p.field.length?.78:0;
  p.frame(1/hz);
  cueSeen ||= p.longRoll==='ready';
  trace.push(JSON.stringify(p.state));
  assert(!p.state.crashed);
  if(!p.state.onGround)break;
  if(i===hz*50-1)assert.fail('pilot input should achieve lift-off');
 }
 assert(!p.state.onGround);
 const distance=deckPoint(p.field,p.state.x,p.state.z).along-mark;
 if(mode){
  assert(['early','complete'].includes(p.longRoll));
  if(!early)assert(cueSeen);
  assert(p.state.cp>.55,'raising the stick still moves the control surface');
  assert(Math.abs(p.longRollMeters-distance)<2);
 }
 p.reset('runway');assert.equal(p.longRoll,'off');assert(!p.takeoffBoost);
 p.reset('approach');assert(!p.startLongRoll());
 return {trace,distance};
}
for(const idx of [0,1])for(const hz of [30,60,120]){
 const normal=run(idx,hz,false,true),marked=run(idx,hz,true,true),boosted=run(idx,hz,false,true,true);
 assert.deepEqual(marked.trace,normal.trace,'the guide never changes the ordinary-power preset');
 assert(normal.distance>1000&&normal.distance<1200,'in-game normal rollout should exceed one kilometer before the runway ends');
 assert(boosted.distance<300&&boosted.distance<normal.distance/3,'in-game boost should shorten the same manual rollout');
 console.log({field:idx,hz,normal:Math.round(normal.distance),boosted:Math.round(boosted.distance),samePilotInputs:true});
}
const c=control(),p=new FlightPracticeState(world,a,c as unknown as Input);
assert(p.startLongRoll());
p.state.x+=p.field.width*.4;p.frame(1/60);assert.equal(p.longRoll,'cancelled');
const heron=new FlightPracticeState(world,localAircraft.heron,control() as unknown as Input);
assert(!heron.startLongRoll());
console.log('Fictional take-off presets only; no change to other aircraft, air starts or carrier practice.');
