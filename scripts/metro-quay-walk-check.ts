/** New station through the existing port button, with actual geometry and input handlers.
 * Only DOM plumbing and the GPU submission boundary are substituted. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import * as T from 'three';
import {SkySystem} from '../src/client/render/sky';
import {MetroPortExplore,metroPortUrl,METRO_PORT_HASH} from '../src/client/metroPortExplore';
import {MetroQuayWalk} from '../src/client/metroQuayWalk';
import {stops} from '../src/client/render/metroQuayWalk';

import {settings,PRESETS} from '../src/client/settings';
import {setLang} from '../src/client/i18n';
const require=createRequire(import.meta.url);let createCanvas:any;try{createCanvas=require('@napi-rs/canvas').createCanvas;}catch{createCanvas=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas').createCanvas;}
const noop=()=>{};
class El extends EventTarget{
 parentElement?:El;children:El[]=[];id='';className='';textContent='';hidden=false;disabled=false;
 style={setProperty:noop};classList={add:noop,remove:noop};dataset:Record<string,string>={};labels:Record<string,string>={};
 focused=false;onclick?:()=>void;oninput?:()=>void;
 constructor(readonly tag=''){super();}
 setAttribute(k:string,v:string){this.labels[k]=v;}
 append(...children:El[]){for(const c of children){c.parentElement=this;this.children.push(c);}}
 remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);}
 focus(){this.focused=true;}
 setPointerCapture(){}
 click(){assert(!this.disabled);this.onclick?.();}
 flat():El[]{return [this,...this.children.flatMap(c=>c.flat())];}
 find(name:string){const a=this.flat().find(v=>v.id===name||v.className===name);assert(a,name);return a;}
}
const win=new EventTarget();
const doc=Object.assign(new EventTarget(),{hidden:false,documentElement:{dataset:{}},body:new El('body'),
 createElement:(k:string)=>k==='canvas'?createCanvas(1,1):new El(k),createElementNS:(_ns:string,k:string)=>new El(k)});
Object.assign(globalThis,{window:win,document:doc});
SkySystem.prototype.buildEnvMap=function(){/* Only skip actual GPU texture submission. */};
const emit=(a:EventTarget,type:string,p={})=>a.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),p));
let lastScene:T.Scene|undefined,lastCamera:T.PerspectiveCamera|undefined,frames=0;
const renderer={shadowMap:{enabled:true},setRenderTarget:noop,setScissorTest:noop,setViewport:noop,
 render(scene:T.Scene,camera:T.PerspectiveCamera){lastScene=scene;lastCamera=camera;frames++;}} as unknown as T.WebGLRenderer;
assert(metroPortUrl(METRO_PORT_HASH,''));assert(!metroPortUrl(METRO_PORT_HASH,'?room=VA12C'));
assert(readFileSync('src/client/ui.ts','utf8').includes("this.on('#b-metro-port','click',()=>this.host.startMetroPort())"));
const store=new Map<string,string>();Object.assign(globalThis,{sessionStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v)}});
for(const [width,height,touch,hz,lang] of [[1366,768,false,120,'zh-CN'],[390,844,true,30,'en'],[844,390,true,60,'ja']] as const){
 store.clear();Object.assign(globalThis,{innerWidth:width,innerHeight:height});settings.gfx={...PRESETS.low,preset:'low'};setLang(lang,false);
 const root=new El('app'),canvas=new El('canvas');root.append(canvas);let exits=0;
 const fresh=()=>new MetroPortExplore(renderer,canvas as any,()=>exits++);
 const mode=fresh(),before=JSON.stringify(mode.world.buildings);
 const entry=root.find('metro-port-walkway-entry');assert(entry.textContent);entry.click();
 const branch:MetroQuayWalk=(mode as any).walkway;assert(branch.active);
 const pane=root.find('metro-quay-walk'),pads=pane.flat().filter(x=>x.className==='port-visit-move'),use=pane.find('port-visit-use'),back=pane.find('port-visit-back'),again=pane.find('port-visit-again');
 const codes=['ArrowUp','ArrowLeft','ArrowRight','ArrowDown'],render=(n:number)=>{for(let i=0;i<n;i++)mode.frame(1/hz);};
 const direction=(i:number,on:boolean,cancel=false)=>{
  if(touch)emit(on?pads[i]:win,on?'pointerdown':cancel?'pointercancel':'pointerup',{button:0,pointerId:1+i});
  else emit(win,on?'keydown':'keyup',{code:codes[i]});
 };
 const check=()=>touch?use.click():emit(win,'keydown',{code:'KeyE',repeat:false});
 const goto=(key:'x'|'z',v:number)=>{const old=branch[key];if(Math.abs(old-v)<.12)return;const inc=old<v;
  const i=key==='x'?(inc?2:1):(inc?3:0);direction(i,true);
  for(let j=0;j<hz*10&&(inc?branch[key]<v:branch[key]>v);j++)render(1);
  direction(i,false);render(1);assert(Math.abs(branch[key]-v)<.155,'reachable '+key+v+' '+branch[key]);
 };
 const pier=mode.world.piers[0],group=branch.art.group;assert(group.visible&&lastScene!.getObjectByName('85 boardwalk courses, brass chime, shell relief'));
 assert(group.position.y>pier.y&&group.position.y-pier.y<.12);
 for(let z=-16;z<=16;z++)for(let x=-2;x<=2;x++){const px=x+group.position.x,pz=z+group.position.z;
  assert(Math.abs(px-pier.x)<pier.w/2-1.4&&Math.abs(pz-pier.z)<pier.d/2-1.4);assert(!mode.world.pointInBuilding(px,group.position.y+1,pz));}
 assert.equal(pane.dataset.progress,'0');assert(use.disabled);assert(again.hidden);
 direction(1,true);render(hz*2);direction(1,false);assert.equal(branch.x,-2.03);
 direction(0,true);render(2);if(touch)direction(0,false,true);else emit(win,'blur');
 const stopped=branch.z;render(6);assert.equal(branch.z,stopped);
 const order=touch&&hz===60?[1,0]:[0,1];
 for(const [n,i] of order.entries()){
  const p=stops[i];goto('x',p.x);goto('z',p.z);assert(!use.disabled);check();
  assert.equal(branch.bits&(1<<i),1<<i);assert(!branch.art.rings[i].visible);assert.equal(pane.dataset.progress,String(n+1));
  if(n===0){
   back.click();assert(!branch.active&&!group.visible&&!root.find('metro-port-explore').hidden);entry.click();assert(branch.active&&group.visible);assert.equal(pane.dataset.progress,'1');
   const seen=branch.art.person.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.85,0)).project(lastCamera!);
   assert(Math.abs(seen.x)<.9&&Math.abs(seen.y)<.8);
  }
 }
 assert.equal(branch.bits,3);assert(use.hidden&&!again.hidden);assert.equal(store.size,1);
 if(touch)back.click();else emit(win,'keydown',{code:'Escape'});assert(!branch.active&&entry.focused);
 assert.equal(JSON.stringify(mode.world.buildings),before);
 root.find('metro-port-station-entry').click();assert((mode as any).station.active);root.find('metro-port-station').find('port-visit-back').click();assert(!(mode as any).station.active&&!branch.active);
 mode.dispose();assert.equal(root.children.length,1);
 const reentered=fresh();root.find('metro-port-walkway-entry').click();const branch2=(reentered as any).walkway as MetroQuayWalk;
 assert.equal(branch2.bits,3,'tab journal survives closing the port');root.find('port-visit-again').click();assert.equal(branch2.bits,0);assert.equal(branch2.z,14.4);
 reentered.dispose();assert.equal(root.children.length,1);assert.equal(exits,0);assert(renderer.shadowMap.enabled);
 console.log(lang,width,height,hz,touch?'touch':'keyboard','both records, end fences, reopen, replay and station continuity pass');
}
console.log({frames,realRendering:false,world:'actual Metro world / visitor overlay / real game input and save handlers',modes:'direct offline port task + return'});
