/** New station through the existing port button, with actual geometry and input handlers.
 * Only DOM plumbing and the GPU submission boundary are substituted. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import * as T from 'three';
import {SkySystem} from '../src/client/render/sky';
import {MetroPortExplore,metroPortUrl,METRO_PORT_HASH} from '../src/client/metroPortExplore';
import {MetroQuayWalk} from '../src/client/metroQuayWalk';
import {onQuay,printFixtures} from '../src/client/metroSunprint';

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

 const toggle=pane.find('quay-atlas-toggle'),atlas=pane.find('metro-quay-atlas'),svg=atlas.flat().find(o=>o.tag==='svg')!;
 assert(atlas.hidden&&toggle.labels['aria-expanded']==='false'&&toggle.labels['aria-controls']===atlas.id);
 const circles=svg.children.filter(o=>o.tag==='circle'),who=circles.at(-1)!,gold=circles.at(-2)!;
 const here=atlas.children.find(o=>o.tag==='figcaption')!,zones=lang==='zh-CN'?['木栈道','小桥','蓝晒工坊']:lang==='ja'?['木道','小橋','青写真工房']:['Boardwalk','Footbridge','Sunprint Yard'];
 const mx=(x:number)=>41+4*x,my=(z:number)=>8+3.4*(z+32.5);
 const located=()=>{assert(Math.abs(+who.labels.cx-mx(branch.x))<.06&&Math.abs(+who.labels.cy-my(branch.z))<.06);};
 const next=pane.find('port-visit-print');
 assert(!who.labels.cx);toggle.click();assert(!atlas.hidden&&toggle.labels['aria-expanded']==='true');located();assert(here.textContent.includes(zones[0]));
 // Deliberately walk behind the first exhibit; the map still shows it and tracks us without auto-logging.
 const firstY=+who.labels.cy;goto('z',1);located();assert(+who.labels.cy<firstY&&+circles[0].labels.cy>+who.labels.cy&&branch.bits===0);
 toggle.click();assert(atlas.hidden);const frozen=who.labels.cy;goto('z',-4);assert.equal(who.labels.cy,frozen);
 toggle.click();located();

 const press=()=>touch?next.click():emit(win,'keydown',{code:'KeyE',repeat:false});
 const checkpoint=(id:number)=>{assert.equal(branch.printStage,id);assert.equal(pane.dataset.sunprint,String(id));
  assert.equal(gold.labels.visibility,id===4?'hidden':'visible');if(id<4){const aim=id===3?{x:0,z:-14.8}:printFixtures[id].front;
   assert(Math.abs(+gold.labels.cx-mx(aim.x))<.001&&Math.abs(+gold.labels.cy-my(aim.z))<.001);} };
 const ratios:number[]=[];const view=()=>{const screen=branch.art.person.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,.95,0)).project(lastCamera!);
 ratios.push(Math.max(Math.abs(screen.x),Math.abs(screen.y)));assert(Math.max(Math.abs(screen.x),Math.abs(screen.y))<.85);};
 checkpoint(0);assert(next.hidden);assert(!branch.studio.sheet.visible);
 // No floor is traversable off the pier or in a counter.
 for(let z=-33;z<=17;z+=.2)for(let x=-3;x<=10;x+=.2)if(onQuay(x,z)){
  assert(Math.abs(group.position.x+x-pier.x)<pier.w/2-.5&&Math.abs(group.position.z+z-pier.z)<pier.d/2-.5);
  assert(!mode.world.pointInBuilding(x+group.position.x,group.position.y+.95,z+group.position.z));
 }
 goto('x',1.8);goto('z',-15.8);direction(0,true);render(hz);direction(0,false);assert(branch.z>=-16.22&&branch.z<=-16.10,'bridge rail prevents cutting across');
 goto('x',0);goto('z',-18.4);located();assert(here.textContent.includes(zones[1]));goto('z',-23);located();assert(here.textContent.includes(zones[2]));assert(!next.hidden&&next.disabled);view();
 for(let i=0;i<3;i++){
  const f=printFixtures[i];if(i===1){goto('z',-24.0);goto('x',f.front.x);}else if(i===2){goto('z',-29.96);goto('x',f.front.x);}else goto('x',f.front.x);
  goto('z',f.front.z);view();assert(!next.disabled&&!next.hidden);press();checkpoint(i+1);assert(next.disabled);
  if(i===0){direction(0,true);render(hz);direction(0,false);assert(branch.z>f.z+f.d/2+.27,'paper table collision');
   back.click();assert(!branch.active);entry.click();assert(branch.active);checkpoint(1);located();}
 }
 assert(branch.studio.sheet.visible);goto('z',-29.86);goto('x',-2.19);goto('z',-23.28);goto('x',0);goto('z',-14.85);view();press();checkpoint(4);assert(branch.studio.sheet.visible);
 const total=group.children.find(x=>x.name.startsWith('Sunprint Yard'));assert(total);let meshes=0,tris=0;total.traverse((m:any)=>{if(!m.isMesh)return;meshes++;tris+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;});assert(meshes===4&&tris<4500);
 assert.equal(pane.dataset.progress,'0','studio does not complete either boardwalk exhibit');
 if(touch)back.click();else emit(win,'keydown',{code:'Escape'});assert(entry.focused&&!branch.active);
 mode.dispose();const reentered=fresh();root.find('metro-port-walkway-entry').click();const b2=(reentered as any).walkway as MetroQuayWalk;
 assert.equal(b2.printStage,4);b2.leave();reentered.dispose();
 // Replay via a fresh route and physical walk to the collection spot; use the same actual UI.
 const againMode=fresh();root.find('metro-port-walkway-entry').click();const b3=(againMode as any).walkway as MetroQuayWalk;
 const pane3=root.find('metro-quay-walk'),pp=pane3.flat().filter(x=>x.className==='port-visit-move'),button3=pane3.find('port-visit-print');
 if(touch)emit(pp[0],'pointerdown',{button:0,pointerId:11});else emit(win,'keydown',{code:'ArrowUp'});
 for(let i=0;i<hz*9&&b3.z> -14.8;i++)againMode.frame(1/hz);
 if(touch)emit(win,'pointerup',{pointerId:11});else emit(win,'keyup',{code:'ArrowUp'});
 assert(root.find('metro-quay-atlas').hidden,'a newly entered game starts with an unobstructed view');assert(!button3.disabled&&!button3.hidden);button3.click();assert.equal(b3.printStage,0);assert(!b3.studio.sheet.visible);
 root.find('metro-quay-walk').find('port-visit-back').click();root.find('metro-port-station-entry').click();assert((againMode as any).station.active);
 againMode.dispose();assert.equal(root.children.length,1);assert.equal(exits,0);
 console.log(JSON.stringify({lang,width,height,hz,touch,completed:true,replay:true,atlas:'live position / hidden sleep / bridge / all print stops / no forced movement',meshes,tris,maxScreenOffset:Math.max(...ratios),frames}));
}
