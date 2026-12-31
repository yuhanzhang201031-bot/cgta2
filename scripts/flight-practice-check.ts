/** Actual click/key/drag Input and game World/stepAir; no WebGL or match required. */
import { strict as assert } from 'node:assert';
import { Input } from '../src/client/input';
import { FlightPracticeState } from '../src/client/flightPracticeState';
import { buildPracticeWorld, practiceFields } from '../src/client/practiceFields';
import { MAPS } from '../src/shared/maps';
import { gearHeight } from '../src/shared/physics';
import { AIRCRAFT } from '../src/shared/vehicles';
import { buildWorld, Surf } from '../src/shared/world';

const noop = () => {};
class Element extends EventTarget {
  className = '';
  kids: Element[] = [];
  dataset: Record<string,string> = {};
  style = {setProperty:noop};
  classList = {add:noop,toggle:noop,remove:noop};
  appendChild(el:Element){this.kids.push(el);}
  setAttribute(){}
  set innerHTML(_:string){this.kids=[];}
}
const win=Object.assign(new EventTarget(),{innerWidth:844,innerHeight:390,setInterval});
const doc=Object.assign(new EventTarget(),{documentElement:{dataset:{}},createElement:()=>new Element(),pointerLockElement:null});
Object.assign(globalThis, {window:win,screen:{},document:doc,innerWidth:844,innerHeight:390,localStorage:{getItem:()=>null,setItem:noop}});
const fire=(el:EventTarget,type:string,data:object={})=>el.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),data));
const key=(code:string,down=true)=>fire(win,down?'keydown':'keyup',{code});
const canvas = new Element(), pad = new Element();
const input = new Input(canvas as any,pad as any);
input.setKind('air');input.setEnabled(true);
let paused=0,landed=0,repeat=0,parking=0;
const dt = 1/60;
function releaseAndPress(code: string, practice: FlightPracticeState) {
  key(code);
  practice.frame(dt);
  key(code,false);
}
for(const map of MAPS){
  const world=buildWorld(map,true);
  for (const def of AIRCRAFT){
    const p=new FlightPracticeState(world,def,input);
    input.setFlightPractice(true);
    p.reset('runway');
    assert.equal(p.stage,'parked');
    assert.equal(world.surfAt(p.state.x,p.state.z),Surf.Runway,`${map.id} ${def.id} ${p.state.x} ${p.state.z} ${p.state.speed}`);
    assert.equal(p.state.y,world.groundAt(p.state.x,p.state.z)+gearHeight(def));
    assert(p.state.gear&&p.state.onGround);parking++;
    const px = p.state.x,pz=p.state.z;
    key('KeyW');for(let i=0;i<60;i++)p.frame(dt);
    assert((p.state.x-px)**2+(p.state.z-pz)**2>0);
    assert.equal(p.state.cp,0); // mouse/direct selection can't make W pitch the plane in practice
    key('KeyW',false);
    releaseAndPress('Digit2',p);
    assert.equal(p.stage,'flying');assert.equal(p.selected,'approach');
    assert(p.state.gear&&!p.state.onGround&&p.state.speed>50);
    for(let i=0;i<1320 && p.stage!=='stopped';i++){
      if(p.state.onGround&&!input.keys.has('KeyZ'))key('KeyZ');
      p.frame(dt);
      assert.equal(p.state.crashed,false,`${map.id} ${def.id} missed the runway at step ${i}`);
    }
    assert.equal(p.stage,'stopped');
    const rx = p.state.x-p.field.x, rz = p.state.z-p.field.z, sh = Math.sin(p.field.heading), ch = Math.cos(p.field.heading);
    // On Alpine one road intersects the actual runway, so the surface enum alone isn't the strip's boundary.
    assert(Math.abs(rx*sh+rz*ch) < p.field.length*.5 && Math.abs(rx*ch-rz*sh)<p.field.width*.5);

    assert(p.state.speed<1&&p.landed);landed++;
    releaseAndPress('Digit2',p);
    assert.equal(p.stage,'flying');assert(!p.landed);
    repeat++;
    releaseAndPress('Digit1',p);
    assert.equal(p.stage,'parked');assert.equal(input.heldControls().length,0);
    p.frame(dt);
    assert.equal(p.state.speed,0);paused++;
  }
}

// Exercise the actual practice-only landscape, including both rotated edges and the
// ground beneath the runway skin. Check the physical strip, not the wider shoulder.
const islands = buildPracticeWorld();
assert(!MAPS.some(m => m.id === islands.def.id));
assert.equal(islands.airfields.length, 2);
assert.equal(islands.captures.length + islands.service.length + islands.laserSites.length, 0);
assert(islands.spawns.every(p => p.airfield === -1 && !p.air.length && !p.ground.length && !p.naval.length));
assert(!islands.roads.length && !islands.rocks.length);
for (const [index, f] of islands.airfields.entries()) {
  assert.deepEqual(f, practiceFields[index].strip);
  assert.equal(f.team, -1);
  const c = Math.cos(f.heading), s = Math.sin(f.heading);
  const along = (x:number, z:number) => (x-f.x)*s + (z-f.z)*c;
  const side = (x:number, z:number) => (x-f.x)*c - (z-f.z)*s;
  const outside = (x:number, z:number, radius:number) =>
    Math.abs(side(x,z)) > f.width/2 + radius || Math.abs(along(x,z)) > f.length/2 + radius;
  for (const b of islands.buildings) assert(outside(b.x, b.z, Math.hypot(b.w, b.d)/2));
  for (let i = 0; i < islands.trees.length; i += 6)
    assert(outside(islands.trees[i], islands.trees[i+2], islands.trees[i+3]*7));
  let samples = 0, rolls = 0, stops = 0, takeoffs = 0, minRemaining = Infinity;
  for (let a = -f.length/2; a <= f.length/2; a++) for (let b = -f.width/2; b <= f.width/2; b++) {
    const x = f.x + s*a + c*b, z = f.z + c*a - s*b;
    assert.equal(islands.surfAt(x,z), Surf.Runway);
    assert.equal(islands.groundAt(x,z), f.y);
    samples++;
  }
  for (const def of AIRCRAFT) {
    const p = new FlightPracticeState(islands, def, input);
    const stage = () => p.stage;
    p.selectField(index);
    const distance = () => along(p.state.x, p.state.z);
    const onStrip = () => {
      assert(!p.state.crashed && Math.abs(side(p.state.x,p.state.z)) < f.width/2);
      assert.equal(p.field, f);
    };
    releaseAndPress('Digit1', p);
    assert(Math.abs(distance() + f.length*.32) < .001);
    // Drive from the very first painted metre through the far end with neutral pitch.
    p.state.x = f.x - s*f.length/2;
    p.state.z = f.z - c*f.length/2;
    key('KeyW');
    for (let i = 0; i < 3600 && distance() < f.length/2; i++) {
      p.frame(dt);
      onStrip();
      assert(p.state.onGround);
      assert(Math.abs(p.state.y - gearHeight(def) - f.y) < .001);
    }
    assert(distance() >= f.length/2);
    rolls++;
    releaseAndPress('Digit1', p);
    assert.equal(stage(), 'parked');
    assert.equal(p.throttle, 0);
    key('KeyW'); key('ArrowUp');
    for (let i = 0; i < 3600 && p.state.onGround; i++) p.frame(dt);
    onStrip();
    assert(stage() === 'flying' && distance() < f.length/2);
    takeoffs++;
    releaseAndPress('Digit2', p);
    assert.equal(p.selected, 'approach');
    assert(Math.abs(distance() + f.length*.37) < .001);
    let touched = false;
    for (let i = 0; i < 1500 && stage() !== 'stopped'; i++) {
      if (p.state.onGround && !touched) {
        assert.equal(stage(), 'rolling');
        touched = true;
        key('KeyZ');
      }
      p.frame(dt);
      onStrip();
      assert(Math.abs(distance()) < f.length/2);
    }
    assert(touched && p.landed && stage() === 'stopped');
    stops++;
    minRemaining = Math.min(minRemaining, f.length/2 - distance());
    releaseAndPress('Digit2', p);
    assert(!p.landed && !p.state.onGround);
    key('KeyW'); key('KeyG'); p.frame(dt);
    p.selectField(1-index);
    assert.equal(p.field, islands.airfields[1-index]);
    assert.equal(p.selected, 'approach');
    assert(!p.state.onGround && p.state.gear && !p.throttle && !input.keys.size);
    p.selectField(index);
    releaseAndPress('Digit1', p);
    assert.equal(p.field, f);
    assert.equal(stage(), 'parked');
  }
  console.log({ field: practiceFields[index].label, clearLength: f.length, width: f.width,
    samples, rolls, takeoffs, stops, minRemaining: Math.floor(minRemaining) });
}

const state = new FlightPracticeState(islands,AIRCRAFT[0],input);
fire(canvas,'pointerdown',{button:0,pointerId:9,clientX:100,clientY:150});
fire(win,'pointermove',{pointerId:9,clientX:174,clientY:150});
state.frame(dt);assert(state.lookYaw<0);fire(win,'pointerup',{pointerId:9});
assert(!input.locked);
fire(win,'touchstart');
assert.equal(input.touchActive,true);
for(const id of ['fire','fire2','lock','cm','wpn','showLeaf','showSpiral'])assert(!pad.kids.some(b=>b.dataset.id===id),id);
const hold=(id:string,ptr:number)=>fire(pad.kids.find(b=>b.dataset.id===id)!,'pointerdown',{pointerId:ptr,pointerType:'touch',button:0,buttons:1,clientX:80,clientY:110});
hold('spd1',1);state.frame(dt);fire(win,'pointerup',{pointerId:1});assert.equal(state.throttle,.5);
hold('pup',2);state.frame(dt);assert(state.state.cp>0);fire(win,'pointercancel',{pointerId:2});
state.frame(dt);
state.reset('approach');
hold('gear',3);state.frame(dt);fire(win,'pointerup',{pointerId:3});
assert.equal(state.state.gear,false);
hold('cam',4);state.frame(dt);assert.equal(state.wide,true);fire(win,'pointerup',{pointerId:4});
hold('cam',14);state.frame(dt);fire(win,'pointerup',{pointerId:14});assert.equal(state.cockpit,true);
hold('cam',15);state.frame(dt);fire(win,'pointerup',{pointerId:15});assert.equal(state.cockpit,false);
const look=pad.kids.find(b=>b.className==='lookpad')!;
fire(look,'pointerdown',{pointerId:7,pointerType:'touch',button:0,buttons:1,clientX:100,clientY:150});
fire(win,'pointermove',{pointerId:7,pointerType:'touch',button:-1,buttons:1,clientX:160,clientY:130});
state.frame(dt);assert(state.lookYaw<0);fire(win,'pointerup',{pointerId:7});
hold('frontView',8);state.frame(dt);assert.equal(state.lookYaw,0);fire(win,'pointerup',{pointerId:8});

key("KeyJ"); assert.deepEqual(input.takeActions(),["practiceFlow"]); key("KeyJ",false);
key("KeyK"); assert.deepEqual(input.takeActions(),["practiceTrick"]); key("KeyK",false);
for(const code of ['Space','KeyF','KeyT','KeyR','Digit4','Enter']) { key(code); key(code,false); }
fire(canvas,'mousedown',{button:0});fire(canvas,'mousedown',{button:2});
input.poll();assert(!input.c.fire&&!input.c.fire2);assert.equal(input.pressedBits,0);assert.deepEqual(input.takeActions(),[]);
// Exit restores the old menu/battle Input, including ordinary Space without leaking held flight keys.
input.setEnabled(false);input.setFlightPractice(false);input.setKind('air');input.setEnabled(true);
assert(pad.kids.some(b=>b.dataset.id==='fire'));key('Space');input.poll();
assert(input.c.fire2);assert.equal(input.heldControls().length,0);key('Space',false);
console.log({maps:MAPS.length,planes:AIRCRAFT.length,parking,landed,repeat,paused,soloInputs:'touch + keyboard; no combat controls'});
