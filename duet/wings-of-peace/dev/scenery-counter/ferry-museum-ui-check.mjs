import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {build} from 'esbuild';
import path from 'node:path';
for(const map of ['long-coast','two-islands-500']){
 const dir=path.resolve('dev',map),entry=path.join(dir,'view.ts');
 const html=await readFile(path.join(dir,'template.html'),'utf8');
 const targetDefault=map==='long-coast'?'tern':'arclight';
 let viewState; let raf,clock=0,active,main,opponent,gateGroup,frames=0,turnTicks=0,foundGates=0;
 const win=new EventTarget(),doc=new EventTarget(),state=new Set();
 class El extends EventTarget{
  constructor(id){super();Object.assign(this,{id,attrs:{},dataset:{},textContent:'',open:false,hidden:false,
    disabled:false,value:'',clientWidth:320,clientHeight:267});}
  setAttribute(k,v){this.attrs[k]=v;}
  toggleAttribute(k,on){if(on)this.attrs[k]='';else delete this.attrs[k];}
  showModal(){this.open=true;el['trip-close'].focus();}
  close(){this.open=false;this.dispatchEvent(new Event('close'));}
  click(){if(!this.disabled){this.dispatchEvent(new Event('click'));this.onclick?.();}}
  focus(){active=this;}
  prepend(){}
  getContext(){return new Proxy({},{get:()=>()=>{}});}
 }
 const el=Object.fromEntries([...html.matchAll(/\bid="?([a-z-]+)/g)].map(m=>[m[1],new El(m[1])]));
 const models=[...html.matchAll(/data-aircraft="(tern|arclight|j5|f4c|su30|j20|mig31|f15ex|caliper)"/g)].map(m=>{
  const b=new El(m[1]);b.dataset.aircraft=m[1];return [m[1],b];
 });
 const b=Object.fromEntries(models);
 assert.deepEqual(models.map(x=>x[0]),['tern','arclight','j5','f4c','su30','j20','mig31','f15ex','caliper']);
 el.tempo.value='4';el.speed.value='290';el['race-hud'].hidden=true;
 Object.assign(doc,{querySelector:q=>el[q.slice(1)],querySelectorAll:q=>q.includes('data-aircraft-picker')?models.map(x=>x[1]):[],
  body:new El('body'),hidden:false});
 Object.defineProperty(doc,'activeElement',{get:()=>active});
 const output=await build({entryPoints:[entry],bundle:true,format:'iife',platform:'browser',minify:true,write:false,
  plugins:[{name:'only-mock-renderer', setup({onLoad}){onLoad({filter:/[\\/]view\.ts$/},async args=>{
   const s=await readFile(args.path,'utf8'),contents=s.replace("new T.WebGLRenderer({antialias:true,powerPreference:'low-power'})",
    "({render(...args:unknown[]){(globalThis as any).capture(...args);},setSize(){},clear(){},clearDepth(){},domElement:{}} as unknown as T.WebGLRenderer)");
   assert.notEqual(s,contents);return {loader:'ts',contents:contents+'\n;(globalThis as any).setReader(()=>({fly:{...fly},follow,reverse,way:WAY,baseX:chunks.baseX,baseZ:chunks.baseZ}));'};
  });}}]});
 runInNewContext(output.outputFiles[0].text,{window:win,document:doc,HTMLInputElement:class{},HTMLSelectElement:class{},
   HTMLButtonElement:class{},ResizeObserver:class{observe(){}},requestAnimationFrame:f=>{raf=f;},
   setReader(r){viewState=r;},capture(scene,camera){
    if(!camera.isPerspectiveCamera)return;
    const all=scene.children.filter(m=>m.name.startsWith('two-islands:'));
    assert.equal(all.length,1);main=all[0];opponent=scene.getObjectByName('two-islands-rival');
    gateGroup=scene.getObjectByName('claimable-flight-gates');
    if(gateGroup){foundGates++;assert.equal(gateGroup.children.length,5);assert(opponent);}
   }
 });

 const tick=(ms=75)=>{clock+=ms;frames++;raf(clock);};
 tick();assert.equal(main.name,'two-islands:'+targetDefault);
 let current=null;
 function steer(next){if(current===next)return;if(current)win.dispatchEvent(Object.assign(new Event('keyup'),{code:current}));
  if(next)win.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{code:next,repeat:false}));current=next;}
 for(const [id,rev] of [['j5',false],['f4c',true]]){
  b[id].click();tick();assert.equal(main.name,'two-islands:'+id);assert.equal(b[id].attrs['aria-pressed'],'true');
  const shell=main.getObjectByName('museum-ferry/'+id);assert(shell);
  const triangles=shell.children.reduce((n,m)=>n+m.geometry.index.count/3,0);
  assert.equal(triangles,id==='j5'?30962:52656);assert.notEqual(b[id].disabled,true);
  el.tempo.value='4';el.speed.value='400';el[rev?'east':'west'].click();tick();const origin=viewState().fly;
  let banked=false,frames=0;
  while(!viewState().fly.finish&&frames++<27000){
   const {fly:f,reverse,way,follow}=viewState();assert(!follow);const source=way[reverse?way.length-1-f.next:f.next];
   const angle=Math.atan2(source.z-f.z,source.x-f.x)-f.heading,e=Math.atan2(Math.sin(angle),Math.cos(angle));
   // Reduce the duration of a tap near the centerline, as a player does.
   const turn=Math.abs(e)>.004?(e<0?'KeyA':'KeyD'):null;steer(turn);
   tick(turn?Math.min(75,Math.max(9,Math.abs(e)/(.66*4)*1000)):75);
   banked||=Math.abs(main.getObjectByName('scenery-pose').rotation.x)>.02;
  }
  steer(null);const f=viewState().fly;assert(f.finish,JSON.stringify(f));assert(banked);assert(f.distance>85000);
  assert(Math.hypot(f.x-origin.x,f.z-origin.z)>85000);el['trip-open'].click();
  assert.match(el['trip-arrival'].textContent,/手动抵达/);assert.equal(main.name,'two-islands:'+id);
  console.log(JSON.stringify({map,id,manualArrival:el['trip-arrival'].textContent,travel:el['trip-distance'].textContent,frames,exteriorTriangles:triangles,pressed:b[id].attrs['aria-pressed'],art:main.getObjectByName('museum-ferry/'+id).name}));
  el['trip-close'].click();
 }
}
