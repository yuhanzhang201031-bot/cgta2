import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {RotorPractice} from '../src/client/rotorPractice';
import {HoverSurvey,coastBeacon,rotorCue,rotorMissionUrl,ROTOR_MISSION_HASH} from '../src/client/rotorMission';
import {rotorPads} from '../src/client/rotorState';
import {setLang} from '../src/client/i18n';

assert(rotorMissionUrl(ROTOR_MISSION_HASH,''));
assert(rotorMissionUrl(ROTOR_MISSION_HASH,'?foo=bar'));
assert(!rotorMissionUrl(ROTOR_MISSION_HASH,'?room=BCDEF'));
assert(!rotorMissionUrl('#rotor-practice',''));
assert(!rotorMissionUrl(ROTOR_MISSION_HASH+'/extra',''));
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
 const button=a.root.descendants().find((x:Elem)=>x.dataset.rotorcourse==='switch') as any;
 const actions=()=>a.root.descendants().filter((x:Elem)=>!!x.onclick) as Elem[];
 assert(button);assert.equal(a.survey.course,'classic');button.onclick();flight.frame(0);
 assert.equal(a.survey.course,'coast');assert(a.coast.visible);
 assert(a.beacon.position.distanceTo(new T.Vector3(coastBeacon.x,coastBeacon.y,coastBeacon.z))<1e-9);
 assert.equal(a.coast.children.length,2);assert.equal(a.coast.children[1].count,18);
 press('Space',1.62);run(1.3);assert(a.state.y>=7&&a.state.y<=13);assert(button.disabled);
 button.onclick();assert.equal(a.survey.course,'coast','cannot reset flight by changing the route midair');
 run(3.3);assert.equal(a.survey.phase,'hover','classic beacon does not count on coast course');
 press('KeyA',Math.abs(coastBeacon.x)/12);run(1.2);press('KeyW',coastBeacon.z/12);run(1.2);
 assert(Math.hypot(a.state.x-coastBeacon.x,a.state.z-coastBeacon.z)<1.4);
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));run(3.4);
 assert.equal(a.survey.held,0);doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));run(3.15);
 assert.equal(a.survey.phase,'land');assert(!a.beacon.visible&&a.guide.visible);
 assert.equal(a.guide.position.x,0);assert.equal(a.guide.position.z,0);
 press('KeyD',Math.abs(coastBeacon.x)/12);run(1.2);press('KeyS',coastBeacon.z/12);run(1.2);
 press('ShiftLeft',3.3);run(.25);
 assert(a.state.onGround&&!a.state.hardLanding&&a.survey.phase==='complete');assert(a.surveyStatus.textContent);
 actions()[0].onclick!();flight.frame(0);assert.equal(a.survey.course,'coast');assert.equal(a.survey.held,0);
 button.onclick();flight.frame(0);assert.equal(a.survey.course,'classic');assert(!a.coast.visible);assert.equal(a.beacon.position.x,0);
 actions()[1].onclick!();assert.equal(exits,1);flight.dispose();
}
const rule=new HoverSurvey('coast');
const fake={x:coastBeacon.x,y:coastBeacon.y,z:coastBeacon.z,vx:0,vy:0,vz:0,onGround:false,hardLanding:false};
for(let i=0;i<30;i++)rule.update(fake,.1);assert.equal(rule.phase,'land');
rule.update({...fake,...rotorPads[1],onGround:true},.01);assert.equal(rule.phase,'land','classic destination is wrong');
rule.update({...fake,...rotorPads[0],onGround:true,hardLanding:true},.01);assert.equal(rule.phase,'land','hard touchdown must retry');
rule.update({...fake,...rotorPads[0],onGround:true},.01);assert.equal(rule.phase,'complete');
assert.equal(rotorCue(0,10,0),'↑');assert.equal(rotorCue(-10,0,0),'←');assert.equal(rotorCue(0,10,Math.PI),'↓');assert.equal(rotorCue(1,0,0),'◎');
console.log('3 layouts @30/60/120: both routes, manual keys/touch, 3s hover, wrong-pad rejection, replay, exit, new 3D coastline. Software harness; not a physical phone.');
