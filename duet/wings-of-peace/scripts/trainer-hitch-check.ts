/** Actual solo scene pause and flight state, with DOM/GPU fixtures. */
import { strict as assert } from 'node:assert';
import { Input } from '../src/client/input';
import { FlightPracticeState } from '../src/client/flightPracticeState';
import { buildPracticeWorld } from '../src/client/practiceFields';
import { localAircraft } from '../src/client/flightRoster';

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
const doc=Object.assign(new EventTarget(),{hidden:false,documentElement:{dataset:{}},createElement:()=>new Element(),pointerLockElement:null,activeElement:null as object|null});
Object.assign(globalThis, {window:win,screen:{},document:doc,innerWidth:844,innerHeight:390,localStorage:{getItem:()=>null,setItem:noop}});
const fire=(el:EventTarget,type:string,data:object={})=>el.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data));
const key=(code:string,down=true)=>fire(win,down?'keydown':'keyup',{code});
const canvas = new Element(), pad = new Element();
const input = new Input(canvas as any,pad as any);
input.setKind('air');input.setEnabled(true);
import {FlightPractice} from '../src/client/flightPractice';

const world=buildPracticeWorld(false,'isles');
const make=(actualInput:Input,clock:FlightPracticeState)=>Object.assign(Object.create(FlightPractice.prototype),{
  setupOpen:false, input:actualInput, clock,
}) as {stepPractice(dt:number):number;skipResumedFrame:boolean};
input.setFlightPractice(true);
// The menu room's own step function and actual keyboard input. Only the
// unarmed fictional Kestrel, no sockets, opponents, weapons or real performance.
function sim(mode:'runway'|'approach',sequence:number[],kind:'power'|'coast'|'brake'|'liftoff'){
 input.releaseAll();
 const state=new FlightPracticeState(world,localAircraft.kestrel,input),room=make(input,state);
 state.reset(mode);
 if(kind==='power'||kind==='liftoff')key('KeyW');
 if(kind==='liftoff')key('ArrowUp');
 if(kind==='brake')key('KeyZ');
 const {x,z}=state.state;
 let touched=false,airborne=false;
 for(const d of sequence){room.stepPractice(d);touched ||= state.landed;airborne ||= !state.state.onGround;}
 input.releaseAll();
 return {elapsed:state.clock,travel:Math.hypot(x-state.state.x,z-state.state.z),speed:state.state.speed,
   height:state.state.y,stage:state.stage,throttle:state.throttle,crashed:state.state.crashed,touched,airborne};
}
const stable=Array<number>(600).fill(1/60);
const skips=Array.from({length:10},()=>[...Array<number>(36).fill(1/60),.2,.2]).flat();
let worst=0;
for(const [mode,inputKind] of [['runway','power'],['approach','coast'],['approach','brake']] as const){
 const ref=sim(mode,stable,inputKind),lag=sim(mode,skips,inputKind);
 console.log(JSON.stringify({mode,inputKind,ref,lag,positionError:Math.abs(ref.travel-lag.travel)}));
 assert(Math.abs(ref.elapsed-10)<1e-7);
 assert(Math.abs(lag.elapsed-10)<1e-7,'active frame time must not be discarded');
 assert(Math.abs(ref.travel-lag.travel)<0.05,'same input and time must cover the same ground');
 assert(Math.abs(ref.speed-lag.speed)<.02);
 assert(Math.abs(ref.height-lag.height)<.02);
 assert.equal(lag.crashed,ref.crashed);assert.equal(lag.touched,ref.touched);
 assert.equal(lag.stage,ref.stage);worst=Math.max(worst,Math.abs(ref.travel-lag.travel));
}
console.log({worst});

const started=sim('runway',Array<number>(3600).fill(1/60),'liftoff');
const stalled=sim('runway',Array(6).fill(skips).flat(),'liftoff');
assert(started.airborne&&stalled.airborne);assert.equal(started.stage,stalled.stage);assert(Math.abs(started.height-stalled.height)<.025);
const landStable=sim('approach',Array<number>(1800).fill(1/60),'brake');
const landHitch=sim('approach',[...skips,...skips,...skips],'brake');
assert.equal(landStable.stage,'stopped');assert.equal(landHitch.stage,'stopped');
const st=new FlightPracticeState(world,localAircraft.kestrel,input),room=make(input,st);st.reset('runway');
key('KeyW');doc.hidden=true;assert.equal(room.stepPractice(.35),0);doc.hidden=false;
room.skipResumedFrame=true;assert.equal(room.stepPractice(.35),0);
assert.equal(st.clock,0);assert.equal(st.state.speed,0);
room.stepPractice(.35);assert(Math.abs(st.clock-.35)<1e-7);input.releaseAll();
console.log('Kestrel direct runway liftoff and approach-to-full-stop equivalent with hitches; hidden/resume froze physical time; .35s foreground ceiling kept.');
