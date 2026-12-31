/**
 * V26: DOM event stubs -> actual Input -> Game.frame -> real Three camera
 * and LocalTransport worlds. No GPU, server, weapon tests or remote calls.
 */
import {strict as assert} from 'node:assert';
import {Euler, Group, PerspectiveCamera, Quaternion, Vector3} from 'three';
import {Input} from '../src/client/input';
import {Game} from '../src/client/game';
import {settings} from '../src/client/settings';
import {LocalTransport} from '../src/client/net';
import {sanitizeOpts} from '../src/shared/room';
import {AIRCRAFT} from '../src/shared/vehicles';
import {MAPS} from '../src/shared/maps';
import {Surf} from '../src/shared/world';
import {gearHeight, newInput, newState, stepAir} from '../src/shared/physics';

const nop = () => {};
class TestElement extends EventTarget {
  dataset: Record<string,string> = {};
  className = '';
  kids: TestElement[] = [];
  style = {setProperty:nop};
  classList = {add:nop, toggle:nop, remove:nop};
  appendChild(child:TestElement) { this.kids.push(child); }
  setAttribute() {}
  set innerHTML(html:string) { this.kids=[]; }
  button(id:string) { const button = this.kids.find(x=>x.dataset.id===id); assert(button,id); return button; }
  hidden = false;
}
const win=Object.assign(new EventTarget(),{innerWidth:844,innerHeight:390,setInterval});
const doc=Object.assign(new EventTarget(),{documentElement:{dataset:{}},createElement:()=>new TestElement(),pointerLockElement:null as TestElement|null});
const fire=(el:EventTarget,type:string,data:object={})=>el.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data));
Object.assign(globalThis,{window:win,screen:{},document:doc,innerWidth:844,innerHeight:390,localStorage:{getItem:()=>null,setItem:nop}});
Object.assign(settings,{fov:70,sensitivity:1,camSmooth:0.5,airControl:'mouse',invertY:false});
settings.gfx.waterReflections='sky';
const canvas=new TestElement(), pad=new TestElement();
const input=new Input(canvas as any,pad as any);
input.setKind('air'); input.setEnabled(true);
const key=(code:string,down=true)=>fire(win,down?'keydown':'keyup',{code});
const dt=1/60, def=AIRCRAFT[0];
const root = new Group(), cockpit = new Group();
root.add(cockpit); cockpit.position.set(0,1,2);
const cam = new PerspectiveCamera(70,844/390,1.2,90000);
const notes:string[]=[], drawn=new Quaternion();
const g=Object.assign(Object.create(Game.prototype),{
  input,alive:true,kindKey:'air',myDef:def,myEnt:1,t:0,stTimer:Infinity,
  vw:844,vh:390,spotTimer:Infinity,fpsN:0,fpsAcc:0,
  local:newState(def,0,1000,0,0), throttle:0, abLatch:false,
  camYaw:0,camPitch:0,freeYaw:0,freePitch:0,cameraMode:0,
  camPos:new Vector3(),camBlendPrev:new Vector3(),camera:cam,
  aimOrigin:new Vector3(),aimRay:new Vector3(),aimDir:new Vector3(0,0,1),
  canopySwitch:{bind:nop,open:false},mfx:{frame:nop},flightShowRotation:new Quaternion(),remotes:new Map([[1,{alive:true,model:{root,cockpit}}]]),
  ownFade:{detach:nop}, sky:{env:{exposure:1,night:false},sun:{castShadow:false}},
  hud:{update:nop,updateInstruments:nop,note:(msg:string)=>notes.push(msg)},
  renderer:{setViewport:nop,render:()=>drawn.copy(root.quaternion)},
  world:{groundAt:()=>1},transport:{local:true},
  updateFxScale:nop,updateWorld:nop,updateAudio:nop,updateAim:nop,updateLock:nop,updateRemotes:nop,
  updateMissiles:nop,adaptDrawingSize:nop,serverNow:()=>0,weapons:[],trigMask:()=>0,controlLocal:nop,
});
const frame=(seconds=dt)=>g.frame(seconds);
const direction=()=>cam.getWorldDirection(new Vector3());
const near=(a:number,b:number,eps=1e-5)=>assert(Math.abs(a-b)<eps,[a,b].join(' != '));
doc.pointerLockElement=canvas;fire(doc,'pointerlockchange');
fire(win,'mousemove',{movementX:367,movementY:135});frame();near(g.camYaw,0);
fire(win,'mousemove',{movementX:18,movementY:13});frame();near(g.camYaw,-.0396);
const before=g.camYaw;
fire(win,'mousemove',{movementX:340,movementY:245});fire(win,'wheel',{deltaY:1});fire(win,'blur');
assert.deepEqual(input.consumeLook(),{dx:0,dy:0,w:0});frame();near(g.camYaw,before);
key('Home');frame();key('Home',false);near(g.camYaw,0);
g.camPitch=1.25;
key('KeyC');
for(let n=0;n<9;n++){fire(win,'mousemove',{movementX:0,movementY:-70});frame();assert(direction().z>0,'vertical flip');}
g.camPitch=0;
for(let n=0;n<8;n++){fire(win,'mousemove',{movementX:90,movementY:70});frame();}
const side = direction();
fire(win,'mousemove',{movementX:170,movementY:0});key('KeyC',false);frame();
near(g.camYaw,0);const returnStep=side.angleTo(direction());assert(returnStep<.23,'snap on release');
for(let i=0;i<70;i++)frame();
near(g.freeYaw,0,.002);
key('KeyC');fire(win,'mousemove',{movementX:20,movementY:20});frame();
key('KeyV');frame();key('KeyV',false);key('KeyC',false);
assert.equal(g.cameraMode,1);near(g.freeYaw,0);near(g.freePitch,0);near(direction().z,1);
key('KeyV');frame();key('KeyV',false);assert.equal(g.cameraMode,2);
key('KeyV');frame();key('KeyV',false);assert.equal(g.cameraMode,0);
settings.airControl='keyboard';
g.camYaw=Math.PI-.03;
g.local.q.setFromEuler(new Euler(0,-Math.PI+.04,.7,'YXZ'));
const start=g.camYaw;frame();assert(Math.abs(g.camYaw-start)<.04);
for(let n=0;n<65;n++)frame();
near(g.camYaw,-Math.PI+.04);near(new Vector3(1,0,0).applyQuaternion(cam.quaternion).y,0);
let maxStep=0;
for(let n=0;n<=175;n++){
  g.local.q.setFromEuler(new Euler(-n*.015,Math.PI+.04,1.2,'YXZ'));
  const prev=cam.quaternion.clone();frame();maxStep=Math.max(maxStep,prev.angleTo(cam.quaternion));
}
assert(maxStep<.12,'loop flip');
settings.airControl='mouse';g.local.q.identity();key('Home');frame();key('Home',false);
const show=(kind:string,period:number)=>{
  frame(period*.35);assert.equal(g.flightShow.kind,kind);assert(drawn.angleTo(new Quaternion())>.08);
  assert(root.quaternion.equals(new Quaternion()));assert(g.local.q.equals(new Quaternion()));
  frame(period*.91);assert.equal(g.flightShow.kind,kind);near(g.camYaw,0);
};
key('KeyJ');frame();frame(.65);assert(!g.flightShow);assert(drawn.equals(g.local.q));key('KeyJ',false);frame();
doc.pointerLockElement=null;fire(doc,'pointerlockchange');fire(win,'touchstart');frame();
const look=pad.kids.find(x=>x.className==='lookpad')!;
assert(!pad.kids.some(b=>b.dataset.id==='showLeaf'));assert(!pad.button('showSpiral').hidden);
fire(look,'pointerdown',{pointerId:5,clientX:203,clientY:200});
fire(win,'pointermove',{pointerId:5,clientX:243,clientY:200});frame();assert(g.camYaw<-.06);
fire(win,'pointermove',{pointerId:5,clientX:281,clientY:206});
fire(win,'pointercancel',{pointerId:5});assert.deepEqual(input.consumeLook(),{dx:0,dy:0,w:0});
const tap=(id:string,ptr:number)=>fire(pad.button(id),'pointerdown',{pointerId:ptr,clientX:70,clientY:100});
const up=(ptr:number)=>fire(win,'pointerup',{pointerId:ptr});
tap('frontView',7);frame();up(7);near(g.camYaw,0);
tap('showSpiral',8);frame();show('showSpiral',1.25);up(8);frame(1.31);assert(!g.flightShow);
tap('cam',9);frame();up(9);assert.equal(g.cameraMode,1);assert(pad.button('showSpiral').hidden);
g.cameraMode=0;g.transport.local=false;frame();assert(pad.button('showSpiral').hidden);
g.transport.local=true;g.local.onGround=true;frame();assert(pad.button('showSpiral').hidden);
input.setEnabled(false);assert.equal(input.heldControls().length,0);
input.setEnabled(true);input.setKind('air');
const counts={maps:0,planes:AIRCRAFT.length,runways:0,exactTouch:0,rollStop:0,liftOff:0,natural:0,badLandings:0};
for(const map of MAPS){
  const t=new LocalTransport(sanitizeOpts({map:map.id,mode:'air',bots:false,teamSize:2}),'Flight check');
  await new Promise(r=>setTimeout(r,10));t.close();
  const match=t.room.match,w=match.w;
  assert.equal(w.def.id,map.id);counts.maps++;
  t.send({t:'spawn',vid:def.id,at:'air',loadout:0});
  assert(match.players.get(t.pid)?.ent?.alive);
  g.transport=t;g.world=w;delete g.controlLocal;
  for(const f of w.airfields) {
    counts.runways++;
    for(const aircraft of AIRCRAFT){
      const y=f.y+gearHeight(aircraft);
      const exact=newState(aircraft,f.x,y,f.z,f.heading);exact.speed=115;
      stepAir(exact,newInput(),aircraft,dt,w);
      assert(exact.onGround&&!exact.crashed);counts.exactTouch++;
      const start=newState(aircraft,f.x-400*Math.sin(f.heading),y+1.6,f.z-400*Math.cos(f.heading),f.heading);
      start.q.setFromEuler(new Euler(.035,f.heading,.04,'YXZ'));start.speed=105;
      Object.assign(g,{myDef:aircraft,local:start,camYaw:f.heading,camPitch:-.035,throttle:0,crashedSent:false});
      g.aimDir.set(Math.sin(f.heading)*Math.cos(.035),-Math.sin(.035),Math.cos(f.heading)*Math.cos(.035));
      settings.airControl='keyboard';notes.length=0;
      key('KeyZ');const initial=start.speed;
      for(let n=0;n<1050 && start.speed>.001;n++){
        const speed=start.speed;frame();
        assert(!start.crashed,[map.id,aircraft.id,'crash'].join(' '));
        if(start.onGround){assert(start.speed<=speed+.0001);near(start.y,y,.05);near(start.roll,0);}
      }
      key('KeyZ',false);
      assert.equal(notes.length,1,'one touchdown note');
      assert(start.onGround&&initial>start.speed&&start.speed<.01);
      counts.rollStop++;
      const take=newState(aircraft,f.x-400*Math.sin(f.heading),y,f.z-400*Math.cos(f.heading),f.heading);
      take.onGround=true;take.speed=119;
      const drive={...newInput(),throttle:1,pitch:1};
      for(let n=0;n<120&&take.onGround;n++)stepAir(take,drive,aircraft,dt,w);
      assert(!take.crashed&&!take.onGround&&take.y>y);counts.liftOff++;
    }
  }
}
for(const surf of [Surf.Dirt,Surf.Grass,Surf.Sand,Surf.Snow,Surf.Rock,Surf.Forest]){
  for(const condition of ['ok','cliff','gear-up','hard']){
    const w:any={groundAt:(x:number)=>condition==='cliff'&&x>2?24:32,surfAt:()=>surf,pointInBuilding:()=>null};
    const s=newState(def,0,32+gearHeight(def)-.01,0,0);s.speed=105;s.gear=condition!=='gear-up';
    if(condition==='hard')s.q.setFromEuler(new Euler(.3,0,0));
    stepAir(s,newInput(),def,dt,w);
    if(condition==='ok'&&surf!==Surf.Rock&&surf!==Surf.Forest){assert(s.onGround&&!s.crashed);counts.natural++;}
    else{assert(s.crashed&&!s.onGround);counts.badLandings++;}
  }
}
console.log(JSON.stringify({counts,firstReturnDegrees:returnStep*180/Math.PI,maxLoopStepDegrees:maxStep*180/Math.PI},null,2));
