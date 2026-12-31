import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {build} from 'esbuild';
import {runInNewContext} from 'node:vm';
import path from 'node:path';

for(const map of ['long-coast','two-islands-500']) for(const [width,height,reduce] of [[320,568,true],[844,390,false],[1360,900,false]]){
 const root=path.resolve('dev',map),entry=path.resolve(root,'view.ts');
 const html=await fs.readFile(path.resolve(root,'template.html'),'utf8');
 let raf, frames=0,active, lastCamera, currentPlane, latestWorld, latestSky;
 const keys=Object.assign(new EventTarget(),{matchMedia:q=>({matches:q.includes('reduced-motion')&&reduce})});
 class Node extends EventTarget{
  constructor(id){ super(); Object.assign(this,{id,textContent:'',open:false,value:'',dataset:{},attrs:{},clientWidth:width,clientHeight:height}); }
  setAttribute(k,v){this.attrs[k]=v;}
  showModal(){this.open=true;el['trip-close'].focus();}
  close(){this.open=false;this.dispatchEvent(new Event('close'));}
  focus(){active=this;}
  click(){this.dispatchEvent(new Event('click'));return this.onclick?.();}
  prepend(){}
  getContext(){return new Proxy({},{get:()=>()=>{}});}
 }
 const ids=[...html.matchAll(/\bid=([a-z-]+)/g)].map(m=>m[1]);
 const el=Object.fromEntries(ids.map(id=>[id,new Node(id)]));
 const time=el.tempo;
 el.speed.value='290';time.value='1';
 const buttons=[...html.matchAll(/data-aircraft="(tern|arclight)"/g)].map(m=>{
  const b=new Node(m[1]);b.dataset.aircraft=m[1];return b;
 });
 const expected=map==='long-coast'?'tern':'arclight',alternate=expected==='tern'?'arclight':'tern';
 const doc=new EventTarget();Object.assign(doc,{querySelector:k=>el[k.slice(1)],querySelectorAll:k=>k.includes('[data-aircraft-picker]')?buttons:[],
  get activeElement(){return active;},hidden:false});
 Object.defineProperty(doc,'activeElement',{get:()=>active});
 const out=await build({entryPoints:[entry],bundle:true,format:'iife',platform:'browser',minify:true,write:false,
  plugins:[{name:'mock-renderer-only', setup(b){b.onLoad({filter:/[\\/]view\.ts$/},async args=>{
   const raw=await fs.readFile(args.path,'utf8');
   const contents=raw.replace("new T.WebGLRenderer({antialias:true,powerPreference:'low-power'})",
    "({setSize(){},clear(){},clearDepth(){},render(...args:unknown[]){(globalThis as any).renderProbe(...args);},domElement:{}} as unknown as T.WebGLRenderer)");
   assert.notEqual(raw,contents);return {loader:'ts',contents};
  });}}]});
 runInNewContext(out.outputFiles[0].text,{window:keys,document:doc,HTMLInputElement:class{},HTMLSelectElement:class{},
  HTMLButtonElement:class{},ResizeObserver:class{observe(){}},requestAnimationFrame:f=>{raf=f;},
  renderProbe(scene,camera){
   if(!camera.isPerspectiveCamera){latestSky=scene.children.find(x=>x.material?.uniforms?.gold);return;}latestWorld=scene;
   const planes=scene.children.filter(o=>o.name.startsWith('two-islands:'));
   assert.equal(planes.length,1);currentPlane=planes[0];lastCamera=camera;
  }
 });
 const step=(ms=25)=>{frames+=ms;raf(frames);};
 const press=code=>{ const e=Object.assign(new Event('keydown',{cancelable:true}),{code,repeat:false});
  keys.dispatchEvent(e);
  keys.dispatchEvent(Object.assign(new Event('keyup'),{code}));
  return e.defaultPrevented;};
 const read=()=>[el['trip-depart'],el['trip-arrival'],el['trip-game'],el['trip-wall'],el['trip-avg']].map(q=>q.textContent);
 assert(raf);step();
 function lighting(value){
  const selector=el['sky-light'];assert(selector);selector.value=value;selector.dispatchEvent(new Event('change'));step(0);
  const sea=latestWorld.children.find(x=>x.material?.uniforms?.haze);
  const sun=latestWorld.children.find(x=>x.isDirectionalLight);
  assert(sea&&latestSky&&sun);const wet=sea.material.uniforms,dry=latestSky.material.uniforms;
  assert.equal(wet.gold.value,+(value==='gold'));assert.equal(dry.gold.value,wet.gold.value);
  assert.equal(latestWorld.fog.color.getHex(),value==='gold'?0xd0bbaa:0xa9c4cd);
  assert.equal(wet.haze.value.getHex(),latestWorld.fog.color.getHex());
  assert.equal(sun.color.getHex(),value==='gold'?0xffd4a1:0xfff0cf);
  assert.equal(wet.time.value,reduce?0:frames/1000);assert.equal(dry.clock.value,wet.time.value);
 }
 assert.match(html,/<select id=sky-light><option value=day>/); // default is daylight
 const firstPilot=currentPlane.position.clone(),firstCamera=lastCamera.position.clone();
 lighting('gold');lighting('day');assert(currentPlane.position.equals(firstPilot));assert(lastCamera.position.equals(firstCamera));
 assert.equal(currentPlane.name,'two-islands:'+expected);
 for(const b of buttons)assert.equal(b.attrs['aria-pressed'],String(b.dataset.aircraft===expected));
 const originalPosition=currentPlane.position.clone(),originalCamera=lastCamera.position.clone();
 buttons.find(b=>b.dataset.aircraft===alternate).click();step();
 assert.equal(currentPlane.name,'two-islands:'+alternate);
 for(const b of buttons)assert.equal(b.attrs['aria-pressed'],String(b.dataset.aircraft===alternate));
 assert(currentPlane.position.equals(originalPosition));assert(lastCamera.position.equals(originalCamera));
 const initialRoll=currentPlane.getObjectByName('scenery-pose').rotation.x;assert.equal(initialRoll,0);
 el['trip-open'].click();assert.equal(active,el['trip-close']);assert.match(read()[0],/盐湾岛 · 尚未出发/);
 assert(!press('KeyG')); // dialog prevents unintended guide toggle
 el['trip-close'].click();assert.equal(active,el['trip-open']);
 el.go.click();for(let i=0;i<45;i++)step();
 time.value='4'; time.dispatchEvent(new Event('change'));assert.match(el['clock-cue'].textContent,/4×/);
 for(let i=0;i<45;i++)step();
 el['trip-open'].click();const before=read();
 assert.match(before[0],/盐湾岛 · 已出发/);
 assert.match(before[1],/石门岛 · 尚未抵达/);
 assert.match(before[2],/0分 05秒/);assert.match(before[3],/0分 02秒/);
 assert.match(before[4],/1,044 km\/h/);
 assert.equal(el['ground-speed'].textContent,'0');
 for(let i=0;i<130;i++)step();
 assert.deepEqual(read(),before);
 el['trip-close'].click(); el.go.click();
 doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));for(let i=0;i<135;i++)step();
 doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));step(0);
 el['trip-open'].click();assert.deepEqual(read(),before);
 el['trip-reverse'].click();assert(!el['trip-dialog'].open);el['trip-open'].click();
 assert.match(read()[0],/石门岛 · 尚未出发/);assert.match(read()[1],/盐湾岛 · 尚未抵达/);
 assert.equal(read()[2],'0分 00秒');
 el['trip-reset'].click();el['trip-open'].click();
 assert.match(read()[0],/石门岛 · 尚未出发/);assert.equal(read()[3],'0分 00秒');
 assert.equal(time.value,'4');assert.equal(el.speed.value,'290');
 el['trip-close'].click();el.go.click();
 keys.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{code:'KeyA',repeat:false}));
 for(let i=0;i<15;i++)step();
 assert(Math.abs(currentPlane.getObjectByName('scenery-pose').rotation.x)>.25);
 assert(currentPlane.position.distanceTo(lastCamera.position)>25);
 const pilotPosition=currentPlane.position.clone();lighting('gold');lighting('day');assert(currentPlane.position.equals(pilotPosition));
 buttons.find(b=>b.dataset.aircraft===expected).click();step(0);
 assert.equal(currentPlane.name,'two-islands:'+expected);assert(currentPlane.position.equals(pilotPosition));

 console.log(JSON.stringify({map,viewport:[width,height],reducedMotion:reduce,lighting:'day/gold/day before and during manual flight',uiEvents:'PASS',dom:'mock with real Three math and both actual scene controllers',pressedOpeningPaused:true,
 blurryOrHiddenIgnored:true,closeRestoresFocus:true,reverseResetAndReturn:true,interchangeableModels:[expected,alternate],oneChaseAircraft:true,manualRoll:true,stagedWall:before[3],stagedGame:before[2]}));
}
