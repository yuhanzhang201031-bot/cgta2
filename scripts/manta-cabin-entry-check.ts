/** Manta cockpit mode selected through actual keyboard/touch input (DOM and renderer doubles). */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {Input} from '../src/client/input';
import {FlightPractice} from '../src/client/flightPractice';
import {PANEL_ID} from '../src/client/render/flightPanel';
import {createModel} from '../src/client/render/models';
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
const input=new Input(canvas as any,pad as any),mode:any=new FlightPractice(renderer as any,input,canvas as any,noop,'isles',undefined,'manta');
assert.equal(mode.clock.plane.id,'manta');
const key=(code:string,down=true)=>send(win,down?'keydown':'keyup',{code});
const btn=(id:string)=>{const b=pad.nodes().find(n=>n.dataset.id===id);assert(b,id);return b};
const finger=(id:string,p:number,down=true)=>send(down?btn(id):win,down?'pointerdown':'pointerup',{pointerId:p,clientX:64+p*4,clientY:470});
const tap=(id:string,p=12)=>{finger(id,p);finger(id,p,false)};

const result=[];
for(const [w,h,fps] of [[1280,720,60],[844,390,120],[390,844,30]]){
  winSize(w,h);const touch=w<1000;if(touch)send(win,'touchstart');mode.resize();
  const inputCamera=()=>{if(touch)tap('cam');else{key('KeyV');key('KeyV',false);}mode.frame(1/fps)};
  for(let i=0;i<3&&mode.viewMode!==2;i++)inputCamera();
  assert.equal(mode.viewMode,2);assert(mode.clock.cockpit);
  const d=mode.plane.root.getObjectByName(PANEL_ID);assert(d?.material.map?.image);
  assert.equal(mode.panel.style.mantaCabin,true);
  const live=d.material;for(let i=0;i<fps;i++)mode.frame(1/fps);assert.equal(d.material,live);
  inputCamera();assert.notEqual(mode.viewMode,2);assert.notEqual(d.material,live);
  result.push({w,h,fps,touch,enteredAndRestored:true});
}
console.log(JSON.stringify(result));
