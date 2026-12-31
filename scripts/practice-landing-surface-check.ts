/** Actual click/key/drag Input and game World/stepAir; no WebGL or match required. */
import { strict as assert } from 'node:assert';
import { Input } from '../src/client/input';
import { FlightPracticeState } from '../src/client/flightPracticeState';
import { buildPracticeWorld } from '../src/client/practiceFields';
import { gearHeight } from '../src/shared/physics';

import {localAircraft} from '../src/client/flightRoster';
import {insideDeck} from '../src/client/carrierPractice';
const noop = () => {};
class Element extends EventTarget {
  className = '';
  kids: Element[] = [];
  dataset: Record<string,string> = {};
  style = {setProperty:noop};
  classList = {add:noop,toggle:noop,remove:noop};
  appendChild(el:Element){this.kids.push(el);}
  setAttribute(){}
  set innerHTML(_:string){this.kids=[];}
}
const win=Object.assign(new EventTarget(),{innerWidth:844,innerHeight:390,setInterval});
const doc=Object.assign(new EventTarget(),{documentElement:{dataset:{}},createElement:()=>new Element(),pointerLockElement:null});
Object.assign(globalThis, {window:win,screen:{},document:doc,innerWidth:844,innerHeight:390,localStorage:{getItem:()=>null,setItem:noop}});
const fire=(el:EventTarget,type:string,data:object={})=>el.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data));
const key=(code:string,down=true)=>fire(win,down?'keydown':'keyup',{code});
const canvas = new Element(), pad = new Element();
const input = new Input(canvas as any,pad as any);
input.setKind('air');input.setEnabled(true);

input.setFlightPractice(true);
const w=buildPracticeWorld(false,'isles');
const probe=process.argv.includes('--baseline');
let records=0, falseCalls=0;
for(const hz of [30,60,120])for(const strip of [0,1])for(const method of ['key','touch'] as const)for(const side of [0,-1,1]){
  input.releaseAll();
  const p=new FlightPracticeState(w,localAircraft.kestrel,input),dt=1/hz;
  p.selectField(strip);
  p.reset('approach');
  const f=p.field;
  // Identical aircraft and orientation. Seed only the lateral starting offset, on the
  // level shoulder 12 game metres beyond the selected strip. Motion is the actual
  // practice path. Touch uses the real hold pad; no direct forced landing flag.
  const offset=side*(f.width/2+12),c=Math.cos(f.heading),s=Math.sin(f.heading);
  p.state.x+=c*offset;p.state.z-=s*offset;
  p.state.y=w.groundAt(p.state.x,p.state.z)+gearHeight(p.plane)+9;
  if(method==='key')key('KeyZ');
  else{
    input.touchActive=true;input.buildTouch();
    const button=pad.kids.find(k=>k.dataset.id==='brk');assert(button);
    fire(button,'pointerdown',{pointerId:42,pointerType:'touch',button:0,buttons:1,clientX:42,clientY:300});
  }
  let rolling=false;
  for(let i=0;i<40*hz&&!p.state.crashed&&!(p.landed&&p.state.speed<=1e-5);i++){
    p.frame(dt);rolling ||= p.stage==='rolling';
  }
  if(method==='key')key('KeyZ',false);
  else fire(win,'pointerup',{pointerId:42});
  assert(rolling && p.landed && !p.state.crashed && p.stage==='stopped');
  const stopped=insideDeck(f,p.state.x,p.state.z),call=p.startService();
  assert.equal(stopped,!side);
  if(side&&call)falseCalls++;
  if(!probe){
    assert.equal(call,!side,'inspection accepts a stop outside the selected runway');
    assert.equal(p.landingSurface,side?'off':'on');
    // Once already grounded a taxi or towing move does not rewrite touchdown.
    p.state.x=f.x;p.state.z=f.z;p.frame(dt);
    assert.equal(p.landingSurface,side?'returned':'on');
    assert.equal(p.serviceEligible,true);
    p.state.x=f.x+c*(f.width/2+12);p.state.z=f.z-s*(f.width/2+12);p.frame(dt);
    assert.equal(p.landingSurface,side?'off':'left');
    assert.equal(p.serviceEligible,false);
    assert.equal(p.serviceTime,0);
    p.reset('approach');assert.equal(p.landingSurface,null);assert(!p.startService());
  }
  records++;
}
console.log(JSON.stringify({samples:records,falseCalls,brakeInput:['keyboard','touch'],hertz:[30,60,120],strips:2,position:'center, left shoulder, right shoulder',probe}));
