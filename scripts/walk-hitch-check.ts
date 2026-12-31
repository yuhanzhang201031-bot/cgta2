// Deterministic foreground hitch regression. No client networking, vehicles or battle.
// Real GroundPractice UI, event handlers and physics; DOM/WebGL replaced just like ground-practice-check.
// NODE_PATH=<directory containing @napi-rs/canvas> node --import tsx scripts/walk-hitch-check.ts [--measure]
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GroundPractice} from '../src/client/groundPractice';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
class El extends EventTarget{
  id='';className='';textContent='';style:any={};dataset:Record<string,string>={};
  hidden=false;disabled=false;attrs:Record<string,string>={};tags=new Set<string>();kids:El[]=[];parentElement?:El;
  clientWidth=390;clientHeight=844;onclick?:(ev:{detail:number})=>void;capture=new Set<number>();
  classList={add:(t:string)=>this.tags.add(t),remove:(t:string)=>this.tags.delete(t)};
  append(...children:El[]){for(const item of children){item.parentElement=this;this.kids.push(item);}}
  setAttribute(k:string,v:string){this.attrs[k]=v;}
  getAttribute(k:string){return this.attrs[k]??null;}
  removeAttribute(k:string){delete this.attrs[k];}
  remove(){if(this.parentElement)this.parentElement.kids=this.parentElement.kids.filter(k=>k!==this);}
  focusCount=0;
  focus(){this.focusCount++;doc.activeElement=this;}
  blur(){if(doc.activeElement===this)doc.activeElement=doc.body;}
  closest(){return null;}
  getBoundingClientRect(){return {left:0,top:0,width:120,height:120}}
  setPointerCapture(i:number){this.capture.add(i);}
  hasPointerCapture(i:number){return this.capture.has(i);}
  releasePointerCapture(i:number){this.capture.delete(i);}
  click(detail=1){if(!this.disabled)this.onclick?.({detail});}
  find(cls:string):El|undefined{
    if(this.className===cls)return this;
    for(const c of this.kids){const q=c.find(cls);if(q)return q;}
  }
}
class Button extends El{}
const store=new Map<string,string>();
const win=Object.assign(new EventTarget(),{localStorage:{
  getItem:(key:string)=>store.get(key)??null, setItem:(key:string,value:string)=>{store.set(key,value);}
}}),doc=Object.assign(new EventTarget(),{hidden:false,activeElement:null as El|null,documentElement:{dataset:{}},body:new El(),
  createElement:(tag:string)=>tag==='canvas'?createCanvas(1,1):tag==='button'?new Button():new El()});
Object.assign(globalThis,{window:win,document:doc,HTMLButtonElement:Button});
const press=(code:string,down=true,repeat=false)=>win.dispatchEvent(Object.assign(new Event(down?'keydown':'keyup',{cancelable:true}),{code,repeat}));
const point=(e:El,id:number,type='pointerdown',x=60,y=2)=>e.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{pointerId:id,clientX:x,clientY:y,button:0}));
const noop=()=>{};

const renderer={setRenderTarget:noop,setScissorTest:noop,setViewport:noop,
  render(scene:T.Scene,cam:T.PerspectiveCamera){
    cam.updateMatrixWorld();
    assert.ok([...cam.matrixWorld.elements,...cam.projectionMatrix.elements].every(Number.isFinite));
  }};

const wiring=readFileSync('src/client/ui.ts','utf8');
assert.match(wiring,/this\.on\('#b-district-mission','click',\(\)=>this\.host\.startGroundPractice\(true\)\)/);
assert.match(wiring,/this\.on\('#b-ground-practice','click',\(\)=>this\.host\.startGroundPractice\(\)\)/);
type Mode='district'|'legacy'; type Io='keyboard'|'touch';
const reports:object[]=[],safety:object[]=[];
const entry=(mode:Mode)=>{
 const canvas=new El();doc.body.append(canvas);
 const g:any=new GroundPractice(renderer as any,canvas as any,()=>{},mode==='district');
 if(mode==='legacy')g.root.find('gp-go').click();
 assert.equal(!!g.state.district,mode==='district');assert.ok(!g.state.active&&!g.state.choosing);
 return {g,stop:()=>{g.dispose();canvas.remove()}};
};
const toggle=(g:any,io:Io,on:boolean)=>{
 if(io==='keyboard'){press('ShiftLeft',on);press('KeyW',on);}
 else point(g.root.find('gp-stick'),9,on?'pointerdown':'pointerup',60,2);
};
const advance=(g:any,arr:number[])=>{for(const dt of arr)g.frame(dt)};
function run(mode:Mode,io:Io,hz:number,hitch:boolean) {
 const {g,stop}=entry(mode);const z=g.state.foot.z;toggle(g,io,true);
 const control=g.input();assert.deepEqual([control.forward,control.right,control.run],[1,0,true]);
 const ds=Array(hz*2).fill(1/hz);
 if(hitch)ds.splice(hz/2,hz/5,.2);
 assert.ok(Math.abs(ds.reduce((a,b)=>a+b,0)-2)<1e-6);
 advance(g,ds);const d=g.state.foot.z-z;
 toggle(g,io,false); advance(g,Array(hz/2).fill(1/hz));assert.equal(g.state.walkSpeed,0);
 stop();return d;
}
const errors:number[]=[];
for(const mode of ['district','legacy'] as const)for(const io of ['keyboard','touch'] as const)for(const hz of [30,60,120]){
 const ref=run(mode,io,hz,false),h=run(mode,io,hz,true),e=Math.abs(ref-h);
 errors.push(e);reports.push({mode,io,hz,normal:+ref.toFixed(5),hitch200ms:+h.toFixed(5),errorMetres:+e.toFixed(5)});
}
for(const mode of ['district','legacy'] as const){
 const {g,stop}=entry(mode);toggle(g,'keyboard',true);advance(g,Array(20).fill(1/60));
 const a=g.state.foot.z;advance(g,[1]);const b=g.state.foot.z;
 win.dispatchEvent(new Event('blur'));advance(g,[.2,.2]);const c=g.state.foot.z;
 toggle(g,'keyboard',false);stop();
 safety.push({mode,cappedOneSecond:+(b-a).toFixed(5),afterBlur:+(c-b).toFixed(5)});
 assert.ok(b-a>0&&b-a<1.86);assert.equal(c-b,0);
}
for(const mode of ['district','legacy'] as const)for(const io of ['keyboard','touch'] as const){
 const {g,stop}=entry(mode); toggle(g,io,true);advance(g,Array(24).fill(1/60));
 const a=g.state.foot.z;
 // Same input value on the next render does not mean continuously held:
 // button-up/re-press both occur before that render callback.
 toggle(g,io,false);toggle(g,io,true);advance(g,[.2]);const b=g.state.foot.z;
 assert.ok(Math.abs((b-a)-7.7*.12)<.001,'do not extrapolate a freshly pressed command');toggle(g,io,false);stop();
 safety.push({mode,io,repressNotReplayed:+(b-a).toFixed(5)});
}
for(const mode of ['district','legacy'] as const){
 const {g,stop}=entry(mode);
 if(mode==='legacy'){toggle(g,'keyboard',true);advance(g,Array(84).fill(1/60));toggle(g,'keyboard',false);advance(g,Array(24).fill(1/60));}
 // Walk straight into the displayed, parked vehicle. Vary render grouping and
 // use the public on-foot clearance test after every display step.
 press('ShiftLeft');press('KeyA');advance(g,[1/60]);
 let calls=0;
 for(const dt of [.2,1/60,.2,.2,1/30,.2,1/120,.7]){g.frame(dt);assert.ok(g.state.canStand(g.state.foot));calls++;}
 const gap=g.state.rides.tank.x-g.state.foot.x;assert.ok(gap>=2.3-1e-6&&gap<2.4);
 press('KeyA',false);press('ShiftLeft',false);stop();safety.push({mode,solidPasses:calls});
}
console.log(JSON.stringify({test:'Real foreground input handler/physics; DOM+WebGL doubles. Distances in game metres, not FPS.',rows:reports,safety},null,2));
if(!process.argv.includes('--measure'))assert.ok(errors.every(e=>e<.005),'stable held motion must not lose distance on a 200 ms frame');
