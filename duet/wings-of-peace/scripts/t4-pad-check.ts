// Node DOM/geometry regression, NOT a real browser or hardware touch check.
// Exercise production FlightPractice, T-4 model/seat, panel, touch, flight state,
// shortcut controls and real CSS pad placement. Only the WebGL world is stubbed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {Mesh,Vector3,type Material,type Object3D} from 'three';
import {parse} from 'postcss';
import {FlightPractice} from '../src/client/flightPractice';
import {Input} from '../src/client/input';
import {settings} from '../src/client/settings';
import {setLang,t} from '../src/client/i18n';
import {createModel} from '../src/client/render/models';
import {PANEL_ID} from '../src/client/render/flightPanel';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
type Rect={x:number;y:number;w:number;h:number};
const hit=(a:Rect,b:Rect)=>a.x+a.w>b.x&&a.x<b.x+b.w&&a.y+a.h>b.y&&a.y<b.y+b.h;
const css=parse(readFileSync(new URL('../src/client/style.css',import.meta.url),'utf8'));
const slots=new Map<string,Record<string,string>>();
css.walkAtRules('media',block=>{
 if(!/max-width:540px.+orientation:portrait/.test(block.params))return;
 block.walkRules(rule=>{
   if(!rule.selector.includes('#touch'))return;
   assert.ok(rule.selector.startsWith('body.touch.flight-practice-open '));
   for(const k of rule.selector.match(/\.(?:tbtn|b-[\w-]+)/g)||[]){
     const attrs=slots.get(k)||{};
     rule.walkDecls(d=>{attrs[d.prop]=d.value});slots.set(k,attrs);
   }
 });
});
// Pin the sizing rules mirrored by El.box; row and column come from the CSS.
const key=slots.get('.tbtn')!;
assert.equal(key['--step'],'calc((100% - 6px)/6)');
assert.equal(key['--size'],'clamp(44px,min(14.5vw,54px * var(--ts)),56px)');
assert.equal(key.bottom,'calc(max(6px,env(safe-area-inset-bottom,0px)) + var(--row,0)*(var(--size) + 6px))');
assert.equal(key.left,'calc(6px + var(--col,0)*var(--step))');
let floor=0,reads=0;
class El extends EventTarget{
 className='';textContent='';kids:El[]=[];dataset:Record<string,string>={};attrs:Record<string,string>={};
 parentElement?:El;hidden=false;value='';onclick?:()=>void;onchange?:()=>void;
 classList={add:()=>{},remove:()=>{},toggle:(k:string,on?:boolean)=>this.attrs[k]=(on??!this.attrs[k]) as any};
 style={setProperty:(k:string,v:string)=>{this.attrs[k]=v},removeProperty:(k:string)=>{delete this.attrs[k]}};
 append(...a:El[]){a.forEach(c=>this.appendChild(c))} appendChild(c:El){c.parentElement=this;this.kids.push(c)}
 set innerHTML(_:string){this.kids=[]}
 getAttribute(k:string){return this.attrs[k]}
 setAttribute(k:string,v:string){this.attrs[k]=v}
 querySelector(){return null}
 contains(node?:El|null){for(let p=node;p;p=p.parentElement)if(p===this)return true;return false}
 focus(){} blur(){} remove(){}
 captures=new Set<number>();
 setPointerCapture(id:number){this.captures.add(id)}
 hasPointerCapture(id:number){return this.captures.has(id)}
 releasePointerCapture(id:number){assert.ok(this.captures.delete(id))}
 box():Rect{
   const spec=Object.assign({},...this.className.split(' ').map(k=>slots.get('.'+k)));
   const step=(innerWidth-6)/6,key=Math.min(56,Math.max(44,Math.min(innerWidth*.145,54*settings.touchScale)));
   const y=innerHeight-Math.max(6,floor)-key-Number(spec['--row']||0)*(key+6);
   return {x:6+(+spec['--col']||0)*step,y,w:(spec.width.startsWith('calc(2*')?2:1)*step-6,h:key};
 }
 getBoundingClientRect(){reads++;const {x,y,w,h}=this.box();return {left:x,top:y,right:x+w,bottom:y+h}}
}
const win=Object.assign(new EventTarget(),{innerWidth:390,innerHeight:844}),pad=new El(),canvas=new El(),app=new El();
app.append(canvas,pad);
const byId=(id:string)=>pad.kids.find(c=>c.dataset.id===id)!;
const doc=Object.assign(new EventTarget(),{
 documentElement:{dataset:{}},body:new El(),pointerLockElement:null,
 createElement:(tag:string)=>tag==='canvas'?createCanvas(1,1):new El(),
 querySelector:(s:string)=>s==='#touch .b-spd0'?byId('spd0'):null,
});
const raf: Array<()=>void>=[];
Object.assign(globalThis,{window:win,document:doc,screen:{},innerWidth:390,innerHeight:844,
 requestAnimationFrame:(f:()=>void)=>raf.push(f)});
const noop=()=>{},blank={update:noop,setWeather:noop,dispose:noop,lightLevel:1};
const staged:Array<{root:Object3D;finish:()=>void;fail:(e:Error)=>void}>=[];
let parallel=false;
const renderer={render:noop,setRenderTarget:noop,setScissorTest:noop,setViewport:noop,
 extensions:{has:()=>parallel},compileAsync:(root:Object3D)=>new Promise<void>((finish,fail)=>staged.push({root,finish,fail}))};
(FlightPractice.prototype as any).build=function(world:any,d:any){
 this.plane=createModel(d.id,'factory',true,false);this.scene.add(this.plane.root);
 this.sky={...blank,env:world.def.env,sky:{geometry:blank,material:blank}};
 this.water=blank;this.terrain={...blank,material:{}};this.env=blank;
};
const input=new Input(canvas as any,pad as any);
setLang('zh-CN',false);
const game:any=new FlightPractice(renderer as any,input,canvas as any,noop,'isles',undefined,'t4');
const run=(n=1)=>{while(n-->0)game.frame(1/60)};
function resize(w:number,h:number,bottom:number){
 floor=bottom;Object.assign(win,{innerWidth:w,innerHeight:h});Object.assign(globalThis,{innerWidth:w,innerHeight:h});
 win.dispatchEvent(new Event('resize'));game.resize();run();
}
const event=(id:string,pointerId:number,type='pointerdown')=>{
 const {x,y,w,h}=byId(id).box();
 (type==='pointerdown'?byId(id):win).dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{pointerId,clientX:x+w/2,clientY:y+h/2}));
};
function tap(id:string){event(id,9);event(id,9,'pointerup');run()}
// On a fresh practice link the initial pointerdown can precede the first
// touchstart. Installing the pad must not drop this drag or leak capture.
canvas.dispatchEvent(Object.assign(new Event('pointerdown'),{pointerId:8,clientX:128,clientY:250,button:0}));
win.dispatchEvent(new Event('touchstart'));
win.dispatchEvent(Object.assign(new Event('pointermove'),{pointerId:8,clientX:170,clientY:205}));
run();assert.ok(game.clock.lookYaw<0&&game.clock.lookPitch>0);
win.dispatchEvent(new Event('blur'));
assert.equal(canvas.captures.size,0);
tap('frontView');
const mesh=game.plane.root.getObjectByName(PANEL_ID);
function panel(){
 const verts=mesh.geometry.attributes.position;
 // First six vertices are the pilot's three-screen fascia (the same mesh also contains the copilot).
 const px=Array.from({length:6},(_,i)=>new Vector3().fromBufferAttribute(verts,i).applyMatrix4(mesh.matrixWorld).project(game.cam));
 const x=px.map(p=>(1+p.x)*innerWidth/2),y=px.map(p=>(1-p.y)*innerHeight/2);
 return {x:Math.min(...x),y:Math.min(...y),w:Math.max(...x)-Math.min(...x),h:Math.max(...y)-Math.min(...y)};
}
function marker(){
 const lift=Number.parseInt(game.root.attrs['--fp-lift']||'0');
 const p=new Vector3(0,0,-1).applyQuaternion(game.cam.quaternion).add(game.cam.position).project(game.cam);
 assert.ok(Math.abs(lift-p.y*innerHeight/2)<.01);
 return innerHeight/2-lift;
}
const panels:object[]=[];
let cases=0,minGap=Infinity;
for(const [w,h,top,bottom] of [[390,844,0,0],[390,844,59,34],[320,568,59,34],[375,667,0,0],[360,800,34,20],[430,932,59,34],[393,675,0,34],[412,732,59,34],[540,720,0,0]]){
 for(const scale of [.7,1,1.5])for(const fov of [50,70,100]){
   settings.fov=fov;settings.touchScale=scale;
   resize(w,h,bottom);tap('cam');tap('cam');assert.ok(game.clock.cockpit);
   const buttons=pad.kids.filter(c=>c.dataset.id);assert.equal(buttons.length,11);
   const p=panel(),edge=p.y+p.h,first=byId('spd0').box().y;
   assert.ok(p.x>=0&&p.x+p.w<=w&&p.y>=0&&first-edge>=7.99,JSON.stringify({w,h,top,bottom,scale,fov,p,edge,first,center:marker(),cam:game.cam.view}));
   assert.ok(marker()>Math.max(top,6)+48&&marker()<p.y);
   const start=reads;run(3);assert.equal(reads,start,'steady frame layout flush');
   minGap=Math.min(minGap,first-edge);
   for(const [i,e] of buttons.entries()){
     const a=e.box();assert.ok(a.w>=44&&a.h>=44&&a.x>=0&&a.x+a.w<=w&&a.y+a.h<=h-bottom+1e-6,e.dataset.id);
     assert.ok(!hit(a,p));for(const b of buttons.slice(i+1))assert.ok(!hit(a,b.box()),e.dataset.id+'/'+b.dataset.id);
   }
   if(scale===1&&fov===70&&w<=390){
     const cam=game.cam.clone();cam.clearViewOffset();cam.updateMatrixWorld();
     const curr=game.cam;game.cam=cam;const old=panel();game.cam=curr;
     // V54 pad: throttle row, pitch up, gear and recenter overlapped the screen.
     const tap=Math.min(.1628*w,73),sz=Math.max(44,Math.min(58,tap-7)),low=(tap-sz)/2+Math.max(bottom,9);
     const throttle={x:w*.02,y:h-low-tap*3-44,w:w*.225,h:44};
     const pitch={x:(tap-sz)/2+tap,y:h-low-tap*2-sz,w:sz,h:sz};
     if(w===390)assert.ok(hit(throttle,old)&&hit(pitch,old));
     assert.ok(Math.abs(old.h-p.h)<.01&&Math.abs(old.w-p.w)<.01,'instrument size changed');
     panels.push({w,h,bottom,old:[old.y,old.y+old.h].map(Math.round),now:[p.y,edge].map(Math.round),first:Math.round(first),marker:Math.round(marker())});
   }
   tap('cam');assert.ok(!game.cam.view?.enabled&&!game.clock.cockpit);assert.equal(marker(),h/2);
   cases++;
 }
}
settings.touchScale=1;settings.fov=70;resize(320,568,34);
const root=game.root as El,actions=root.kids.find(e=>e.className==='fp-actions')!;
const setup=actions.kids.find(e=>e.className==='fp-setup')!;
setup.onclick!();assert.equal(setup.attrs['aria-expanded'],'true');
const fields=root.kids[0].kids.find(e=>e.className==='fp-fields')!;
fields.kids[1].onclick!();assert.equal(setup.attrs['aria-expanded'],'false');
fields.kids[0].onclick!();
// the flow moves (leaf, gusts) belong to the classic arcade model; the physics model is the default since V165,
// so switch with the game's own model button (it restarts the checkpoint)
if(game.clock.physics)game.modelButton.onclick();
actions.kids.find(e=>e.className==='fp-arcade-start')!.onclick!();run();
tap('cam');tap('cam');game.flowButton.onclick();game.trickButton.onclick();run();assert.equal(game.clock.flowMove,'leaf');
assert.equal(game.gustButton.hidden,false);
assert.equal(game.clock.flowGust,0);
game.gustButton.onclick();game.gustButton.onclick();run();
assert.equal(game.clock.flowGust,2);

event('pdn',1);event('rl',2);run(24);assert.ok(game.clock.state.roll<-.5);
event('rl',2,'pointercancel');assert.deepEqual(input.heldControls(),['pdn']);event('rr',3);run(30);assert.ok(game.clock.state.roll>.5);
event('pdn',1,'pointerup');event('rr',3,'pointerup');run(30);
game.trickButton.onclick();event('pup',4);run(48);assert.ok(game.clock.state.pitch>.9);
resize(568,320,0);assert.ok(!game.cam.view?.enabled&&game.clock.cockpit);assert.equal(marker(),160);assert.equal(input.heldControls().length,0);
resize(320,568,34);assert.ok(game.cam.view.enabled&&marker()<284);
tap('spd2');assert.equal(game.clock.throttle,1);tap('spd1');assert.equal(game.clock.throttle,.5);tap('spd0');assert.equal(game.clock.throttle,0);
console.log({cases,minGap,panels:JSON.stringify(panels),rotation:'PASS',leafAndCobra:'PASS'});


// Cancel only the drag at a view boundary. A different finger holding roll
// remains valid, and a new drag must work without first releasing the old one.
const swipe=pad.kids.find(e=>e.className==='lookpad')!;
const gesture=(el:El|typeof win,type:string,pointerId:number,x=178,y=282)=>{
 el.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{button:0,pointerId,clientX:x,clientY:y}));
};
const drag=(id:number)=>gesture(swipe,'pointerdown',id);
const move=(id:number,x:number,y:number)=>gesture(win,'pointermove',id,x,y);
const end=(id:number)=>{
 gesture(win,'pointerup',id);
 swipe.captures.delete(id); // browser's implicit release
};
const trial=(mode:'cam'|'frontView')=>{
  event('rr',51);
  drag(52);move(52,235,216);run();
  assert.ok(game.clock.lookYaw<0&&game.clock.lookPitch>0);
  tap(mode);
  assert.equal(swipe.captures.size,0);
  const oldView=game.clock.cockpit;
  move(52,38,480);run();
  assert.equal(game.clock.lookYaw,0,'old drag pulls the new view sideways');
  assert.equal(game.clock.lookPitch,0,'old drag pulls the new view vertically');
  assert.equal(input.c.roll,1,'recentring must preserve independent controls');
  assert.equal(game.clock.cockpit,oldView);
  drag(53);move(53,210,234);end(52);run();
  assert.ok(game.clock.lookYaw<0&&game.clock.lookPitch>0,'new drag did not resume');
  end(53);end(51);
};
for(const mode of ['frontView','cam','cam','cam'] as const)trial(mode);
tap('frontView');assert.ok(game.clock.cockpit);
// On a same-orientation resize (e.g. mobile browser bars moving) old contact
// coordinates must not turn a pilot's view or hold an invisible roll control.
event('rl',55);drag(56);
resize(320,568,34);
assert.deepEqual(input.heldControls(),['rl'],'unchanged resize reset valid input');
move(56,220,220);
const keyAction=(code:string,type='keydown')=>win.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{code}));
keyAction('KeyW');
resize(320,498,34);
assert.equal(input.c.throttleAxis,1);keyAction('KeyW','keyup');
assert.equal(swipe.captures.size,0);
move(56,20,360);run();
assert.equal(game.clock.lookYaw,0,'same-orientation resize leaked camera yaw');
assert.equal(game.clock.lookPitch,0);
assert.equal(input.c.roll,0,'same-orientation resize left the old roll button pressed');
assert.ok(game.clock.cockpit&&game.cam.view.enabled);
drag(57);move(57,220,230);run();
assert.ok(game.clock.lookYaw<0&&game.clock.lookPitch>0);
end(57);end(56);end(55);tap('frontView');
resize(320,568,34);
event('pup',61);drag(62);move(62,222,305);
swipe.captures.delete(62);gesture(win,'lostpointercapture',62);move(62,180,360);run();
assert.equal(game.clock.lookYaw,0,'lost capture retained the old drag');
assert.equal(game.clock.lookPitch,0);
assert.equal(input.c.pitch,1,'losing a drag must not release a different finger');
gesture(win,'lostpointercapture',61);run();assert.equal(input.c.pitch,0);
drag(63);move(63,120,215);run();assert.ok(game.clock.lookYaw>0);
end(63);tap('frontView');
for(const reason of ['blur','pagehide','orientationchange']){
 event('pdn',71);drag(72);move(72,88,52);
 win.dispatchEvent(new Event(reason));move(72,112,458);run();
 assert.equal(swipe.captures.size,0);
 assert.equal(input.c.pitch,0);assert.equal(game.clock.lookYaw,0);assert.equal(game.clock.lookPitch,0);
 assert.ok(game.clock.cockpit);
}
drag(80);keyAction('Home');keyAction('Home','keyup');run();
move(80,300,200);run();assert.equal(game.clock.lookYaw,0);assert.equal(swipe.captures.size,0);
drag(81);keyAction('KeyV');keyAction('KeyV','keyup');run();
move(81,300,200);run();assert.equal(game.clock.lookYaw,0);assert.equal(swipe.captures.size,0);
assert.ok(!game.clock.cockpit&&!game.clock.wide);tap('cam');tap('cam');
console.log({viewTransitions:4,sameOrientationResize:true,captureLoss:true,firstDrag:true,interruptions:3,keyboardView:true});

// Aircraft selector + real queued frame/warm boundaries. GPU warm-up is mocked;
// instance ownership still uses actual Three material lifecycle events.
const picker=root.kids[0].kids.find(e=>e.attrs['aria-label']===t('fp.aircraft'))!;
const savedInstruments=game.panel.live;
const swappedMats=new Map<Material,number>();
const sharedMats=new Map<Material,number>();
const observed=new Set<Object3D>();
function watch(root:Object3D) {
 if(observed.has(root))return;
 observed.add(root);
 root.traverse(o=>{
   if(!(o instanceof Mesh)||Array.isArray(o.material)||o.material===savedInstruments)return;
   const m=o.material, owned=m.userData.flame||m.userData.glow||m.userData.haze;
   const done=owned?swappedMats:sharedMats;
   if(done.has(m))return;
   done.set(m,0);
   m.addEventListener('dispose',()=>done.set(m,1+done.get(m)!));
 });
}
function choose(id:string){
  setup.onclick!();assert.equal(setup.attrs['aria-expanded'],'true');
  picker.value=id;picker.onchange!();assert.equal(setup.attrs['aria-expanded'],'false');
}
async function flush(){
 for(let i=0;i<2;i++)raf.splice(0).forEach(f=>f());
 for(let i=0;i<5;i++)await Promise.resolve();
}
function view(id:string,mode:'cockpit'|'wide'|'chase'='cockpit'){
 assert.equal(game.clock.plane.id,id);
 assert.equal(game.clock.cockpit,mode==='cockpit');
 assert.equal(game.clock.wide,mode==='wide');
 const raised=id==='t4'&&mode==='cockpit';
 assert.equal(!!game.cam.view?.enabled,raised);
 assert.equal(game.cam.near,mode==='cockpit'?.095:.8);
 // the Kestrel also widens its portrait cockpit view (airViewArt.practicePanelFov), added after this check
 assert.equal(game.cam.fov>settings.fov,(raised||(id==='kestrel'&&mode==='cockpit'))&&innerWidth===390);
 assert.equal(marker()<(innerHeight/2),raised);
 if(mode==='cockpit')assert.equal(game.plane.root.getObjectByName(PANEL_ID).material,savedInstruments);
 assert.equal(game.scene.children.length,1);
}
resize(390,844,34);view('t4');
watch(game.plane.root);
for(let i=0;i<12;i++){
 const from=game.clock.plane.id, old=game.plane.root,restingGlass=game.panel.installed.old;
 const id=['kestrel','b1b','t4'][i%3];
 event('pup',3);assert.deepEqual(input.heldControls(),['pup']);
 choose(id);view(from);await flush();run();view(id);watch(game.plane.root);
 assert.notEqual(game.plane.root,old);
 assert.equal(old.getObjectByName(PANEL_ID).material,restingGlass);
 assert.equal(old.parent,null);
 assert.equal(input.heldControls().length,0);
 assert.equal(game.clock.selected,'arcade');
}
// Newer selection wins; manual camera changes while warm are honored at commit.
parallel=true;
choose('kestrel');await flush();const stale=staged.shift()!;watch(stale.root);
choose('b1b');await flush();const newest=staged.shift()!;watch(newest.root);
view('t4');tap('cam');tap('cam');view('t4','wide');
newest.finish();await flush();run();view('b1b','wide');
stale.finish();await flush();run();view('b1b','wide');assert.equal(stale.root.parent,null);
tap('cam');view('b1b');
choose('t4');await flush();const failed=staged.shift()!;watch(failed.root);
const warn=console.warn;
try{
 console.warn=noop;
 failed.fail(new Error('probe shader warm failure'));await flush();run();view('b1b');
 assert.equal(picker.value,'b1b');assert.ok(game.swapStatus.textContent.includes('换机没成功'));
}finally{console.warn=warn}
assert.equal(failed.root.parent,null);
choose('t4');await flush();const close=staged.shift()!;watch(close.root);
let panelDisposals=0,textureDisposals=0;
savedInstruments.addEventListener('dispose',()=>panelDisposals++);
savedInstruments.map.addEventListener('dispose',()=>textureDisposals++);
game.dispose();game.dispose();close.finish();await flush();
assert.equal(close.root.parent,null);
assert.equal(game.scene.children.length,0);assert.equal(input.heldControls().length,0);
assert.equal(panelDisposals,1);assert.equal(textureDisposals,1);
for(const count of swappedMats.values())assert.equal(count,1,'owned material disposed exactly once');
for(const count of sharedMats.values())assert.equal(count,0,'shared prototype material must survive');
console.log({normalSwaps:12,racingWarmed:true,manualViewWhilePending:true,warmFailure:true,closeWhileWarming:true,
 ownedMaterials:swappedMats.size,retainedMaterials:sharedMats.size,panelDisposals,textureDisposals});
