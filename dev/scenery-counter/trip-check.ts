import assert from 'node:assert/strict';
import {TripLedger,duration,type Arrival} from './trip';
import {ScenicClock,STEP,type Tempo} from './pace';
import * as small from '../long-coast/land';
import * as large from '../two-islands-500/land';

const bench=(m:typeof small|typeof large,guide:boolean,reverse:boolean,tempos:Tempo[],fps:number)=>{
 const native=m.start(reverse),clock=new ScenicClock(),ledger=new TripLedger();
 const extraPastArrival={frames:0};
 let wall=0,wallFrames=0,turns=0,realPauses=0,simStep=0,firstArrival=0;
 for(;!native.finish&&wall<3600;wallFrames++){
  const rate=tempos[Math.floor(wallFrames/fps/7)%tempos.length],wallDt=1/fps;
  if(wallFrames===10*fps){
   const before=ledger.snapshot(),beforeDistance=native.distance;
   for(let i=0;i<2*fps;i++){
    clock.update(wallDt,rate,false,()=>native.distance,()=>assert.fail('paused frame stepped'));
    realPauses+=wallDt;
   }
   assert.deepEqual(ledger.snapshot(),before);
   assert.equal(native.distance,beforeDistance);
  }
  const wp=m.WAY[reverse?m.WAY.length-1-native.next:native.next];
  const err=Math.atan2(wp.z-native.z,wp.x-native.x)-native.heading;
  const angle=Math.atan2(Math.sin(err),Math.cos(err)),yaw=guide||Math.abs(angle)<.010?0:Math.sign(angle);
  turns+=Number(!!yaw);
  let index=0,arriving:Arrival|undefined;
  const q=clock.update(wallDt,rate,true,()=>native.distance,dt=>{
   index++;simStep++;
   const before=native.finish;
   m.advance(native,dt,{follow:guide,pace:480,yaw,rise:native.y<1620?1:0},reverse);
   if(!before&&native.finish){arriving={distance:native.distance,quantum:index,guided:guide};firstArrival=simStep;}
  });
  ledger.frame(wallDt,q,native.distance,arriving);
  wall+=wallDt;
 }
 const got=ledger.snapshot();
 assert(native.finish&&got.departed);assert.equal(got.mode,guide?'guided':'manual');
 assert.equal(got.elapsedGame,firstArrival*STEP);
 assert(wall-got.elapsedWall<1/fps+1e-7&&got.elapsedWall<wall+1e-7);
 assert(Math.abs(realPauses-2)<.001&&got.kilometers>m.DIRECT/1000-1);
 assert(got.avgKph>1715&&got.avgKph<=1728);
 if(!guide)assert(turns>10);
 // Arrival is not a moving stopwatch. Preserve the recorded result even
 // when manual steering resumes before reversing through the dialog.
 for(let n=0;n<60;n++){ ledger.frame(1/60,2,native.distance+25*n); extraPastArrival.frames++; }
 assert.deepEqual(ledger.snapshot(),got);
 ledger.reset();
 assert.deepEqual(ledger.snapshot(),{departed:false,mode:null,elapsedGame:0,elapsedWall:0,kilometers:0,avgKph:0});
 return {reverse,guide,tempo:tempos.join('/'),fps,wallPausesIgnored:Math.round(realPauses),turns,...got,extraPastArrival:extraPastArrival.frames};
};
for(const m of [small,large]){
 const one=bench(m,true,false,[1],60),four=bench(m,true,false,[4],60);
 assert.equal(one.elapsedGame,four.elapsedGame);
 assert.equal(one.kilometers,four.kilometers);assert.equal(one.avgKph,four.avgKph);
 assert(Math.abs(one.elapsedWall/four.elapsedWall-4)<2e-6);
 const mixed=bench(m,true,true,[1,4,2],30),manual=bench(m,false,true,[4,2,1],60);
 const manualForward=bench(m,false,false,[4],30);
 console.log(JSON.stringify({mapDiamKm:2*m.RADIUS/1000,one,four,mixed,manual,manualForward},null,2));
}
// Long frame: wall clock measures real active seconds, simulator still caps
// its work; a fraction of a committable frame is charged through arrival.
const l=new TripLedger(), c=new ScenicClock();
let dist=0;
const s=c.update(.075,4,true,()=>dist,q=>dist+=q*480);
l.frame(.45,s,dist);
assert.equal(l.snapshot().elapsedGame,.30);assert.equal(l.snapshot().elapsedWall,.45);
l.frame(.12,12,400,{distance:380,quantum:3,guided:false});
assert.equal(l.snapshot().elapsedWall,.48);assert.equal(l.snapshot().kilometers,.380);
assert.equal(duration(7561.3),'2时 6分 01秒');
