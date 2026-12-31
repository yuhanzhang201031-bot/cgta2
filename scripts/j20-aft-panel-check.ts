/** The actual menu handler and solo aircraft change event with DOM/GPU fixtures. */
import { createRequire, registerHooks } from 'node:module';
registerHooks({load(url, ctx, next){
  if(url.startsWith('file:')&&/\.(css|webp|png|jpg|svg)$/.test(url))return {format:'module',source:'export default {};',shortCircuit:true};
  return next(url, ctx);
}});
import { strict as A } from 'node:assert';
import {writeFileSync} from 'node:fs';
const mode=process.argv[2]||'after',dir=process.env.J20_AFT_PROOF??'.';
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
const { Vector3, Mesh, Color, Raycaster }=await import('three');
const {OrthoStudy}=await import('../src/client/render/ortho');
const {practiceAircraft}=await import('../src/client/flightRoster');
const { disposeModel }=await import('../src/client/render/models');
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
 const root=session.plane.root;
 const old=root.getObjectByName('aft-service-art'), aft=root.getObjectByName('j20-practice-aft-finish');
 A(old);
 if(mode==='after'){
  A(aft&&aft.visible&&!old.visible);A.equal(aft.children.length,1);
  root.updateMatrixWorld(true);const mesh=aft.children[0],p=mesh.geometry.getAttribute('position');
  A(mesh instanceof Mesh&&!mesh.castShadow);
  const body:any[]=[];root.traverseVisible((o:any)=>{if(o instanceof Mesh&&o!==mesh&&!o.material.transparent)body.push(o);});
  let n=0,largest=0;
  for(let i=0;i<p.count;i+=8){
   const from=new Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
   const ray=new Raycaster(from.clone().add(new Vector3(0,-.002,0)),new Vector3(0,1,0),0,.066);
   const surface=ray.intersectObjects(body,false)[0];
   A(surface,`no fuselage at ${from.toArray()}`);
   largest=Math.max(largest,surface.distance);n++;
  }
  A(n>160 && largest<.038);console.log({nearSurfaceSamples:n,maxArtOffset:largest,practiceBatch:aft.children.length});
 }else A(old.visible&&!aft);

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

const m=createModel('j20','factory',true,false), other=createModel('j20','factory',true,true);
const visible:(string|number)[][]=[];
other.root.traverseVisible((o:any)=>{if(o instanceof Mesh)visible.push([o.name,o.geometry.index?.count??o.geometry.attributes.position.count,o.material.color?.getHex?.()??0])});
A(other.root.getObjectByName('aft-service-art')?.visible);A(!other.root.getObjectByName('j20-practice-aft-finish')?.visible);
const mVisible:(string|number)[][]=[];
m.root.traverseVisible((o:any)=>{if(o instanceof Mesh)mVisible.push([o.name,o.geometry.index?.count??o.geometry.attributes.position.count,o.material.color?.getHex?.()??0])});
writeFileSync(dir+'/default-'+mode+'.json',JSON.stringify({visible,roster:practiceAircraft.map(a=>a.id),size:m.root.userData.air.L}));disposeModel(other);
m.flames.forEach(o=>o.visible=false);if(m.gear)m.gear.visible=false;if(m.stores)m.stores.visible=false;
const L=m.root.userData.air.L, art=new OrthoStudy(m.root,L,true),W=1220,H=710;
for(const [name,az,el,scale,x,y,z] of [['aft',-.86,-.66,109,0,-.40,-7.95],['under',-1.37,-1.48,130,0,-.45,-7.38]] as const){
 const q=createCanvas(W,H),c=Math.cos(az),s=Math.sin(az);
 const cx=.5-scale*(s*x-c*z)/W,cy=.5-scale*(Math.sin(el)*(c*x+s*z)-Math.cos(el)*y)/H;
 art.draw(q,{az,elev:el,zoom:1,dx:0,dy:0,frame:[cx-scale*L/(2*W),cx+scale*L/(2*W),cy]});
 writeFileSync(dir+'/'+name+'-'+mode+'.png',q.toBuffer('image/png'));
}
disposeModel(m);
console.log({mode,menuLaunch:true,actualSelect:listed.textContent,aircraftCount:practiceAircraft.length,unarmedVisibleMeshes:mVisible.length,withDefaultVisibleMeshes:visible.length,modelPath:'#flight-practice/isles/j20',method:'actual menu, no-payload factory, and world state with DOM/GPU fixtures'});
