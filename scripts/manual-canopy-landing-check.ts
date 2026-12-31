/** Fictional Kestrel: practice room, physical trajectory, actual rendered wheels + Input with DOM/GPU boundary doubles. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {Input} from '../src/client/input';
import {FlightPractice} from '../src/client/flightPractice';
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
const input=new Input(canvas as any,pad as any),mode:any=new FlightPractice(renderer as any,input,canvas as any,noop,'isles',undefined,'kestrel');
assert.equal(mode.clock.plane.id,'kestrel');
const key=(code:string,down=true)=>send(win,down?'keydown':'keyup',{code});
const btn=(id:string)=>{const b=pad.nodes().find(n=>n.dataset.id===id);assert(b,id);return b};
const finger=(id:string,p:number,down=true)=>send(down?btn(id):win,down?'pointerdown':'pointerup',{pointerId:p,clientX:64+p*4,clientY:470});
const tap=(id:string,p=12)=>{finger(id,p);finger(id,p,false)};
const approach=(touch:boolean)=>{if(touch)mode.root.querySelector('.fp-actions').nodes().find((n:Node)=>n.tagName==='button'&&n.textContent.includes('approach'))!.onclick!();else{key('Digit2');key('Digit2',false)};mode.frame(0);assert.equal(mode.clock.selected,'approach');};
const reset=(which:'runway'|'arcade')=>{mode.clock.reset(which);mode.frame(0)};

const checks:any[]=[];for(const touch of [false,true]){
  winSize(touch?390:1366,touch?844:768);if(touch)send(win,'touchstart');mode.resize();
  for(const fps of [30,60,120])for(const open of [false,true]){
    reset('runway');mode.frame(1/fps);const b=mode.canopySwitch.button;
    assert(!b.hidden&&mode.plane.canopyHinge);
    if(mode.canopySwitch.open!==open){
       if(touch){send(b,'pointerdown',{pointerId:1});send(b,'pointerup',{pointerId:1});b.onclick(new Event('click'));}
       else{key('KeyO');key('KeyO',false);}
    }
    assert.equal(mode.canopySwitch.open,open);
    approach(touch); if(touch)finger('brk',3);else key('KeyZ');
    const af=mode.clock.state.onGround===false;let touchdown=false;
    for(let i=0;i<fps*60;i++){mode.frame(1/fps);touchdown ||=mode.clock.landed;if(mode.clock.stage==='stopped')break;}
    assert(af&&touchdown&&mode.clock.stage==='stopped');for(let i=0;i<fps*4;i++)mode.frame(1/fps);
    if(touch)finger('brk',3,false);else key('KeyZ',false);
    assert.equal(mode.canopySwitch.open,open);assert(Math.abs(mode.plane.canopyHinge.rotation.x-(open?-.85:0))<.00001);
    checks.push({touch,fps,open,hinge:mode.plane.canopyHinge.rotation.x});
  }
}console.log(JSON.stringify({checks,scope:'Actual fictional Kestrel local approach to full stop; desktop keyboard and simulated touch; measured Three.js canopy hinge, no shooter or real flight validation.'}));
