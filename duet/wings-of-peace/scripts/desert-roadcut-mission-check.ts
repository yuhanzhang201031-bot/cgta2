// Actual Desert mission, meshed world and keyboard/pointer handlers, with software renderer submissions.
import a from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import * as T from 'three';
import {SkySystem} from '../src/client/render/sky';
import {settings,PRESETS} from '../src/client/settings';
import {setLang} from '../src/client/i18n';
import {RoadcutState,ROADCUT_HASH,roadcutUrl,roadcutWords,eastPoint} from '../src/client/desertRoadcutState';
import {parkingWords,parkTolerance,parkBays} from '../src/client/roadcutParking';
import {DesertRoadcut} from '../src/client/desertRoadcut';
const req=createRequire(import.meta.url);
let canvas:any;try{canvas=req('@napi-rs/canvas').createCanvas;}catch{canvas=req('/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/@napi-rs/canvas').createCanvas;}
class El{
 parentElement?:El;children:El[]=[];className='';classList={add(){},remove(){}};
 id='';textContent='';disabled=false;dataset:Record<string,string>={};type='';labels:Record<string,string>={};
 onclick?:()=>void;onpointerdown?:(x:any)=>void;onpointerup?:(x:any)=>void;onpointercancel?:(x:any)=>void;
 listeners:Record<string,Set<Function>>={};
 append(...els:El[]){for(const e of els){e.parentElement=this;this.children.push(e);}}
 setAttribute(k:string,v:string){this.labels[k]=v;}
 addEventListener(k:string,f:Function){(this.listeners[k]??=new Set()).add(f);}
 removeEventListener(k:string,f:Function){this.listeners[k]?.delete(f);}
 fire(k:string,e:object={}){for(const f of this.listeners[k]??[])f(e);}
 focus(){} remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(e=>e!==this);}
}
const win=new El(),doc=Object.assign(new El(),{createElement:(t:string)=>t==='canvas'?canvas(1,1):new El(),documentElement:{dataset:{}},hidden:false,body:new El()});
Object.assign(globalThis,{innerWidth:1280,innerHeight:720,window:win,document:doc});
SkySystem.prototype.buildEnvMap=function(){};
const render={shadowMap:{enabled:true},setRenderTarget(){},setScissorTest(){},setViewport(){},render(){}} as unknown as T.WebGLRenderer;
const root=new El(),view=new El();root.append(view);
const main=readFileSync('src/client/main.ts','utf8'),ui=readFileSync('src/client/ui.ts','utf8');
a(main.includes('if(roadcutId)(window as any).app.startDesertRoadcut()'));a(ui.includes("this.on('#b-desert-roadcut','click',()=>this.host.startDesertRoadcut())"));
a(roadcutUrl(ROADCUT_HASH,''));a(!roadcutUrl(ROADCUT_HASH,'?room=ABCDE'));
for(const lang of ['en','ja','zh-CN'] as const){setLang(lang,false);a(roadcutWords().title);a(roadcutWords().endNote);}
const held=(k:string,on:boolean)=>win.fire(on?'keydown':'keyup',{key:k,preventDefault(){},repeat:false});
for(const [width,height,hz] of [[390,844,30],[844,390,60],[1366,768,120]]){
 Object.assign(globalThis,{innerWidth:width,innerHeight:height});settings.gfx={...PRESETS.low,preset:'low'};
 let exits=0;const v=new DesertRoadcut(render,view as any,()=>exits++),x=v as any,s=v.state;
 const b=(id:string)=>(x.root.children[1].children as El[]).find(e=>e.dataset.roadcut===id)!;
 a.equal(v.world.def.id,'desert');a(v.world.bridges.some(e=>e.x2===-905&&e.z2===-1102||e.x1===-905&&e.z1===-1102));
 a(x.scene.getObjectByName('East Canyon • fractured bedding')?.visible);
 a(x.model.root.getObjectByName('Slate | civilian cab rolled rain cover')?.visible);
 a(!x.model.turret?.parent);a(!s.record());a(b('record').disabled);
 const touch=width<1000,event={pointerId:1,button:0,preventDefault(){}};
 const step=(secs:number)=>{for(let n=0;n<Math.ceil(secs*hz);n++)v.frame(1/hz);};
 const hold=(dir:string,flag:boolean)=>touch?(flag?b(dir).onpointerdown!(event):b(dir).onpointerup!(event)):held(dir==='forward'?'w':'s',flag);
 // The public geology mission now permits an actual input-driven crossing.
 // Driving back to the original start also checks the transition out of
 // bridge support. The parking trial deliberately keeps its earlier limits.
 hold('reverse',true);step(6);hold('reverse',false);step(.2);a.equal(s.u,-8);
 const bp=eastPoint(s.u,4),deckY=v.world.groundAt(bp.x,bp.z);
 a(deckY-v.world.heightAt(bp.x,bp.z)>.11);
 a(Math.abs(x.model.root.position.y-(deckY+.032))<1e-8);
 hold('forward',true);step(3);hold('forward',false);step(.7);a(s.u>4);
 const rp=eastPoint(s.u,4);
 a(Math.abs(x.model.root.position.y-(v.world.heightAt(rp.x,rp.z)+.032))<1e-8);
 b('restart').onclick!();a.equal(s.u,4);a.equal(s.logged,0);
 hold('reverse',true);step(.28);win.fire('blur');step(.6);const once=s.u;step(.2);a.equal(once,s.u);
 for(const n of [0,1]){
  hold('forward',true);let f=0;while(s.u<s.target-1.45&&f<12*hz){v.frame(1/hz);f++;}
  a(f<12*hz);a(!s.ready);hold('forward',false);step(.64);a(s.ready);a.equal(b('record').disabled,false);
  const target=s.target;const rock=eastPoint(s.u+3,16);if(!s.lens)b('lens').onclick!();v.frame(0);
  const pos=new T.Vector3(rock.x,v.world.heightAt(rock.x,rock.z)+.72,rock.z).project(x.camera);
  a(Math.abs(pos.x)<.1&&Math.abs(pos.y)<.1&&pos.z<1&&pos.z>-1);
  if(touch)b('record').onclick!();else held('e',true);
  a.equal(s.logged,n+1);a(Math.abs(s.u-target)<3);if(s.lens)b('lens').onclick!();
 }
 a.equal(x.focusTitle.textContent,roadcutWords().complete);hold('forward',true);step(.4);a.equal(s.speed,0);
 // Use the optional in-mission branch, then prove the default notebook is still intact.
 a(x.marks.every((m:T.Mesh)=>!m.visible));
 const pw=parkingWords();a.equal(x.mode.textContent,pw.enter);x.mode.onclick!();
 const park=v.state;a.notEqual(park,s);a.equal(park.logged,0);a.equal(park.u,4);
 a(x.marks.every((m:T.Mesh)=>m.visible));a(x.pins.every((m:T.Mesh)=>!m.visible));
 const confirm=()=>touch?b('record').onclick!():held('e',true);
 confirm();step(.5);a.equal(park.logged,0);a.equal(park.u,4);
 for(const [i,dir] of ['forward','reverse'].entries()){
  const dest=parkBays[i],sgn=dir==='forward'?1:-1,roll=sgn>0?1.5:.375;
  hold(dir,true);let f=0;
  while((dest-park.u)*sgn>roll&&f++<20*hz)v.frame(1/hz);
  a(f<20*hz);confirm();a.equal(park.logged,i);hold(dir,false);step(.7);a(park.ready);a.equal(b('record').disabled,false);
  a.equal(park.target,dest);a(Math.abs(park.u-dest)<=parkTolerance);if(!park.lens)b('lens').onclick!();v.frame(0);
  const target=eastPoint(dest,4),proj=new T.Vector3(target.x,v.world.heightAt(target.x,target.z)+.125,target.z).project(x.camera);
  a(Math.abs(proj.x)<.25&&Math.abs(proj.y)<.25&&proj.z>0&&proj.z<1);
  a.equal(x.marks[i].material.color.getHex(),0xffca58);
  confirm();a.equal(park.logged,i+1);if(i===0){
   x.mode.onclick!();a.equal(v.state,s);a.equal(s.logged,2);
   x.mode.onclick!();a.equal(v.state,park);a.equal(park.logged,1);
  }
 }
 a.equal(x.focusTitle.textContent,pw.done);a(x.journal.textContent.includes(pw.offset));
 a.equal(x.parking.errors.length,2);a(x.parking.errors.every((d:number)=>d<=parkTolerance));
 const finalU=park.u;hold('forward',true);step(.4);hold('forward',false);a.equal(park.u,finalU);
 console.log(width+'×'+height+' @ '+hz+': manual pull-in → standing E/tap → reverse home → score, '+x.journal.textContent);
 b('restart').onclick!();a.equal(park.u,4);a.equal(park.logged,0);a.equal(x.parking.errors.length,0);
 x.mode.onclick!();a.equal(v.state,s);a.equal(s.logged,2);a(x.marks.every((m:T.Mesh)=>!m.visible));
 b('restart').onclick!();a.equal(s.u,4);a.equal(s.logged,0);if(touch)b('back').onclick!();else held('Escape',true);a.equal(exits,1);
 v.dispose();v.dispose();a.equal(root.children.length,1);a.equal(win.listeners.keydown.size,0);a.equal(doc.listeners.visibilitychange.size,0);
 console.log(width+'x'+height+' @ '+hz+': input → stop A → log → stop B → log → result → retry → return; actual displayed map and model, simulated input/render');
}
for(const fps of [30,60,120]){const s=new RoadcutState();for(let i=0;i<fps*2;i++)s.drive(1/fps,1);a(Math.abs(s.u-13)<1e-8);}
