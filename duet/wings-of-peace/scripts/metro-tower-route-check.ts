import assert from 'node:assert/strict';
import * as T from 'three';
import {MetroTowerRoute} from '../src/client/metroTowerRoute';
import {towerDecks,towerLift} from '../src/client/metroTowerState';
import {readFileSync} from 'node:fs';
const read=(p:string)=>readFileSync(new URL('../src/client/'+p,import.meta.url),'utf8');
assert.match(read('ui.ts'),/id="b-district-mission".*id="b-tower-mission"/);
assert.match(read('ui.ts'),/this\.on\('#b-tower-mission','click',\(\)=>void this\.host\.startMetroTower\(\)\)/);
assert.match(read('main.ts'),/this\.tower=new MetroTowerRoute/);
assert.match(read('main.ts'),/ui\.offlineMissions\(\);this\.resize/);
assert.match(read('main.ts'),/towerId && !new URLSearchParams\(location\.search\)\.get\('room'\)/);
class El extends EventTarget {
  className='';id='';dataset:Record<string,string>={};style:Record<string,string>={};textContent='';hidden=false;disabled=false;
  children:El[]=[];parent?:El;linked=false;
  setAttribute(){} focus(){} setPointerCapture(){}
  append(...a:El[]){a.forEach(c=>this.appendChild(c));}
  appendChild(c:El){this.children.push(c);c.parent=this;}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);}
  getContext(){return {fillRect(){},strokeRect(){},fillText(){}};}
  click(){if(!this.hidden&&!this.disabled)this.dispatchEvent(new Event('click'));}
  by(c:string):El{if(this.className===c)return this;for(const d of this.children){try{return d.by(c);}catch{}}throw new Error(c);}
  all(c:string):El[]{return [...(this.className===c?[this]:[]),...this.children.flatMap(a=>a.all(c))];}
}
const app=new El(),world=new EventTarget(),doc=new EventTarget() as EventTarget&{hidden:boolean};doc.hidden=false;
Object.assign(globalThis,{innerWidth:1280,innerHeight:800,addEventListener:world.addEventListener.bind(world),document:Object.assign(doc,{
 createElement:()=>new El(),getElementById:(id:string)=>id==='app'?app:null
})});
const ev=(type:string,values:Record<string,unknown>={})=>Object.assign(new Event(type,{cancelable:true}),values);
let frames=0,draws=0;
const gl={setRenderTarget(){},setScissorTest(){},toneMapping:0,toneMappingExposure:1,
 render(scene:T.Scene,camera:T.PerspectiveCamera){
  assert.ok(Number.isFinite(camera.fov)&&camera.aspect>0);
  if(frames%9===0){let n=0;scene.traverseVisible(o=>{
    if(o instanceof T.Mesh){
      n++;const p=o.geometry.getAttribute('position'),c=o.geometry.getAttribute('color');
      assert.ok(p.count>0);if(c)assert.equal(p.count,c.count);
    }
  });assert.ok(n>0&&n<36);draws=Math.max(draws,n);}
  frames++;
 }};
for(const [w,h,hz,touch]of [[1440,900,30,0],[390,844,60,1],[844,390,120,1]]as const){
 Object.assign(globalThis,{innerWidth:w,innerHeight:h});
 let exited=0;const route=new MetroTowerRoute(gl as unknown as T.WebGLRenderer,()=>{exited++;route.dispose();});
 const root=app.children[0],move=root.by('tower-controls'),actions=root.by('tower-use'),doors=root.by('tower-floor'), s=route.state;
 const d=(idx:number,on:boolean)=>{
  if(touch){move.children[idx].dispatchEvent(ev(on?'pointerdown':'pointerup',{pointerId:idx+1}));}
  else world.dispatchEvent(ev(on?'keydown':'keyup',{code:['KeyW','KeyA','KeyS','KeyD'][idx],repeat:false}));
 };
 const frame=()=>route.frame(1/hz);
 function path(...coords:[number,number][]){
  for(const [x,z]of coords){
   for(const [axis,v,neg,pos] of [['x',x,1,3],['z',z,0,2]]as const){
     const idx=v<s.pos[axis]?neg:pos;d(idx,true);
     for(let i=0;Math.abs(s.pos[axis]-v)>.19&&i<800;i++){frame();assert.ok(s.clear(s.pos.x,s.pos.z));}
     d(idx,false);assert.ok(Math.abs(s.pos[axis]-v)<.21,'axis '+axis+' to '+v+', stopped at '+s.pos[axis]+' floor '+s.floor);
   }
  }
 }
 const use=()=>touch?actions.click():world.dispatchEvent(ev('keydown',{code:'KeyE',repeat:false}));
 use();assert.equal(s.stage,0);
 if(touch){d(0,true);frame();const z=s.pos.z;move.children[0].dispatchEvent(ev('pointercancel',{pointerId:1}));frame();assert.equal(s.pos.z,z);}
 root.by('tower-view').click();d(0,true);const z=s.pos.z;frame();assert.equal(s.pos.z,z);d(0,false);
 root.by('tower-view').click();
 for(const [i,p] of towerDecks.entries()){
  assert.equal(s.floor,i);assert.equal(root.dataset.floor,String(i+1));
  path([0,5.1],[p.goal.x,5.1],[p.goal.x,p.goal.z]);assert.ok(!actions.disabled);use();
  assert.equal(s.stage,i+1);assert.equal(root.dataset.checks,String(i+1));
  if(i===2)break;
  if(i===1)assert.equal(s.clear(0,-3.7),false);
  path([p.goal.x,5.1],[towerLift.x,5.1],[towerLift.x,towerLift.z]);use();assert.ok(s.ride>0);
  use();assert.equal(s.floor,i);d(3,true);
  for(let i=0;i<Math.ceil(.87*hz)+1;i++)frame();d(3,false);
  assert.ok(doors.textContent.includes(i===0?'F25':'F50'));assert.equal(s.floor,i+1);
 }
 assert.equal(s.complete,true);assert.equal(root.by('tower-retry').hidden,false);
 root.by('tower-retry').click();assert.equal(route.state.stage,0);assert.equal(route.state.floor,0);
 d(0,true);frame();const last=route.state.pos.z;world.dispatchEvent(ev('blur'));frame();assert.equal(route.state.pos.z,last);
 root.by('tower-exit').click();assert.equal(exited,1);assert.equal(app.children.length,0);
 route.dispose();console.log(w+'x'+h+' '+hz+'Hz '+(touch?'touch':'keyboard')+': menu wiring, exterior preview, 3 checkpoints, 2 lifts, obstacle rejection, replay, focus loss, exit');
}
console.log(JSON.stringify({frames,highestVisibleMeshCount:draws,driver:'test double; actual scene, movement, camera & control callbacks'}));
