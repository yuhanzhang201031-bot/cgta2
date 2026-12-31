/** node --import tsx scripts/rail-check.ts
 * Deterministic CPU checks; not a WebGL or on-device benchmark. */
import {strict as assert} from 'node:assert';
import * as T from 'three';
import {MAP_BY_ID} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {separateVehicle,type PhysState} from '../src/shared/physics';
import type {VehicleDef} from '../src/shared/vehicles';
import {Game} from '../src/client/game';
import {PRESETS} from '../src/client/settings';
import {District} from '../src/client/street/district';
import {halfTrain} from '../src/client/street/railArt';

const X=300,Z=124;
const cam=new T.Vector3(X,13,Z+26),away=new T.Vector3(-950,1100,Z);
const close=(a:number,b:number,eps=1e-5)=>assert(Math.abs(a-b)<eps,a+' vs '+b);
const metro=MAP_BY_ID.metro;
const low={...PRESETS.low,preset:'low' as const};
for(const id of ['desert','pacific','alpine','metro']){
 const w=buildWorld(MAP_BY_ID[id],true);
 // Metro in this loop is a remote room. Do not spawn network ghosts.
 const other=new District(w,low,id==='metro'?undefined:buildWorld(MAP_BY_ID[id],false));
 assert.equal(other.traffic.rail,undefined);
 assert(!other.group.children.some(o=>o.name.startsWith('rail/')));
 other.dispose();
}
for(const preset of ['low','medium','high','ultra'] as const){
 const w=buildWorld(metro,true),host=buildWorld(metro,false);
 const unchanged=JSON.stringify([w.heights,w.roads,w.spawns]);
 const district=new District(w,{...PRESETS[preset],preset},host);
 const traffic=district.traffic,rail=traffic.rail;
 assert(rail);assert.equal(rail.lanes.size,4);
 assert.equal(JSON.stringify([w.heights,w.roads,w.spawns]),unchanged);
 for(let i=-88;i<=88;i+=.5){
  const x=X+i,y=w.heightAt(x,Z);
  assert(w.circleClear(x,y+.1,Z,2.1)&&host.circleClear(x,y+.1,Z,2.1));
  assert(!district.reserve.obstacle(x,Z,2.4));
  for(const j of [-1.6,0,1.6]){
   const top=w.heightAt(x,Z+j)+(Math.abs(i)<=9?.1:0);
   const gap=rail.body.y-top;
   assert(gap>.025&&gap<.205,'bed height');
  }
 }
 const pools=district.group.children.filter(o=>o.name.startsWith('rail/')) as T.InstancedMesh[];
 assert.equal(pools.length,5);
 const visible=()=>pools.filter(o=>o.visible);
 const group=(s:string)=>pools.find(o=>o.name==='rail/'+s)!;
 const M=new T.Matrix4(),v=new T.Vector3();
 let lastX=rail.body.x,passes=0,maxDraws=0,maxTris=0,waitCars=0,waitPeople=0,releaseCars=0,releasePeople=0,models=0;
 let frames=0,liveCarStop=false,walkStop=false;
 for(let i=0;i<60*120;i++){
  traffic.update(1/60,cam,[]);frames++;
  const x=rail.body.x;
  assert(Math.abs(x-lastX)<.154,'jump after reversal');
  if((lastX<X&&x>=X)||(lastX>X&&x<=X))passes++;
  lastX=x;
  assert.equal(group('end-cars').count,2);assert.equal(group('centre').count,1);
  assert.equal(group('lamps').visible,rail.closed);
  let tris=0;
  for(const p of visible()){
   assert(p.count<=p.instanceMatrix.count);
   tris+=(p.geometry.index?.count??p.geometry.attributes.position.count)*p.count/3;
   assert(p.instanceMatrix.array.every(Number.isFinite));
   if(p===group('centre')){
    p.getMatrixAt(0,M);v.setFromMatrixPosition(M);
    close(v.x,x,.00003);close(v.z,Z);close(v.y,rail.body.y);
   }
  }
  maxTris=Math.max(maxTris,tris);maxDraws=Math.max(maxDraws,visible().length);
  for(const lane of rail.lanes.values()){
   const {track:t,at,stop,radius}=lane;
   const z=t.z+t.dz*at;
   const outsideX=Math.max(0,Math.abs(t.x-x)-halfTrain),outsideZ=Math.max(0,Math.abs(z-Z)-1.6);
   assert(Math.hypot(outsideX,outsideZ)>=radius-.001,'crossing occupied by a pedestrian or car');
   if(at===stop&&rail.closed){
    if(t.walk)waitPeople++;else waitCars++;
    const real=traffic.present.some(p=>Math.abs(p.x-t.x)<.01&&Math.abs(p.z-z)<.01&&p.alpha>.99);
    if(t.walk&&real)walkStop=true;
    if(!t.walk&&real)liveCarStop=true;
   }
   if(at>stop&&at-stop<.002&&!rail.closed){if(t.walk)releasePeople++;else releaseCars++}
  }
  models+=traffic.present.filter(p=>Math.abs(p.x-X)<11&&Math.abs(p.z-Z)<12).length;
 }
 assert(passes>=5&&waitPeople&&waitCars&&releasePeople&&releaseCars&&liveCarStop&&walkStop&&models>0);
 assert(maxDraws<=5&&maxTris<=(preset==='low'?6800:9800));
 // Repeat from reset with different chunks, out of view, then pause.
 const state=()=>[rail.body.x,...[...rail.lanes.values()].map(l=>l.at)];
 const before=state();traffic.reset();
 for(let i=0;i<120*25;i++)rail.update(.04,away,[]);
 assert.equal(visible().length,0);assert.deepEqual(state(),before);
 rail.update(0,cam,[]);assert.deepEqual(state(),before);assert(visible().length>0);
 const hidden=new T.Frustum().setFromProjectionMatrix(new T.Matrix4());
 rail.update(0,cam,[],hidden);assert.equal(visible().length,0);
 // An occupant on the line: the shuttle yields before making contact,
 // irrespective of render range, then resumes without a compensating jump.
 traffic.reset();
 const parked={x:X,z:Z,r:5};
 for(let i=0;i<30;i++)rail.update(.5,away,[parked]);
 const held=rail.body.x;
 assert(held<X-halfTrain-parked.r&&held>X-halfTrain-parked.r-.7);
 rail.update(.5,cam,[parked]);close(held,rail.body.x);
 rail.update(1/60,cam,[]);assert(rail.body.x>held&&rail.body.x-held<.154);
 // Same gather and ordinary movement pass as the game, isolated on a
 // synthetic 4 x 2 ground prop. Check both approaches, reverse and release.
 const box={hitboxes:[{s:[2,1,4]}]} as unknown as VehicleDef;
 const shell={bodies:[],remotes:new Map(),env:{district},local:{x:X,z:Z}};
 const gather=()=>Game.prototype['groundBodies'].call(shell as unknown as Game);
 for(const d of [-1,1]){
  traffic.reset();assert.equal(gather().length,0);
  for(let i=0;i<21;i++)rail.update(.5,cam,[]);
  close(rail.body.x,X);assert.equal(gather()[0],rail.body);
  const s={x:X,y:rail.body.y,z:Z+d*8,yaw:d>0?Math.PI:0,speed:6} as PhysState;
  for(let i=0;i<100;i++){
   s.z-=d*.13;
   separateVehicle(s,box,gather());
   assert(d*(s.z-Z)>=3.64-.001,'passed through moving carriage');
  }
  close((s.z-Z)*d,3.64);s.z+=d*.5;
  assert(!separateVehicle(s,box,gather()),'cannot back away');
  const high={...s,z:Z+d*2,y:rail.body.y+8} as PhysState;
  assert(!separateVehicle(high,box,gather()),'overhead obstruction');
  for(let i=0;i<21;i++)rail.update(.5,cam,[]);
  s.z=Z;assert(!separateVehicle(s,box,gather()),'invisible obstruction after departure');
 }
 district.dispose();assert.equal(visible().length,0);
 console.log(JSON.stringify({preset,frames,passes,waitCars,waitPeople,releaseCars,releasePeople,models,maxDraws,maxTris}));
}
