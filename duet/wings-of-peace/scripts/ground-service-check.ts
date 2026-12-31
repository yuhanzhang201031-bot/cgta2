import {strict as A} from 'node:assert';
import {InspectionCart} from '../src/client/render/inspectionCart';
import {FlightPracticeState} from '../src/client/flightPracticeState';
import {buildPracticeWorld} from '../src/client/practiceFields';
import {localAircraft} from '../src/client/flightRoster';
import {VEHICLES} from '../src/shared/vehicles';
import type {Input} from '../src/client/input';

const w=buildPracticeWorld(true), c={throttleAxis:0,pitch:0,roll:0,yaw:0,steer:0,brake:true};
const pending:string[]=[];
const input={poll(){},takeActions(){return pending.splice(0);},consumeLook(){return {dx:0,dy:0,w:0};},releaseAll(){},c} as unknown as Input;
let verified=0;let peakTriangles=0;
for(const def of [localAircraft.heron,localAircraft.t4])
for(let strip=0;strip<2;strip++)for(const hz of [30,60,120]){
  const p=new FlightPracticeState(w,def,input), dt=1/hz;
  p.selectField(strip);const cart=new InspectionCart();
  const meshes=cart.group.children as unknown as {geometry:{index:{count:number}}}[];
  A.equal(meshes.length,2);
  const faces=meshes.reduce((n,m)=>n+m.geometry.index.count/3,0);
  A(faces<700);peakTriangles=Math.max(peakTriangles,faces);
  cart.update(p);A(!cart.group.visible);
  A(!p.startService(),'start without landing');
  function land(){
    p.reset('approach');
    A(!p.startService(),'start while airborne');
    let rolled=false;
    for(let i=0;i<40*hz&&!p.serviceEligible;i++){
      c.brake=p.state.onGround;p.frame(dt);
      A(!p.state.crashed,JSON.stringify({plane:def.id,strip,hz,i}));
      if(p.stage==='rolling'){rolled=true;A(!p.startService(),'start while rolling');}
    }
    A(rolled && p.state.onGround && p.landed && p.serviceEligible);
  }
  land();
  A(p.startService());A(!p.startService(),'duplicate call restarted inspection');
  A.equal(p.serviceTime,5);cart.update(p);A(cart.group.visible);
  const begin=cart.group.position.clone();
  A(Math.abs(begin.y-w.groundAt(begin.x,begin.z)-.015)<1e-6);
  for(let i=0;i<hz*2;i++)p.frame(dt);
  A(Math.abs(p.serviceTime-3)<1e-5&&!p.serviceDone);
  cart.update(p);A(Math.abs(cart.group.position.distanceTo(begin)-10)<.24);
  const a=p.state;A(Math.hypot(cart.group.position.x-a.x,cart.group.position.z-a.z)>p.plane.size*.65);
  p.frame(0);A(Math.abs(p.serviceTime-3)<1e-5,'paused step advanced service');
  pending.push('spd1');p.frame(dt);
  A(p.serviceTime===0&&!p.serviceDone,'taxi command failed to cancel');
  cart.update(p);A(!cart.group.visible);
  pending.push('spd0');p.frame(dt);

  land();
  A(p.startService());
  const s=p.state, loc=[s.x,s.y,s.z,s.speed,s.gear,s.q.toArray()];
  for(let i=0;i<5*hz-1;i++)p.frame(dt);
  A(!p.serviceDone&&p.serviceTime>0);
  p.frame(dt);A(p.serviceDone&&p.serviceTime===0&&!p.startService());
  A.deepEqual([s.x,s.y,s.z,s.speed,s.gear,s.q.toArray()],loc);
  cart.update(p);A(cart.group.visible);
  A(s.onGround&&p.landed&&p.stage==='stopped');
  pending.push('practiceRunway');p.frame(dt);
  A(!p.serviceDone&&!p.serviceTime&&!p.startService()&&String(p.stage)==='parked');
  cart.update(p);A(!cart.group.visible);
  land();A(p.startService());
  p.state.crashed=true;p.frame(dt);
  A(p.serviceTime===0&&!p.serviceDone&&!p.startService()&&String(p.stage)==='retry');
  cart.update(p);A(!cart.group.visible);
  let disposed=0;
  cart.group.children.forEach(x=>{const m=x as unknown as {geometry:{addEventListener:(n:string,cb:()=>void)=>void}};m.geometry.addEventListener('dispose',()=>disposed++);});
  cart.dispose();A.equal(disposed,2);
  verified++;
}
const carrier=new FlightPracticeState(w,VEHICLES.fa18e,input);
carrier.selectField(2);A(carrier.carrier);
carrier.landed=true;A.equal(carrier.stage,'stopped');A(!carrier.startService());
console.log({unarmedGroundService:verified,frameRates:[30,60,120],validActualTouchdown:true,countdownSeconds:5,peakTriangles,movementCancels:true,parkingOrAirborneOrDeck:'blocked'});
