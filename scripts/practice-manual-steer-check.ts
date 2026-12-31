/** Keyboard routing regression, fictional Kestrel T-1 in solo practice only. */
import assert from 'node:assert/strict';
import {Input} from '../src/client/input';
import {FlightPracticeState} from '../src/client/flightPracticeState';
import {buildPracticeWorld} from '../src/client/practiceFields';
import {localAircraft} from '../src/client/flightRoster';

class Pad extends EventTarget {
 className='';style={setProperty:()=>{}};dataset:Record<string,string>={};
 classList={add:()=>{},remove:()=>{},toggle:()=>{}};setAttribute(){} appendChild(){} set innerHTML(_:string){}
}
const win=Object.assign(new EventTarget(),{innerWidth:1024,innerHeight:768});
const doc=Object.assign(new EventTarget(),{documentElement:{dataset:{}},createElement:()=>new Pad(),pointerLockElement:null});
Object.assign(globalThis,{window:win,document:doc,screen:{},innerWidth:1024,innerHeight:768});
const input=new Input(new Pad() as any,new Pad() as any);
input.setFlightPractice(true);input.setKind('air');input.setEnabled(true);
const key=(code:string,down=true)=>win.dispatchEvent(Object.assign(new Event(down?'keydown':'keyup',{cancelable:true}),{code}));
const tap=(code:string)=>{key(code);key(code,false)};
const delta=(a:number,b:number)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const summary:Record<string,number[]>={};
for(const hz of [30,60,120])for(const [n,mode] of ['leaf','cobra','recovery'].entries()){
 const trial=(button:string|null,seconds:number)=>{
  const p=new FlightPracticeState(buildPracticeWorld(),localAircraft.kestrel,input);
  const run=(s:number)=>{for(let i=0;i<Math.round(s*hz);i++)p.frame(1/hz)};
  tap('Digit3');p.frame(0);tap('KeyJ');for(let i=0;i<=n;i++)tap('KeyK');p.frame(0);
  assert.equal(p.flowMove,mode);assert(p.flow);const start=p.state.yaw;
  if(button)key(button);run(seconds);
  const held=delta(p.state.yaw,start),axis=p.state.cy,headingAtRelease=p.state.yaw;
  if(button)key(button,false);run(.6);
  assert(!p.state.crashed&&p.flow);assert.equal(input.c.yaw,0);
  assert(Math.abs(p.state.cy)<1e-9,'rudder command did not settle after release');
  assert(Math.abs(delta(p.state.yaw,headingAtRelease))<.002,'steering continued after release');
  return {held,axis};
 };
 const idle=trial(null,.6),short=trial('KeyE',.2),long=trial('KeyE',.6),left=trial('KeyQ',.6);
 assert(Math.abs(idle.held)<.002,'mode selection steered without input');
 assert(long.axis>.99&&left.axis<-.99,mode+' ate Q/E from the player');
 assert(Math.abs(long.held)>Math.abs(short.held)*1.6&&Math.abs(short.held)>.01,'duration did not affect heading');
 assert(left.held*long.held<0&&Math.abs(left.held+long.held)<.002,'direction was not reversible');
 (summary[mode]??=[]).push(long.held);
}
for(const v of Object.values(summary))assert(Math.max(...v)-Math.min(...v)<.008,'frame-rate-dependent input response');
console.log('36 Kestrel solo key sequences passed: neutral, short/long holds, mirrored direction, release; 3 modes × 30/60/120 Hz.');
