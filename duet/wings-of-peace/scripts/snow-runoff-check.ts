import {strict as A} from 'node:assert';
import {runoff} from '../src/client/runoffPractice';
import {buildPracticeWorld} from '../src/client/practiceFields';
import {FlightPracticeState} from '../src/client/flightPracticeState';
import {VEHICLES} from '../src/shared/vehicles';
import {Surf} from '../src/shared/world';
import {gearHeight} from '../src/shared/physics';
import type {Input} from '../src/client/input';
const world=buildPracticeWorld(true,'snow'), f=world.airfields[0];
const d=VEHICLES.f22,dt=1/60;
const px=(lat:number,along:number)=>[f.x+lat*Math.cos(f.heading)+along*Math.sin(f.heading),f.z-lat*Math.sin(f.heading)+along*Math.cos(f.heading)] as const;
A.equal(world.surfAt(f.x,f.z),Surf.Runway);
const wet=px(f.width*.5+23,0);
A.equal(world.surfAt(...wet),Surf.Snow);
for(const speed of [3,22,43,80]){
 const on=runoff(world,f,f.x,f.z,speed,0,dt,0);A(!on.active&&!on.fail&&!on.drag);
 const off=runoff(world,f,...wet,speed,0,dt,0);A.equal(off.active,speed>7);
}
let strain=0;
for(let i=0;i<120;i++)strain=runoff(world,f,...wet,18,0,dt,strain).level;
A.equal(strain,0);
for(let i=0;i<120;i++)strain=runoff(world,f,...wet,86,0,dt,strain).level;
A.equal(strain,1);
const controls={throttleAxis:0,pitch:0,roll:0,yaw:0,steer:0,brake:false};
const input={poll(){},takeActions(){return [];},consumeLook(){return {dx:0,dy:0,w:0};},releaseAll(){},c:controls} as unknown as Input;
const p=new FlightPracticeState(world,d,input);
function place(speed:number,lat:number,along:number){
 p.reset('runway');
 const [x,z]=px(lat,along);
 Object.assign(p.state,{x,z,y:world.groundAt(x,z)+gearHeight(d),speed,thr:1});p.throttle=1;
}
place(75,0,0);
for(let i=0;i<125;i++)p.frame(dt);
A(!p.state.crashed&&!p.gearFailed&&!p.roughSnow);
place(13,f.width*.5+23,0);
p.throttle=0;p.state.thr=0;
for(let i=0;i<150;i++)p.frame(dt);
A(!p.state.crashed&&!p.gearFailed);
place(90,f.width*.5+23,0);
let snow=false;
for(let i=0;i<150&&!p.state.crashed;i++){p.frame(dt);snow||=p.roughSnow;}
A(snow&&p.gearFailed&&p.state.crashed,JSON.stringify({snow,gearFailure:p.gearFailed,speed:p.state.speed,load:p.runwayLoad}));
p.reset('runway');A.equal(p.stage,'parked');A(!p.gearFailed&&p.runwayLoad===0);
console.log('Snow Ridge: runway normal, snow excursion responds, low speed recovers, severe excursion damages gear, checkpoint resets.');

import {SnowTracks} from '../src/client/render/snowTracks';
import {Matrix4,Vector3} from 'three';
const tracks=new SnowTracks();
tracks.drop(world,f.x,f.z,f.heading,18);
A.equal(tracks.marks.count,0,'no snow mark on runway');
for(let j=0;j<150;j++){const [x,z]=px(f.width*.5+23,-150+j*2);tracks.drop(world,x,z,f.heading,18);}
A.equal(tracks.marks.count,192,'bounded marks');
const matrix=new Matrix4(),pos=new Vector3();
for(let j=0;j<tracks.marks.count;j++){
 tracks.marks.getMatrixAt(j,matrix);pos.setFromMatrixPosition(matrix);
 A(Math.abs(pos.y-world.heightAt(pos.x,pos.z)-.08)<.0002,'grounded mark');
 A.equal(world.surfAt(pos.x,pos.z),Surf.Snow);
}
tracks.reset();A.equal(tracks.marks.count,0);tracks.dispose();
console.log('192 bounded, ground-bound wheel tracks and clean reset.');
