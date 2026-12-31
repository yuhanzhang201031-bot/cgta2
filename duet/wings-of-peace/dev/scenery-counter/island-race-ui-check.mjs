import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {build} from 'esbuild';
import path from 'node:path';
for(const map of ['long-coast','two-islands-500']){
 const dir=path.resolve('dev',map),entry=path.join(dir,'view.ts');
 const html=await readFile(path.join(dir,'template.html'),'utf8');
 const targetDefault=map==='long-coast'?'tern':'arclight';
 let raf,clock=0,active,main,opponent,gateGroup,frames=0,turnTicks=0,foundGates=0;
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
 const models=[...html.matchAll(/data-aircraft="(tern|arclight|su30|j20|mig31|f15ex|caliper)"/g)].map(m=>{
  const b=new El(m[1]);b.dataset.aircraft=m[1];return [m[1],b];
 });
 const b=Object.fromEntries(models);
 assert.deepEqual(models.map(x=>x[0]),['tern','arclight','su30','j20','mig31','f15ex','caliper']);
 el.tempo.value='4';el.speed.value='290';el['race-hud'].hidden=true;
 Object.assign(doc,{querySelector:q=>el[q.slice(1)],querySelectorAll:q=>q.includes('data-aircraft-picker')?models.map(x=>x[1]):[],
  body:new El('body'),hidden:false});
 Object.defineProperty(doc,'activeElement',{get:()=>active});
 const output=await build({entryPoints:[entry],bundle:true,format:'iife',platform:'browser',minify:true,write:false,
  plugins:[{name:'only-mock-renderer', setup({onLoad}){onLoad({filter:/[\\/]view\.ts$/},async args=>{
   const s=await readFile(args.path,'utf8'),contents=s.replace("new T.WebGLRenderer({antialias:true,powerPreference:'low-power'})",
    "({render(...args:unknown[]){(globalThis as any).capture(...args);},setSize(){},clear(){},clearDepth(){},domElement:{}} as unknown as T.WebGLRenderer)");
   assert.notEqual(s,contents);return {loader:'ts',contents};
  });}}]});
 runInNewContext(output.outputFiles[0].text,{window:win,document:doc,HTMLInputElement:class{},HTMLSelectElement:class{},
   HTMLButtonElement:class{},ResizeObserver:class{observe(){}},requestAnimationFrame:f=>{raf=f;},
   capture(scene,camera){
    if(!camera.isPerspectiveCamera)return;
    const all=scene.children.filter(m=>m.name.startsWith('two-islands:'));
    assert.equal(all.length,1);main=all[0];opponent=scene.getObjectByName('two-islands-rival');
    gateGroup=scene.getObjectByName('claimable-flight-gates');
    if(gateGroup){foundGates++;assert.equal(gateGroup.children.length,5);assert(opponent);}
   }
 });
 const tick=(ms=50)=>{clock+=ms;frames++;raf(clock);};
 const key=(q,on)=>{
  if(state.has(q)===on)return;
  if(on)state.add(q);else state.delete(q);
  win.dispatchEvent(Object.assign(new Event(on?'keydown':'keyup',{cancelable:true}),{code:q,repeat:false}));
 };
 const release=()=>[...state].forEach(k=>key(k,false));
 const summary=el['race-summary'],next=el['race-next'],result=el['race-result'];
 tick();
 assert.equal(main.name,'two-islands:'+targetDefault);assert(el['race-hud'].hidden);
 const dormant=main.position.clone();
 for(const id of ['su30','j20','mig31','f15ex','caliper',targetDefault]){
  b[id].click();tick(0);assert.equal(main.name,'two-islands:'+id);
  assert(main.position.equals(dormant));
 }
 b.caliper.click();tick(0);el.go.click();const handStart=main.position.clone();
 key('KeyD',true);key('KeyW',true);for(let i=0;i<18;i++)tick();release();
 assert.equal(main.name,'two-islands:caliper');assert(main.position.distanceTo(handStart)>25);
 const handEnd=main.position.clone();el.guide.click();for(let i=0;i<22;i++)tick();
 assert(main.position.distanceTo(handEnd)>25);assert.equal(main.name,'two-islands:caliper');
 el['trip-open'].click();tick(0);
 const tour=[...['trip-depart','trip-arrival','trip-distance','trip-game','trip-wall'].map(k=>el[k].textContent)],
       position=main.position.clone();
 assert.match(tour[2],/^[1-9]/);
 el['trip-close'].click();
 el['race-enter'].click();tick(0);
 assert(!el['race-hud'].hidden&&el['race-enter'].hidden);
 assert.equal(active,el['race-pause']);assert.equal(main.name,'two-islands:caliper');
 assert(opponent&&b.tern.disabled&&b.arclight.disabled&&el.tempo.disabled&&el.tempo.value==='1');
 assert.match(next.textContent,/倒数/);assert(!result.textContent);
 const start=main.position.clone(),opponentBefore=opponent.position.clone();
 el['race-pause'].click();const frozen=next.textContent;
 for(let i=0;i<42;i++)tick();
 assert.equal(next.textContent,frozen);assert(main.position.equals(start));assert(opponent.position.equals(opponentBefore));
 el['race-pause'].click();
 for(let i=0;i<25;i++)tick();
 assert(main.position.equals(start));assert(!next.textContent.includes('倒数 3'));
 for(let i=0;i<49;i++)tick();
 assert(main.position.distanceTo(start)>60&&opponent.position.distanceTo(opponentBefore)>40);
 for(const id of ['j20','su30','mig31','f15ex','caliper']){
  const at=main.position.clone(),beforeSwap=summary.textContent;
  b[id].click();tick(0);assert.equal(main.name,'two-islands:'+id);assert(!b[id].disabled);
  assert(main.position.equals(at));assert.equal(summary.textContent,beforeSwap);
 }
 el.speed.value='480';
 const pilot=()=>{
  if(!gateGroup||!main||result.textContent)return;
  const activeGate=gateGroup.children.find(g=>g.children[1].visible);
  if(!activeGate)return;
  const u=activeGate.position,head=-main.rotation.y,delta=Math.atan2(u.z-main.position.z,u.x-main.position.x)-head,
       off=Math.atan2(Math.sin(delta),Math.cos(delta)),rise=u.y-main.position.y;
  key('KeyA',off<-.015);key('KeyD',off>.015);key('KeyW',rise>10);key('KeyS',rise<-10);
  turnTicks+=Number(Math.abs(off)>.015);
 };
 for(let round=0;round<2;round++){
  for(let i=0;i<900&&!result.textContent;i++){pilot();tick();}
  assert.match(result.textContent,/你赢了/);assert.match(summary.textContent,round===0?/第 1 \/ 2 轮/:/第 2 \/ 2 轮/);
  assert(!el['race-retry'].hidden);
  const readout=result.textContent;release();
  for(let i=0;i<90;i++)tick();
  assert.equal(result.textContent,readout);
  if(!round){
   assert.equal(el['race-retry'].textContent,'开始下一轮');el['race-retry'].click();tick(0);assert(!result.textContent);
   b.mig31.click();tick(0);assert.equal(main.name,'two-islands:mig31');
  }
 }
 assert.equal(el['race-retry'].textContent,'整场重赛');
 assert(turnTicks>100&&foundGates>250);
 el['race-exit'].click();tick(0);
 assert(!opponent&&!gateGroup);assert.equal(main.name,'two-islands:caliper');
 assert(main.position.equals(position));assert(el['race-hud'].hidden&&!el['race-enter'].hidden);
 assert.equal(active,el['race-enter']);assert.equal(el.tempo.value,'4');assert(!b.tern.disabled&&!el.tempo.disabled);
 el['trip-open'].click();tick(0);
 assert.deepEqual(['trip-depart','trip-arrival','trip-distance','trip-game','trip-wall'].map(k=>el[k].textContent),tour);
 console.log(JSON.stringify({map,frames,turnTicks,gateFrames:foundGates,result:'player twice via scene controls',pauseRestored:true,
  selectablePilots:['su30','j20','mig31','f15ex','caliper'],sceneCompetitorVisible:true,observingRouteAndClockRestored:true,physicalBrowser:false}));
}
