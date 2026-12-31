/** Real browser-style key and pointer events through Input and the solo scene
 * clock. No setting state by hand, frame hacks, combat or WebGL required. */
import assert from 'node:assert/strict';
import {Input} from '../src/client/input';
import {FlightPracticeState} from '../src/client/flightPracticeState';
import {buildPracticeWorld} from '../src/client/practiceFields';
import {localAircraft} from '../src/client/flightRoster';

class Pad extends EventTarget {
 className='';kids:Pad[]=[];style={setProperty:()=>{}};dataset:Record<string,string>={};
 classList={add:()=>{},remove:()=>{},toggle:()=>{}};
 setAttribute(){} appendChild(p:Pad){this.kids.push(p);}
 set innerHTML(_:string){this.kids=[];}
}
const win=Object.assign(new EventTarget(),{innerWidth:390,innerHeight:844});
const doc=Object.assign(new EventTarget(),{documentElement:{dataset:{}},createElement:()=>new Pad(),pointerLockElement:null});
Object.assign(globalThis,{window:win,document:doc,screen:{},innerWidth:390,innerHeight:844});
const touch=new Pad(),canvas=new Pad(),input=new Input(canvas as any,touch as any);
const send=(e:EventTarget,type:string,data:object={})=>e.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data));
const key=(code:string,down=true)=>send(win,down?'keydown':'keyup',{code});
const tap=(code:string)=>{key(code);key(code,false);};
const p=new FlightPracticeState(buildPracticeWorld(),localAircraft.t4,input);
const run=(n:number)=>{for(let i=0;i<n;i++)p.frame(1/60);assert(!p.state.crashed);};
input.setFlightPractice(true);input.setKind('air');input.setEnabled(true);

for(const shift of ['ShiftLeft','ShiftRight']){
  key(shift);input.poll();assert(input.c.ab);
  key(shift,false);input.poll();assert(!input.c.ab);
}
tap('KeyJ');run(1);assert(!p.flow,'ground must not enable arcade moves');
tap('Digit3');run(1);assert(p.flowAvailable&&!p.state.gear&&p.selected==='arcade');
tap('KeyJ');tap('KeyK');run(1);assert(p.flow);assert.equal(p.flowMove,'leaf');
const z0=p.state.z,y0=p.state.y;
key('ArrowDown');key('KeyA');run(24);
const left=p.state.roll,xLeft=p.state.x;
assert(left<-.5);
key('KeyA',false);key('KeyD');run(30);
const right=p.state.roll;
assert(right>.5&&p.state.y<y0&&Math.abs(p.state.z-z0)>30&&Math.abs(p.state.x-xLeft)>1);
key('KeyD',false);key('ArrowDown',false);run(30);
assert(Math.abs(p.state.roll)<.1,'release must not keep the wing banked');

tap('Digit3');run(1);tap('KeyJ');tap('KeyK');run(1);assert.equal(p.flowMove,'cobra');
const angle=p.state.q.clone();run(24);
assert(angle.angleTo(p.state.q)<.001,'mode selected, but no automatic pose');
key('ArrowUp');run(24);const medium=p.state.pitch;
run(24);const high=p.state.pitch;
assert(medium>.35&&high>.90&&high>medium+.32);
key('ArrowUp',false);run(30);assert(p.state.pitch<.55);
run(30);assert(Math.abs(p.state.pitch)<.15,'released pitch must settle');

tap('Digit3');run(1);tap('KeyJ');tap('KeyK');run(1);assert.equal(p.flowMove,'recovery');
const speed=p.state.speed;
key('ArrowUp');run(210);
assert(p.state.speed<speed*.48&&p.state.vy<-.5,'low-speed play changes the real practice path');
key('ArrowUp',false);tap('KeyG');run(1);assert(p.state.gear&&!p.flow,'dropping gear exits the stunt');
tap('Digit1');run(1);assert(p.state.onGround&&!p.flow&&p.stage==='parked');

send(win,'touchstart');
const down=(id:string,pointerId:number)=>{
 const target=touch.kids.find(child=>child.dataset.id===id);assert.ok(target,id);
 // Match real primary touch PointerEvent fields (previous fixture omitted button and pointerType).
 send(target,'pointerdown',{pointerId,pointerType:'touch',button:0,buttons:1,clientX:32+pointerId,clientY:786});
};
const up=(pointerId:number,kind='pointerup')=>send(win,kind,{pointerId});
tap('Digit3');run(1);tap('KeyJ');tap('KeyK');tap('KeyK');run(1);
assert.equal(p.flowMove,'leaf'); // cycle from stall through free
down('pdn',1);down('rl',2);run(24);assert(p.state.roll<-.5&&input.c.touchHeld);
up(2,'pointercancel');down('rr',3);run(30);assert(p.state.roll>.5);
up(1);up(3);run(30);assert.equal(input.heldControls().length,0);assert(Math.abs(p.state.roll)<.1);
tap('KeyK');run(1);assert.equal(p.flowMove,'cobra');
down('pup',4);run(48);assert(p.state.pitch>.9);
send(win,'orientationchange');run(55);assert(Math.abs(p.state.pitch)<.15);
assert.equal(input.heldControls().length,0);
assert(!touch.kids.some(child=>['fire','fire2','showLeaf','showSpiral'].includes(child.dataset.id)));

input.setFlightPractice(false);
tap('KeyJ');tap('KeyK');assert.deepEqual(input.takeActions(),['showSpiral']);
console.log('T-4: real key/pointer input, mirrored leaf, partial and held cobra, low-speed sink, release/cancel/rotation, no combat integration.');
