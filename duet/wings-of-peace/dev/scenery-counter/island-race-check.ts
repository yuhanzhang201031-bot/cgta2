import assert from 'node:assert/strict';
import {crossing,gateCourse,IslandRace,type RaceSize,type Point, type Gate} from './island-race';
import {STEP} from './pace';
import * as near from '../long-coast/land';
import * as distant from '../two-islands-500/land';

const testGate:Gate={x:0,y:0,z:0,nx:1,nz:0,radius:150};
assert.equal(crossing({x:-4,y:0,z:12},{x:12,y:100,z:15},testGate),.25);
assert.equal(crossing({x:4,y:0,z:12},{x:-12,y:100,z:15},testGate),undefined);
assert.equal(crossing({x:-5,y:190,z:0},{x:5,y:190,z:0},testGate),undefined);
assert.equal(crossing({x:-5,y:0,z:190},{x:5,y:0,z:190},testGate),undefined);
assert.equal(crossing({x:-5,y:76,z:0},{x:-1,y:0,z:0},testGate),undefined);
const stable=(r:IslandRace,frames:number,p:Point)=>{
 const before=JSON.stringify([r.phase,r.overall,r.stage,r.gateIndex,r.rival,r.countdown,r.remaining]);
 for(let i=0;i<frames;i++)r.step(STEP,p,p);
 return before;
};

for(const size of ['131','500'] as const){
 const map=size==='131'?near:distant;
 for(const round of [0,1]){
  const c=gateCourse(size,round);
  assert.equal(c.gates.length,5);
  for(const p of [c.spawn,...c.gates]){
   assert(Math.hypot(p.x,p.z)<map.RADIUS-3000);
   assert(map.relief(p.x,p.z)<120&&p.y>950); // authored course over safe open water
  }
 }
 const trials=[];
 for(const pace of [290,480,0]){
  const r=new IslandRace(size);
  for(let round=0;round<2;round++){
   const f={...map.start(),...r.course.spawn,heading:r.spawnHeading};let frames=0,local=0,maxFrames=60/STEP;
   while(r.playing&&frames++<maxFrames){
    const g=r.gate,before={x:f.x,y:f.y,z:f.z};
    if(r.running&&pace>0&&g){
     const err=Math.atan2(g.z-f.z,g.x-f.x)-f.heading,a=Math.atan2(Math.sin(err),Math.cos(err));
     const yaw=Math.abs(a)>.009?Math.sign(a):0,rise=Math.abs(g.y-f.y)>4?Math.sign(g.y-f.y):0;
     map.advance(f,STEP,{yaw,rise,pace,follow:false});local++;
    }
    r.step(STEP,before,f);
   }
   assert(!r.playing&&r.claims.length===5&&frames<maxFrames);
   assert.equal(r.stage.player+r.stage.rival+r.claims.filter(k=>k==='draw').length,5);
   if(pace===480)assert(r.stage.player>=4&&local>0);
   if(pace===0)assert.equal(r.stage.player,0);
   const afterEnd=stable(r,500,f);assert.equal(afterEnd,JSON.stringify([r.phase,r.overall,r.stage,r.gateIndex,r.rival,r.countdown,r.remaining]));
   trials.push({pace,round:round+1,seconds:+(frames*STEP-3).toFixed(2),claims:r.claims,stage:{...r.stage},total:{...r.overall},
                playerKm:+(f.distance/1000).toFixed(3),outcome:r.roundWinner});
   if(round===0){const all={...r.overall};r.retry(true);assert.equal(r.round,1);assert.deepEqual(r.overall,all);}
  }
  assert.equal(r.phase,'match-end');
  if(pace===480)assert.equal(r.winner,'player');if(!pace)assert.equal(r.winner,'rival');
  r.retry(false);assert.equal(r.round,0);assert.equal(r.winner,null);
  assert.deepEqual(r.overall,{player:0,rival:0});assert.equal(r.phase,'countdown');
 }
 // Even activity in a failed / won round does not score twice; actual
 // no-input opponent wins were checked above. Force both fraction and
 // duplicate-claim cases at identical game positions to exercise ties.
 const simultaneous=new IslandRace(size);
 while(!simultaneous.running)simultaneous.step(STEP,simultaneous.course.spawn,simultaneous.course.spawn);
 for(let i=0;simultaneous.running&&i<120*40;i++){
  const before={...simultaneous.rival};
  const projected=(()=>{
   // Forecast one opponent-only step on a structurally cloned race.
   const copy=Object.assign(Object.create(Object.getPrototypeOf(simultaneous)),simultaneous) as IslandRace;
   const a=copy as unknown as {advanceOpponent(dt:number):Point};
   a.advanceOpponent(STEP);return copy.rival;
  })();
  simultaneous.step(STEP,before,projected);
 }
 assert.equal(simultaneous.stage.player,0);assert.equal(simultaneous.stage.rival,0);
 assert.deepEqual(simultaneous.claims,['draw','draw','draw','draw','draw']);
 assert.equal(simultaneous.roundWinner,'draw');
 console.log(JSON.stringify({size,trials,simultaneousGateTies:5,retryResets:true,roundScoresRetained:true},null,2));
}
