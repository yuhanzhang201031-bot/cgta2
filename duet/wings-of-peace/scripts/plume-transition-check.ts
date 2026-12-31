// node --import tsx scripts/plume-transition-check.ts
// Synthetic DOM input through Game.frame, including the actual local state,
// remote drawing path and cloned aircraft. No WebGL context is required.
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import { Mesh, Quaternion, Vector3 } from 'three';
import { Game } from '../src/client/game';
import { Input } from '../src/client/input';
import { settings } from '../src/client/settings';
import { createModel, disposeModel } from '../src/client/render/models';
import { animateAir } from '../src/client/render/airanim';
import { advancePlumeFlow } from '../src/client/render/plume';
import { VEHICLES } from '../src/shared/vehicles';
import { newInput, newState, stepAir } from '../src/shared/physics';
import type { World } from '../src/shared/world';

const {createCanvas} = createRequire(import.meta.url)('@napi-rs/canvas');
const win = new EventTarget();
const doc = Object.assign(new EventTarget(), {documentElement:{dataset:{}}, createElement:()=>createCanvas(1,1)});
Object.assign(globalThis,{window:win, screen:{}, document:doc, innerWidth:960, innerHeight:540});
settings.airControl='keyboard';
const input = new Input(new EventTarget() as HTMLCanvasElement, Object.assign(new EventTarget(),{style:{}}) as HTMLElement);
input.setKind('air'); input.setEnabled(true);
const key = (code:string,down:boolean) => win.dispatchEvent(Object.assign(new Event(down?'keydown':'keyup'),{code}));
const def=VEHICLES.f14d, m=createModel(def.id,'factory',true,false);
const state=()=>Object.assign(newState(def,0,1000,0,0),{gear:false,thr:1,speed:200});
const baseline=state(), local=state(), nop=()=>{};
const world={groundAt:()=>1,pointInBuilding:()=>false} as unknown as World;
const self={id:1,def,alive:true,model:m,pos:new Vector3(),vel:new Vector3(),q:new Quaternion(),buf:[{flags:0}]};
const game=Object.assign(Object.create(Game.prototype),{
  crews:{track:nop,update:nop},mfx:{frame:nop},canopySwitch:{bind:nop,open:false},input,local,world,alive:true,kindKey:'air',myDef:def,myEnt:1,throttle:1,abLatch:false,
  t:0,vw:960,vh:540,fpsN:0,fpsAcc:0,stTimer:Infinity,spotTimer:Infinity,
  camera:{position:new Vector3(0,1000,0)},remotes:new Map([[1,self]]),
  weapons:[],trigMask:()=>0,hud:{update:nop,updateInstruments:nop},
  serverNow:()=>0,adaptDrawingSize:nop,applyLook:nop,updateMissiles:nop,
  updateCamera:nop,updateAim:nop,updateLock:nop,updateWorld:nop,updateAudio:nop,liveFx:nop,render:nop,
});
const u=m.flameMats[0].uniforms, dt=1/60;
// The visible pattern phase must be time based and independent between
// planes: compare three rates, a dropped frame, and a throttle change.
const wrap=2*Math.PI;
const diff=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const jsRate=(hz:number)=>{
  let phase=0;
  for(let i=0;i<hz;i++)phase=advancePlumeFlow(phase,.64,.48,1/hz);
  return phase;
};
assert(diff(jsRate(30),jsRate(60))<1e-10);
assert(diff(jsRate(60),jsRate(120))<1e-10);
assert.equal(advancePlumeFlow(2,1,1,0),2);
assert.equal(advancePlumeFlow(2,1,1,.5),advancePlumeFlow(2,1,1,.10));
const other=createModel(def.id,'factory',true,false);
assert.notEqual(other.flameMats[0],m.flameMats[0]);
assert.notEqual(other.flameMats[0].uniforms.uPlumeFlow,m.flameMats[0].uniforms.uPlumeFlow);
const floor=wrap-.03,tick=advancePlumeFlow(floor,.2,.25,1/60);
assert(tick<.2);
assert(diff(floor,tick)<.12);
let checked=0;
function frames(n:number,boost:boolean) {
  for(let i=0;i<n;i++){
    game.frame(dt);
    stepAir(baseline,{...newInput(),throttle:1,ab:boost},def,dt,world);
    assert.deepEqual(local,baseline,'visual animation changed local state');
    checked++;
  }
}
const attr=(m.flames[0].children[0] as Mesh).geometry.attributes.aP;
const starts:number[]=[];
for(let i=0;i<attr.count;i+=4) if(attr.getZ(i)===1) starts.push(.18+.65*attr.getX(i));
assert.equal(starts.length,6);
const rings=()=>starts.filter(v=>u.uRingFront.value>v).length;
frames(60,false);
const dry=m.flames[0].scale.z;
key('KeyB',true); key('KeyB',false);
frames(6,true);
assert(u.uAB.value>0 && m.flames[0].scale.z>dry);
assert.equal(rings(),0);
const count=[rings()];
for(let i=0;i<54;i++){frames(1,true);count.push(rings());}
assert.deepEqual([...new Set(count)],[0,1,2,3,4,5,6]);
assert(u.uRingFront.value>=starts[5]+.30);
key('KeyB',true); key('KeyB',false);
frames(6,false);
assert(u.uAB.value>0 && u.uAB.value<1 && u.uRingFront.value<1);
frames(24,false);
assert.equal(u.uRingFront.value,0); assert.equal(m.flames[0].scale.z,dry);
key('ShiftLeft',true); frames(6,true); key('ShiftLeft',false);
frames(1,false); assert.equal(rings(),0);
key('ShiftLeft',true); frames(1,true);
assert(u.uRingFront.value>0 && u.uRingFront.value<.15);
frames(60,true); key('ShiftLeft',false);

// A stop can arrive with a stale flag. Also exercise a short tap, a long
// frame, and a cold restart independently of the local simulation.
const active={cp:0,cr:0,cy:0,thr:1,ab:true,gear:false,ground:false,speed:200,stall:50,t:0,haze:true};
const stop={...active,ground:true,speed:0,thr:0};
const strength=()=>m.glowMats[0].emissiveIntensity;
for(const hz of [30,60,120]){
  let last=strength();
  for(let i=0;i<hz/2;i++){
    animateAir(m,stop,1/hz);
    assert(strength()<=last && (i>0 || strength()>0));
    if (i===Math.floor(hz/4)) {
      assert(m.hazes.every(h=>!h.visible));
      assert(m.flames.every(f=>f.visible));
    }
    last=strength();
  }
  assert.equal(last,0); assert.equal(u.uRingFront.value,0);
  assert([...m.flames,...m.hazes].every(o=>!o.visible));
  animateAir(m,active,.35); assert.equal(rings(),0); assert(m.flames[0].visible);
  for(let i=0;i<hz;i++) animateAir(m,active,1/hz);
  assert.equal(rings(),6);
  assert(m.hazes.every(h=>h.visible));
}
// Cutting the throttle in flight must fade down even with a stale flag.
for(let i=0;i<48;i++) animateAir(m,{...active,thr:0},dt);
assert.equal(strength(),0);
assert.equal(rings(),0);
assert([...m.flames,...m.hazes].every(o=>!o.visible));
assert.equal(other.flameMats[0].uniforms.uPlumeFlow.value,0);
// A stationary aircraft with a live engine must remain lit, even at idle.
assert.equal(Array.from({length:attr.count},(_,i)=>attr.getZ(i)).filter(v=>v===2).length,4);
const parked=(thr:number, ab:boolean, engineOn=true)=>{
  for(let i=0;i<90;i++)animateAir(m,{...stop,brk:true,thr,ab,engineOn},dt);
};
parked(0,true);
assert(m.flames.every(f=>f.visible));assert.equal(rings(),0);assert.equal(u.uAB.value,0);
const idleLight=strength(),idleLength=m.flames[0].scale.z;
assert(idleLight>0 && m.glowMats[0].emissive.r>m.glowMats[0].emissive.g*4);
parked(1,false);
assert(strength()>idleLight && m.flames[0].scale.z>idleLength);
assert.equal(rings(),0);
parked(1,true);
assert.equal(rings(),6);assert.equal(u.uAB.value,1);assert(m.flames[0].scale.z>dry);
parked(1,true,false);
assert.equal(strength(),0);assert.equal(rings(),0);assert(m.flames.every(f=>!f.visible));
disposeModel(other);
disposeModel(m);
console.log(JSON.stringify({checked,keys:['KeyB','ShiftLeft'],ringCountsEvery100ms:count.filter((_,i)=>i%6===0),stopHz:[30,60,120]}));
