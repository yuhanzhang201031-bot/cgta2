import assert from 'node:assert/strict';
import {Input} from '../src/client/input';
import {FlightPracticeState} from '../src/client/flightPracticeState';
import {buildPracticeWorld} from '../src/client/practiceFields';
import {localAircraft} from '../src/client/flightRoster';
import {settings} from '../src/client/settings';
const nil=()=>{};
class El extends EventTarget {
 className=''; kids:El[]=[];dataset:Record<string,string>={};style={setProperty:nil};classList={add:nil,remove:nil,toggle:nil};
 appendChild(x:El){this.kids.push(x);} setAttribute(){} set innerHTML(_:string){this.kids=[];}
}
const win=new EventTarget(),doc=Object.assign(new EventTarget(),{documentElement:{dataset:{}},createElement:()=>new El(),pointerLockElement:null});
Object.assign(globalThis,{window:win,document:doc,screen:{},innerWidth:844,innerHeight:390,localStorage:{getItem:()=>null,setItem:nil}});
const fire=(el:EventTarget,type:string,payload:object={})=>el.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),payload));
const canvas=new El(),pad=new El(),input=new Input(canvas as any,pad as any);
input.setKind('air');input.setEnabled(true);input.setFlightPractice(true);
const state=new FlightPracticeState(buildPracticeWorld(),localAircraft.kestrel,input);
const math=(actual:number,want:number,msg:string)=>assert(Math.abs(actual-want)<1e-7,msg+' '+actual+' != '+want);
const ptr=(id:number,x:number,y:number,kind:string)=>({button:0,buttons:1,pointerId:id,clientX:x,clientY:y,pointerType:kind});
const baseline=process.argv.includes('--baseline');
let runs=0;const measurements:Record<string,number[]>={};
for(const kind of ['mouse','touch']){
 if(kind==='touch')fire(win,'touchstart');
 const surface=kind==='touch'?pad.kids.find(x=>x.className==='lookpad')!:canvas;
 for(const [w,h] of [[844,390],[390,844],[1280,800]]){
  Object.assign(globalThis,{innerWidth:w,innerHeight:h});const span=Math.min(w*.60,360);
  const want=-span*1.15*Math.PI/180*settings.fov/h,pitch=-(span/5)*1.15*Math.PI/180*settings.fov/h;
  const result:number[]=[];
  for(const hz of [30,60,120]){
   state.reset('runway');const f=hz/15,steps=8,startX=5,startY=80;
   fire(surface,'pointerdown',ptr(6,startX,startY,kind));
   for(let i=1;i<=steps;i++){fire(win,'pointermove',ptr(6,startX+i*span/steps,startY+i*span/(5*steps),kind));if(i%(steps/f)===0)state.frame(1/hz);}
   fire(win,'pointerup',ptr(6,startX+span,startY+span/5,kind));
   result.push(+state.lookYaw.toFixed(5));
   if(!baseline){math(state.lookYaw,want,'yaw');math(state.lookPitch,pitch,'pitch');}
   assert.equal(state.state.cp,0);assert.equal(state.state.cr,0);assert.equal(state.throttle,0);runs++;
   state.frame(1/hz);if(!baseline)math(state.lookYaw,want,'no drift after release');
  }
  measurements[kind+' '+w+'x'+h]=result;
  state.reset('runway');fire(surface,'pointerdown',ptr(6,5,80,kind));fire(win,'pointermove',ptr(6,5+span,80+span/5,kind));state.frame(1/30);
  if(!baseline){math(state.lookYaw,want,'coalesced');math(state.lookPitch,pitch,'coalesced pitch');}
  fire(win,'pointercancel',ptr(6,5+span,80+span/5,kind));state.frame(1/30);
 }
}
console.log(JSON.stringify({mode:baseline?'original':'candidate',runs,measurements}));
if(!baseline){
 state.reset('runway');
 // Speeds and camera resets remain independent of look, even across focus loss.
 fire(win,'keydown',{code:'KeyW'});state.frame(1/30);assert(state.throttle>0);fire(win,'keyup',{code:'KeyW'});
 fire(canvas,'pointerdown',ptr(91,25,60,'mouse'));fire(win,'pointermove',ptr(91,55,70,'mouse'));state.frame(1/60);assert(state.lookYaw<0);
 fire(win,'keydown',{code:'Home'});state.frame(1/60);fire(win,'keyup',{code:'Home'});assert.equal(state.lookYaw,0);
 fire(canvas,'pointerdown',ptr(91,25,60,'mouse'));fire(win,'pointermove',ptr(91,3200,3900,'mouse'));state.frame(1/60);assert.equal(state.lookYaw,0);
 fire(win,'pointermove',ptr(91,NaN,Infinity,'mouse'));state.frame(1/60);assert(Number.isFinite(state.lookPitch)&&state.lookPitch===0);
 fire(win,'blur');fire(win,'pointermove',ptr(91,50,70,'mouse'));state.frame(1/60);assert.equal(state.lookYaw,0);
 // Real movement is retained on release, but a cancelled gesture has no pending turn.
 fire(canvas,'pointerdown',ptr(92,20,40,'mouse'));fire(win,'pointermove',ptr(92,80,50,'mouse'));
 fire(win,'pointercancel',ptr(92,80,50,'mouse'));state.frame(1/60);assert.equal(state.lookYaw,0);
 state.reset('runway');Object.assign(globalThis,{innerWidth:844,innerHeight:390});
 // Both positive and negative end stops remain, even when legitimate inputs arrive together.
 for(const sign of [1,-1]){
  state.centre();
  for(let i=0;i<4;i++){const pid=100+i;const x=sign===1?40:640,y=sign===1?50:350;
   fire(canvas,'pointerdown',ptr(pid,x,y,'mouse'));fire(win,'pointermove',ptr(pid,x+sign*600,y+sign*275,'mouse'));fire(win,'pointerup',ptr(pid,x+sign*600,y+sign*275,'mouse'));}
  state.frame(1/60);assert.equal(state.lookYaw,sign===1?-1.5:1.5);assert.equal(state.lookPitch,sign===1?-.6:.5);
 }
 state.reset('runway');fire(win,'wheel',{deltaY:-100});state.frame(1/60);math(state.throttle,.05,'wheel throttle');assert.equal(state.lookYaw,0);
 console.log('Pointer aggregation, frame rates, wheel-independent throttle key, Home, cancellation and focus loss: PASS.');
}
