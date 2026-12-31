/** Actual solo scene pause and flight state, with DOM/GPU fixtures. */
import { strict as assert } from 'node:assert';
import { Input } from '../src/client/input';
import { FlightPracticeState } from '../src/client/flightPracticeState';
import { buildPracticeWorld } from '../src/client/practiceFields';
import { AIRCRAFT } from '../src/shared/vehicles';

const noop = () => {};
class Element extends EventTarget {
  className = '';
  cap=new Set<number>();
  setPointerCapture(i:number){this.cap.add(i)}
  hasPointerCapture(i:number){return this.cap.has(i)}
  releasePointerCapture(i:number){this.cap.delete(i)}

  kids: Element[] = [];
  dataset: Record<string,string> = {};
  style = {setProperty:noop,display:""};
  classList = {add:noop,toggle:noop,remove:noop};
  appendChild(el:Element){this.kids.push(el);}
  setAttribute(){}
  set innerHTML(_:string){this.kids=[];}
}
const win=Object.assign(new EventTarget(),{innerWidth:844,innerHeight:390,setInterval});
const doc=Object.assign(new EventTarget(),{documentElement:{dataset:{}},createElement:()=>new Element(),pointerLockElement:null,activeElement:null as object|null});
Object.assign(globalThis, {window:win,screen:{},document:doc,innerWidth:844,innerHeight:390,localStorage:{getItem:()=>null,setItem:noop}});
const fire=(el:EventTarget,type:string,data:object={})=>el.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data));
const key=(code:string,down=true)=>fire(win,down?'keydown':'keyup',{code});
const canvas = new Element(), pad = new Element();
const input = new Input(canvas as any,pad as any);
input.setKind('air');input.setEnabled(true);
import {FlightPractice} from '../src/client/flightPractice';
import {setLang,t} from '../src/client/i18n';

const flags=new Map<string,string>();
const fieldButton={};
const outside={};
const focusCalls:boolean[]=[];
const classes=new Set<string>();
const dims=(w:number,h:number)=>Object.assign(globalThis,{innerWidth:w,innerHeight:h});
const status={actualStops:0};
const world=buildPracticeWorld(false,'isles');
const make=(actualInput:Input,clock:FlightPracticeState)=>Object.assign(Object.create(FlightPractice.prototype),{
  setupOpen:false, input:actualInput, clock,
  setupPanel:{contains:(el:object|null)=>el===fieldButton},
  setupButton:{textContent:'',setAttribute:(k:string,v:string)=>flags.set(k,v),
    focus:({preventScroll}:{preventScroll:boolean})=>focusCalls.push(preventScroll)},
  root:{classList:{toggle:(key:string,on:boolean)=>on?classes.add(key):classes.delete(key)}},
  sound:{stop:()=>status.actualStops++},
}) as {stepPractice(dt:number):number;setSetupOpen(on:boolean):void};
input.setFlightPractice(true);
setLang('zh-CN',false);
let frozen=0;
for(const [width,height,hz] of [[320,480,120],[390,844,60],[540,700,30]]){
 dims(width,height);
 input.touchActive=true;
 const clock=new FlightPracticeState(world,AIRCRAFT[0],input);
 const room=make(input,clock);
 clock.reset('approach');
 key('KeyW');key('KeyA');
 const dt=1/hz;
 for(let i=0;i<hz/3;i++)room.stepPractice(dt);
 const moving=JSON.stringify([clock.state,clock.clock]);
 room.setSetupOpen(true);
 assert(classes.has('fp-open'));
 assert.equal(flags.get('aria-expanded'),'true');
 assert.equal(flags.get('aria-label'),t('fp.resume'));
 assert.equal(input.keys.size,0);
 assert.equal(pad.style.display,'none');
 key('KeyD');
 key('Escape');
 for(let i=0;i<hz*4;i++){assert.equal(room.stepPractice(dt),0);frozen++;}
 assert.equal(JSON.stringify([clock.state,clock.clock]),moving,'hold exact approach position, clock and orientation');
 doc.activeElement=fieldButton;
 const calls=focusCalls.length;
 room.setSetupOpen(false);
 assert.equal(focusCalls.length,calls+1,'collapse returns focus from hidden field button');
 assert.equal(focusCalls.at(-1),true,'focus return does not scroll');
 assert(!classes.has('fp-open'));
 assert.equal(flags.get('aria-expanded'),'false');
 assert.equal(input.takeActions().length,0,'menu key while paused is discarded');
 assert.equal(pad.style.display,'block');
 assert.equal(room.stepPractice(dt),dt);
 assert.notEqual(JSON.stringify([clock.state,clock.clock]),moving);
 assert.equal(input.keys.size,0,'no stale keys on resume');
 key('KeyA');assert(input.keys.has('KeyA'));
 room.setSetupOpen(true);
 doc.activeElement=outside;
 room.setSetupOpen(false);
 assert.equal(focusCalls.length,calls+1,'non-menu focus is not stolen');
 room.setSetupOpen(true);
 doc.activeElement=fieldButton;
 dims(height+120,width);
 const prior=clock.clock;
 assert.equal(room.stepPractice(dt),dt,'rotate auto-resumes');
 assert(clock.clock>prior);
 assert(!classes.has('fp-open'));
 assert.equal(focusCalls.length,calls+1,'landscape header focus stays visible');
 assert.equal(input.keys.size,0,'no stale keys on rotate');
}
dims(1360,900);input.touchActive=false;
const wide=new FlightPracticeState(world,AIRCRAFT[0],input), room=make(input,wide);
wide.reset('approach');
const dt=1/60;
const control=new FlightPracticeState(world,AIRCRAFT[0],input);control.reset('approach');
for(let i=0;i<180;i++)room.stepPractice(dt);
for(let i=0;i<180;i++)control.frame(dt);
assert.equal(JSON.stringify([wide.state,wide.clock]),JSON.stringify([control.state,control.clock]),'desktop flight matches original stepping');
console.log({portraitCases:3,frozenFrames:frozen,wideFramesUnchanged:180,soundStops:status.actualStops});

for(const [w,h] of [[1280,800],[390,844],[844,390]]){
 dims(w,h);input.releaseAll();key('KeyW');
 const m={pointerId:17,pointerType:'mouse',button:0,buttons:1,clientX:80,clientY:90};
 fire(canvas,'pointerdown',m);assert(canvas.hasPointerCapture(17));
 fire(win,'pointermove',{...m,clientX:90});const deliberate=input.c.lookDX;assert(deliberate>0);
 fire(win,'wheel',{deltaY:1});
 fire(win,'pointermove',{...m,buttons:0,clientX:540});
 assert(!canvas.hasPointerCapture(17));
 assert.deepEqual(input.consumeLook(),{dx:deliberate,dy:0,w:1});assert(input.keys.has('KeyW'));
 fire(win,'pointermove',{...m,buttons:0,clientX:600});
 assert.deepEqual(input.consumeLook(),{dx:0,dy:0,w:0});
 const touch={...m,pointerType:'touch',pointerId:18};
 fire(canvas,'pointerdown',touch);fire(win,'pointermove',{...touch,buttons:0,clientX:91});
 assert(input.consumeLook().dx>0);
 fire(win,'pointerup',touch);input.releaseAll();
}
console.log('Practice camera: lost mouseup, hover discard, queued scroll and controls preserved, touch unchanged in three layouts.');
