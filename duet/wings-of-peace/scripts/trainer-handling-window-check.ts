/** Fictional Kestrel: practice room, physical trajectory, actual rendered wheels + Input with DOM/GPU boundary doubles. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {Input} from '../src/client/input';
import {FlightPractice} from '../src/client/flightPractice';
import {createModel} from '../src/client/render/models';
import {MAT} from '../src/client/render/kit';
import {Mesh,Vector3} from 'three';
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
const queue:FrameRequestCallback[]=[];
Object.assign(globalThis,{window:win,document:documentStub,screen:{},requestAnimationFrame:(f:FrameRequestCallback)=>(queue.push(f),queue.length),
 localStorage:{getItem:()=>null,setItem:noop}});

function send(el:EventTarget,type:string,vals:Record<string,unknown>={}){
 el.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),vals));
}
const winSize=(w:number,h:number)=>{Object.assign(globalThis,{innerWidth:w,innerHeight:h});Object.assign(win,{innerWidth:w,innerHeight:h})};
winSize(1280,800);
const host=new Node(),pad=new Node(),canvas=new Node();
host.append(canvas,pad);documentStub.body.append(host);
const renderer={extensions:{has:()=>false},setRenderTarget:noop,setScissorTest:noop,setViewport:noop,render:noop};
const quiet={update:noop,setWeather:noop,dispose:noop,lightLevel:1};
(FlightPractice.prototype as any).build=function(w:any,def:any){
 this.plane=createModel(def.id,'factory',true,false);this.scene.add(this.plane.root);
 this.sky={...quiet,env:w.def.env,sky:{geometry:quiet,material:quiet}};
 this.water=quiet;this.terrain={...quiet,material:{}};this.env=quiet;
};
const input=new Input(canvas as any,pad as any),mode:any=new FlightPractice(renderer as any,input,canvas as any,noop,'isles',undefined,'kestrel');
assert.equal(mode.clock.plane.id,'kestrel');
const rubber = mode.plane.gearParts.filter((g:any)=>!g.door).map((g:any)=>g.o.children.find((o:any)=>o instanceof Mesh&&o.material===MAT.rubber()) as Mesh);
assert(rubber.length===3&&rubber.every(Boolean));
const gap=()=>{
 mode.plane.root.updateMatrixWorld(true);
 const v=new Vector3(), result:number[]=[];
 for (const m of rubber) {
  const pos=m.geometry.getAttribute('position');let lo=Infinity;
  for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);lo=Math.min(lo,v.y-mode.clock.world.groundAt(v.x,v.z));}
  result.push(lo);
 }
 return result;
};
const key=(code:string,down=true)=>send(win,down?'keydown':'keyup',{code});
const btn=(id:string)=>{const b=pad.nodes().find(n=>n.dataset.id===id);assert(b,id);return b};
const finger=(id:string,p:number,down=true)=>send(down?btn(id):win,down?'pointerdown':'pointerup',{pointerId:p,clientX:64+p*4,clientY:470});
const tap=(id:string,p=12)=>{finger(id,p);finger(id,p,false)};
const approach=(touch:boolean)=>{if(touch)mode.root.querySelector('.fp-actions').nodes().find((n:Node)=>n.tagName==='button'&&n.textContent.includes('approach'))!.onclick!();else{key('Digit2');key('Digit2',false)};mode.frame(0);assert.equal(mode.clock.selected,'approach');};
const reset=(which:'runway'|'arcade')=>{mode.clock.reset(which);mode.frame(0)};
const before=process.argv.includes('--baseline');const cycles:any[]=[],landings:any[]=[],interrupts:any[]=[];
const step=(seq:number[],n:number)=>{for(let i=0;i<n;i++)for(const d of seq)mode.frame(d)};
for(const touch of [false,true]){
 if(touch){winSize(390,844);send(win,'touchstart');mode.resize();}
 for(const fps of [30,60,120]){
  for(const hitch of [false,true]){
   const seq=hitch?[...Array(Math.round(fps*.6)).fill(1/fps),.2,.2]:Array(fps).fill(1/fps);
   // Same published four-second animation, same aircraft position/input, two animation cadences.
   reset('arcade');
   if(touch)tap('gear');else{key('KeyG');key('KeyG',false)}
   step(seq,4);
   assert(mode.clock.state.gear);const t=mode.plane.anim.gearT;
   const root=mode.plane.root,matrixAngles=mode.plane.gearParts.filter((g:any)=>!g.door).map((g:any)=>g.o.quaternion.angleTo(g.q0));
   assert(root&&matrixAngles.length===3);
   // Retraction must also complete; hidden app time must not advance wheel animation.
   if(touch)tap('gear');else{key('KeyG');key('KeyG',false)}
   step(seq,1);const gearAtPause=mode.plane.anim.gearT; documentStub.hidden=true;send(documentStub,'visibilitychange');mode.frame(.30);
   documentStub.hidden=false;send(documentStub,'visibilitychange');mode.frame(.30);assert.equal(mode.plane.anim.gearT,gearAtPause);
   step(seq,3);if(!before){assert(mode.plane.anim.gearT<1e-6);assert(mode.plane.gearParts.filter((g:any)=>!g.door).every((g:any)=>!g.o.visible));}
   cycles.push({touch,fps,hitch,t,maxWheelAngle:Math.max(...matrixAngles)});
   if(!before){assert(Math.abs(1-t)<1e-6);assert(Math.max(...matrixAngles)<1e-6);}
   // Start up, maintain pull-up through lift-off, then separately exercise the built-in landing checkpoint.
   reset('runway');if(touch){tap('spd2');finger('pup',1)}else{key('KeyW');key('ArrowUp')}
   let airborne=false;for(let sec=0;sec<45&&!airborne;sec++){step(seq,1);airborne=!mode.clock.state.onGround}
   assert(airborne&&!mode.clock.state.crashed,'liftoff');
   if(touch)finger('pup',1,false);else{key('KeyW',false);key('ArrowUp',false);}
   approach(touch);if(touch)finger('brk',3);else key('KeyZ');
   let tc=false;for(let sec=0;sec<45&&mode.clock.stage!=='stopped';sec++){for(const d of seq){mode.frame(d);tc ||= mode.clock.landed;}}
   if(touch)finger('brk',3,false);else key('KeyZ',false);
   assert(tc&&!mode.clock.state.crashed&&mode.clock.stage==='stopped','land + roll + full stop');
   const gs=gap();assert(gs.every(x=>Math.abs(x)<.012),'wheels/ground mismatch '+gs.join(','));
   landings.push({touch,fps,hitch,wheelGap:gs.map(g=>+g.toFixed(5)),x:mode.clock.state.x,z:mode.clock.state.z});
  }
 }
 for(const how of ['normal release','cancel','blur','rotation','hidden']){
  winSize(touch?390:1280,touch?844:800);send(win,'resize');
  reset('arcade');
  if(touch){finger('pup',1);finger('rr',2);}else{key('ArrowUp');key('KeyD');}
  mode.frame(1/60);assert.equal(input.c.pitch,1);assert.equal(input.c.roll,1);
  if(how==='normal release'||(!touch&&how==='cancel')){if(touch){finger('pup',1,false);finger('rr',2,false)}else {key('ArrowUp',false);key('KeyD',false)}}
  if(touch&&how==='cancel'){send(win,'pointercancel',{pointerId:1});mode.frame(1/60);assert.equal(input.c.pitch,0);assert.equal(input.c.roll,1);send(win,'pointercancel',{pointerId:2});}
  if(how==='blur')send(win,'blur');
  if(how==='rotation'){winSize(touch?844:800,touch?390:1280);send(win,'resize');mode.resize();}
  if(how==='hidden'){const clk=mode.clock.clock;documentStub.hidden=true;send(documentStub,'visibilitychange');mode.frame(.2);documentStub.hidden=false;send(documentStub,'visibilitychange');mode.frame(.2);assert.equal(mode.clock.clock,clk);}
  mode.frame(1/60);assert.equal(input.c.pitch,0);assert.equal(input.c.roll,0);assert(!input.c.touchHeld);interrupts.push({touch,how});
 }
}
const hzStopDrift=Math.max(...landings.filter(r=>r.hitch).map((r,i)=>Math.abs(r.z-landings.filter(s=>!s.hitch)[i].z)));
assert(hzStopDrift<.5,'small displayed-distance tolerance vs smaller 120 Hz integration slices');
console.log(JSON.stringify({cycles,landings,interrupts,hzStopDrift},null,2));
