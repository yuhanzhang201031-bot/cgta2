/** Real menu handlers and LocalTransport. DOM fixture, no renderer or socket. */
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
const {WORKBOATS}=await import('../src/shared/fleet');
const {setLang}=await import('../src/client/i18n');
const {VEHICLES}=await import('../src/shared/vehicles');
setLang('zh-CN',false);
(function openingPicker(){
 const root=new Element(), values:number[]=[];
 const ui=new UI(root as any,{startOffline(_opts:unknown,_tutorial:boolean,_fleet:unknown,opening:number){values.push(opening);}} as any,{resetView:noop} as any);
 ui.createRoom(false);A.equal(root.querySelector('#opening'),null,'online UI must not offer an opening setting');
 ui.createRoom(true);
 const opening=root.querySelector('#opening')!,bots=root.querySelector('#bots')!,go=root.querySelector('#go')!;
 A.equal(opening.value,'15');A(!opening.disabled);go.click();
 opening.value='30';go.click();
 bots.checked=false;bots.dispatchEvent(new Event('change'));A(opening.disabled);go.click();
 bots.checked=true;bots.dispatchEvent(new Event('change'));A(!opening.disabled);
 opening.value='0';go.click();A.deepEqual(values,[15,30,0,0]);
})();
const result=[];
for(const boat of WORKBOATS){
 const root=new Element();let local:InstanceType<typeof LocalTransport>|undefined, shown:string|undefined;
 const ui=new UI(root as any,{
  startOffline(opts:any, tutorial:boolean,_fleet:string[],opening:number){
   A.equal(opening,0);
   A.equal(opts.map,'pacific');A.equal(opts.mode,'naval');A(!opts.bots&&!tutorial);
   local=new LocalTransport(opts,'Wake test');
  },
  connectionStatus:()=>local?.status,
  spawn(vid:string,loadout:number,at:string){A.equal(vid,boat.id);A.equal(at,'naval');local!.send({t:'spawn',vid,loadout,at});}
 } as any,{resetView:noop,show(id:string){shown=id;}} as any);
 ui.mainMenu();A.match(root.innerHTML,/<details class="sh-release-note">/);A(root.innerHTML.includes(`<summary>${release} · 本版改动</summary>`));
 root.querySelector('#b-offline')!.click();
 const pac=root.querySelectorAll('.mapcard').find(n=>n.dataset.map==='pacific');A(pac);pac.click();
 const mode=root.querySelector('#mode')!,bots=root.querySelector('#bots')!;mode.value='naval';mode.dispatchEvent(new Event('change'));
 bots.checked=false;bots.dispatchEvent(new Event('change'));root.querySelector('#go')!.click();
 A(local?.local);
 try{
  await new Promise(r=>setTimeout(r,5));
  ui.respawn('naval',0);
  const tab=root.querySelectorAll('.tab').find(n=>n.dataset.c===boat.cls);A(tab);tab.click();
  const choice=root.querySelectorAll('.vitem').find(n=>n.dataset.v===boat.id);A(choice);choice.click();
  A.equal(shown,boat.id);
  A(root.querySelectorAll('.vitem').some(n=>n.dataset.v===boat.id&&n.className.includes('on')));
  root.querySelector('#spawn')!.click();
  const player=local!.room.match.players.get(local!.pid);
  A.equal(player?.ent?.def.id,boat.id);A.equal(VEHICLES[boat.id].weapons.length,0);
  result.push({id:boat.id,category:boat.cls,soloSpawn:true,unarmed:true});
 }finally{ui.hide();local!.close();}
}
console.log(JSON.stringify({menu:'离线对战 AI → Pacific → 海战 → 关闭机器人 → 船类 → 选船和出航',workboats:result,method:'actual client menu and local room; no real browser or network'},null,2));
