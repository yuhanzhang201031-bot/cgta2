// Real state, controls, geometry, animation and camera. Only the DOM and WebGL driver are replaced.
// NODE_PATH=<directory containing @napi-rs/canvas> node --import tsx scripts/ground-practice-check.ts
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GroundState,turnDelta,boardRadius,noFootInput,type FootControl,type Point,type Ride} from '../src/client/groundState';
import {guideGroundRides,type WalkGuide} from '../src/client/groundGuide';
import {FieldSurvey,surveyPosts,AirGatePractice,airGateSplits,airGates,crossAirGate,InspectionCourse,LandingPractice,courseTime,inCourseZone,landingMarker,type LandingEntry} from '../src/client/groundCourse';
import {GroundPractice} from '../src/client/groundPractice';
import {setLang} from '../src/client/i18n';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
for(const hz of [30,60,120]){
  const s=new GroundState();
  const run=(sec:number,control:Partial<FootControl>={})=>{
    const c={...noFootInput,...control};
    for(let i=0;i<Math.ceil(sec*hz);i++)s.step(c,1/hz);
  };
  const board=(want:Ride|null)=>{
    const before=s.active;
    assert.ok(s.swap());assert.ok(!s.swap(),'repeated key must not bypass handover');
    run(.55,{forward:1});assert.equal(s.active,before);assert.ok(s.boarding>.3&&s.boarding<.7);
    assert.ok(s.avatar.visible&&s.avatar.y>=0);
    run(.71);assert.equal(s.active,want);assert.equal(s.transfer,null);
    assert.equal(s.avatar.visible,!want);
    if(!want)assert.ok(s.canStand(s.foot));
  };
  run(4,{forward:1});assert.equal(s.foot.z,-11.5);
  for(const kit of ['vest','pack','binoculars'] as const){s.outfit(kit);assert.equal(s.gear,kit);}
  s.begin();assert.ok(!s.swap(),'no board from across the yard');
  run(1.5,{forward:1,run:true});run(.35);
  assert.equal(s.closest()?.kind,'tank');board('tank');
  run(1.2,{forward:1});assert.ok(!s.swap(),'no step out while driving');run(1);
  assert.ok(s.rides.tank.z>9);assert.equal(s.badges.tank,false);board(null);
  assert.deepEqual(s.badges,{tank:true,jet:false});
  run(.74,{right:1,run:true});run(.38);run(1.16,{forward:-1,run:true});run(.34);
  assert.equal(s.closest()?.kind,'jet');board('jet');run(2.6,{forward:1,lift:1});
  assert.ok(s.rides.jet.y>7);assert.ok(!s.swap(),'no airborne exit');
  run(3,{forward:-1});assert.equal(s.rides.jet.y,0);board(null);
  assert.deepEqual(s.badges,{tank:true,jet:true});assert.equal(s.gear,'binoculars');
  board('jet');
  let returned=false;
  for(let i=0;i<40*hz;i++){
    s.step({...noFootInput,forward:1,lift:1},1/hz);returned||=s.returning;
    assert.ok(Math.hypot(s.rides.jet.x,s.rides.jet.z)<375,'aircraft overshot the sky lane');
    assert.ok(s.rides.jet.y>=0&&s.rides.jet.y<=67);
  }
  assert.ok(returned);
  run(12,{forward:-1});board(null);
  s.reset();assert.ok(s.choosing&&!s.active&&!s.badges.jet&&!s.badges.tank);
  assert.equal(s.gear,'binoculars');s.begin();run(1.5,{forward:1,run:true});run(.5);
  board('tank');board(null);
  assert.ok(!s.badges.tank,'board/exit without movement is not a drive');
  run(2,{right:-1,run:true});run(.32);assert.ok(s.canStand(s.foot));
  assert.ok(s.foot.x<1.31,'no walking through parked hull');
  run(2,{right:1,run:true});run(.32);assert.ok(s.canStand(s.foot));
  assert.ok(s.foot.x>-1.76,'no walking through parked wing');
  assert.ok(!s.canStand({x:501,z:0}));assert.ok(!s.canStand(s.rides.tank));assert.ok(!s.canStand(s.rides.jet));
  // The flight is independently accessible, even without the first stamp.
  s.reset();s.begin();run(1.85,{forward:1,run:true});run(.34);run(.64,{right:1,run:true});run(.34);
  assert.equal(s.closest()?.kind,'jet');board('jet');board(null);
  assert.deepEqual(s.badges,{tank:false,jet:false});
  s.changeGear();s.outfit('pack');s.begin();assert.equal(s.gear,'pack');
  assert.ok(s.canStand(s.foot));assert.equal(s.closest()?.kind,'jet');
  console.log(hz+' Hz: 3 outfits, run, both handovers, drive, takeoff, braking, safe exit, auto-return and obstacle checks pass');
}


function clearPath(s:GroundState,g:WalkGuide){
  const path=g.points;
  let len=0;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(d/.04);
    len+=d;
    for(let j=0;j<=n;j++){
      const t=n?j/n:0;
      assert.ok(s.canStand({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}),'guide segment swept across body');
    }
  }
  assert.ok(Math.abs(len-g.length)<1e-7&&path.at(-1)===g.gate);
}
const historical=new GroundState();historical.begin();
for(let j=0;j<600;j++){
  const gate=historical.closest('jet')!,x=gate.x-historical.foot.x,z=gate.z-historical.foot.z,d=Math.hypot(x,z);
  historical.step({...noFootInput,forward:z/d,right:-x/d},1/60);
}
assert.ok(historical.closest('jet')!.distance>7.35&&!historical.swap('jet'),'historical straight direction ends at parked wing');
const clutch={...historical.foot};
let markedWalks=0;
for(const hz of [30,60,120])for(const stuck of [true,false])for(const runMode of [true,false]){
  const s=new GroundState();s.begin();
  if(stuck)s.foot={...clutch};
  let points:readonly Point[]=[];
  const route=guideGroundRides(s).jet!;
  assert.ok(route.points.length>=3&&route.length>route.gate.distance+1);
  clearPath(s,route);
  for(let j=0;j<14*hz&&s.closest('jet')!.distance>1.5;j++){
    if(j%Math.max(1,Math.floor(hz*.075))===0)points=guideGroundRides(s).jet!.points;
    const q=points[1],dx=q.x-s.foot.x,dz=q.z-s.foot.z,d=Math.hypot(dx,dz);
    const speed=Math.min(.9,d*.74)/Math.max(1e-5,d);
    s.step({...noFootInput,forward:speed*dz,right:-speed*dx,run:runMode},1/hz);
    assert.ok(s.canStand(s.foot));
  }
  assert.ok(s.swap('jet'),'guide reaches an actual boarding state');
  for(let j=0;j<1.3*hz;j++)s.step(noFootInput,1/hz);
  assert.equal(s.active,'jet');markedWalks++;
}
// Near the two hulls we re-plan around heading changes and new parking locations.
let checks=0,seed=14;
const rng=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
for(let i=0;i<75;i++){
  const w=new GroundState();w.begin();w.active='tank';
  for(let j=0;j<4;j++){
    const forward=rng()>.4?1:-1,right=rng()*2-1;
    for(let t=0;t<60;t++)w.step({...noFootInput,forward,right},1/60);
  }
  for(let t=0;t<80;t++)w.step(noFootInput,1/60);
  if(!w.swap())continue;
  for(let t=0;t<80;t++)w.step(noFootInput,1/60);
  const path=guideGroundRides(w);
  assert.ok(path.tank&&path.jet,'routes must follow a moved vehicle and a potentially blocked gate');
  clearPath(w,path.tank);clearPath(w,path.jet);checks++;
}
assert.ok(checks>=70);
console.log('Wing-blocker reproduced; marked flight boardings at 30/60/120 Hz:',markedWalks,'; moved-hull route checks:',checks);


for(const hz of [30,60,120]){
  const s=new GroundState(),c=new InspectionCourse();
  const step=(t:number,input:Partial<FootControl>={})=>{
    for(let i=0;i<Math.round(hz*t);i++){s.step({...noFootInput,...input},1/hz);c.tick(s,1/hz);}
  };
  const walk=(kind:Ride)=>{
    for(let i=0;i<50*hz;i++){
      const g=guideGroundRides(s)[kind]!;
      assert.ok(g);
      if(g.gate.distance<1.62)return;
      const {x,z}=s.foot,q=g.points[1],d=Math.hypot(q.x-x,q.z-z),m=Math.min(.91,d*.70)/Math.max(d,.001);
      step(1/hz,{forward:(q.z-z)*m,right:(x-q.x)*m,run:true});
    }
    assert.fail('did not reach the next practice vehicle');
  };
  const edge=(kind:Ride)=>{
    assert.ok(s.swap(kind));
    step(1.25);
  };
  step(1);assert.equal(c.elapsed,0,'no time on the gear screen');s.begin();
  walk('tank');edge('tank');step(2.58,{forward:1});step(1.45);
  assert.ok(inCourseZone(s.rides.tank,'tank'));assert.equal(c.phase,'tank','parking is not a check-in until dismount');
  edge('tank');assert.equal(c.phase,'jet');
  walk('jet');edge('jet');step(3.54,{forward:1,lift:1});
  assert.ok(c.climbed&&s.rides.jet.y>4);assert.ok(!s.swap('jet'),'no air exit on the course');
  step(3.56,{forward:-1});
  assert.ok(c.touchedInZone&&s.canLeave&&inCourseZone(s.rides.jet,'jet'));assert.equal(c.phase,'jet');
  edge('jet');assert.equal(c.phase,'complete');
  const stamp=c.result!;
  assert.ok(stamp&&stamp.time>21&&stamp.time<23);
  assert.ok(Math.abs(stamp.approach+stamp.tank+stamp.air-stamp.time)<1e-8);
  assert.ok(c.record&&c.best===stamp.time);
  step(2);assert.equal(c.elapsed,stamp.time,'completed time frozen');
}
{
  const s=new GroundState(),c=new InspectionCourse(90);
  s.begin();assert.ok(!c.retryB(s));
  const step=(sec:number,input:Partial<FootControl>={})=>{
    for(let i=0;i<Math.round(60*sec);i++){s.step({...noFootInput,...input},1/60);c.tick(s,1/60);}
  };
  const edge=(want:Ride|null)=>{
    assert.ok(s.swap());step(1.2);assert.equal(s.active,want);
  };
  step(1.5,{forward:1,run:true});step(.40);
  edge('tank');step(1.28,{forward:1});step(.95);edge(null);
  assert.ok(s.badges.tank);assert.equal(c.phase,'tank','generic tank stamp is not a course check-in');
  edge('tank');step(2.03,{forward:1});step(1);edge(null);
  assert.ok(inCourseZone(s.rides.tank,'tank'));assert.equal(c.phase,'jet');
  const initial=s.exportCheckpoint();assert.ok(initial&&c.canRetryB);
  // Put the walker at the physically accessible gate to isolate bad touchdowns.
  const g=s.entrances('jet')[0];assert.ok(g&&s.canStand(g));s.foot={x:g.x,z:g.z,yaw:0};
  edge('jet');step(2.1,{forward:1,lift:1});step(2.0,{forward:-1});
  assert.ok(c.climbed&&c.touchdownAttempted&&!c.touchedInZone,'landed before B');
  assert.ok(!inCourseZone(s.rides.jet,'jet'));
  step(2.7,{forward:1});step(1.7,{forward:-1});assert.ok(inCourseZone(s.rides.jet,'jet'));
  edge(null);assert.ok(s.badges.jet&&!c.result&&c.best===90,'taxiing to B does not count as B touchdown');
  // Position alone likewise does not count as the airplane leg.
  edge('jet');step(.8);edge(null);assert.ok(!c.result);
  const spent=c.elapsed;
  assert.ok(c.retryB(s));assert.equal(c.retries,1);
  assert.deepEqual(s.exportCheckpoint(),initial);
  assert.ok(s.canStand(s.foot)&&s.badges.tank&&!s.badges.jet);
  assert.equal(c.elapsed,spent);assert.equal(c.phase,'jet');assert.equal(c.count,1);
  assert.ok(!c.touchedInZone&&!c.touchdownAttempted&&!s.lastJetTouchdown);
  const again=s.entrances('jet')[0];s.foot={x:again.x,z:again.z,yaw:0};
  assert.ok(s.swap('jet'));assert.ok(!c.retryB(s),'do not interrupt an ongoing hand-over');step(1.2);
  step(3.54,{forward:1,lift:1});step(3.56,{forward:-1});edge(null);
  assert.ok(c.result&&c.result.time<90&&c.best===90&&!c.record,'do not set a record with assistance');
  assert.ok(!c.retryB(s),'no checkpoint after completing a course');
}
// A long render frame can contain a touchdown and several metres of roll.
function boundaryContact(z:number,dt:number){
  const s=new GroundState(),c=new InspectionCourse();
  s.begin();s.active='jet';c.phase='jet';s.qualified=true;
  const v=s.rides.jet;
  // Already climbed, now place the unarmed trainer at the final 7 cm of descent.
  Object.assign(v,{x:-7.25,z,y:4.10,speed:16,yaw:0,lift:-10});
  c.tick(s,0);v.y=.07;
  const brake={...noFootInput,forward:-1};
  s.step(brake,dt);c.tick(s,dt);
  assert.equal(v.y,0);
  return {s,c,v,brake};
}
for(const hz of [8.333333333333334,30,60,120]){
  const miss=boundaryContact(64.8,1/hz);
  assert.ok(miss.c.touchdownAttempted&&!miss.c.touchedInZone,'contact before B must not count at '+hz+' Hz');
  for(let i=0;i<100;i++){miss.s.step(miss.brake,1/60);miss.c.tick(miss.s,1/60);}
  assert.ok(inCourseZone(miss.v,'jet')&&miss.s.swap('jet'));
  for(let i=0;i<80;i++){miss.s.step(noFootInput,1/60);miss.c.tick(miss.s,1/60);}
  assert.equal(miss.c.result,null,'rolling into B cannot create a score');
  const hit=boundaryContact(183.5,1/hz);
  assert.ok(hit.c.touchedInZone,'landing at the far end of B must be recorded at '+hz+' Hz');
  if(hz<10)assert.ok(!inCourseZone(hit.v,'jet')&&!hit.s.canLeave,'actual parked check remains independent');
}
assert.equal(courseTime(59.999),'1:00.00');
assert.equal(courseTime(5.016),'0:05.02');
console.log('Inspection: 3 full circuits, early-stamp/missed touchdown and taxi-only safeguards, exact split totals and frozen finish.');

// An independent arcade approach must not contain hidden descent or steering.
for(const hz of [30,60,120]){
  const approach=(entry:LandingEntry,correction:boolean)=>{
    const s=new GroundState();
    s.outfit('pack');
    const drill=new LandingPractice(s,entry);
    assert.ok(!s.choosing&&s.active==='jet'&&s.gear==='pack');
    assert.deepEqual(s.badges,{tank:false,jet:false});
    for(let i=0;i<Math.round(hz*.15);i++){s.step(noFootInput,1/hz);drill.tick(s);}
    assert.equal(s.rides.jet.y,20,'no auto-descent');
    assert.equal(s.rides.jet.yaw,0,'no auto-steering');
    assert.ok(s.rides.jet.z>48);
    for(let i=0;i<8*hz&&!drill.result;i++){
      s.step({...noFootInput,forward:-1,lift:-1,right:correction&&i/hz<.55?-1:0},1/hz);
      drill.tick(s);
    }
    const end=drill.result!;
    assert.ok(end&&s.canLeave&&s.lastJetTouchdown&&end.contact!==s.lastJetTouchdown);
    assert.deepEqual(end.contact,s.lastJetTouchdown);
    assert.deepEqual(end.parked,{x:s.rides.jet.x,z:s.rides.jet.z});
    assert.notEqual(end.parked,s.rides.jet);
    assert.notDeepEqual(end.contact,end.parked,'stop is not the touchdown point');
    assert.equal(end.contactInB,inCourseZone(s.lastJetTouchdown,'jet'));
    assert.equal(end.parkedInB,inCourseZone(s.rides.jet,'jet'));
    return end;
  };
  const straight=approach('straight',false),miss=approach('offset',false),corrected=approach('offset',true);
  assert.ok(straight.contactInB&&straight.parkedInB);
  assert.ok(!miss.contactInB&&!miss.parkedInB);
  assert.ok(corrected.contactInB&&corrected.parkedInB);
}
for(const [contact,parked,contactInB,parkedInB] of [[64.8,68,false,true],[66.1,70,true,true],[183.8,185,true,false]] as const){
  const s=new GroundState(),drill=new LandingPractice(s,'straight'),v=s.rides.jet;
  Object.assign(v,{x:-7.25,z:parked,y:0,speed:0});
  s.lastJetTouchdown={x:-7.25,z:contact};
  drill.tick(s);
  assert.equal(drill.result?.contactInB,contactInB);
  assert.equal(drill.result?.parkedInB,parkedInB);
  v.z=400;s.lastJetTouchdown.x=400;
  drill.tick(s);
  assert.deepEqual(drill.result?.contact,{x:-7.25,z:contact},'debrief keeps a frozen touchdown');
  assert.deepEqual(drill.result?.parked,{x:-7.25,z:parked},'debrief keeps a frozen stop');
}
assert.deepEqual(landingMarker({x:-7.25,z:125}),{left:50,top:50,clipped:false,distance:0});
assert.deepEqual(landingMarker({x:4.75,z:184}),{left:83,top:27,clipped:false,distance:60});
assert.deepEqual(landingMarker({x:-19.25,z:66}),{left:17,top:73,clipped:false,distance:60});
assert.deepEqual(landingMarker({x:92.75,z:-175}),{left:5,top:5,clipped:true,distance:316});
assert.deepEqual(landingMarker({x:-107.25,z:425}),{left:95,top:95,clipped:true,distance:316});
console.log('Landing drill: distinct unassisted approaches, sideways correction, taxi-only miss and rollout checks at 30/60/120 Hz.');


class El extends EventTarget{
  id='';className='';textContent='';style:any={};dataset:Record<string,string>={};
  hidden=false;disabled=false;attrs:Record<string,string>={};tags=new Set<string>();kids:El[]=[];parentElement?:El;
  clientWidth=390;clientHeight=844;onclick?:(ev:{detail:number})=>void;capture=new Set<number>();
  classList={add:(t:string)=>this.tags.add(t),remove:(t:string)=>this.tags.delete(t)};
  append(...children:El[]){for(const item of children){item.parentElement=this;this.kids.push(item);}}
  setAttribute(k:string,v:string){this.attrs[k]=v;}
  getAttribute(k:string){return this.attrs[k]??null;}
  removeAttribute(k:string){delete this.attrs[k];}
  remove(){if(this.parentElement)this.parentElement.kids=this.parentElement.kids.filter(k=>k!==this);}
  focusCount=0;
  focus(){this.focusCount++;doc.activeElement=this;}
  blur(){if(doc.activeElement===this)doc.activeElement=doc.body;}
  closest(){return null;}
  getBoundingClientRect(){return {left:0,top:0,width:120,height:120}}
  setPointerCapture(i:number){this.capture.add(i);}
  hasPointerCapture(i:number){return this.capture.has(i);}
  releasePointerCapture(i:number){this.capture.delete(i);}
  click(detail=1){if(!this.disabled)this.onclick?.({detail});}
  find(cls:string):El|undefined{
    if(this.className===cls)return this;
    for(const c of this.kids){const q=c.find(cls);if(q)return q;}
  }
}
class Button extends El{}
const store=new Map<string,string>(),recordKey='steel-ground-inspection-v1',airKey='steel-ground-rings-v1';
const preferencesKey='steel-ground-preferences-v1';
let writes=0,airWrites=0,preferenceWrites=0,blockedStorage=false,blockedWrites=false;
const win=Object.assign(new EventTarget(),{localStorage:{
  getItem:(key:string)=>{if(blockedStorage)throw new Error('blocked');return store.get(key)??null;},
  setItem:(key:string,value:string)=>{if(blockedStorage||blockedWrites)throw new Error('blocked');if(key===airKey)airWrites++;else if(key===preferencesKey)preferenceWrites++;else writes++;store.set(key,value);}
}}),doc=Object.assign(new EventTarget(),{hidden:false,activeElement:null as El|null,documentElement:{dataset:{}},body:new El(),
  createElement:(tag:string)=>tag==='canvas'?createCanvas(1,1):tag==='button'?new Button():new El()});
Object.assign(globalThis,{window:win,document:doc,HTMLButtonElement:Button});
const press=(code:string,down=true,repeat=false)=>win.dispatchEvent(Object.assign(new Event(down?'keydown':'keyup',{cancelable:true}),{code,repeat}));
const point=(e:El,id:number,type='pointerdown',x=60,y=2)=>e.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{pointerId:id,clientX:x,clientY:y,button:0}));
const noop=()=>{};
let rendered=0,didExit=false;
const renderer={setRenderTarget:noop,setScissorTest:noop,setViewport:noop,
  render(scene:T.Scene,cam:T.PerspectiveCamera){
    rendered++;cam.updateMatrixWorld();
    assert.ok([...cam.matrixWorld.elements,...cam.projectionMatrix.elements].every(Number.isFinite));
  }};
const main=readFileSync('src/client/main.ts','utf8'),ui=readFileSync('src/client/ui.ts','utf8');
assert.ok(main.includes("location.hash==='#ground-practice'")&&main.includes("groundId && !new URLSearchParams(location.search).get('room')"));
assert.ok(ui.includes('id="b-ground-practice"')&&ui.includes('this.host.startGroundPractice()'));
const canvas=new El();
doc.body.append(canvas);
setLang('zh-CN',false);
const game:any=new GroundPractice(renderer as any,canvas as any,()=>{didExit=true;game.dispose();});
const s:GroundState=game.state,root=game.root as El;
const button=(name:string)=>root.find('gp-'+name)!;
const frames=(n=1)=>{while(n-->0)game.frame(1/60)};
const stick=button('stick');
assert.equal(game.range.floor(0,0),0);
assert.equal(game.range.floor(-7.25,25),-.033);assert.equal(game.range.floor(3.6,25),-.021);
assert.equal(game.range.floor(50,0),-.067);
assert.ok(!game.range.tank.turret.parent,'observation pod only');
assert.ok(!game.range.jet.stores?.visible);
assert.ok(!game.range.guide.visible);
assert.equal(game.range.tank.links.length,2);
const range=game.range;
let instances=0,retired=0;
range.scene.traverse((o:any)=>{if(o.isInstancedMesh){instances++;o.addEventListener('dispose',()=>retired++);}});
function startKit(){
  assert.equal(root.dataset.screen,'kit');
  for(const [index,b] of game.gearButtons.entries()){
    b.click();frames(2);assert.equal(b.attrs['aria-pressed'],'true');
    assert.equal(s.gear,['vest','pack','binoculars'][index]);
    const angle=game.cam.position.clone().sub(game.crew.root.position).normalize().dot(game.crew.root.getWorldDirection(new T.Vector3()));
    assert.ok(s.gear==='pack'?angle<-.80:angle>.80,'preview faces the selected kit');
  }
  button('go').click();frames();assert.equal(root.dataset.screen,'walk');
}
for(const [w,h] of [[320,568],[390,844],[768,1024],[844,390],[1280,720],[1440,900]]){
  canvas.clientWidth=w;canvas.clientHeight=h;game.resize();frames(4);
  const centre=new T.Vector3(0,1,s.foot.z).project(game.cam);
  assert.ok(centre.y<.42&&centre.y>-.09);
  if(w>h)assert.ok(centre.x<-.15,'crew visible beside gear panel');
  const head=new T.Vector3(0,1.83,s.foot.z).project(game.cam),sole=new T.Vector3(0,0,s.foot.z).project(game.cam);
  assert.ok(head.y<.88&&sole.y>-.84,'crew framed on picker');
}
// Focus-aware DOM double drives the same button callbacks as keyboard/AT
// activation (click detail 0) and touch/mouse (detail 1).
for(const [width,height] of [[1280,720],[390,844]]){
  canvas.clientWidth=width;canvas.clientHeight=height;game.resize();
  button('reset').click();
  const mode=game.modeButtons.inspection as El,pack=game.gearButtons[1] as El;
  mode.focus();mode.click(0);
  assert.equal(doc.activeElement,mode,'keyboard mode activation must retain focus');
  assert.equal(mode.getAttribute('aria-pressed'),'true');
  pack.focus();pack.click(0);
  assert.equal(doc.activeElement,pack,'keyboard kit activation must retain focus');
  let go=button('go');go.focus();go.click(0);
  assert.equal(root.dataset.screen,'walk');
  assert.equal(doc.activeElement,game.targetButtons.tank,'Start must move keyboard focus into visible walk controls');
  const jet=game.targetButtons.jet as El;jet.focus();jet.click(0);
  assert.equal(doc.activeElement,jet);
  const outfit=button('outfit');outfit.focus();outfit.click(0);
  assert.equal(root.dataset.screen,'kit');assert.equal(doc.activeElement,pack,'kit remains the selected choice');
  go=button('go');go.focus();go.click(0);
  assert.equal(doc.activeElement,jet,'returning from kit focuses the previously selected destination');
  const reset=button('reset');reset.focus();reset.click(0);
  assert.equal(doc.activeElement,reset,'a visible reset control keeps focus');
  go.focus();go.click();
  assert.equal(doc.activeElement,doc.body,'pointer start must not focus a different control');
}
button('reset').click();game.modeButtons.free.click();
console.log('Focus retention and handover: mode, kit, both destinations and gear return at 1280×720 and 390×844; pointer behavior unchanged.');
// The optional tutorial acts on real controls and does not write records.
for(const [w,h,touch] of [[320,568,true],[844,390,true],[1280,720,false]] as const){
  button('reset').click();game.modeButtons.free.click();canvas.clientWidth=w;canvas.clientHeight=h;game.resize();
  const storageBefore=[...store.entries()];
  const skipFocusCount=button('intro-skip').focusCount;
  button('intro-start').click(touch?1:0);
  assert.equal(root.dataset.screen,'walk');
  if(touch)assert.equal(button('intro-skip').focusCount,skipFocusCount,'touch does not steal focus');
  else assert.equal(doc.activeElement,button('intro-skip'),'keyboard starts on the visible Skip button');
  assert.match(button('intro-copy').textContent,/1\/4/);
  assert.equal(button('intro').hidden,false);
  if(touch){point(stick,31,'pointerdown',60,2);frames(23);point(stick,31,'pointerup');}
  else {press('KeyW');frames(25);press('KeyW',false);}
  frames(10);assert.match(button('intro-copy').textContent,/2\/4/);
  if(touch){point(root,32,'pointerdown',155,143);point(root,32,'pointermove',208,155);point(root,32,'pointerup',208,155);}
  else {press('KeyL');frames(14);press('KeyL',false);}
  frames(10);assert.match(button('intro-copy').textContent,/3\/4/);
  button('center').click();
  if(touch)point(stick,33,'pointerdown',60,2);
  else {press('KeyW');press('ShiftLeft');}
  for(let i=0;i<200&&!s.boardingGate('tank');i++)frames();
  if(touch)point(stick,33,'pointerup');
  else {press('ShiftLeft',false);press('KeyW',false);}
  frames(8);assert.ok(s.boardingGate('tank'),JSON.stringify({foot:s.foot,gate:s.closest('tank'),view:s.view}));
  if(touch)button('use').click();else{press('KeyE');press('KeyE',false);}
  frames(92);assert.equal(s.active,'tank');
  assert.match(button('intro-copy').textContent,/4\/4/);
  if(touch)button('use').click();else{press('KeyE');press('KeyE',false);}
  frames(92);assert.equal(s.active,null);assert.match(button('intro-copy').textContent,/引导完成/);
  button('intro-skip').click(touch?1:0);
  assert.ok(button('intro').hidden&&!button('intro-open').hidden);
  if(!touch)assert.equal(doc.activeElement,button('intro-open'));
  button('intro-open').click(touch?1:0);assert.match(button('intro-copy').textContent,/1\/4/);
  if(!touch){
    assert.equal(doc.activeElement,button('intro-skip'));
    for(const moving of [false,true]){
      game.targetButtons.tank.click(0);
      assert.ok(s.boardingGate('tank'));
      press('KeyE');press('KeyE',false);frames(92);
      assert.equal(s.active,'tank');
      if(moving){press('KeyW');frames(40);}
      assert.equal(button('use').disabled,moving);
      button('intro-skip').focus();button('intro-skip').click(0);
      assert.ok(button('intro').hidden);
      assert.equal(doc.activeElement,moving?button('center'):button('use'),
        'Skip must not strand keyboard focus in a hidden guide while driving');
      if(moving){press('KeyW',false);frames(70);assert.equal(s.rides.tank.speed,0);}
      button('use').click(0);frames(92);assert.equal(s.active,null);
      button('intro-open').click(0);
    }
  }
  button('intro-skip').click();assert.ok(button('intro').hidden);
  assert.deepEqual([...store.entries()],storageBefore,'tutorial does not change saved settings or results');
  button('reset').click();game.modeButtons.inspection.click();
  assert.ok(button('intro-start').hidden);button('go').click();
  assert.ok(button('intro').hidden&&button('intro-open').hidden);
}
button('reset').click();game.modeButtons.free.click();
console.log('Optional learn-by-doing guide: walk/look/board/leave, skip and reopen in 3 layouts; other modes and saved data untouched.');
startKit();
assert.ok(game.range.guide.visible&&game.range.guide.count>8);
const targets=button('targets'),{tank,jet}=game.targetButtons;
assert.equal(tank.getAttribute('aria-pressed'),'true');
assert.equal(game.range.guide.material.color.getHex(),0xffc052);
jet.click();frames(2);
assert.equal(jet.getAttribute('aria-pressed'),'true');
assert.ok(jet.textContent.includes('17 m'));
assert.equal(game.range.guide.material.color.getHex(),0x7df4da);
const guide=game.range.guide;
const mark=new T.Matrix4(),v3=new T.Vector3();
for(let i=0;i<guide.count;i++){
  guide.getMatrixAt(i,mark);v3.setFromMatrixPosition(mark);
  assert.ok(s.canStand(v3),'paint marks stay out of hulls');
}
press('Digit1');press('Digit1',false);
assert.equal(tank.getAttribute('aria-pressed'),'true');assert.ok(!targets.hidden);
point(stick,4);frames(12);
point(root,5,'pointerdown',155,143);point(root,5,'pointermove',200,151);frames(2);
assert.ok(s.walkSpeed>0&&Math.abs(s.view)>.1);
point(root,5,'lostpointercapture');point(root,5,'pointermove',350,55);assert.ok(Math.abs(s.view)<.3);
assert.ok(s.walkSpeed>0);
canvas.clientHeight+=12;game.resize();frames(3);assert.equal(game.down.size,0);assert.equal(s.walkSpeed,0);
assert.ok(!stick.capture.size&& !root.capture.size);
for(const [target,event] of [[win,'pagehide'],[win,'blur'],[doc,'visibilitychange']] as const){
  point(stick,7);frames(4);assert.ok(s.walkSpeed>0);target.dispatchEvent(new Event(event));frames(2);
  assert.ok(!game.down.size&&!stick.capture.size&&s.walkSpeed===0);
}
for(const modifier of ['ctrlKey','altKey','metaKey']){
  press('KeyW');frames(4);
  win.dispatchEvent(Object.assign(new Event('keyup'),{code:'KeyW',[modifier]:true}));frames(14);
  assert.ok(!game.held.size&&s.walkSpeed===0,'release movement before filtering modifiers');
}
press('KeyD');frames(4);press('MetaLeft',false);frames(12);
assert.ok(!game.held.size&&s.walkSpeed===0);
for(const [width,height] of [[320,568],[844,390],[1280,720]] as const){
  canvas.clientWidth=width;canvas.clientHeight=height;game.resize();
  function mouse(el:El,id:number,type:string,buttons:number,x:number,y:number){
    el.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),
      {pointerId:id,pointerType:'mouse',buttons,button:0,clientX:x,clientY:y}));
  }
  mouse(stick,170,'pointerdown',1,60,14);
  mouse(stick,170,'pointermove',1,71,5);
  assert.ok(game.input().forward>.9&&stick.capture.has(170));
  press('KeyD');mouse(stick,170,'pointermove',0,96,1);
  assert.equal(game.input().forward,0,'lost mouse release stops only the joystick');
  assert.equal(game.input().right,1,'concurrent keyboard intent remains');
  assert.ok(!stick.capture.has(170));press('KeyD',false);
  const angle=s.view;
  mouse(root,171,'pointerdown',1,65,60);mouse(root,171,'pointermove',1,95,60);
  assert.notEqual(s.view,angle);
  const last=s.view;
  mouse(root,171,'pointermove',0,120,60);mouse(root,171,'pointermove',0,145,60);
  assert.equal(s.view,last,'uncaptured hover cannot rotate the camera');
  assert.ok(!root.capture.has(171));
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
  point(stick,172);press('KeyW');press('KeyB');
  assert.ok(!game.held.size&&!game.down.size&&!stick.capture.size);
  doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
  point(stick,172);assert.ok(game.input().forward>0);point(stick,172,'pointerup');
  press('KeyW');assert.equal(game.input().forward,1);press('KeyW',false);
}
console.log('Mouse hover after a missed release stops movement/camera only; hidden tab rejects new holds; fresh inputs work after return in three layouts.');
const cameraStart={view:s.view,pitch:s.pitch};
for(const [width,height,hz] of [[320,568,30],[844,390,120],[1280,720,60]] as const){
  canvas.clientWidth=width;canvas.clientHeight=height;game.resize();
  button('center').click();assert.equal(button('center').getAttribute('aria-keyshortcuts'),'C');
  const view=s.view, pitch=s.pitch, pos={...s.foot};
  const tick=(n:number)=>{while(n-->0)game.frame(1/hz)};
  press('KeyL');press('KeyI');tick(hz/2);
  assert.ok(Math.abs(turnDelta(s.view,view)+.85)<1e-9&&Math.abs(s.pitch-pitch-.35)<1e-9);
  assert.deepEqual(s.foot,pos,'camera keys alone never move the walker');
  press('KeyL',false);press('KeyI',false);const stopped=s.view;tick(hz/2);
  assert.equal(s.view,stopped);
  press('KeyJ');press('KeyK');tick(hz/2);
  assert.ok(Math.abs(turnDelta(s.view,view))<1e-9&&Math.abs(s.pitch-pitch)<1e-9);
  win.dispatchEvent(new Event('blur'));tick(hz/2);
  assert.ok(Math.abs(turnDelta(s.view,view))<1e-9&&Math.abs(s.pitch-pitch)<1e-9);
  press('KeyC');press('KeyC',false);
  assert.equal(s.view,s.foot.yaw);assert.equal(s.pitch,0);
}
s.view=cameraStart.view;s.pitch=cameraStart.pitch;
console.log('Camera-only I/J/K/L and C: frame-rate independent, no walking with only camera keys, release/blur and recenter at all three layouts.');
const pace=button('pace');
for(const [width,height,touch] of [[320,568,true],[844,390,true],[1280,720,false]] as const){
  canvas.clientWidth=width;canvas.clientHeight=height;game.resize();
  button('reset').click();assert.ok(pace.hidden);startKit();
  assert.equal(pace.getAttribute('aria-keyshortcuts'),'P');
  assert.equal(pace.getAttribute('aria-pressed'),'false');
  point(stick,113);assert.equal(game.input().run,true,'full throw normally sprints');
  point(stick,113,'pointerup');
  if(touch)pace.click(1);else{pace.focus();pace.click(0);assert.equal(doc.activeElement,pace);}
  assert.equal(pace.getAttribute('aria-pressed'),'true');
  point(stick,113);assert.equal(game.input().run,false);
  frames(22);assert.ok(s.walkSpeed>2&&s.walkSpeed<=3.45);
  press('ShiftLeft');assert.equal(game.input().run,true,'explicit sprint still works');
  frames(18);assert.ok(s.walkSpeed>4);
  press('ShiftLeft',false);assert.equal(game.input().run,false);
  point(stick,113,'pointerup');frames(32);assert.equal(s.walkSpeed,0);
  press('KeyP',true,true);assert.equal(pace.getAttribute('aria-pressed'),'true');
  press('KeyP');press('KeyP',false);
  assert.equal(pace.getAttribute('aria-pressed'),'false');
}
console.log('Precision walking: full-stick pace cap, voluntary sprint, no stale repeat, touch/keyboard in three layouts.');
button('reset').click();startKit();
point(stick,3);frames(90);point(stick,3,'pointerup');frames(21);
assert.ok(!button('use').disabled);button('use').click();frames(78);
assert.equal(s.active,'tank');assert.equal(game.crew.root.visible,false);
assert.ok(pace.hidden,'pace setting applies only on foot');
press('KeyP');press('KeyP',false);assert.equal(game.preciseWalk,false);
assert.ok(targets.hidden&&!game.range.guide.visible);
const rear=button('rear');
for(const [width,height,mouse] of [[320,568,false],[844,390,false],[1280,720,true]] as const){
  canvas.clientWidth=width;canvas.clientHeight=height;game.resize();frames(60);
  assert.ok(!rear.hidden);assert.equal(rear.getAttribute('aria-keyshortcuts'),'V');
  const ride=s.rides.tank,cam=game.cam,normal=cam.position.clone();
  const view=s.view,pitch=s.pitch,controls={...game.input()};
  const heading=ride.yaw, speed=ride.speed, vehiclePos=[ride.x,ride.z];
  press('KeyL');frames(28);press('KeyL',false);
  assert.ok(cam.position.distanceTo(normal)>1,'keyboard orbit moves the camera');
  assert.equal(ride.yaw,heading);assert.equal(ride.speed,speed);assert.deepEqual([ride.x,ride.z],vehiclePos);
  assert.deepEqual({...game.input()},controls,'keyboard orbit is not vehicle steering');
  button('center').click();frames(60);assert.ok(cam.position.distanceTo(normal)<.003);
  if(mouse){press('KeyV');press('KeyV',false);}else rear.click(1);
  frames(60);assert.equal(rear.getAttribute('aria-pressed'),'true');
  const back=cam.position.clone(),vx=normal.x-ride.x,vz=normal.z-ride.z;
  assert.ok(vx*(back.x-ride.x)+vz*(back.z-ride.z)<-60,'camera arrives opposite the normal view');
  assert.equal(s.view,view);assert.equal(s.pitch,pitch);assert.deepEqual({...game.input()},controls);
  press('KeyV',true,true);assert.equal(rear.getAttribute('aria-pressed'),'true');
  win.dispatchEvent(new Event('blur'));frames(60);
  assert.equal(rear.getAttribute('aria-pressed'),'false');
  assert.ok(cam.position.distanceTo(normal)<.003);
}
rear.click(1);frames(2);assert.equal(rear.getAttribute('aria-pressed'),'true');
button('center').click();frames(2);assert.equal(rear.getAttribute('aria-pressed'),'false');
console.log('Rear glance: opposite view only while driving, no steering change, restart on re-centre/blur, three layouts.');
// Interior camera is local to Slate and cannot alter a ride, contact or steering.
const cabSwitch=button('cab'),beforeCabDrive={...s.rides.tank};
for(const [width,height,touch] of [[320,568,true],[844,390,true],[1280,720,false]] as const){
  canvas.clientWidth=width;canvas.clientHeight=height;game.resize();frames(30);
  assert.equal(cabSwitch.getAttribute('aria-keyshortcuts'),'X');assert.ok(!cabSwitch.hidden);
  const ride=s.rides.tank,oldY=ride.yaw,oldXZ=[ride.x,ride.z],exterior=game.cam.position.clone();
  if(touch)cabSwitch.click(1);else{press('KeyX');press('KeyX',false);}
  frames(3);assert.equal(cabSwitch.getAttribute('aria-pressed'),'true');
  assert.ok(game.cabin.root.visible&&!game.range.tank.root.visible);
  assert.ok(game.cam.position.distanceTo(exterior)>5);
  const eye=game.cam.position.clone(),forward=new T.Vector3(Math.sin(ride.yaw),0,Math.cos(ride.yaw));
  assert.ok(game.cam.getWorldDirection(new T.Vector3()).dot(forward)>.98);
  game.cabin.root.updateMatrixWorld(true);
  // Dial corners must survive all viewport crops; this caught the first low dash.
  const hub=game.cabin.dial.position;
  for(const dx of [-.09,.09])for(const dy of [-.09,.09]){
    const p=game.cabin.root.localToWorld(new T.Vector3(hub.x+dx,hub.y+dy,hub.z)).project(game.cam);
    assert.ok(Math.abs(p.x)<.98&&Math.abs(p.y)<.98,'complete travel gauge visible at '+width+'x'+height);
  }
  // A grid through the central windshield must see out (no roof, dashboard or pillar overlap).
  const rr=new T.Raycaster();
  for(const x of [-.48,-.25,0,.25,.48])for(const y of [-.15,0,.15,.34]){
    rr.setFromCamera(new T.Vector2(x,y),game.cam);assert.equal(rr.intersectObject(game.cabin.root,true).length,0);
  }
  if(touch){point(root,185,'pointerdown',130,100);point(root,185,'pointermove',176,113);point(root,185,'pointerup',176,113);}
  else{press('KeyJ');frames(16);press('KeyJ',false);}
  frames(2);assert.ok(game.cam.position.distanceTo(eye)<1e-5);assert.ok(Math.abs(s.view)>.1);
  assert.equal(ride.yaw,oldY);assert.deepEqual([ride.x,ride.z],oldXZ);assert.equal(ride.speed,0);
  const standstill=game.cabin.dial.rotation.z;
  if(touch){point(stick,186,'pointerdown',60,2);frames(20);point(stick,186,'pointerup');}
  else{press('KeyW');frames(20);press('KeyW',false);}
  assert.ok(Math.abs(ride.speed)>.2&&Math.abs(game.cabin.dial.rotation.z-standstill)>.1);
  frames(100);
  if(touch)cabSwitch.click(1);else{press('KeyX');press('KeyX',false);}
  frames(3);assert.ok(!game.cabin.root.visible&&game.range.tank.root.visible);
  cabSwitch.click(1);frames(3);rear.click(1);frames(3);
  assert.equal(rear.getAttribute('aria-pressed'),'true');assert.equal(cabSwitch.getAttribute('aria-pressed'),'false');game.centre();
}
Object.assign(s.rides.tank,beforeCabDrive); // leave the pre-existing transfer route at its original start
cabSwitch.click(1);frames(2);assert.ok(game.cabin.root.visible);
console.log('Driver view: 3 layouts, 60 open windshield rays, keyboard and pointer motion, travel needle, chase and rear return.');
const wheel=game.range.tank.wheels[0],roll=wheel.rotation.x;
point(stick,3);frames(72);point(stick,3,'pointerup');frames(60);
assert.notEqual(wheel.rotation.x,roll);assert.notEqual(game.range.tank.links[0].off,0);
button('use').click();frames(78);assert.equal(s.active,null);assert.ok(s.badges.tank);
assert.ok(cabSwitch.hidden&&!game.cabin.root.visible&&game.range.tank.root.visible);
assert.ok(rear.hidden);press('KeyV');press('KeyV',false);assert.equal(rear.getAttribute('aria-pressed'),'false');
assert.ok(!targets.hidden&&jet.getAttribute('aria-pressed')==='true','first stamp points to the other ride');
point(stick,4,'pointerdown',117,60);frames(45);point(stick,4,'pointerup');frames(22);
point(stick,4,'pointerdown',60,117);frames(70);point(stick,4,'pointerup');frames(21);
button('use').click();frames(78);assert.equal(s.active,'jet');
// The two focusable hold controls must respond like their pointer equivalents.
const padKey=(el:El,code:string,repeat=false)=>el.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{code,repeat}));
assert.equal(padKey(button('lift'),'Space'),false,'focused climb consumes Space');
assert.equal(game.input().lift,1);
press('Space',false);assert.equal(game.input().lift,0);
assert.equal(padKey(button('lower'),'Enter'),false,'focused descend consumes Enter');
assert.equal(game.input().lift,-1);
button('lower').dispatchEvent(new Event('blur'));assert.equal(game.input().lift,0);
padKey(button('lower'),'Enter',true);assert.equal(game.input().lift,0,'repeat after losing focus does not relatch');
padKey(button('lift'),'Space');win.dispatchEvent(new Event('blur'));assert.equal(game.input().lift,0);
point(stick,6);point(button('lift'),7);frames(156);
assert.ok(s.rides.jet.y>7&&button('use').disabled);press('KeyE');press('KeyE',false);assert.equal(s.transfer,null);
point(button('lift'),7,'pointerup');point(stick,6,'pointermove',60,117);frames(180);point(stick,6,'pointerup');frames(8);
assert.ok(!button('use').disabled);button('use').click();frames(78);assert.ok(s.badges.jet&&s.badges.tank);
assert.ok(button('title').textContent.includes('2/2'));
// Actual parked fixture from backing/turning the tank beside the trainer.
button('reset').click();startKit();
Object.assign(s.rides.tank,{x:1.1094701563193372,z:-5.708507371109364,yaw:.2352510365936931});
s.foot={x:-3.248714730322807,z:-5.507053692088032,yaw:0};
tank.click();frames(8);
const blockedGate=s.closest('tank')!;
assert.ok(s.canStand(s.foot)&&s.canStand(blockedGate)&&blockedGate.distance<boardRadius);
const midway={x:(s.foot.x+blockedGate.x)/2,z:(s.foot.z+blockedGate.z)/2};
assert.ok(!s.canStand(midway),'old handover crosses a real parked body');
assert.ok(guideGroundRides(s).tank!.length>9);
assert.ok(button('use').disabled,'a nearby but blocked door cannot look ready');
assert.equal(button('use').getAttribute('aria-keyshortcuts'),null);
assert.equal(button('handover-notice').getAttribute('role'),'status');
assert.equal(button('handover-notice').textContent,'');
button('use').click();press('KeyE');press('KeyE',false);frames(5);
assert.equal(s.transfer,null,'no through-body step via button or keyboard');
assert.ok(!s.swap('tank'),'the state must enforce the same approach rule');
const clearGate=s.entrances('tank').find(g=>g.side!==blockedGate.side)!;
s.foot={x:clearGate.x,z:clearGate.z,yaw:0};
frames(8);assert.ok(!button('use').disabled&&tank.textContent.includes('在此'));
assert.equal(button('use').getAttribute('aria-keyshortcuts'),'E Enter');
assert.match(button('handover-notice').textContent,/上车位置/);
button('use').click();frames(7);
assert.match(button('use').textContent,/登乘中/);
assert.equal(button('use').getAttribute('aria-keyshortcuts'),null);
frames(71);assert.equal(s.active,'tank');
assert.match(button('use').textContent,/下车/);

// First-time portrait route: select aircraft first, follow the painted turn
// using only the production pointer input, then tap the same boarding control.
button('reset').click();canvas.clientWidth=390;canvas.clientHeight=844;game.resize();startKit();
jet.click();frames(4);
point(stick,17,'pointerdown',60,60);
let touchFrames=0,minX=0,ignoredNearbyTank=false;
for(;touchFrames<720&&button('use').disabled;touchFrames+=5){
  const p=guideGroundRides(s).jet!.points[1];
  const x=p.x-s.foot.x,z=p.z-s.foot.z,d=Math.hypot(x,z);
  const r=120*.34*(.09+.87*Math.min(.80,d*.78))/Math.max(1e-5,d);
  point(stick,17,'pointermove',60-x*r,60-z*r);
  frames(5);minX=Math.min(minX,s.foot.x);
  if(!ignoredNearbyTank&&s.closest('tank')!.distance<boardRadius){
    ignoredNearbyTank=true;
    press('KeyE');press('KeyE',false);assert.ok(!s.transfer,'selected aircraft must not board the other ride');
  }
}
point(stick,17,'pointerup');
assert.ok(ignoredNearbyTank&&touchFrames<600&&minX<-2.5&&!button('use').disabled);
assert.ok(button('use').textContent.includes('登机'));
assert.match(button('handover-notice').textContent,/登机位置/);
button('use').click();frames(78);
assert.equal(s.active,'jet');assert.ok(targets.hidden&&!game.range.guide.visible);
// Complete the new 320px route using the real on-screen controls.
button('reset').click();canvas.clientWidth=320;canvas.clientHeight=568;game.resize();
const mode=game.modeButtons.inspection,freeMode=game.modeButtons.free;
assert.equal(freeMode.getAttribute('aria-pressed'),'true');
mode.click();assert.equal(mode.getAttribute('aria-pressed'),'true');
startKit();assert.ok(game.course&&game.range.coursePaints.tank.visible&&!game.range.coursePaints.jet.visible);
for(const group of Object.values(game.range.coursePaints) as T.Group[])
  group.traverse((o:any)=>{if(o.isInstancedMesh){instances++;o.addEventListener('dispose',()=>retired++);}});
const followTouch=(kind:Ride,id:number)=>{
  point(stick,id,'pointerdown',60,60);
  for(let j=0;j<1100&&!s.boardingGate(kind);j+=4){
    const p=guideGroundRides(s)[kind]!.points[1];
    const x=p.x-s.foot.x,z=p.z-s.foot.z,d=Math.hypot(x,z);
    const r=120*.34*(.09+.87*Math.min(.96,d*.74))/Math.max(1e-5,d);
    point(stick,id,'pointermove',60-x*r,60-z*r);frames(4);
  }
  point(stick,id,'pointerup');frames(11);assert.ok(s.closest(kind)!.distance<boardRadius);
  assert.ok(!button('use').disabled);
  assert.match(button('status').textContent,kind==='tank'?/第一站 A/:/第二站 B/);
  button('use').click();frames(76);assert.equal(s.active,kind);
};
const course:InspectionCourse=game.course,retryB=button('retry-b');
assert.ok(retryB.hidden);
// Standing at the wrong ride should retain the current course objective.
const spawn={...s.foot};
const wrong=s.entrances('jet')[0];s.foot={x:wrong.x,z:wrong.z,yaw:0};
jet.click();frames(3);assert.ok(!button('use').disabled);
assert.match(button('status').textContent,/第一站 A .*先上坦克/);
assert.match(button('use').textContent,/登机/);
s.foot=spawn;tank.click();frames(3);
const t0=course.elapsed;doc.hidden=true;frames(90);assert.equal(course.elapsed,t0);doc.hidden=false;
followTouch('tank',32);
point(stick,33);frames(155);point(stick,33,'pointerup');frames(85);
assert.ok(inCourseZone(s.rides.tank,'tank')&&!button('use').disabled);
button('use').click();frames(76);
assert.equal(course.phase,'jet');assert.ok(!game.range.coursePaints.tank.visible&&game.range.coursePaints.jet.visible);
assert.equal(jet.getAttribute('aria-pressed'),'true');
followTouch('jet',34);
const tapToggle=button('flight-toggle'),tapRise=game.tapButtons.climb as El,
  tapRelease=game.tapButtons.coast as El,tapLand=game.tapButtons.land as El;
const tap=(el:El,id:number)=>{
  assert.ok(!game.down.size,'a single pointer must be enough');
  point(el,id,'pointerdown');point(el,id,'pointerup');el.click();
  assert.ok(!game.down.size,'click must not leave a simulated held pointer');
};
const initialJet={...s.rides.jet};
assert.ok(!tapToggle.hidden&&button('flight-pad').hidden);
// Baseline: pressing climb alone in manual mode is thrust-free.
point(button('lift'),35);frames(90);point(button('lift'),35,'pointerup');
assert.deepEqual(s.rides.jet,initialJet);
tap(tapToggle,40);
assert.equal(root.dataset.flightInput,'tap');assert.equal(tapToggle.getAttribute('aria-pressed'),'true');
assert.equal(stick.getAttribute('aria-label'),'转向摇杆');assert.ok(button('row').hidden&&!button('flight-pad').hidden);
tap(tapRise,41);
assert.deepEqual(game.input(),{forward:1,right:0,run:false,lift:1});
frames(213);
assert.ok(s.rides.jet.y>4&&button('use').disabled);
tap(tapLand,42);
assert.deepEqual(game.input(),{forward:-1,right:0,run:false,lift:-1});
frames(224);
assert.ok(inCourseZone(s.rides.jet,'jet')&&!button('use').disabled);
assert.equal(game.tapFlight,'coast','completed approach releases retained braking');
button('use').click();frames(76);
assert.equal(root.dataset.screen,'score');assert.ok(course.result&&!button('score').hidden);
assert.equal(button('score').focusCount,1,'new score receives keyboard and screen-reader focus');
assert.equal(button('score').getAttribute('aria-describedby'),'gp-score-total gp-score-best');
assert.equal(button('score-total').textContent,courseTime(course.result!.time));
assert.ok(!game.range.coursePaints.tank.visible&&!game.range.coursePaints.jet.visible);
const record=course.result!.time,floor={...s.foot};
assert.equal(Number(store.get(recordKey)),record,'clean finish saves immediately, without clicking retry');
assert.equal(writes,1);
assert.equal(button('score-note').textContent,'刷新个人最佳');
press('KeyW');frames(90);press('KeyW',false);assert.deepEqual(s.foot,floor);assert.equal(course.elapsed,record);
assert.equal(button('score').focusCount,1,'frozen score must not steal focus repeatedly');
// Compare manual two-point flight and one-touch input at the same frame rates.
const controlTrials=[];
const resetJet=(width:number)=>{
  button('reset').click();freeMode.click();canvas.clientWidth=width;canvas.clientHeight=width===320?568:844;game.resize();startKit();
  jet.click();frames(3);
  const door=s.entrances('jet')[0];s.foot={x:door.x,z:door.z,yaw:0};frames(7);
  button('use').click();frames(76);assert.equal(s.active,'jet');
};
const runFlight=(hz:number,withTap:boolean)=>{
  resetJet(hz===60?390:320);
  if(game.tapEnabled!==withTap)tap(tapToggle,130);
  assert.match(button('objective').textContent,withTap?/点「升高」/:/按住升高/);
  for(let i=0;i<3;i++)game.frame(1/hz);
  const run=(seconds:number)=>{for(let i=0;i<Math.round(hz*seconds);i++)game.frame(1/hz);};
  if(withTap)tap(tapRise,131);
  else{point(stick,131);point(button('lift'),132);}
  run(3.55);const air={...s.rides.jet};assert.ok(air.y>4);
  if(withTap)tap(tapLand,133);
  else{
    point(button('lift'),132,'pointerup');point(stick,131,'pointermove',60,117);
  }
  run(4.0);
  if(!withTap)point(stick,131,'pointerup');
  assert.ok(s.canLeave&&s.lastJetTouchdown&&inCourseZone(s.lastJetTouchdown,'jet'));
  return {air,stop:{...s.rides.jet},contact:s.lastJetTouchdown};
};
for(const hz of [30,60,120]){
  assert.deepEqual(runFlight(hz,true),runFlight(hz,false),'latched and held input use identical trajectory at '+hz+' Hz');
  controlTrials.push(hz);
}
resetJet(390);if(!game.tapEnabled)tap(tapToggle,134);
// A cancelled touch and dragging the steer control never activates a command.
point(tapRise,135,'pointerdown');point(tapRise,135,'pointercancel');frames(4);
assert.equal(game.tapFlight,'coast');
point(stick,136,'pointerdown',60,-120);frames(17);
assert.equal(game.input().forward,0);assert.equal(game.input().right,0);
point(stick,136,'pointermove',98,-120);frames(15);
assert.ok(Math.abs(s.rides.jet.yaw)>.01);assert.equal(game.input().forward,0);
point(stick,136,'lostpointercapture');assert.equal(game.input().right,0);
tap(tapRise,137);tap(tapRelease,138);assert.equal(game.tapFlight,'coast');
tap(tapRise,139);tap(tapRise,140);assert.equal(game.tapFlight,'coast');
tap(tapRise,141);press('KeyS');assert.equal(game.tapFlight,'coast');
assert.equal(game.input().forward,-1);press('KeyS',false);assert.equal(game.input().forward,0);
for(const [receiver,event] of [[win,'blur'],[win,'pagehide'],[doc,'visibilitychange']] as const){
  tap(tapRise,142);frames(2);assert.equal(game.tapFlight,'climb');
  receiver.dispatchEvent(new Event(event));frames(6);
  assert.equal(game.tapFlight,'coast');assert.equal(game.input().lift,0);
}
tap(tapRise,143);doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));frames(12);doc.hidden=false;
assert.equal(game.tapFlight,'coast');assert.equal(game.input().forward,0);
tap(tapRise,144);canvas.clientHeight+=19;game.resize();frames(10);
assert.equal(game.tapFlight,'coast');assert.equal(game.input().forward,0);
tap(tapRise,145);tap(tapToggle,146);
assert.ok(button('flight-pad').hidden&&!button('row').hidden&&!game.tapEnabled&&game.tapFlight==='coast');
point(stick,147);frames(3);assert.equal(game.input().forward,1);point(stick,147,'pointercancel');
assert.ok(!game.down.size&&game.input().forward===0);
tap(tapToggle,148);tap(tapRise,149);press('KeyR');press('KeyR',false);frames(2);
assert.ok(s.choosing&&s.active===null&&game.tapFlight==='coast'&&tapToggle.hidden);
console.log('One-touch flight: full 320px inspection, exact manual-flight comparison at',controlTrials,
  'and cancellation, steering-only, accidental-cancel, visibility, resize, reset and manual override checks.');
mode.click();startKit();
assert.equal(game.course.bestBefore,record);assert.equal(root.dataset.screen,'walk');
assert.ok(game.course.elapsed<.04&&game.course.count===0&&!s.badges.jet&&retryB.hidden);

const assisted:InspectionCourse=game.course;
followTouch('tank',52);
point(stick,53);frames(155);point(stick,53,'pointerup');frames(85);
button('use').click();frames(76);assert.equal(assisted.phase,'jet');
assert.ok(!retryB.hidden&&retryB.getAttribute('aria-keyshortcuts')==='B');
const stop=s.exportCheckpoint();assert.ok(stop);
followTouch('jet',54);
if(game.tapEnabled)tap(tapToggle,150); // Also verify the original panel after opting out.
point(stick,55);point(button('lift'),56);frames(126);
point(button('lift'),56,'pointerup');point(stick,55,'pointermove',60,117);frames(130);
assert.ok(s.canLeave&&assisted.touchdownAttempted&&!assisted.touchedInZone);
assert.ok(button('objective').textContent.includes('落点不在 B'));
const beforeRetry=assisted.elapsed;
// Both pointer and keyboard releases are required when rewinding in the yard.
press('KeyW');press('KeyB');press('KeyB',false);
assert.ok(!s.active&&!s.transfer&&!game.down.size&&!game.held.size&&!stick.capture.size);
assert.ok(!s.lastJetTouchdown&&s.badges.tank&&assisted.retries===1&&s.canStand(s.foot));
assert.deepEqual(s.exportCheckpoint(),stop);assert.equal(assisted.elapsed,beforeRetry);
assert.equal(root.dataset.screen,'walk');assert.ok(button('status').textContent.includes('A 已保留'));
assert.ok(jet.getAttribute('aria-pressed')==='true'&&game.range.guide.visible);
canvas.clientWidth=390;canvas.clientHeight=844;game.resize();frames(5);
followTouch('jet',57);
point(stick,58);point(button('lift'),59);frames(213);
point(button('lift'),59,'pointerup');point(stick,58,'pointermove',60,117);frames(214);
point(stick,58,'pointermove',60,2);frames(238);point(stick,58,'pointermove',60,117);frames(142);point(stick,58,'pointerup');frames(4);
assert.ok(s.canLeave&&assisted.touchedInZone&&!inCourseZone(s.rides.jet,'jet'));
assert.ok(button('objective').textContent.includes('已滑出 B'));
const overshot=assisted.elapsed;
retryB.click();frames(8);
assert.ok(!s.active&&s.badges.tank&&!s.badges.jet&&!s.lastJetTouchdown&&assisted.retries===2);
assert.equal(root.dataset.screen,'walk');assert.ok(Math.abs(assisted.elapsed-overshot-8/60)<1e-7);
followTouch('jet',60);
point(stick,61);point(button('lift'),62);frames(213);
point(button('lift'),62,'pointerup');point(stick,61,'pointermove',60,117);frames(214);point(stick,61,'pointerup');frames(9);
button('use').click();frames(76);
assert.equal(root.dataset.screen,'score');
assert.ok(assisted.result&&assisted.result.time>=overshot&&assisted.best===record&&!assisted.record);
assert.ok(button('score-note').textContent.includes('B 重试 2 次')&&retryB.hidden);
assert.equal(writes,1,'assisted finish must never touch the saved record');
button('retry').focus();button('retry').click(0);frames(2);assert.ok(doc.activeElement===game.targetButtons.tank,'keyboard retry focuses the active walk controls');assert.equal(game.course.bestBefore,record);
console.log('Station B: 320px keyboard recovery after missed landing; 390px touch retry after overshoot; original time, checkpoint and clean record preserved.');

point(stick,91);frames(90);point(stick,91,'pointerup');frames(14);
assert.ok(!button('use').disabled);button('use').click();frames(10);assert.ok(s.transfer);
press('KeyR');press('KeyR',false);frames(3);
assert.ok(s.choosing&&!s.transfer&&!s.active&&!game.course,'keyboard reset is also available mid-handover');
assert.ok(!stick.capture.size&&game.down.size===0&&root.dataset.screen==='kit');
button('reset').click();freeMode.click();assert.equal(freeMode.getAttribute('aria-pressed'),'true');
press('KeyR');press('KeyR',false);press('Digit2');press('Digit2',false);press('Enter');press('Enter',false);
assert.equal(s.gear,'pack');press('KeyW');press('ShiftLeft');frames(90);press('KeyW',false);press('ShiftLeft',false);frames(23);
press('KeyE');press('KeyE',false);frames(75);assert.equal(s.active,'tank');

// Launch the independent drill from the same production menu, using mouse,
// keyboard and mobile pointer controls without a single course-record write.
button('reset').click();
const landMode=game.modeButtons.landing as El,straightEntry=game.entryButtons.straight as El,
  offsetEntry=game.entryButtons.offset as El,restart=button('restart-landing');
canvas.clientWidth=1280;canvas.clientHeight=720;game.resize();
assert.ok(button('entry-options').hidden);
landMode.focus();landMode.click(0);
assert.equal(doc.activeElement,landMode);
assert.equal(landMode.getAttribute('aria-pressed'),'true');
assert.ok(!button('entry-options').hidden&&straightEntry.getAttribute('aria-pressed')==='true');
button('go').focus();button('go').click(0);frames(2);
assert.equal(doc.activeElement,restart);
assert.equal(root.dataset.screen,'jet');
assert.equal(game.course,null);assert.equal(game.landing.entry,'straight');
assert.equal(button('landing-progress').getAttribute('role'),'status');
assert.match(button('landing-progress').textContent,/接地：待完成 · 停稳：待完成/);
assert.ok(button('clock').hidden&&!restart.hidden&&retryB.hidden&&button('use').hidden);
assert.ok(game.range.coursePaints.jet.visible&&!game.range.coursePaints.tank.visible);
const apronCentre=new T.Vector3(-7.25,.04,125).project(game.cam);
assert.ok(Math.abs(apronCentre.x)<.8&&Math.abs(apronCentre.y)<.85,'target is framed from straight start');
press('KeyS');frames(65);
assert.ok(s.rides.jet.y<20&&s.rides.jet.y>0);
press('KeyB');press('KeyB',false);
assert.ok(!game.held.size&&!game.down.size&&!game.landing.result&&s.rides.jet.y===20);
press('KeyS');frames(220);press('KeyS',false);
assert.ok(game.landing.result.contactInB&&game.landing.result.parkedInB);
assert.equal(root.dataset.screen,'score');
assert.equal(doc.activeElement,button('score'));
assert.match(button('score-note').textContent,/在 B 内接地并停稳/);
assert.ok(button('splits').hidden&&restart.hidden);
assert.equal(button('score').getAttribute('aria-label'),'降落结果');
assert.equal(button('score').getAttribute('aria-describedby'),'gp-score-best gp-landing-readings');
assert.ok(button('score-total').hidden&&!button('landing-review').hidden&&button('landing-progress').hidden);
assert.equal(button('landing-plot').getAttribute('aria-hidden'),'true');
const assertReview=(touch:string,park:string)=>{
  const result=game.landing.result;
  for(const [prefix,label,pos] of [['contact',touch,result.contact],['stop',park,result.parked]] as const){
    const marker=landingMarker(pos);
    assert.equal(button('landing-'+prefix+'-text').textContent,label+' · '+marker.distance+' m');
    assert.equal(button('landing-'+prefix).style.left,marker.left+'%');
    assert.equal(button('landing-'+prefix).style.top,marker.top+'%');
  }
};
assertReview('B 内','B 内');
assert.equal(writes,1);assert.equal(Number(store.get(recordKey)),record);

// Offset approach misses if the same centered control input is used. An
// initial steering command via touch must change the result, not just the HUD.
canvas.clientWidth=320;canvas.clientHeight=568;game.resize();
button('reset').click();
tap(offsetEntry,201);assert.equal(offsetEntry.getAttribute('aria-pressed'),'true');
tap(button('go'),202);frames(2);
assert.equal(game.landing.entry,'offset');
assert.ok(!button('landing-progress').hidden);
assert.match(button('landing-progress').textContent,/停稳：待完成/);
const sideX=s.rides.jet.x;
assert.equal(sideX,-25.25);
if(!game.tapEnabled)tap(tapToggle,203);
tap(tapLand,204);frames(215);
assert.equal(root.dataset.screen,'score');
assert.ok(!game.landing.result.contactInB);
assert.match(button('score-note').textContent,/接地点在 B 外/);
assertReview('B 外','B 外');
tap(button('retry'),205);frames(2);
assert.ok(button('landing-review').hidden);
assert.equal(root.dataset.screen,'jet');
assert.equal(s.rides.jet.x,sideX);
assert.ok(!game.landing.result&&game.tapFlight==='coast');
tap(tapLand,206);
point(stick,207,'pointerdown',2,60);frames(33);
point(stick,207,'pointerup',2,60);frames(200);
assert.ok(game.landing.result.contactInB&&game.landing.result.parkedInB);
assert.equal(root.dataset.screen,'score');
assert.equal(writes,1);assert.equal(Number(store.get(recordKey)),record);
tap(button('free'),208);assert.equal(root.dataset.screen,'walk');
assert.ok(!game.landing&&!game.course&&button('score').hidden&&!button('use').hidden);

// A contact inside and a stop outside must show two different outcomes,
// even on a short landscape display. Switch away and leave no stale debrief.
canvas.clientWidth=844;canvas.clientHeight=390;game.resize();
button('reset').click();
landMode.click();button('go').click();frames(2);
Object.assign(s.rides.jet,{x:-7.25,z:175,y:0,speed:2});
s.lastJetTouchdown={x:-7.25,z:170};
game.sync();
assert.match(button('landing-progress').textContent,/接地：B 内 · 滑行：B 内/);
s.rides.jet.z=245;game.sync();
assert.match(button('landing-progress').textContent,/接地：B 内 · 滑行：B 外/);
s.rides.jet.speed=0;
game.landing.tick(s);game.sync();
assertReview('B 内','B 外');
assert.match(button('score-note').textContent,/滑出了青框.*图外点贴边/);
assert.equal(button('landing-stop').style.left,'95%');
press('KeyB');press('KeyB',false);frames(2);
assert.ok(button('landing-review').hidden&&root.dataset.screen==='jet');
assert.equal(writes,1);assert.equal(Number(store.get(recordKey)),record);
console.log('Landing UI: 1280×720 keyboard finish/restart; 320×568 touch miss, repeat and corrected finish; original record unchanged.');


function skyRings(){
  const airMode=game.modeButtons['air-gates'] as El,airRetry=button('restart-air');
  const visual=()=>game.range.airRings.filter((m:T.Mesh)=>m.visible).map((m:T.Mesh)=>m.name);
  for(const [width,height,hz,touch] of [[1280,720,30,false],[320,568,60,true],[844,390,120,false]] as const){
    canvas.clientWidth=width;canvas.clientHeight=height;game.resize();
    button('reset').click();
    airMode.focus();airMode.click(touch?1:0);
    assert.equal(airMode.getAttribute('aria-pressed'),'true');
    assert.ok(game.entries.hidden);
    const go=button('go');go.focus();go.click(touch?1:0);
    assert.equal(root.dataset.mode,'air-gates');
    assert.equal(root.dataset.screen,'jet');
    assert.equal(doc.activeElement,touch?doc.body:airRetry);
    assert.ok(!game.course&&!game.landing&&button('use').hidden&&!airRetry.hidden&&!button('clock').hidden);
    assert.ok(Object.values(game.range.coursePaints).every((p:any)=>!p.visible));
    assert.deepEqual(visual(),['solo sky ring 1','solo sky ring 2']);
    game.frame(0);
    const heightGuide=button('gate-height'),readout=button('gate-height-text'),marker=button('gate-height-marker');
    assert.equal(heightGuide.hidden,false);
    assert.equal(heightGuide.dataset.zone,'band');
    assert.equal(readout.textContent,'高度 26 / 26 m · 高度对正');
    assert.equal(marker.style.left,'50%');
    const progress=button('ring-progress'),chips=game.ringChips;
    assert.equal(progress.hidden,false);
    assert.deepEqual(chips.map((c:El)=>c.textContent),['1 ◇','2','3']);
    // Simulate an inaccurate approach without advancing the course clock; advisory only.
    s.rides.jet.y=8;game.sync();
    assert.equal(heightGuide.dataset.zone,'low');assert.match(readout.textContent,/升高/);assert.equal(marker.style.left,'4%');
    s.rides.jet.y=44;game.sync();
    assert.equal(heightGuide.dataset.zone,'high');assert.match(readout.textContent,/降低/);assert.equal(marker.style.left,'96%');
    s.rides.jet.y=26;const startZ=s.rides.jet.z;s.rides.jet.z=airGates[0].z+1;game.sync();
    assert.equal(heightGuide.hidden,true,'no altitude direction while circling behind a missed ring');
    s.rides.jet.z=startZ;game.sync();assert.equal(heightGuide.hidden,false);
    assert.equal(game.airCourse.elapsed,0);
    const projection=new T.Vector3(0,27.9,-15).project(game.cam);
    assert.ok([projection.x,projection.y].every(v=>Math.abs(v)<.85));
    const sim=(n:number)=>{for(let j=0;j<n;j++)game.frame(1/hz);};
    // Coasting needs no keys, but it can only clear ring 1.
    sim(7*hz);assert.equal(game.airCourse.count,1);assert.ok(!game.airCourse.result);
    assert.deepEqual(visual(),['solo sky ring 2','solo sky ring 3']);
    assert.match(chips[0].textContent,/^1 ✓ /);
    assert.equal(chips[0].dataset.phase,'done');assert.equal(chips[1].textContent,'2 ◇');
    const oldAir=game.airCourse,oldPos=s.rides.jet.z;
    const restart=()=>{if(touch)tap(airRetry,714);else{press('KeyB');press('KeyB',false);}};
    restart();
    assert.equal(game.airCourse,oldAir);assert.equal(s.rides.jet.z,oldPos);
    assert.match(airRetry.textContent,/再按一次/);
    oldAir.elapsed+=4.01;game.sync();assert.doesNotMatch(airRetry.textContent,/再按一次/);
    restart();assert.equal(game.airCourse,oldAir);
    press('KeyR');press('KeyR',false);
    assert.equal(game.airCourse,oldAir,'a different reset action does not confirm a restart');
    assert.match(button('reset').textContent,/再按一次/);
    restart();assert.equal(game.airCourse,oldAir,'switching back requires confirmation again');
    if(!touch){point(stick,711,'pointerdown',97,60);press('KeyW');}
    restart();
    assert.ok(!game.held.size&&!game.down.size&&!stick.capture.size);
    assert.equal(game.airCourse.elapsed,0);
    assert.equal(s.rides.jet.z,-86);
    assert.equal(game.airCourse.count,0);
    assert.deepEqual(chips.map((c:El)=>c.textContent),['1 ◇','2','3']);
    doc.hidden=true;sim(hz);doc.hidden=false;
    assert.equal(game.airCourse.elapsed,0);
    if(touch&&game.tapEnabled)tap(tapToggle,712);
    if(touch)point(stick,713,'pointerdown',60,60);
    const prior=store.has(airKey)?JSON.parse(store.get(airKey)!):null,priorWrites=airWrites;
    let heldKey='',frames=0;
    for(;!game.airCourse.result&&frames<18*hz;frames++){
      const g=airGates[game.airCourse.count],v=s.rides.jet;
      const target=Math.atan2(g.x-v.x,g.z-v.z);
      const steer=Math.min(1,Math.max(-1,-4*turnDelta(target,v.yaw)));
      if(touch)
        point(stick,713,'pointermove',60+120*.34*(.09+.87*Math.abs(steer))*Math.sign(steer),60);
      else{
        const key=Math.abs(steer)<.29?'':steer>0?'KeyD':'KeyA';
        if(key!==heldKey){if(heldKey)press(heldKey,false);if(key)press(key);heldKey=key;}
      }
      sim(1);
    }
    if(heldKey)press(heldKey,false);
    if(touch)point(stick,713,'pointerup');
    assert.ok(game.airCourse.result?.complete,'three gates by manual '+(touch?'touch':'keyboard')+' at '+hz+' Hz');
    assert.ok(game.airCourse.result.time>8&&game.airCourse.result.time<14);
    assert.equal(game.airCourse.result.gates,3);
    assert.equal(root.dataset.screen,'score');
    assert.equal(heightGuide.hidden,true);
    assert.equal(doc.activeElement,button('score'));
    assert.match(button('score-note').textContent,/本机最佳/);
    assert.ok(!game.airTiming.hidden);
    assert.equal(button('score').attrs['aria-describedby'],'gp-score-total gp-score-best gp-air-splits');
    const c=game.airCourse.result.crossings as number[],finished=c.at(-1)!;
    assert.equal(finished,Math.round(game.airCourse.result.time*100));
    assert.ok(c[0]>0&&c[0]<c[1]&&c[1]<c[2]);
    const splits=airGateSplits(c);
    assert.equal(splits.reduce((a,b)=>a+b,0),finished);
    assert.deepEqual(game.airSplitRows.map((r:any)=>r.time.textContent),splits.map(v=>courseTime(v/100)));
    const saved=JSON.parse(store.get(airKey)!) as number[];
    assert.equal(saved.at(-1),Math.min(finished,prior?.at(-1)??Infinity));
    assert.equal(airWrites-priorWrites,Number(finished<(prior?.at(-1)??Infinity)));
    assert.equal(game.airSplitRows.every((r:any)=>r.delta.hidden),!prior);
    if(prior)assert.deepEqual(game.airSplitRows.map((r:any)=>r.delta.textContent),splits.map((v,i)=>{
      const delta=v-airGateSplits(prior)[i];
      return delta===0?'持平':(delta<0?'−':'+')+courseTime(Math.abs(delta)/100);
    }));
    assert.equal(button('score-total').textContent,courseTime(game.airCourse.result.time));
    assert.deepEqual(visual(),[]);
    assert.equal(writes,1);assert.equal(Number(store.get(recordKey)),record);
    button('retry').click(0);assert.equal(doc.activeElement,airRetry);
    assert.ok(button('score').hidden&&!airRetry.hidden&&!heightGuide.hidden);
    if(!game.tapEnabled)tap(tapToggle,714);
    tap(tapLand,715);sim(4*hz);
    assert.ok(game.airCourse.result&&!game.airCourse.result.complete);
    assert.match(button('score-note').textContent,/提前落地不计纪录/);
    assert.equal(game.airSplitRows[2].time.textContent,'未通过');
    assert.ok(!game.airTiming.hidden);
    assert.deepEqual(JSON.parse(store.get(airKey)!),saved);
    assert.equal(airWrites-priorWrites,Number(finished<(prior?.at(-1)??Infinity)));
    tap(button('free'),716);
    assert.equal(root.dataset.screen,'walk');
    assert.ok(!game.course&&!game.landing&&!game.airCourse&&game.airTiming.hidden&&heightGuide.hidden);
    assert.equal(writes,1);
  }
}
for(const [a,b,passes] of [
  [{x:0,y:26,z:-16},{x:0,y:26,z:-13},true],
  [{x:0,y:26,z:-13},{x:0,y:26,z:-16},false],
  [{x:0,y:26,z:-15},{x:0,y:26,z:-14},false],
  [{x:0,y:0,z:-16},{x:0,y:0,z:-13},false],
  [{x:12,y:34,z:-16},{x:12,y:34,z:-13},false],
  [{x:40,y:26,z:-16},{x:0,y:26,z:-13},false],
  [{x:0,y:26,z:-16},{x:NaN,y:26,z:-13},false],
  [{x:-13,y:26,z:-16},{x:-13,y:26,z:-13},true],
] as const)assert.equal(crossAirGate(a,b,airGates[0])!==null,passes);
// Crossing times fall in the middle of the frame, not at the frame end.
const airS=new GroundState(),drill=new AirGatePractice(airS),vehicle=airS.rides.jet;
for(const [i,g] of airGates.entries()){
  Object.assign(vehicle,{x:g.x,y:g.y,z:g.z-2});
  drill.tick(airS,.10);
  vehicle.z=g.z+2;
  drill.tick(airS,.10);
  assert.equal(drill.count,i+1);
}
assert.equal(drill.result?.complete,true);
assert.deepEqual(drill.result?.crossings,[15,35,55]);
assert.deepEqual(airGateSplits(drill.result!.crossings),[15,20,20]);
assert.equal(Math.round(drill.result!.time*100),55);
vehicle.y=0;drill.tick(airS,.10);
assert.deepEqual(drill.result!.crossings,[15,35,55],'a finished attempt stays frozen');
skyRings();
console.log('Sky rings: ordered geometric crossings, neutral-input miss, keyboard + touch steering, retry and landing debrief; apron records unchanged at 30/60/120 Hz.');
// Untimed observation mode is independent from both record lanes and from boarding.
const beforeSurvey=[writes,airWrites,...store];
for(const [width,height,touch] of [[320,568,true],[844,390,true],[1280,720,false]] as const){
  canvas.clientWidth=width;canvas.clientHeight=height;game.resize();
  button('reset').click();
  const mode=game.modeButtons.survey as El;
  if(touch){tap(mode,301);tap(button('go'),302);}
  else{mode.focus();mode.click(0);button('go').click(0);assert.equal(doc.activeElement,button('center'));}
  assert.equal(root.dataset.screen,'walk');
  assert.equal(s.view,Math.PI);
  assert.ok(button('targets').hidden&&button('clock').hidden&&button('use').disabled);
  const signs=game.range.surveySigns as T.Group[];
  assert.ok(signs.every(g=>g.visible));
  const signal=(index:number)=>signs[index].userData.surveySignal;
  const plates=(index:number)=>signs[index].children.slice(-2).map(c=>(c as T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>).material.map!);
  const first=surveyPosts.findIndex(p=>p.id===game.survey.nearest(s).id);
  assert.equal(signal(first),'next');
  assert.equal(signs.filter(g=>g.userData.surveySignal==='next').length,1);
  const custom=(first+1)%3, pin=game.surveyButtons[custom] as El;
  const nearest=game.surveyButtons[first] as El,shortcut='Digit'+(custom+1);
  assert.equal(nearest.getAttribute('aria-current'),'true');
  assert.equal(nearest.getAttribute('aria-pressed'),'false','nearest guidance need not pin a target');
  assert.equal(pin.getAttribute('aria-keyshortcuts'),String(custom+1));
  if(touch)tap(pin,321);else{press(shortcut);press(shortcut,false);}
  assert.equal(pin.getAttribute('aria-current'),'true');
  assert.equal(nearest.getAttribute('aria-current'),'false');
  press(shortcut,true,true);press(shortcut,false);
  assert.equal(pin.getAttribute('aria-pressed'),'true','holding a shortcut must not toggle the selection');
  assert.equal(pin.getAttribute('aria-pressed'),'true');
  assert.match(button('objective').textContent,new RegExp(' '+surveyPosts[custom].id+' +'));
  assert.equal(signal(custom),'next');
  assert.equal(signs.filter(g=>g.userData.surveySignal==='next').length,1);
  if(touch)tap(pin,322);else{press(shortcut);press(shortcut,false);}
  assert.equal(pin.getAttribute('aria-pressed'),'false');
  assert.equal(nearest.getAttribute('aria-current'),'true');
  assert.equal(signal(first),'next');
  const unchanged=plates(first).map(t=>t.version);
  frames(25);
  assert.deepEqual(plates(first).map(t=>t.version),unchanged,'idle must not keep uploading plate textures');
  press('KeyE');press('KeyE',false);
  assert.equal(game.survey.logged.size,0,'out of range or repeated E records nothing');
  const walkTo=(axis:'x'|'z',target:number)=>{
    const sign=Math.sign(target-s.foot[axis]);
    if(!sign)return;
    const key=axis==='x'?(sign>0?'KeyD':'KeyA'):(sign>0?'KeyS':'KeyW');
    const dx=axis==='x'?sign*26:0,dy=axis==='z'?sign*26:0;
    if(touch)point(stick,304,'pointerdown',60+dx,60+dy);else press(key);
    let ticks=0;
    while((target-s.foot[axis])*sign>.11&&ticks<1400){frames();ticks++;}
    assert.ok(ticks<1400,'real route must be reachable without clipping or teleporting');
    if(touch)point(stick,304,'pointerup');else press(key,false);
    frames(15);
    assert.ok(Math.abs(target-s.foot[axis])<.27);
  };
  game.scan.open=true;
  if(!game.scanNear)game.scanRange.click(0);
  if(game.scanQuick)game.scanMode.click(0);
  game.drawScan();
  assert.deepEqual(game.scanMarks.map((x:El)=>x.hidden),[false,true,false]);
  game.scanRange.click(0);
  assert.ok(game.scanMarks.every((x:El)=>!x.hidden));
  game.scanMode.click(0);
  assert.equal(game.scan.dataset.style,'quick');
  assert.equal(game.survey.logged.size,0);
  // Follow an intentionally non-alphabetical C → B → A without leaving the south apron.
  for(const [i,index] of [2,1,0].entries()){
    const post=surveyPosts[index];
    const selected=game.surveyButtons[index] as El;
    selected.click(0);
    assert.equal(selected.getAttribute('aria-pressed'),'true');
    walkTo('z',post.z);
    walkTo('x',post.x);
    assert.ok(game.survey.canLog(s)&&!button('use').disabled);
    assert.equal(signal(index),'ready');
    const textures=plates(index);
    const versions=textures.map(t=>t.version);
    if(touch)tap(button('use'),305);
    else{press('KeyE');press('KeyE',false);}
    assert.equal(game.survey.logged.size,i+1);
    if(i<2)assert.equal(game.scanMarks[index].hidden,true);
    else assert(game.scan.hidden&&!game.scan.open,'completed course closes the scan');
    assert.equal(signal(index),'logged');
    assert.equal(game.survey.preferred,null);
    assert.equal(selected.disabled,true);
    assert.equal(selected.getAttribute('aria-pressed'),'false');
    assert.equal(selected.getAttribute('aria-current'),'false');
    assert.equal(selected.getAttribute('aria-keyshortcuts'),null);
    press('Digit'+(index+1));press('Digit'+(index+1),false);
    assert.equal(game.survey.preferred,null,'completed posts cannot be repinned by shortcut');
    assert.deepEqual(plates(index),textures,'recording reuses existing plate textures');
    assert.deepEqual(textures.map(t=>t.version),versions.map(v=>v+1));
    press('KeyE');press('KeyE',false);
    assert.equal(game.survey.logged.size,i+1,'a recorded stop cannot count twice');
    assert.equal(s.active,null);
  }
  assert.equal(root.dataset.screen,'score');
  assert.equal(doc.activeElement,button('score'));
  assert.match(button('score-note').textContent,/地平线 · 草坡 · 停机坪/);
  assert.ok(button('score-total').hidden&&button('splits').hidden&&game.airTiming.hidden);
  button('retry').click(0);frames();
  assert.equal(root.dataset.screen,'walk');
  assert.equal(game.survey.logged.size,0);
  assert.equal(signs.filter(g=>g.userData.surveySignal==='logged').length,0);
  assert.equal(signs.filter(g=>g.userData.surveySignal==='next').length,1);
  assert.equal(doc.activeElement,button('center'));
  assert.deepEqual([writes,airWrites,...store],beforeSurvey);
  button('reset').click();game.modeButtons.free.click();button('go').click();frames();
  assert.ok(game.range.surveySigns.every((g:T.Group)=>!g.visible));
  assert.equal(game.survey,null);
  assert.equal(game.surveyRoute.hidden,true);
  assert.ok(!button('targets').hidden);
}
const noteState=new GroundState(),notes=new FieldSurvey();
noteState.begin();Object.assign(noteState.foot,surveyPosts[0]);
noteState.walkSpeed=1;assert.equal(notes.log(noteState),false,'must stop at the sign');
noteState.walkSpeed=0;noteState.active='tank';assert.equal(notes.log(noteState),false,'must be on foot');
noteState.active=null;assert.equal(notes.log(noteState),true);
console.log('Field notes: a whole C→B→A route by keyboard and touch in 3 layouts, stopped contact, replay/focus and both record keys untouched.');
press('Escape');assert.ok(didExit);const count=rendered;frames(2);press('KeyW');
assert.equal(rendered,count);assert.equal(game.held.size,0);
assert.deepEqual(doc.body.kids,[canvas]);assert.equal(retired,instances,'free each instanced buffer once');
// A new visit through the same production class restores the clean finish.
const revisit:any=new GroundPractice(renderer as any,canvas as any,()=>{});
revisit.setMode('inspection');revisit.start();
assert.equal(revisit.course.bestBefore,record);
// The most recent faster value from another tab must not be overwritten by a slower finish.
store.set(recordKey,String(record/2));
revisit.rememberFinish({result:{time:record*.75},retries:0});
assert.equal(revisit.best,record/2);assert.equal(writes,1);
revisit.dispose();
store.set(recordKey,'Infinity');
const corrupt:any=new GroundPractice(renderer as any,canvas as any,()=>{});
corrupt.setMode('inspection');corrupt.start();assert.equal(corrupt.course.bestBefore,null);corrupt.dispose();
blockedStorage=true;
const denied:any=new GroundPractice(renderer as any,canvas as any,()=>{});
denied.setMode('inspection');denied.start();assert.equal(denied.course.bestBefore,null);
denied.rememberFinish({result:{time:record},retries:0});assert.equal(denied.best,record);denied.dispose();
blockedStorage=false;
const airRevisit:any=new GroundPractice(renderer as any,canvas as any,()=>{});
const personal=JSON.parse(store.get(airKey)!);
airRevisit.setMode('air-gates');airRevisit.start();
assert.deepEqual(airRevisit.airBest,personal,'new instance restores only the ring record');
const scalarTime=store.get(recordKey),beforeAir=airWrites;
store.set(airKey,'[100,200,300]');
airRevisit.rememberAirFinish({time:4,gates:3,complete:true,crossings:[120,250,400]});
assert.deepEqual(airRevisit.airBest,[100,200,300]);
assert.equal(airWrites,beforeAir);
airRevisit.rememberAirFinish({time:2,gates:2,complete:false,crossings:[100,180]});
assert.equal(airWrites,beforeAir,'partial attempt never saves');
blockedWrites=true;
airRevisit.rememberAirFinish({time:2.9,gates:3,complete:true,crossings:[90,190,290]});
assert.deepEqual(airRevisit.airBest,[90,190,290]);
assert.equal(airRevisit.airBestSaved,false);
assert.equal(store.get(airKey),'[100,200,300]');
assert.equal(airWrites,beforeAir);
blockedWrites=false;airRevisit.dispose();
for(const bad of ['Infinity','[1,1,9]','[0,1,9]','[1,5]','[1,5,9,11]','[1,2,3.1]','["1",5,9]']){
  store.set(airKey,bad);
  const test:any=new GroundPractice(renderer as any,canvas as any,()=>{});
  test.setMode('air-gates');test.start();
  assert.equal(test.airBest,null);
  test.dispose();
}
blockedStorage=true;
const airDenied:any=new GroundPractice(renderer as any,canvas as any,()=>{});
airDenied.setMode('air-gates');airDenied.start();
airDenied.rememberAirFinish({time:.55,gates:3,complete:true,crossings:[15,35,55]});
assert.deepEqual(airDenied.airBest,[15,35,55]);
assert.equal(airDenied.airBestSaved,false);
assert.equal(store.get(recordKey),scalarTime);
airDenied.dispose();
console.log('Ring splits and local best: timed cross interpolation, 3 layouts, record deltas, new visit, corrupt/blocked storage and separate A/B key verified.');
console.log('Personal best: clean finish saves immediately; fresh entry restores; assisted, corrupt, blocked and faster prior results handled.');
// New room starts with the last deliberate outfit and walk assist, never the last course.
blockedStorage=false;
store.delete(preferencesKey);
const savedPracticeState=[store.get(recordKey),store.get(airKey),writes,airWrites];
const prefsVisit=()=>new GroundPractice(renderer as any,canvas as any,()=>{}) as any;
let visit=prefsVisit();
let previousPrefWrites=preferenceWrites;
assert.equal(visit.state.gear,'vest');assert.equal(visit.preciseWalk,false);
press('Digit2');press('Digit2',false);
visit.root.find('gp-go')!.click(0);
press('KeyP');press('KeyP',false);
assert.deepEqual(JSON.parse(store.get(preferencesKey)!),{gear:'pack',preciseWalk:true});
assert.equal(preferenceWrites,previousPrefWrites+2);
visit.dispose();
canvas.clientWidth=390;canvas.clientHeight=844;
visit=prefsVisit();
previousPrefWrites=preferenceWrites;
assert.equal(visit.gearButtons[1].getAttribute('aria-pressed'),'true');
assert.equal(visit.mode,'free');assert.equal(visit.state.active,null);
visit.modeButtons.survey.click();
visit.root.find('gp-go')!.click();
assert.equal(visit.root.find('gp-pace')!.getAttribute('aria-pressed'),'true');
visit.root.find('gp-pace')!.click();
visit.root.find('gp-outfit')!.click();
visit.gearButtons[2].click();
visit.gearButtons[2].click();
assert.equal(preferenceWrites,previousPrefWrites+2,'restoring and selecting the same outfit never write');
visit.dispose();
visit=prefsVisit();
assert.equal(visit.state.gear,'binoculars');assert.equal(visit.preciseWalk,false);
assert.equal(visit.mode,'free');assert.equal(visit.survey,null);
visit.dispose();
for(const [bad,gear,precise] of [
  ['broken','vest',false],['[]','vest',false],
  ['{"gear":"custom","preciseWalk":true}','vest',true],
  ['{"gear":"pack","preciseWalk":"true"}','pack',false],
  [' '.repeat(257)+'{"gear":"pack","preciseWalk":true}','vest',false]
] as const){
  store.set(preferencesKey,bad);
  const count=preferenceWrites;
  visit=prefsVisit();
  assert.equal(visit.state.gear,gear);assert.equal(visit.preciseWalk,precise);
  assert.equal(preferenceWrites,count);visit.dispose();
}
blockedStorage=true;
visit=prefsVisit();
assert.equal(visit.state.gear,'vest');assert.equal(visit.preciseWalk,false);
visit.gearButtons[1].click();
visit.root.find('gp-go')!.click();
visit.root.find('gp-pace')!.click();
assert.equal(visit.state.gear,'pack');assert.equal(visit.preciseWalk,true);
visit.dispose();blockedStorage=false;
// Compact presentation affects only secondary instructions, even in a landing drill.
for(const [w,h,touch] of [[320,568,true],[844,390,true],[1280,720,false]] as const){
  canvas.clientWidth=w;canvas.clientHeight=h;
  store.set(preferencesKey,'{"gear":"pack","preciseWalk":true}');
  visit=prefsVisit();
  const toggle=visit.root.find('gp-compact')!;
  assert.equal(toggle.getAttribute('aria-pressed'),'false');
  if(!touch)toggle.focus();
  toggle.click(touch?1:0);
  if(!touch)assert.equal(doc.activeElement,toggle);
  assert.equal(toggle.getAttribute('aria-pressed'),'true');
  assert.equal(visit.note.hidden,true);assert.equal(visit.trail.hidden,true);
  assert.deepEqual(JSON.parse(store.get(preferencesKey)!),{gear:'pack',preciseWalk:true,compactHints:true});
  visit.modeButtons.landing.click();
  visit.root.find('gp-go')!.click();
  assert.equal(visit.landingProgress.hidden,false);
  assert.notEqual(visit.status.textContent,'');assert.notEqual(visit.routeInfo.textContent,'');
  assert.equal(visit.note.hidden,true);assert.equal(visit.trail.hidden,true);
  visit.dispose();
  visit=prefsVisit();
  assert.equal(visit.compactHints,true);assert.equal(visit.mode,'free');
  visit.root.find('gp-compact')!.click();
  assert.equal(visit.compactHints,false);
  assert.equal(visit.note.hidden,false);assert.equal(visit.trail.hidden,false);
  assert.deepEqual(JSON.parse(store.get(preferencesKey)!),{gear:'pack',preciseWalk:true});
  visit.dispose();
}
store.set(preferencesKey,'{"compactHints":"true"}');
visit=prefsVisit();assert.equal(visit.compactHints,false);visit.dispose();
console.log('Compact hints: touch and keyboard toggle, persists locally, landing status and targets remain.');
// Completed drill can switch to a different mode without launching a run or leaving the room.
for(const [w,h,touch,entry] of [[320,568,true,'offset'],[844,390,true,'straight'],[1280,720,false,'offset']] as const){
  canvas.clientWidth=w;canvas.clientHeight=h;
  store.set(preferencesKey,'{"gear":"pack","preciseWalk":true,"compactHints":true}');
  visit=prefsVisit();
  visit.modeButtons.landing.click();
  visit.entryButtons[entry].click();
  visit.root.find('gp-go')!.click();
  const learner=visit.state;
  Object.assign(learner.rides.jet,{x:-7.25,z:175,y:0,speed:0});
  learner.lastJetTouchdown={x:-7.25,z:170};
  visit.landing.tick(learner);visit.sync();
  assert.equal(visit.root.dataset.screen,'score');
  assert.equal(visit.landing.result.parkedInB,true);
  const choose=visit.root.find('gp-score-modes')!;
  choose.focus();
  choose.click(touch?1:0);
  assert.equal(visit.root.dataset.screen,'kit');
  assert.equal(visit.mode,'landing');
  assert.equal(visit.entry,entry);
  assert.equal(visit.modeButtons.landing.getAttribute('aria-pressed'),'true');
  assert.equal(visit.entryButtons[entry].getAttribute('aria-pressed'),'true');
  assert.equal(visit.score.hidden,true);assert.equal(visit.landing,null);
  assert.equal(learner.active,null);assert.equal(learner.choosing,true);
  assert.equal(learner.gear,'pack');assert.equal(visit.preciseWalk,true);assert.equal(visit.compactHints,true);
  assert.equal(doc.activeElement,touch?doc.body:visit.modeButtons.landing);
  visit.modeButtons.survey.click(touch?1:0);
  visit.root.find('gp-go')!.click(touch?1:0);
  assert.equal(visit.root.dataset.screen,'walk');
  assert.ok(visit.survey&&!visit.landing&&!visit.airCourse&&!visit.course);
  visit.dispose();
}
console.log('Choose another drill from results: no auto-launch, previous choice/focus retained, landing-to-survey and record parity in three layouts.');
assert.deepEqual([store.get(recordKey),store.get(airKey),writes,airWrites],savedPracticeState);
console.log('Local walk preferences: keyboard/touch changes and fresh room, invalid data and blocked storage, independent time records.');
console.log('Full touch relay, keyboard shortcuts, kit framing, real wheel and link motion, multitouch cleanup and disposal passed:',rendered,'frames,',instances,'instanced batches.');
