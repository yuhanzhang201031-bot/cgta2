/** The actual menu handler and solo aircraft change event with DOM/GPU fixtures. */
import { createRequire, registerHooks } from 'node:module';
registerHooks({load(url, ctx, next){
  if(url.startsWith('file:')&&/\.(css|webp|png|jpg|svg)$/.test(url))return {format:'module',source:'export default {};',shortCircuit:true};
  return next(url, ctx);
}});
import { strict as A } from 'node:assert';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const noop=()=>{};
class Element extends EventTarget{
 tag:string; id=''; className=''; value=''; textContent=''; hidden=false; innerHTML=''; onclick?:()=>void; onchange?:()=>void;
 kids:Element[]=[]; named=new Map<string,Element>(); attr=new Map<string,string>();classList={add:noop,remove:noop,toggle:noop};style={};parentElement?:Element;
 constructor(tag='div'){super();this.tag=tag;}
 setAttribute(k:string,v:string){this.attr.set(k,v);}
 append(...items:Element[]){this.kids.push(...items);for(const el of items)el.parentElement=this;}
 appendChild(el:Element){this.append(el);return el;}
 blur(){}
 focus(){}
 remove(){const p=this.parentElement;if(p)p.kids=p.kids.filter(x=>x!==this);}
 querySelector(selector:string){return this.kids.find(e=>e.tag===selector)??(selector.startsWith('#')?this.named.get(selector)??null:null);}
 querySelectorAll(selector:string){return this.named.has(selector)?[this.named.get(selector)!]:[];}
 *walk():IterableIterator<Element>{yield this;for(const e of this.kids)yield* e.walk();}
}
const body=new Element('body');
const doc=Object.assign(new EventTarget(),{documentElement:{dataset:{}},body,createElement:(tag:string)=>tag==='canvas'?createCanvas(1,1):new Element(tag)});
Object.assign(globalThis,{document:doc, window:new EventTarget(),innerWidth:1200,innerHeight:780,requestAnimationFrame:(fn:()=>void)=>setTimeout(fn,0),localStorage:{getItem:()=>null,setItem:noop}});
const { UI }=await import('../src/client/ui');
const { FlightPractice }=await import('../src/client/flightPractice');
const { createModel }=await import('../src/client/render/models');
const { t, setLang }=await import('../src/client/i18n');
const { Vector3, Mesh, Color }=await import('three');
const menu=new Element(), nm=new Element('input'), launch=new Element('button');
menu.named.set('#name',nm);nm.value='Museum test';menu.named.set('#b-flight-practice',launch);
const stage=new Element(),canvas=new Element('canvas');stage.append(canvas);
const input={setFlightPractice:noop,setKind:noop,setEnabled:noop,releaseAll:noop};
const renderer={extensions:{has:()=>false}};
let practice:any;
const p=FlightPractice.prototype as any;
// Suppress decoration/WebGL/window sizing only. Keep the real world, course,
// constructor, menu and interaction flow, stock model and run/reset clock.
p.resize=noop;p.frame=noop;
p.build=function(_world:any,def:any){this.plane=createModel(def.id,'factory',true,false);this.scene.add(this.plane.root);};
const begin=(vid?:string)=>new FlightPractice(renderer as any,input as any,canvas as any,noop,'isles',undefined,vid);
setLang('zh-CN',false);
const ui=new UI(menu as any,{startFlightPractice:()=>{practice=begin();}} as any,{resetView:noop} as any);
ui.mainMenu();
A(menu.innerHTML.includes('起降练习')&&menu.innerHTML.includes('id="b-flight-practice"'));
launch.dispatchEvent(new Event('click'));
A(practice&&practice.root.id==='flight-practice');
const select=[...practice.root.walk()].find((e:Element)=>e.tag==='select'&&e.attr.get('aria-label')===t('fp.aircraft'));
A(select);
const listed=[...select.walk()].find((el:Element)=>el.tag==='option'&&el.value==='j20');
A(listed); A.equal(listed.textContent,'歼-20 · 跑道练习');A.equal(listed.parentElement?.tag,'optgroup');
select.value='j20';select.onchange();
for(let i=0;i<30&&practice.clock.plane.id!=='j20';i++)await new Promise(resolve=>setTimeout(resolve,2));
const test=(session:any)=>{
 A.equal(session.clock.plane.id,'j20');
 A.equal(session.plane.root.userData.air.appearance,'j20');
 A(session.scene.children.includes(session.plane.root));
 A.equal(session.plane.storeInfo?.code,'','solo practice instantiates with empty payload');
 A.equal(session.clock.stage,'parked');
 const panel=session.plane.canopyHinge;
 A(panel);
 const c=new Color(0x87949a); // exact bright edge: artist-authored, not source geometry
 let highlights=0;
 panel.traverse((o:any)=>{
   if(!(o instanceof Mesh))return;
   const g=o.geometry,cols=g.getAttribute('color');
   if(!cols)return;
   for(let j=0;j<cols.count;j++)if(Math.hypot(cols.getX(j)-c.r,cols.getY(j)-c.g,cols.getZ(j)-c.b)<1e-5)highlights++;
 });
 A(highlights>60,'visible new rim belongs to the actual hinged airplane in the scene');
 const anchor=panel.getWorldPosition(new Vector3());
 panel.rotation.x=.35;
 A(panel.getWorldPosition(new Vector3()).equals(anchor),'trim rotates with unchanged canopy hinge origin');
};
test(practice);practice.dispose();
const direct:any=begin('j20');test(direct);direct.dispose();
console.log({menuLaunch:true,exactSelectLabel:listed.textContent,existingJ20Model:true,newPaintInScene:true,directSelection:true,noExternalStores:true,placement:'isles/runway',method:'actual menu+practice state and factory with DOM/GPU fixtures, not live browser'});
