/** Exercises the shipped practice constructor, dropdown and input handlers with a DOM/GPU boundary double. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {Input} from '../src/client/input';
import {FlightPractice} from '../src/client/flightPractice';
import {SkySystem} from '../src/client/render/sky';
import type {Scene,PerspectiveCamera,WebGLRenderer} from 'three';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const noop=()=>{};
class Node extends EventTarget{
 id='';tagName='';textContent='';className='';value='';title='';disabled=false;hidden=false;label='';
 dataset:Record<string,string>={};style={setProperty:noop,removeProperty:noop,display:''};
 classList={add:noop,remove:noop,toggle:noop,contains:()=>false};
 parentElement?:Node;kids:Node[]=[];attrs=new Map<string,string>();onclick?:()=>void;onchange?:()=>void;
 set innerHTML(_:string){this.kids=[];}
 setAttribute(k:string,v:string){this.attrs.set(k,v);}
 getAttribute(k:string){return this.attrs.get(k)??null;}
 setPointerCapture(){} releasePointerCapture(){} hasPointerCapture(){return false;}
 getBoundingClientRect(){return {left:0,top:440,width:180,height:80,right:180,bottom:520};}
 append(...children:Node[]){for(const v of children){v.parentElement=this;this.kids.push(v);}}
 appendChild(v:Node){this.append(v);return v;}
 focus(){documentStub.activeElement=this;}blur(){documentStub.activeElement=null;}
 remove(){if(this.parentElement)this.parentElement.kids=this.parentElement.kids.filter(v=>v!==this);}
 contains(v:Node){return this.nodes().includes(v);}
 nodes():Node[]{return [this,...this.kids.flatMap(a=>a.nodes())];}
 querySelector(q:string){return this.nodes().find(t=>q.startsWith('#')?t.id===q.slice(1):q.startsWith('.')?t.className.split(/\s+/).includes(q.slice(1)):t.tagName===q)??null;}
}
const documentStub=Object.assign(new EventTarget(),{
 hidden:false,activeElement:null as Node|null,pointerLockElement:null,documentElement:{dataset:{}},body:new Node(),
 createElement:(tag:string)=>tag==='canvas'?createCanvas(1,1):Object.assign(new Node(),{tagName:tag}),
 querySelector:(q:string)=>documentStub.body.querySelector(q)
});
const win=new EventTarget();
let queue:FrameRequestCallback[]=[];
Object.assign(globalThis,{window:win,document:documentStub,screen:{},requestAnimationFrame:(f:FrameRequestCallback)=>(queue.push(f),queue.length),
 localStorage:{getItem:()=>null,setItem:noop}});
SkySystem.prototype.buildEnvMap=function(){/* Fake only GPU probe. */};
function send(el:EventTarget,type:string,vals:Record<string,unknown>={}){
 el.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),vals));
}
const ids=process.argv.includes('--with-j15')?['f14d','su35','j15']:['f14d','su35'];
let renders=0;
const renderer={extensions:{has:()=>false},setRenderTarget:noop,setScissorTest:noop,setViewport:noop,shadowMap:{enabled:true},
 render(scene:Scene,cam:PerspectiveCamera){assert(scene.children.length>2);assert(cam.position.toArray().every(Number.isFinite));renders++;}} as unknown as WebGLRenderer;
for(const touch of [false,true]){
 Object.assign(globalThis,{innerWidth:touch?390:1280,innerHeight:touch?844:800});
 const host=new Node(),canvas=new Node(),pad=new Node();documentStub.body.append(host);host.append(canvas,pad);
 const input=new Input(canvas as unknown as HTMLCanvasElement,pad as unknown as HTMLElement);
 if(touch)send(win,'touchstart');
 let exits=0;const mode=new FlightPractice(renderer,input,canvas as unknown as HTMLCanvasElement,()=>exits++,'isles',undefined,'kestrel') as any;
 const top=host.querySelector('#flight-practice')!,choice=top.querySelector('#fp-setup-panel')!.nodes().find(n=>n.tagName==='select'&&n.nodes().some(x=>x.tagName==='option'&&x.value==='f14d'))!;
 assert(choice&&ids.every(id=>choice.nodes().some(n=>n.value===id)));
 for(const id of ids){
  if(touch)top.querySelector('.fp-setup')!.onclick!();
  choice.value=id;choice.onchange!();
  for(let i=0;i<6;i++){for(const fn of queue.splice(0))fn(i*17);await Promise.resolve();}
  assert.equal(mode.clock.plane.id,id);
  if(id==='j15')assert(mode.plane.root.getObjectByName('j15:fixed-wing-join'));
  assert.equal(mode.clock.selected,'runway');
  assert.equal(mode.plane.stores?.children.length??0,0);
  assert(!pad.nodes().some(n=>n.dataset.id==='fire'||n.dataset.id==='fire2'));
  const switchCamera=()=>{
   if(touch){
    const button=pad.nodes().find(n=>n.dataset.id==='cam')!;assert(button);
    send(button,'pointerdown',{pointerId:88,clientX:60,clientY:80});send(win,'pointerup',{pointerId:88});
   } else{send(win,'keydown',{code:'KeyV'});send(win,'keyup',{code:'KeyV'});}
   mode.frame(1/60);
  };
  // Upon a re-selection, the previously selected view is restored. Cycle
  // only if necessary rather than forcing either airframe into a particular view.
  for(let j=0;j<3&&!mode.clock.cockpit;j++)switchCamera();
  assert(mode.clock.cockpit);mode.frame(1/60);
  assert(mode.plane.cockpit && mode.cam.position.distanceTo(mode.plane.cockpit.getWorldPosition(mode.direction.clone()))<2);
  if(touch)top.querySelector('.fp-actions')!.nodes().find(n=>n.tagName==='button' && n.textContent.includes('approach'))!.onclick!();
  else{send(win,'keydown',{code:'Digit2'});send(win,'keyup',{code:'Digit2'});}
  mode.frame(1/60);
  assert.equal(mode.clock.stage,'flying');assert.equal(mode.clock.selected,'approach');
  assert(!mode.clock.state.crashed);
  if(touch)top.querySelector('.fp-actions')!.nodes().find(n=>n.tagName==='button'&&n.textContent.includes('Runway'))!.onclick!();
  else{send(win,'keydown',{code:'Digit1'});send(win,'keyup',{code:'Digit1'});}
  mode.frame(1/60);assert.equal(mode.clock.stage,'parked');
  console.log(id,touch?'390x844 touch':'1280x800 keyboard','unarmed roster selection → cockpit → solo approach → runway');
 }
 mode.dispose();assert(!host.querySelector('#flight-practice'));assert.equal(exits,0);
}
console.log(renders,'scene submissions. No live device, GPU or server.');
