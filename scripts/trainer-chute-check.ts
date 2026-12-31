import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {FlightPracticeState} from '../src/client/flightPracticeState';
import {localAircraft} from '../src/client/flightRoster';
import {buildPracticeWorld} from '../src/client/practiceFields';
import {AIRCRAFT} from '../src/shared/vehicles';
import type {Input} from '../src/client/input';
import {TrainerChute,trainerChuteEligible} from '../src/client/render/trainerChute';
import {createModel,disposeModel} from '../src/client/render/models';
import {OrthoStudy} from '../src/client/render/ortho';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const input=()=>({releaseAll(){},poll(){},takeActions:()=>[],consumeLook:()=>({dx:0,dy:0,w:0}),c:{throttleAxis:0,steer:0,brake:false,pitch:0,roll:0,yaw:0}} as unknown as Input);
const world=buildPracticeWorld();
let shown=0,compared=0;
let proof:TrainerChute|undefined;
for(const hz of [30,60,120]){
  const clock=new FlightPracticeState(world,localAircraft.heron,input());
  const plain=new FlightPracticeState(world,localAircraft.heron,input());
  const chute=new TrainerChute();
  chute.update(clock,1/hz);
  assert(!chute.object.visible);
  clock.reset('approach');plain.reset('approach');
  let activeFrames=0;
  for(let i=0;i<20*hz&&clock.stage!=='stopped';i++){
    clock.frame(1/hz);plain.frame(1/hz);chute.update(clock,1/hz);
    assert.deepEqual(clock.state,plain.state,'visual must not alter simulated state');
    compared++;
    if(chute.object.visible){
      assert(trainerChuteEligible(clock));
      activeFrames++;
      if(!proof&&activeFrames>hz){
        proof=new TrainerChute();
        const artRoom=new FlightPracticeState(world,localAircraft.heron,input());
        artRoom.reset('approach');
        for(let j=0;j<20*hz;j++){
          artRoom.frame(1/hz);proof.update(artRoom,1/hz);
          if(proof.object.visible&&--activeFrames===0)break;
        }
        assert(proof.object.visible);
        activeFrames=hz+1;
      }
    }
  }
  assert(clock.stage==='stopped'&&activeFrames>hz,'actual approach landed and has a visible rollout');
  shown+=activeFrames;
  chute.update(clock,1/hz);assert(!chute.object.visible);
  // Synthetic start inside a stationary/rolling state cannot arm the effect.
  clock.state.speed=12;chute.update(clock,1/hz);assert(!chute.object.visible);
  clock.reset('approach');chute.update(clock,1/hz);assert(!chute.object.visible);
  clock.state.x+=clock.field.width*8;clock.state.onGround=true;clock.landed=true;
  chute.update(clock,1/hz);assert(!chute.object.visible);
  clock.state.x=clock.field.x;clock.state.z=clock.field.z;
  chute.update(clock,1/hz);assert(!chute.object.visible,'rolling onto the strip after an off-strip contact never deploys');
  chute.dispose();assert.equal(chute.object.parent,null);
}
const tomcat=new FlightPracticeState(world,AIRCRAFT.find(a=>a.id==='f14d')!,input());
const chute=new TrainerChute();
tomcat.reset('approach');
for(let i=0;i<1200;i++){tomcat.frame(1/60);chute.update(tomcat,1/60);assert(!chute.object.visible);}
assert(tomcat.landed);
chute.dispose();

if(process.env.CHUTE_PROOF&&proof){
  const c=createCanvas(1270,475),ctx=c.getContext('2d');
  ctx.fillStyle='#12212d'; ctx.fillRect(0,0,c.width,c.height);
  ctx.fillStyle='#ecfafb';ctx.font='bold 26px sans-serif';ctx.fillText('HERON  /  FICTIONAL TRAINER CHUTE',22,36);
  const plane=createModel('heron','factory',false,false);
  if (plane.gear)plane.gear.visible=true;
  if(plane.stores)plane.stores.visible=false;
  plane.flames.forEach(f=>{f.visible=false;});
  proof.object.position.set(0,0,0);proof.object.rotation.set(0,0,0);
  plane.root.add(proof.object);
  for(const [index,visible] of [false,true].entries()){
    proof.object.visible=visible;
    const frame=createCanvas(604,354);
    new OrthoStudy(plane.root,38,true).draw(frame,{az:-.56,elev:.28,frame:[.01,.84,.62]});
    ctx.fillStyle='#6a8794';ctx.fillRect(20+index*626,54,604,354);
    ctx.drawImage(frame,20+index*626,54);
    ctx.fillStyle='#e3f4f4';ctx.font='bold 17px sans-serif';
    ctx.fillText(visible?'RUNWAY ROLLOUT / COSMETIC ONLY':'STOWED / STOCK MODEL',24+index*626,435);
  }
  ctx.font='14px sans-serif';ctx.fillStyle='#bacfd9';ctx.fillText('Fixed-angle software model preview. No change to braking, flight, or scoring.',24,459);
  writeFileSync(process.env.CHUTE_PROOF,c.toBuffer('image/jpeg',93));
  proof.dispose();disposeModel(plane);
}
console.log({comparisons:compared,visibleRolloutFrames:shown,simRates:[30,60,120],tomcatHidden:true,sceneOnly:true});
