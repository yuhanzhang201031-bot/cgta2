import {strict as assert} from 'node:assert';
import {Mesh,Vector3,Raycaster} from 'three';
import {MAP_BY_ID} from '../src/shared/maps';
import {buildWorld,Surf} from '../src/shared/world';
import {pacificSceneTop as f,overPacificTop} from '../src/shared/floatingScenery';
import {carrierArt} from '../src/client/render/practiceCarrierArt';
import {pacificCarrier} from '../src/client/carrierPractice';
import {localAircraft} from '../src/client/flightRoster';
import {gearHeight,stepAir,newState,newInput} from '../src/shared/physics';
const art=carrierArt(pacificCarrier),mesh=art.getObjectByName('flight-deck') as Mesh;
art.updateMatrixWorld(true);
const at=(u:number,v:number)=>mesh.localToWorld(new Vector3(u,.55,v));
const ocean=buildWorld(MAP_BY_ID.pacific,false),display=buildWorld(MAP_BY_ID.pacific,true);
const d=localAircraft.kestrel;assert(!d.weapons.length&&d.id==='kestrel');
const down=new Vector3(0,-1,0),ge=gearHeight(d);
let inside=0,outside=0,stops=0,stableFrames=0,water=0;
for (const w of [ocean,display]){
 for(const u of [-.499,-.25,0,.25,.499])for(const v of [-.499,-.25,0,.25,.499]){
  const atTop=at(f.width*u,f.length*v);
  const cast=new Raycaster(atTop.clone().addScaledVector(down,-12),down);
  const hit=cast.intersectObject(mesh,false)[0];assert(hit);
  assert(Math.abs(hit.point.y-w.groundAt(atTop.x,atTop.z,hit.point.y))<1e-5);inside++;
  assert(w.groundAt(atTop.x,atTop.z,0)<=0);assert(w.heightAt(atTop.x,atTop.z)<0);
 }
 for(const [u,v] of [[-.501,0],[.501,0],[0,-.501],[0,.501],[-.60,-.60],[.60,.60]]){
  const p=at(f.width*u,f.length*v);assert(!overPacificTop(p.x,p.z));
  assert(w.groundAt(p.x,p.z)<0);assert.notEqual(w.surfAt(p.x,p.z),Surf.Road);
  assert(!new Raycaster(p.clone().addScaledVector(down,-12),down).intersectObject(mesh,false).length);outside++;
  const s=newState(d,p.x,ge+.01,p.z,0);stepAir(s,newInput(),d,1/60,w);assert(!s.onGround);water++;
 }
 for(const fps of [30,60,120]){
  // Use a harmless fictional trainer initially just above the surface, and ONLY
  // the shared game's ordinary contact/rolling solver. No special landing logic.
  const p=at(0,-f.length*.16),s=newState(d,p.x,p.y+ge+.18,p.z,f.heading);
  s.speed=8;s.vy=-.6;const buttons={...newInput(),brake:true};
  let first=-1,stop=-1,atContact=[0,0],rolled=0;
  for(let i=0;i<fps*12;i++){
   stepAir(s,buttons,d,1/fps,w);
   assert(!s.crashed,'unarmed contact should not be treated as water');
   if(s.onGround&&first===-1){first=i;atContact=[s.x,s.z];}
   if(first>=0){assert(s.onGround);assert(Math.abs(s.y-f.y-ge)<1e-6);stableFrames++;}
   if(first>=0&&s.speed<=.02&&stop===-1){stop=i;rolled=Math.hypot(s.x-atContact[0],s.z-atContact[1]);}
  }
  assert(first>=0&&stop>=first&&rolled>.05,JSON.stringify({first,stop,rolled,speed:s.speed}));
  assert(overPacificTop(s.x,s.z));stops++;
 }
}
const other=buildWorld(MAP_BY_ID.desert,false);
assert.equal(other.groundAt(f.x,f.z),other.heightAt(f.x,f.z));
console.log(JSON.stringify({insideVisualRayMatches:inside,exteriorRayMisses:outside,waterNotLanding:water,fictionalTrainerRollsAndStops:stops,stableFrames,maps:'Pacific client and authoritative scene; Desert control'}));
