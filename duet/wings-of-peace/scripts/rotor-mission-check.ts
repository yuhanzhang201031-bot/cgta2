import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {RotorPractice} from '../src/client/rotorPractice';
import {HoverSurvey,hoverBeacon,rotorMissionUrl,ROTOR_MISSION_HASH} from '../src/client/rotorMission';
import {rotorPads} from '../src/client/rotorState';
import {setLang} from '../src/client/i18n';

assert(rotorMissionUrl(ROTOR_MISSION_HASH,''));
assert(rotorMissionUrl(ROTOR_MISSION_HASH,'?foo=bar'));
assert(!rotorMissionUrl(ROTOR_MISSION_HASH,'?room=BCDEF'));
assert(!rotorMissionUrl('#rotor-practice',''));
assert(!rotorMissionUrl(ROTOR_MISSION_HASH+'/extra',''));
const fake={x:0,y:hoverBeacon.y,z:0,vx:0,vy:0,vz:0,onGround:false,hardLanding:false};
const b=rotorPads[1];
const rule=new HoverSurvey();
for(let i=0;i<29;i++)rule.update(fake,.1);
assert.equal(rule.phase,'hover');
rule.update({...fake,vx:1},.1);
assert.equal(rule.held,0);
for(let i=0;i<29;i++)rule.update(fake,.1);
assert.equal(rule.phase,'hover');
rule.interrupt();assert.equal(rule.held,0);
for(let i=0;i<30;i++)rule.update(fake,.1);
assert.equal(rule.phase,'land');
rule.update({...fake,y:0,onGround:true},.01);
assert.equal(rule.phase,'land','pad A cannot finish the mission');
rule.update({...fake,x:b.x,y:0,z:b.z,onGround:true,hardLanding:true},.01);
assert.equal(rule.phase,'land','hard touchdown is not a completion');
rule.update({...fake,x:b.x,y:0,z:b.z,onGround:true},.01);
assert.equal(rule.phase,'complete');
rule.reset();assert.equal(rule.held,0);assert.equal(rule.phase,'hover');

const nop=()=>{};
class Elem extends EventTarget {
 id='';className='';type='';textContent=''; attrs:Record<string,string>={}; dataset:Record<string,string>={};
 children:Elem[]=[];parentElement?:Elem;clientWidth=390;clientHeight=844;onclick?:()=>void;
 classList={toggle:nop};
 setAttribute(k:string,v:string){this.attrs[k]=v;}
 append(...els:Elem[]){this.children.push(...els);for(const e of els)e.parentElement=this;}
 descendants():Elem[]{return [this,...this.children.flatMap(x=>x.descendants())];}
 querySelectorAll(_q:string){return this.descendants().filter(e=>!!e.dataset.rotorkey);}
 remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);}
 blur(){}
 setPointerCapture(_id:number){}
 getBoundingClientRect(){return this.className==='rotor-head'?{top:10,bottom:230}:
   this.className.startsWith('rotor-pad ')?{top:700,bottom:831}:{top:0,bottom:844};}
}
const doc=Object.assign(new EventTarget(),{documentElement:{dataset:{}},
 createElement:()=>new Elem(),body:new Elem(),hidden:false});
Object.assign(globalThis,{document:doc,window:new EventTarget(),HTMLButtonElement:Elem});
const renderer={render:(sc:T.Scene,cam:T.PerspectiveCamera)=>{sc.updateMatrixWorld(true);cam.updateMatrixWorld(true);},
 setRenderTarget:nop,setScissorTest:nop,setViewport:nop};
const send=(type:string,code:string)=>window.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{code}));
const pointers=(pointerId:number)=>({pointerId,button:0,preventDefault:nop,stopPropagation:nop});
const profiles=[{w:320,h:568,hz:30,lang:'zh-CN',touch:true},{w:844,h:390,hz:60,lang:'ja',touch:true},{w:1360,h:900,hz:120,lang:'en',touch:false}] as const;
for(const {w,h,hz,lang,touch} of profiles){
 // Isolate test window between profiles; Node's EventTarget is not the browser DOM.
 Object.assign(globalThis,{window:new EventTarget()});
 setLang(lang,false);
 const canvas=new Elem();canvas.clientWidth=w;canvas.clientHeight=h;doc.body.append(canvas);
 let exits=0;
 const flight=new RotorPractice(renderer as any,canvas as any,()=>exits++,true);
 const a=flight as any;
 const pads=()=>a.root.descendants().filter((x:Elem)=>!!x.dataset.rotorkey) as Elem[];
 const run=(sec:number)=>{for(let i=0;i<Math.round(sec*hz);i++)flight.frame(1/hz);};
 const press=(code:string,sec:number)=>{
  if(!touch){send('keydown',code);run(sec);send('keyup',code);return;}
  const control=pads().find(x=>x.dataset.rotorkey===code)! as any;
  control.onpointerdown(pointers(5));run(sec);control.onlostpointercapture(pointers(5));
 };
 assert(a.beacon.visible&&!a.guide.visible);assert.equal(a.survey.phase,'hover');
 assert.equal(a.state.y,0,'starts on the ground, not pretending to hover');
 press('Space',1.48);run(1.25);assert(a.state.y>=6&&a.state.y<=12,JSON.stringify({w,hz,hoverY:a.state.y,vy:a.state.vy,touch:a.touch.size,held:a.held.size}));
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));run(1);
 assert.equal(a.survey.held,0);assert.equal(a.survey.phase,'hover');
 doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));run(3.1);
 assert.equal(a.survey.phase,'land');assert(!a.beacon.visible&&a.guide.visible);
 press('KeyW',b.z/12);run(1);
 press('KeyD',b.x/12);run(1);
 assert(Math.hypot(a.state.x-b.x,a.state.z-b.z)<1.4,'player input reached pad B');
 press('ShiftLeft',2.65);run(.15);
 assert(a.state.onGround&&!a.state.hardLanding&&a.survey.phase==='complete');
 assert.notEqual(a.surveyStatus.textContent,'');
 const actions=a.root.descendants().filter((x:Elem)=>!!x.onclick) as Elem[];
 actions[0].onclick!();flight.frame(0);assert.equal(a.survey.phase,'hover');assert.equal(a.state.y,0);
 actions[1].onclick!();assert.equal(exits,1);
 flight.dispose();assert(!doc.body.descendants().some((x:Elem)=>x.id==='rotor-practice'));
 const original=new RotorPractice(renderer as any,canvas as any,nop);
 assert(!(original as any).survey&&!(original as any).beacon&&(original as any).guide.visible);
 original.dispose();
}
const ui=readFileSync('src/client/ui.ts','utf8');
assert(ui.includes('id="b-rotor-mission"')&&ui.includes("this.on('#b-rotor-mission','click',()=>this.host.startRotorPractice(true));"));
assert(ui.includes("this.on('#b-rotor-practice','click',()=>this.host.startRotorPractice());"));
const main=readFileSync('src/client/main.ts','utf8');
assert(main.includes("startRotorPractice(larkHoverId)"));
assert(main.includes("if(mission)this.ui.offlineMissions();else this.ui.mainMenu();"));
assert(main.includes("mission?'b-rotor-mission':'b-rotor-practice'"));
console.log({profiles,completeActualGameState:profiles.length,passedHoverContinuity:true,earlierPracticeUntouched:true,
  deepLinkPreservesRoom:true,uiEntryAndReturn:true,note:'DOM/GPU test doubles; not a real phone.'});
