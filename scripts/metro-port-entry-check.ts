// Follows the actual port entry module with production world, meshes, sky,
// terrain and sea. Uses a DOM and GPU submit double; no graphics-rate claim.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import * as T from 'three';
import {SkySystem} from '../src/client/render/sky';
import {Environment3D} from '../src/client/render/env';
import {metroPortUrl,METRO_PORT_HASH,MetroPortExplore,metroPortWorld} from '../src/client/metroPortExplore';
import {settings,PRESETS,type Graphics} from '../src/client/settings';
import {setLang} from '../src/client/i18n';
import type {MetroDockCrane} from '../src/client/render/metroDockCrane';
const require=createRequire(import.meta.url);
let canvas:(w:number,h:number)=>HTMLCanvasElement;
try{canvas=require('@napi-rs/canvas').createCanvas;}catch{canvas=require('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas').createCanvas;}
class El{
 parentElement?:El; children:El[]=[]; className='';classList={add(){},remove(){}};
 id='';textContent='';disabled=false;dataset:Record<string,string>={};type='';value='';min='';max='';lang='';onclick?:()=>void;oninput?:()=>void; focused=false;
 labels:Record<string,string>={}; handlers:Record<string,(evt:any)=>void>={};
 append(...children:El[]){for(const c of children){c.parentElement=this;this.children.push(c);}}
 setAttribute(k:string,v:string){this.labels[k]=v;}
 addEventListener(k:string,fn:(evt:any)=>void){this.handlers[k]=fn;}
 focus(){this.focused=true;}
 remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(v=>v!==this);}
}
Object.assign(globalThis,{innerWidth:1280,innerHeight:800,document:{createElement:(k:string)=>k==='canvas'?canvas(1,1):new El(),hidden:false,documentElement:{dataset:{}},body:new El()}});
setLang('zh-CN',false);
SkySystem.prototype.buildEnvMap=function(){/* Skip only GPU texture prefilter. */};
let draws=0,scene:T.Scene|null=null;
const renderer={shadowMap:{enabled:true},setRenderTarget(){},setScissorTest(){},setViewport(){},render(a:T.Scene){scene=a;draws++;}} as unknown as T.WebGLRenderer;
const root=new El(),view=new El();root.append(view);
assert(metroPortUrl(METRO_PORT_HASH,''));assert(!metroPortUrl(METRO_PORT_HASH,'?room=ABCD3'));assert(!metroPortUrl('#flight-practice',''));
assert(readFileSync('src/client/main.ts','utf8').includes("if(metroPortId)(window as any).app.startMetroPort()"));
assert(readFileSync('src/client/ui.ts','utf8').includes("this.on('#b-metro-port','click',()=>this.host.startMetroPort())"));
settings.gfx={...PRESETS.medium,preset:'medium'} as Graphics;
let exit=0;
const mode=new MetroPortExplore(renderer,view as unknown as HTMLCanvasElement,()=>exit++);
assert.equal(mode.world.def.id,'metro');assert.equal(mode.world.buildings.length,694);
const internal=mode as unknown as {env:Environment3D;status:El;power:El;root:El;time:number;cam:T.Camera};
const originalWorld=JSON.stringify(mode.world.buildings);
const station=internal.env.dockCrane as MetroDockCrane;
assert.equal(mode.world.buildings.indexOf(station.site),586);
assert.equal(station.site,mode.site);assert.equal(mode.world.buildings.filter(b=>b.type==='crane').length,4);
assert(station.movingView&&station.group.visible);assert(!internal.power.disabled);
const shell=(scene as T.Scene|null)!.getObjectByName('Metro · original static hanging gear')!;
assert(!shell.visible);
const close=internal.root.children[1].children.find(x=>x.dataset.metroView==='quay')!,cross=internal.root.children[1].children.find(x=>x.dataset.metroView==='crossing')!,wide=internal.root.children[1].children.find(x=>x.dataset.metroView==='wide')!;
for(const [a,b] of [[390,844],[844,390],[1366,768]]){
 Object.assign(globalThis,{innerWidth:a,innerHeight:b});mode.resize();mode.frame(.016);
 const p=station.site,pt=new T.Vector3(p.x,p.y+p.h*.55,p.z).project(internal.cam);
 assert(Math.abs(pt.x)<.8&&Math.abs(pt.y)<.8,'crane in view');
}
const held=station.time;internal.power.onclick!();for(let i=0;i<60;i++)mode.frame(1/60);
assert.equal(station.time,held);assert(!station.powered);assert(internal.status.textContent.includes('断电'));
wide.onclick!();mode.frame(1/60);assert(!station.movingView&&shell.visible&&internal.power.disabled);
assert.equal(station.time,held);
cross.onclick!();mode.frame(1/60);assert(station.movingView);assert(!station.powered);assert.equal(station.time,held);
internal.power.onclick!();mode.frame(1/60);assert(station.powered);assert(station.time>held);
close.onclick!();for(let i=0;i<1800;i++)mode.frame(1/60);
assert.equal(JSON.stringify(mode.world.buildings),originalWorld);
internal.root.handlers.keydown({key:'Escape',stopPropagation(){},preventDefault(){}});assert.equal(exit,1);
mode.dispose();mode.dispose();assert.equal(root.children.length,1);assert(renderer.shadowMap.enabled);
settings.gfx={...PRESETS.low,preset:'low'};
const low=new MetroPortExplore(renderer,view as unknown as HTMLCanvasElement,()=>{});
const lowInternal=low as unknown as typeof internal;
assert.equal(lowInternal.env.dockCrane,undefined);assert(lowInternal.power.disabled);
assert(lowInternal.status.textContent.includes('低画质'));
low.dispose();assert.equal(root.children.length,1);
const baseline=metroPortWorld(), baselineValues=JSON.stringify(baseline.buildings);
const net=new Environment3D(baseline,settings.gfx,false);assert.equal(net.dockCrane,undefined);assert.equal(JSON.stringify(baseline.buildings),baselineValues);net.dispose();
const rep={entry:METRO_PORT_HASH,drawFrames:draws,viewportSizes:[390,844,844,390,1366,768],scene:'actual Three.js map and rig, renderer submission double',world:'unchanged metro V132',check:'near/far+power+restore+same mode+low/offline+no room URL+exit',noBrowser:true};
writeFileSync('metro-port-entry-check.json',JSON.stringify(rep,null,2));console.log(rep);
