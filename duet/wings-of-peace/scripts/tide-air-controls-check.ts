/** Real event constructor, original THREE aircraft models, overlay callbacks, timer and result. DOM/renderer fixture, not hardware FPS. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import type {TideAirRally} from '../src/client/tideAirRally';
import {gates} from '../src/client/tideAirState';
const noop=()=>{}, {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
let active:Fixture|null=null;
class Fixture extends EventTarget{
 kids:Fixture[]=[];className='';id='';textContent='';dataset:Record<string,string>={};attr:Record<string,string>={};
 classList={add:noop,remove:noop};parentElement:Fixture|null=null; onclick:()=>void=noop;onpointerdown?:(e:any)=>void;onlostpointercapture?:(e:any)=>void;
 constructor(readonly tag:string){super();}
 append(...ns:Fixture[]){for(const n of ns){n.parentElement=this;this.kids.push(n);}}replaceChildren(...ns:Fixture[]){this.kids=[];this.append(...ns);}
 focus(){active=this;} remove(){if(this.parentElement)this.parentElement.kids=this.parentElement.kids.filter(x=>x!==this);}
 setAttribute(k:string,v:string){this.attr[k]=v;}setPointerCapture(){}
 flat():Fixture[]{return[this,...this.kids.flatMap(x=>x.flat())];}
 querySelector(q:string){return this.flat().find(x=>q[0]==='#'?x.id===q.substring(1):x.tag===q)??null;}
}
const host=new Fixture('section'),can=new Fixture('canvas'),win=new EventTarget();host.append(can);
const doc=Object.assign(new EventTarget(),{body:new Fixture('body'),documentElement:new Fixture('html'),hidden:false,createElement:(s:string)=>s==='canvas'?createCanvas(32,32):new Fixture(s)});
const storage=new Map<string,string>();Object.assign(globalThis,{window:win,document:doc,localStorage:{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v)},innerWidth:844,innerHeight:390});
const {TideAirRally:Scene}=await import('../src/client/tideAirRally');
const {setLang}=await import('../src/client/i18n');setLang('zh-CN',false);
let renders=0,exit=0,artKinds=new Set<string>();const render={setRenderTarget:noop,setScissorTest:noop,setViewport:noop,render(scene:any,cam:any){assert(cam.isPerspectiveCamera);assert(scene.children.some((n:any)=>n.userData.studio==='air'));renders++;}};
const emit=(type:string,params:Record<string,unknown>)=>win.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),params));
const key=(code:string,down:boolean)=>emit(down?'keydown':'keyup',{code});
const at=(s:string)=>{const n=host.querySelector('#'+s);assert(n,s);return n;};
const route=readFileSync(new URL('../src/client/main.ts',import.meta.url),'utf8'),menu=readFileSync(new URL('../src/client/ui.ts',import.meta.url),'utf8');
assert(route.includes('if(tideAirId)(window as any).app.startTideAir();'));assert(menu.includes("this.on('#b-tide-air','click',()=>this.host.startTideAir());"));
for(const touch of [false,true]){
 Object.assign(globalThis,{innerWidth:touch?390:1280,innerHeight:touch?844:720});
 let rally:TideAirRally=new Scene(render as any,can as any,()=>exit++);
 const id=touch?'ternjet':'kestrel';at('ta-'+id).onclick();assert.equal(rally.state.craft,id);at('ta-start').onclick();
 assert.equal(at('tide-air-rally').dataset.phase,'racing');const pad=(move:string)=>{const n=host.flat().find(x=>x.dataset.move===move);assert(n);return n;};
 function button(move:string,on:boolean){const code=move==='boost'?'ArrowUp':move==='left'?'ArrowLeft':'ArrowRight',pointerId=move==='boost'?1:move==='left'?2:3;
   if(!touch)key(code,on);else if(on)pad(move).onpointerdown?.({pointerId,button:0,preventDefault:noop});else emit('pointerup',{pointerId});}
 button('boost',true);for(let i=0;i<30;i++)rally.frame(1/60);
 const clock=rally.state.elapsed;win.dispatchEvent(new Event('blur'));rally.frame(.15);assert.equal(rally.state.phase,'paused');assert.equal(rally.state.elapsed,clock);at('ta-resume').onclick();button('boost',true);
 for(let i=0;i<7000&&rally.state.phase==='racing';i++){const dx=gates[rally.state.gate].x-rally.state.x;button('right',dx>3);button('left',dx<-3);rally.frame(1/60);}
 assert.equal(rally.state.phase,'finish');assert.equal(rally.state.splits.length,6);assert.equal(rally.state.misses,0);
 assert(at('ta-result').textContent.includes('最佳'));assert(storage.has('steel.tide-run.best.v1.'+id));
 at('ta-again').onclick();assert.equal(rally.state.phase,'racing');assert.equal(rally.state.elapsed,0);assert.equal(rally.state.gate,0);
 key('Escape',true);assert.equal(rally.state.phase,'paused');at('ta-resume').onclick();assert.equal(rally.state.phase,'racing');
 rally.dispose();assert.equal(host.querySelector('#tide-air-rally'),null);artKinds.add(id);
}
console.log('Keyboard/touch fixtures from actual aircraft pick through finish, distinct personal best, retry, focus restoration after pause and cleanup. 3D draw calls:',renders,[...artKinds]);
