/** Exercises the production mission directory in a lightweight DOM, without starting a battle. */
import { strict as A } from 'node:assert';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
registerHooks({load(url,ctx,next){
  if(url.startsWith('file:')&&/\.(css|webp|png|jpg|svg)$/.test(url))return {format:'module',source:'export default {};',shortCircuit:true};
  return next(url,ctx);
}});
const noop=()=>{}, forbidden=()=>{throw Error('Unexpected network in solo fixture');};

type Attrs=Record<string,string>;
let active='';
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
 querySelectorAll(sel:string):Element[]{if(sel==='button[data-shelf]') return this.children.filter(c=>c.dataset.shelf);if(sel==='#mission-cards > button')return this.children.filter(c=>c.className==='card');return [...this.walk()].filter(c=>sel.startsWith('#')?c.id===sel.slice(1):sel.startsWith('.')?c.className.split(/\s+/).includes(sel.slice(1)):false);}
 querySelector(s:string){const result=this.querySelectorAll(s)[0]??null;if(s==='#mission-shelf'&&result)result.children=this.children.filter(c=>c.dataset.shelf);return result;}
 appendChild(c:Element){this.children.push(c);return c;}
 states:Attrs={};setAttribute(k:string,v:string){this.states[k]=v;}
 focus(){active=this.id;}
 click(){this.dispatchEvent(new Event('click'));}
}
const body=new Element(),doc=Object.assign(new EventTarget(),{documentElement:{dataset:{}},body,createElement:(tag:string)=>tag==='canvas'?createCanvas(1,1):new Element()});
Object.assign(globalThis,{document:doc,window:Object.assign(new EventTarget(),{setInterval}),innerWidth:1280,innerHeight:800,requestAnimationFrame:()=>0,fetch:forbidden,WebSocket:class{constructor(){forbidden();}},localStorage:{getItem:()=>null,setItem:noop}});
const {UI}=await import('../src/client/ui');

const {setLang}=await import('../src/client/i18n');const main=readFileSync('src/client/main.ts','utf8');
const store=new Map<string,string>(); Object.assign(globalThis,{sessionStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v)}});
const key=(el:Element,k:string)=>el.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key:k}));
for(const lang of ['zh-CN','en','ja'] as const){
 setLang(lang,false);store.clear();
 const root=new Element(), called:string[]=[];let ui:any;
 const target=(id:string)=>{const b=root.querySelector('#'+id);A(b,id);return b;};
 const choices=()=>root.querySelectorAll('#mission-cards > button').filter(b=>!b.hidden).map(b=>b.id);
 const click=(id:string)=>target(id).click();
 const host={startGroundPractice:(from:boolean)=>{A(from);called.push('district');ui.hide();}};
 ui=new UI(root as any,host as any,{resetView:noop,show:noop,setStores:noop} as any);
 ui.mainMenu();click('b-missions');A.equal(choices().length,9);
 key(target('shelf-all'),'ArrowRight');A.equal(active,'shelf-duel');A.deepEqual(choices(),['b-air-duel']);
 click('b-air-duel');A.equal(ui.screen,'air-duel-brief');click('duel-back');A.equal(active,'b-air-duel');
 click('shelf-walk');A.equal(choices().length,4);A.equal(choices().includes('b-district-mission'),true);
 click('b-district-mission');A.deepEqual(called,['district']);
 A(main.includes("if(this.returnToMissions)this.ui.offlineMissions('b-district-mission');else this.ui.mainMenu()"));
 ui.offlineMissions('b-district-mission');A.equal(active,'b-district-mission');A.equal(choices().length,4);
 key(target('shelf-walk'),'ArrowLeft');A.equal(choices().length,4);A(choices().includes('b-two-islands'));A.equal(active,'shelf-flight');
 ui.mainMenu();click('b-missions');A.deepEqual(choices(),['b-tide-air','b-pacific-landing','b-two-islands','b-rotor-mission']);
 ui.offlineMissions('b-air-duel');A.equal(active,'b-air-duel');A.equal(choices().length,9);
 ui.offlineMissions();A.equal(choices().length,4);
 key(target('shelf-flight'),'Home');A.equal(choices().length,9);
 key(target('shelf-all'),'End');A.equal(target('shelf-walk').states['aria-pressed'],'true');
 store.set('steel.missions.shelf.v1','obsolete');ui.offlineMissions();A.equal(choices().length,9);
 console.log(lang+': real menu > 9 / 1 / 4 / 4 filters; original duel brief and district host; session restore, deep-link focus, invalid storage, keyboard and click PASS');
}
