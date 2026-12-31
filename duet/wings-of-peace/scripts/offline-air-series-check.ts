/** Offline native-menu event fixture, real LocalTransport outcomes, no renderer or network. */
import { strict as A } from 'node:assert';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
registerHooks({load(url,ctx,next){
  if(url.startsWith('file:')&&/\.(css|webp|png|jpg|svg)$/.test(url))return {format:'module',source:'export default {};',shortCircuit:true};
  return next(url,ctx);
}});
const noop=()=>{}, forbidden=()=>{throw Error('Unexpected network in solo fixture');};
const release=readFileSync(new URL('../VERSION.txt',import.meta.url),'utf8').match(/^V\d+/)?.[0];
A(release,'VERSION.txt must start with the release number');
type Attrs=Record<string,string>;
const attrs=(s:string):Attrs=>Object.fromEntries([...s.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([,k,v])=>[k,v??'']));
class Element extends EventTarget {
 id='';className='';textContent='';value='';hidden=false;checked=false;disabled=false;isConnected=true;
 dataset:Attrs={};style={display:''};classList={add:noop,remove:noop,toggle:noop};
 html='';children:Element[]=[];
 get innerHTML(){return this.html;}
 set innerHTML(html:string){
  this.html=html;this.children=[];
  for(const [,tag,attributes] of html.matchAll(/<([a-z][\w-]*)\b([^>]*)>/g)){
   const fields=attrs(attributes);if(!fields.id&&!fields.class)continue;
   const child=new Element();child.id=fields.id??'';child.className=fields.class??'';
   child.value=fields.value??'';child.checked=Object.hasOwn(fields,'checked');
   for(const [k,v] of Object.entries(fields))if(k.startsWith('data-'))child.dataset[k.slice(5)]=v;
   this.appendChild(child);
  }
  for(const [,fields,content] of html.matchAll(/<select\b([^>]*)>([\s\S]*?)<\/select>/g)){
   const id=attrs(fields).id, select=this.querySelector('#'+id);if(!select)continue;
   const options=[...content.matchAll(/<option\b([^>]*)>/g)].map(m=>attrs(m[1]));
   select.value=(options.find(o=>Object.hasOwn(o,'selected'))??options[0])?.value??'';
  }
 }
 *walk():IterableIterator<Element>{for(const c of this.children){yield c;yield* c.walk();}}
 querySelectorAll(sel:string){return [...this.walk()].filter(c=>sel.startsWith('#')?c.id===sel.slice(1):sel.startsWith('.')?c.className.split(/\s+/).includes(sel.slice(1)):false);}
 querySelector(s:string){return this.querySelectorAll(s)[0]??null;}
 appendChild(c:Element){this.children.push(c);return c;}
 setAttribute(){}
 focus(){}
 click(){this.dispatchEvent(new Event('click'));}
}
const body=new Element(),doc=Object.assign(new EventTarget(),{documentElement:{dataset:{}},body,createElement:(tag:string)=>tag==='canvas'?createCanvas(1,1):new Element()});
Object.assign(globalThis,{document:doc,window:Object.assign(new EventTarget(),{setInterval}),innerWidth:1280,innerHeight:800,requestAnimationFrame:()=>0,fetch:forbidden,WebSocket:class{constructor(){forbidden();}},localStorage:{getItem:()=>null,setItem:noop}});
const {UI}=await import('../src/client/ui');
const {LocalTransport}=await import('../src/client/net');


const {setLang}=await import('../src/client/i18n');
const {AirSeries}=await import('../src/client/localAirSeries');
const {settings}=await import('../src/client/settings');
const results:any[]=[];
const savedRandom=Math.random;
for(const [i,dim] of [[1280,800],[844,390],[390,844]].entries()){
 let seed=443+i;Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const [w,h]=dim;Object.assign(globalThis,{innerWidth:w,innerHeight:h});setLang((['zh-CN','en','ja'] as const)[i],false);
 const root=new Element();let room:any=null,shown='',runs=0,options:any;let ui:any;
 const press=(id:string)=>{const b=root.querySelector('#'+id);A(b,id);b.click();};
 const host={startOffline(o:any,t:boolean,f:never[],opening:number,back:boolean){
   if(options)A.deepEqual(o,options);else options=structuredClone(o);
   A(back&&!t&&o.bots&&!o.isPublic);A.equal(opening,0);A.deepEqual(f,[]);runs++;
   ui.loading('…');room=new LocalTransport(o,'Pilot');
 },connectionStatus:()=>room?.status,spawn(vid:string,loadout:number,at:string){room.send({t:'spawn',vid,loadout,at});},
 leaveBattle(){room?.close();room=null;ui.offlineMissions();}};
 ui=new UI(root as any,host as any,{resetView:noop,show:(vid:string)=>{shown=vid;},setStores:noop} as any);
 try{
 ui.mainMenu();press('b-missions');press('b-air-duel');
 A.equal(root.querySelector('#duel-format')!.value,'single');
 const fmt=root.querySelector('#duel-format')!;fmt.value='series';fmt.dispatchEvent(new Event('change'));
 A.equal(root.querySelector('#duel-series-rules')!.hidden,false); root.querySelector('#duel-team')!.value='2';
 const map=(['pacific','alpine','desert'] as const)[i];root.querySelector('#duel-map')!.value=map;press('duel-go');
 A.equal(options.map,map);A(ui.hasAirSeries);const legs:string[]=[];
 const jet=['j20','su35','f14d'][i];
 while(true){
   A(legs.length<3);await new Promise(r=>setTimeout(r,8));ui.respawn('air',0);
   if(!legs.length)root.querySelectorAll('.vitem').find(b=>b.dataset.v===jet)!.click();
   A.equal(shown,jet);A.equal(settings.lineup.jet.vid,jet);A.equal(room.room.opts.map,map);press('spawn');
   const m=room.room.match,p=m.players.get(room.pid);A(p.ent?.alive);A.equal(p.ent.def.id,jet);
   for(let k=0;k<3600&&m.state!=='ended';k++)room.room.advance(.10);
   A.equal(m.state,'ended');const final=m.result;legs.push(final.winner===-1?'draw':final.winner===p.team?'win':'loss');
   // UI receives exactly the match's end message; App closes its transport first.
   room.close();room=null;ui.results(final,p.team,p.id);
   A.equal(ui.screen,'air-series-results');A(root.querySelector('#series-score'));const advance=root.querySelector('#series-advance')!;
   const score=ui.airSeries;A.deepEqual(score.legs,legs);ui.results(final,p.team,p.id);A.deepEqual(score.legs,legs);
   const isDone=score.done;const prevRuns=runs;press('series-advance');advance.click();A.equal(runs,prevRuns+1);
   if(isDone){A.equal(ui.airSeries.legs.length,0);break;}
 }
 host.leaveBattle();A.equal(ui.screen,'offline-missions');A(!ui.hasAirSeries);
 press('b-air-duel');A.equal(root.querySelector('#duel-format')!.value,'single');A(!ui.hasAirSeries);
 results.push({lang:['zh-CN','en','ja'][i],viewport:dim,map,jet,fullSimulatedRounds:legs,replayReset:true});
 }finally{room?.close();ui.hide();}
}
Math.random=savedRandom;
const traces=[['win','win'],['loss','loss'],['draw','draw','draw'],['loss','draw','win'],['win','loss','win'],['draw','loss','loss'],['win','draw','draw']];
for(const trace of traces){const s=new AirSeries({} as any);for(const [i,k] of trace.entries()){if(i)A(s.advance());A(s.add(k==='draw'?-1:k==='win'?1:0,1));A(!s.add(1,1));}A(s.done);A(!s.advance());A.deepEqual(s.legs,trace);}
console.log(JSON.stringify({realSeries:results,edgeTraces:traces},null,2));
