/** New station through the existing port button, with actual geometry and input handlers.
 * Only DOM plumbing and the GPU submission boundary are substituted. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire,register} from 'node:module';
import * as T from 'three';
import {SkySystem} from '../src/client/render/sky';
import {MetroPortExplore,metroPortUrl,METRO_PORT_HASH} from '../src/client/metroPortExplore';
import {stationAnchor,stationStops,stationStart,MetroPortStationWalk,parseStationPass,stationPassKey,storedStationPass} from '../src/client/metroPortStationState';
import {Surf} from '../src/shared/world';
import {settings,PRESETS} from '../src/client/settings';
import {setLang} from '../src/client/i18n';
const req=createRequire(import.meta.url);
const {createCanvas}=(()=>{try{return req('@napi-rs/canvas')}catch{return req('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas')}})();
const noop=()=>{};
const storage=new Map<string,string>(),storeApi={getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v),removeItem:(k:string)=>storage.delete(k)};
Object.assign(globalThis,{sessionStorage:storeApi});
const opts=process.env.STATION_LANE;
const probe=new MetroPortStationWalk(),blank={v:1,x:0,z:12.1,heading:Math.PI,stamps:0,boardPage:0,finished:false};
for(const bad of ['garbage',null,JSON.stringify({...blank,v:42}),JSON.stringify({...blank,x:Infinity}),
 JSON.stringify({...blank,x:2,z:-40}),JSON.stringify({...blank,x:5.5,z:-4.9}),JSON.stringify({...blank,heading:40}),
 JSON.stringify({...blank,stamps:4}),JSON.stringify({...blank,boardPage:-1}),JSON.stringify({...blank,finished:true}),
 ' '.repeat(513)])assert.equal(parseStationPass(bad,probe),null);
assert(parseStationPass(JSON.stringify(blank),probe));
Object.assign(globalThis,{sessionStorage:{getItem(){throw Error('disabled');}}});assert.equal(storedStationPass(probe),null);
Object.assign(globalThis,{sessionStorage:storeApi});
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
 click(){assert(!this.disabled);this.dispatchEvent(new Event('click'));this.onclick?.();}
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
// Dispatch the real Offline Missions menu card handler, not a copied button.
register('data:text/javascript,'+encodeURIComponent(`export function resolve(s,c,next){if(['.css','.webp','.jpg','.png','.svg'].some(ext=>s.endsWith(ext))||s.endsWith('?url'))return {url:'data:text/javascript,export default ""',shortCircuit:true};return next(s,c)}`));
const {UI}=await import('../src/client/ui');
let exits=0;
for(const [width,height,touch,hz,lang] of [[1280,800,false,60,'zh-CN'],[390,844,true,30,'en'],[844,390,true,120,'ja']] as const){
 if(opts&&opts!==lang)continue;
 storage.set(stationPassKey,'legacy/corrupt');storage.set('sh:unrelated','KEEP');
 Object.assign(globalThis,{innerWidth:width,innerHeight:height});settings.gfx={...PRESETS.medium,preset:'medium'};
 setLang(lang,false);
 const root=new El('app'),canvas=new El('canvas');root.append(canvas);
 let loaded:MetroPortExplore|undefined;
 const menuNodes=new Map<string,El>(),menu=Object.assign(Object.create(UI.prototype),{
  set:(html:string)=>{for(const [,id] of html.matchAll(/<button id="([^"]+)"/g)){const b=new El('button');b.id=id;menuNodes.set('#'+id,b);}},
  '$':(q:string)=>menuNodes.get(q),'$$':(q:string)=>menuNodes.has(q)?[menuNodes.get(q)]:[],
  host:{startMetroPort(){loaded=new MetroPortExplore(renderer,canvas as unknown as HTMLCanvasElement,()=>exits++);}}
 });menu.offlineMissions();menuNodes.get('#b-metro-port')!.click();assert(loaded);const mode:MetroPortExplore=loaded;
 const dataBefore=JSON.stringify(mode.world.buildings);
 for(let x=-11.5;x<=11.5;x++)for(let z=-8.6;z<=13.3;z++){
  const px=x+stationAnchor.x,pz=z+stationAnchor.z,y=mode.world.heightAt(px,pz);
  assert(y>3.6);
  assert.notEqual(mode.world.surfAt(px,pz),Surf.Road);
  assert(!mode.world.pointInBuilding(px,y+1.4,pz));
 }
 for(let x=-5;x<=5;x+=.5)for(let z=-17.7;z<=-7.5;z+=.5){
  const px=x+stationAnchor.x,pz=z+stationAnchor.z,y=mode.world.heightAt(px,pz);
  assert(y>3.6&&!mode.world.pointInBuilding(px,y+1.4,pz)&&mode.world.surfAt(px,pz)!==Surf.Road);
 }
 const entry=root.find('metro-port-station-entry');entry.click();
 const branch=(mode as any).station;
 const sill=stationStops[1],east=10;
 const start=new T.Vector3(stationAnchor.x+sill.x,branch.art.group.position.y+1.52,stationAnchor.z+sill.z);
 const crane=new T.Vector3(mode.site.x,mode.site.y+4.5,mode.site.z);
 const at=(stationAnchor.x+east-start.x)/(crane.x-start.x),glass=start.clone().lerp(crane,at);
 assert(at>0&&at<1&&Math.abs(glass.z-stationAnchor.z)<7.2);
 assert(glass.y>branch.art.group.position.y+.72&&glass.y<branch.art.group.position.y+2.56,'check that the old crane is actually visible through the window');
 for(let i=1;i<16;i++){
  const p=glass.clone().lerp(crane,i/24);if(Math.abs(p.x-mode.site.x)>mode.site.w/2+.3)
   assert(!mode.world.pointInBuilding(p.x,p.y,p.z),'clear sightline to the demo crane');
 }
 assert(branch.active);assert(root.find('metro-port-explore').hidden);
 const a=root.find('metro-port-station'),st=branch.walk;
 assert(lastScene!.getObjectByName('Furnished station and accessible floor'));
 assert(!branch.art.upper.visible&&branch.art.badge.visible);assert(st.action()===null);
 const use=a.find('port-visit-use'),back=a.find('port-visit-back'),retry=a.find('port-visit-again'),
  pads=a.flat().filter(e=>e.className==='port-visit-move');
 assert.equal(pads.length,4);
 const codes=['ArrowUp','ArrowLeft','ArrowRight','ArrowDown'];
 const input=(dir:number,on:boolean,type='pointerup')=>{
  if(touch)emit(on?pads[dir]:win,on?'pointerdown':type,{button:0,pointerId:dir+1});
  else emit(win,on?'keydown':'keyup',{code:codes[dir]});
 };
 function render(n=1){for(let i=0;i<n;i++)mode.frame(1/hz);}
 function to(x:number,z:number){
  for(const [k,v,neg,pos] of [['x',x,1,2],['z',z,0,3]] as const){
   if(Math.abs(st.position[k]-v)<.085)continue;
   const dir=st.position[k]>v?neg:pos,start=st.position[k];input(dir,true);
   for(let i=0;i<hz*8&&(st.position[k]-v)*(start-v)>.002;i++)render();
   input(dir,false);render();
   assert(Math.abs(st.position[k]-v)<.19,[width,height,k,v,st.position[k]].join(' '));
  }
 }
 const checkIn=()=>touch?use.click():emit(win,'keydown',{code:'KeyE',repeat:false});
 // Outside, no desk or card can be activated. The front wall rejects entry
 // from the side; return to the open double door to cross the threshold.
 if(!touch)checkIn();
 assert.equal(st.stamps,0);
 to(4.7,10.05);input(0,true);render(hz*2);input(0,false);
 assert(st.position.z>7.89,'solid front wall');
 to(0,8.6);
 assert(a.dataset.progress==='0');
 to(0,5.72);assert(st.position.z<7,'open main doorway');
 input(0,true);render(2);
 if(touch)input(0,false,'pointercancel');else emit(win,'blur');
 const z=st.position.z;render(6);assert.equal(st.position.z,z,'release does not leave a held direction');
 // Enter the new room on foot from the same old outdoor start. Standing
 // behind a closed bay or in a bench cannot skip the open doorway.
 to(0,-5.4);to(3.6,-5.4);input(0,true);render(hz);input(0,false);assert(st.position.z>-7.14);
 to(0,-5.4);to(0,-12.1);assert.equal(st.action(),null);
 input(2,true);render(hz);input(2,false);assert(st.position.x<2.86&&st.position.x>2.6,'bench collision');
 to(0,-12.1);to(0,-15.62);assert.equal(st.action(),'board');
 let draws=0;branch.art.group.traverseVisible((m:T.Object3D)=>{if(m instanceof T.Mesh)draws++;});assert(draws<=8,'station geometry draw upper bound');
 for(const page of [1,2,0]){checkIn();assert.equal(st.boardPage,page);assert.equal(st.stamps,0);
  const visible:number[]=[];branch.art.group.traverseVisible((m:T.Object3D)=>{if(m.name.startsWith('Ferry numeral '))visible.push(Number(m.name.slice(-1)))});
  assert.deepEqual(visible,[page]);assert(a.find('port-visit-score').textContent.includes(['03','07','12'][page]));
 }
 // Leave as if the visitor changed their mind, then resume the exact same
 // fictional location and selected boat. No held movement leaks across exit.
 checkIn();const boardPos={...st.position},beforePage=st.boardPage;
 input(0,true);back.click();render();assert(!branch.active);
 assert(entry.textContent.includes('0/2'));entry.click();render(3);
 assert.deepEqual(st.position,boardPos);assert.equal(st.boardPage,beforePage);
 assert(!retry.hidden);retry.click();assert(!a.find('port-visit-keep').hidden);
 input(3,true);render(3);input(3,false);assert.deepEqual(st.position,boardPos);
 a.find('port-visit-keep').click();assert(a.find('port-visit-keep').hidden);
 assert.equal(st.boardPage,beforePage);assert.equal(storage.get('sh:unrelated'),'KEEP');
 // Recreate the full application route on another mount from the stored card.
 emit(win,'pagehide');assert.equal(JSON.parse(storage.get(stationPassKey)!).boardPage,beforePage);
 const againHost=new El('home'),againRoot=new El('app');againRoot.append(againHost);
 const {MetroPortStation}=await import('../src/client/metroPortStation');
 const reopened=new MetroPortStation(againHost as unknown as HTMLElement,0,()=>{});reopened.enter();
 assert.deepEqual(reopened.walk.position,boardPos);assert.equal(reopened.walk.boardPage,beforePage);
 reopened.leave();reopened.dispose();assert.equal(storage.get('sh:unrelated'),'KEEP');
 const projected=branch.art.badge.getWorldPosition(new T.Vector3()).project(lastCamera!);
 assert(Math.abs(projected.x)<.83&&Math.abs(projected.y)<.88,'avatar in frame in annex');
 assert.equal(a.flat().find(c=>c.tag==='svg')!.labels.viewBox,'-12 -18.5 24 32.5');
 to(0,-6.2);to(0,2.1);
 console.log('Ferry room:',width,height,hz,'Hz: walk in / wall + bench collisions / 3 board faces / walk out; visible meshes',draws);
 // Traverse the centre aisle. In one case visit viewpoints in reverse order.
 const atlas=()=>{to(0,2.1);to(stationStops[0].x,2.1);to(stationStops[0].x,stationStops[0].z);assert.equal(st.action(),'atlas');checkIn();};
 const window=()=>{to(0,2.1);to(stationStops[1].x,2.1);to(stationStops[1].x,stationStops[1].z);assert.equal(st.action(),'window');checkIn();};
 if(hz===120){window();to(stationStops[1].x,2.1);atlas();}
 else{atlas();back.click();assert(entry.textContent.includes('1/2'));entry.click();assert.equal(st.stamps,1);to(stationStops[0].x,2.1);window();}
 assert.equal(a.dataset.progress,'2');assert(!st.finished);assert(branch.art.markers[2].visible);
 to(st.position.x,2.1);to(0,2.1);to(stationStops[2].x,stationStops[2].z);
 assert.equal(st.action(),'exit');checkIn();assert(st.finished&&a.dataset.complete==='true');assert(!retry.hidden);
 const prior={...st.position};input(3,true);render(12);input(3,false);assert.deepEqual(st.position,prior);
 back.click();assert(entry.textContent.includes('2/2'));entry.click();assert(st.finished&&st.stamps===3);
 retry.click();assert.equal(storage.has(stationPassKey),false);assert.equal(storage.get('sh:unrelated'),'KEEP');
 assert(!st.finished&&st.stamps===0);assert.deepEqual(st.position,stationStart);
 // Interrupt a second visit and explicitly confirm a partial reset.
 to(0,5.8);to(0,2.1);atlas();assert(st.stamps===1&&!st.finished);
 retry.click();assert(!a.find('port-visit-keep').hidden);assert(st.stamps===1);
 emit(win,'keydown',{code:'Escape'});assert(branch.active&&st.stamps===1);
 retry.click();retry.click();assert.equal(storage.has(stationPassKey),false);assert.equal(st.boardPage,0);
 assert.deepEqual(st.position,stationStart);assert.equal(storage.get('sh:unrelated'),'KEEP');
 render();const avatar=branch.art.badge.getWorldPosition(new T.Vector3());lastCamera!.updateMatrixWorld();
 const screen=avatar.project(lastCamera!);assert(Math.abs(screen.x)<.82&&screen.y>-.86&&screen.y<.86);
 if(touch)back.click();else emit(win,'keydown',{code:'Escape'});
 assert(!branch.active&&!root.find('metro-port-explore').hidden&&entry.focused);
 assert(branch.art.upper.visible&&!branch.art.badge.visible);
 assert.equal(JSON.stringify(mode.world.buildings),dataBefore);
 mode.dispose();assert.equal(root.children.length,1);assert(renderer.shadowMap.enabled);
 console.log(lang,width,height,touch?'touch':'keyboard','entry / wall collision / doorway / two stations / signoff / retry / return passed');
}
assert.equal(exits,0);
console.log({frames,offline:true,overlapChecks:'existing roads/buildings checked',device:false});
