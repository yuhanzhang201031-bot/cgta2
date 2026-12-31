import assert from 'node:assert/strict';
import {GroundState,noFootInput,type FootControl} from '../src/client/groundState';
import {DistrictYard,districtBody,districtBuildings} from '../src/client/districtYard';
import {toWorldGoal} from '../src/client/buildingMissionMaps';

let paths=0;
for(const hz of [30,60,120])for(const riding of [false,true])for(const [i,b] of districtBuildings.entries()){
  const s=new GroundState();s.startDistrict();s.begin();
  const y=s.district!,dt=1/hz;
  const steps=(sec:number,control:Partial<FootControl>={})=>{for(let k=0;k<Math.ceil(sec*hz);k++)s.step({...noFootInput,...control},dt);};
  if(riding){assert.ok(s.swap('tank'));steps(1.4);assert.equal(s.active,'tank');}
  if(!riding)assert.equal(s.swap('jet'),false);
  const point=()=>riding?s.rides.tank:s.foot;
  const go=(x:number,z:number)=>{
    if(!riding){
      let frame=0;
      for(;frame<hz*80;frame++){
        const p=point(),dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);if(d<.27)break;
        const f=Math.min(1,d)/d;steps(dt,{forward:dz*f,right:-dx*f,run:d>3});
      }assert.ok(frame<hz*80,'walk must reach '+x+','+z+' at '+JSON.stringify(point()));steps(.4);
    }else{
      const tank=s.rides.tank;
      // Player input only: neutral throttle pivots first, then gentle steering en route.
      for(let k=0;k<2*hz;k++){
        const diff=Math.atan2(x-tank.x,z-tank.z)-tank.yaw,angle=Math.atan2(Math.sin(diff),Math.cos(diff));
        steps(dt,{right:-Math.max(-1,Math.min(1,angle*3))});
      }
      let frame=0;
      for(;frame<100*hz;frame++){
        const dx=x-tank.x,dz=z-tank.z,d=Math.hypot(dx,dz);
        if(d<.45)break;
        const diff=Math.atan2(dx,dz)-tank.yaw,angle=Math.atan2(Math.sin(diff),Math.cos(diff));
        steps(dt,{forward:Math.min(.62,d*.115),right:-Math.max(-1,Math.min(1,angle*2))});
      }
      assert.ok(frame<hz*100,'tank must reach '+x+','+z+' at '+JSON.stringify(tank));steps(1.3);
    }
  };
  if(!riding){go(36.95,8);go(b.x,8);}
  else if(i>0){go(b.x,0);}
  go(b.x,b.z-5);
  assert.equal(y.gates[i].amount,1);assert.equal(y.gates.filter(v=>v.opening).length,1);
  assert.deepEqual(toWorldGoal(b.id),[b.x+b.gx,b.z+b.gz]);
  go(...toWorldGoal(b.id));steps(.75);
  assert.ok(y.gates[i].logged,'actual player stops on the map marker');
  if(riding){assert.ok(s.canLeave);assert.ok(s.swap('tank'));steps(1.4);assert.equal(s.active,null);assert.ok(s.canStand(s.foot));assert.ok(s.swap('tank'));steps(1.4);}
  go(b.x,b.z-4);go(b.x,b.z-19);
  assert.ok(point().z<b.z-11,'leave through same gate');assert.ok(y.gates[i].logged);
  paths++;
  s.reset();assert.equal(s.district,null);s.startDistrict();assert.ok(s.district!.gates.every(v=>!v.logged&&v.amount===0));
}
const y=new DistrictYard();
const a=districtBuildings[0];
for(const body of [districtBody(false),districtBody(true),districtBody(true,Math.PI/2)]){
  assert.ok(!y.clear({x:a.x-10,z:a.z},body,true),'side walls cannot be pushed open');
  assert.ok(!y.clear({x:a.x,z:a.z+11},body,true),'rear wall cannot be pushed open');
  assert.ok(!y.clear({x:a.x+8,z:a.z-11},body,true),'front pier remains solid');
  assert.ok(y.gates.every(g=>!g.opening));
}
assert.ok(!y.clear({x:a.x,z:a.z-11},districtBody(false)));
assert.ok(!y.gates[0].opening,'UI queries do not open gates');
assert.ok(!y.clear({x:a.x,z:a.z-11},districtBody(false),true));y.tick(.1);
assert.ok(!y.clear({x:a.x,z:a.z-11},districtBody(false)),'no crossing while shutter is still low');
const look={x:a.x,y:1.4,z:a.z};
assert.ok(y.clipOrbit(look,{x:a.x+15,y:2,z:a.z})<.68);
assert.ok(y.clipOrbit(look,{x:a.x,y:1.7,z:a.z-18})<.65);
y.tick(2);assert.equal(y.clipOrbit(look,{x:a.x,y:1.7,z:a.z-18}),1);
assert.ok(y.clipOrbit(look,{x:a.x,y:2,z:a.z+22})<.5);
assert.ok(y.clear({x:a.x,z:a.z-11},districtBody(true)));
const free=new GroundState();free.begin();assert.ok(free.canStand({x:a.x-10,z:a.z}));
console.log('Verified '+paths+' complete player-input trips (all 3 halls on foot and by tank, at 30/60/120 Hz), 3 map goals, vehicle transfers, exit/reset, solid walls, camera rays and free mode isolation.');
