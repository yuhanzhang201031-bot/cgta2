import {strict as A} from 'node:assert';
import {FlightPracticeState} from '../src/client/flightPracticeState';
import {buildPracticeWorld} from '../src/client/practiceFields';
import {practiceAircraft,localAircraft,deckReady} from '../src/client/flightRoster';
import {deckPoint,insideDeck,practiceCarriers,pacificCarrier,carrierFor,carrierBlocksCamera} from '../src/client/carrierPractice';
import {VEHICLES,AIRCRAFT} from '../src/shared/vehicles';
import {gearHeight} from '../src/shared/physics';
import type {Input} from '../src/client/input';
const controls={throttleAxis:0,pitch:0,roll:0,yaw:0,steer:0,brake:false};
const reset=()=>Object.assign(controls,{throttleAxis:0,pitch:0,roll:0,yaw:0,steer:0,brake:false});
const input={poll(){},takeActions(){return [];},consumeLook(){return {dx:0,dy:0,w:0};},releaseAll:reset,c:controls} as unknown as Input;
const practice=buildPracticeWorld(true);
const pacific=buildPracticeWorld(true,'pacific');
const mist=buildPracticeWorld(true,'mist');
A.equal(practice.airfields.filter(carrierFor).length,2);
A.equal(pacific.airfields.filter(carrierFor).length,1);
A.equal(mist.airfields.length,1);
A.equal(mist.airfields.filter(carrierFor).length,0);
A.equal(mist.def.id,'mist-strait');
A.equal(mist.groundAt(mist.airfields[0].x,mist.airfields[0].z),mist.airfields[0].y);
A.equal(practiceAircraft.length,AIRCRAFT.length+Object.keys(localAircraft).length);
const deck=[...practice.airfields.filter(carrierFor),...pacific.airfields.filter(carrierFor)];
for(const id of Object.keys(localAircraft))A(!VEHICLES[id]&&localAircraft[id].weapons.length===0);
let takeoffs=0,landings=0,blocked=0,water=0,unarmed=0;
for(const [i,f] of deck.entries()){
  const world=i<2?practice:pacific;
  A.deepEqual(f,i<2?practiceCarriers[i].strip:pacificCarrier.strip);
  const c=Math.cos(f.heading),s=Math.sin(f.heading);
  const at=(x:number,z:number)=>[f.x+x*c+z*s,f.z-x*s+z*c] as const;
  for(const x of [-f.width*.49,0,f.width*.49])for(const z of [-f.length*.49,0,f.length*.49]){
    A.equal(world.groundAt(...at(x,z)),f.y);
    A(world.heightAt(...at(x,z))<0,'carrier must be over open water');
  }
  A(world.groundAt(...at(f.width*.5+2,0))<=0);
  const c1=carrierFor(f)!;
  const [bx,bz]=at(f.width*.37,f.length*(c1.variant?.18:.09));
  A(carrierBlocksCamera(f,bx,f.y+8,bz));
  A(!carrierBlocksCamera(f,f.x,f.y+8,f.z));
  for(const d of practiceAircraft){
    const p=new FlightPracticeState(world,d,input);
    p.selectField(world.airfields.indexOf(f));
    if(!deckReady(d.id)){
      A(!p.carrier);blocked++;continue;
    }
    p.reset('runway');
    A(p.carrier&&p.stage==='parked'&&!p.hookDown);
    A(Math.abs(p.state.y-(f.y+gearHeight(d)))<1e-8);
    controls.throttleAxis=1;controls.pitch=1;
    for(let j=0;j<540&&p.state.onGround&&!p.state.crashed;j++)p.frame(1/60);
    A(p.stage==='flying'&&insideDeck(f,p.state.x,p.state.z),JSON.stringify({vehicle:d.id,stage:p.stage,point:deckPoint(f,p.state.x,p.state.z),speed:p.state.speed}));takeoffs++;
    p.reset('approach');
    A(p.hookDown);
    for(let j=0;j<660&&p.stage!=='stopped'&&!p.state.crashed;j++)p.frame(1/60);
    A(p.stage==='stopped'&&p.caught&&insideDeck(f,p.state.x,p.state.z),JSON.stringify({vehicle:d.id,stage:p.stage,point:deckPoint(f,p.state.x,p.state.z),caught:p.caught,speed:p.state.speed}));landings++;
    p.reset('approach');p.toggleHook();
    for(let j=0;j<210&&!p.state.crashed;j++)p.frame(1/60);
    A(!p.caught);unarmed++;
    p.reset('approach');p.state.x+=c*f.width;p.state.z-=s*f.width;
    for(let j=0;j<530&&!p.state.crashed;j++)p.frame(1/60);
    A(p.state.crashed&&!p.caught);water++;
  }
}
console.log(JSON.stringify({takeoffs,landings,blocked,missedDeckAndOverWater:water,hookUpDoesNotCatch:unarmed,aircraft:practiceAircraft.length}));
