/** Offline aircraft selection, showroom controls and projected model widths; software DOM and renderer doubles, no network. */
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
 parent:Element|null=null; inert=false; appendChild(c:Element){this.children.push(c);c.parent=this;return c;} append(...cs:Element[]){cs.forEach(c=>this.appendChild(c));} remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.isConnected=false;} replaceChildren(...cs:Element[]){this.children=[];this.append(...cs);} capture:number|null=null;setPointerCapture(id:number){this.capture=id;}hasPointerCapture(id:number){return this.capture===id;}releasePointerCapture(){this.capture=null;}
 setAttribute(){}
 focus(){(doc as any).activeElement=this;}
 click(){this.dispatchEvent(new Event('click'));}
}
const canvasEvent=new Element(),body=new Element(),doc=Object.assign(new EventTarget(),{documentElement:{dataset:{}},body,getElementById:(id:string)=>id==='view'?canvasEvent:null,createElement:(tag:string)=>tag==='canvas'?createCanvas(1,1):new Element()});
Object.assign(globalThis,{document:doc,window:Object.assign(new EventTarget(),{setInterval}),innerWidth:1280,innerHeight:800,requestAnimationFrame:()=>0,fetch:forbidden,WebSocket:class{constructor(){forbidden();}},localStorage:{getItem:()=>null,setItem:noop}});
const {UI,Preview}=await import('../src/client/ui');
const {LocalTransport}=await import('../src/client/net');


const {setLang}=await import('../src/client/i18n');
const {AirSeries}=await import('../src/client/localAirSeries');
const {settings}=await import('../src/client/settings');
const T=await import('three');
const {blockedAirframeRoster}=await import('../src/client/airframeInspection');
const {formalAirframes}=await import('../src/client/formalAirLooks');
const event=(el:any,k:string,fields:any={})=>el.dispatchEvent(Object.assign(new Event(k,{cancelable:true}),fields));
const output:any[]=[];
for(const [i,dim] of [[1280,800],[844,390],[390,844]].entries()){
  const [w,h]=dim;Object.assign(globalThis,{innerWidth:w,innerHeight:h});setLang((['zh-CN','en','ja'] as const)[i],false);
  const root=new Element();let ui:any,spawned='',local=true,official=false;
  const host={connectionStatus:()=>local?'local':'online',startOffline(o:any,t:boolean){A(!t&&o.bots&&o.mode==='air');official=true;ui.respawn('air',0);},spawn(v:string,_l:number,_at:string,look?:string){spawned=look||v;ui.hide();}};
  const preview=Object.assign(Object.create(Preview.prototype),{scene:new T.Scene(),camera:new T.PerspectiveCamera(32,1,.5,5000),rig:{set:noop}});preview.scene.fog=new T.Fog(0,60,900);
  const p=(id:string)=>{const b=root.querySelector('#'+id);A(b,id);b.click();};
  const range=()=>{let lo=Infinity,hi=-Infinity;preview.render({setViewport:noop,setScissor:noop,setScissorTest:noop,render:(scene:any,cam:any)=>{scene.updateMatrixWorld(true);cam.updateMatrixWorld(true);const v=new T.Vector3();preview.model.traverseVisible((o:any)=>{if(!o.isMesh||o.isInstancedMesh)return;const a=o.geometry.attributes.position;for(let j=0;j<a.count;j++){v.fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld).project(cam);lo=Math.min(lo,v.x);hi=Math.max(hi,v.x);}});}},0,0,0,w,Math.max(130,h-182));return hi-lo;};
  const choice=(root:Element,k:string)=>[...root.walk()].find(e=>e.dataset.airView===k)!;
  ui=new UI(root as any,host as any,preview);
  try{
    ui.mainMenu();p('b-missions');p('b-air-duel');p('duel-go');A(official);
    const vidOf=(b:Element)=>b.dataset.v;const ids=root.querySelectorAll('.vitem').map(vidOf);A.equal(new Set(ids).size,formalAirframes.length);
    const changes:number[]=[];
    for(const vid of ids){
      root.querySelectorAll('.vitem').find(b=>b.dataset.v===vid)!.click();A.equal(preview.vid,vid);
      const before=preview.model,old=ui.previewRect,size0=range();p('airframe-inspect');A.equal(preview.model,before);A.equal(preview.vid,vid);
      const stage=ui.previewRect,panel=root.querySelector('.airframe-inspector')!;A.equal(stage.className,'airframe-stage');A.equal(preview.auto,false);
      const size1=range();A(size1>size0*1.10);changes.push(size1/size0);
      choice(panel,'plus').click();const size2=range();A(size2>size1*1.09);choice(panel,'fit').click();
      const yaw=preview.t;event(panel,'keydown',{key:'ArrowRight'});A(preview.t>yaw);
      event(stage,'pointerdown',{pointerId:9,clientX:50,clientY:40,button:0});event(stage,'pointermove',{pointerId:9,clientX:84,clientY:52});const drag=preview.t;A(drag>yaw+1);event(stage,'pointercancel',{pointerId:9});event(stage,'pointermove',{pointerId:9,clientX:120,clientY:80});A.equal(preview.t,drag);event(stage,'wheel',{deltaY:-2});A(preview.zoom>1.28);
      event(panel,'keydown',{key:'Escape'});A.equal(ui.endAircraftView,null);A.equal(ui.previewRect,old);A.equal(preview.zoom,1);A.equal(preview.auto,true);A.equal(preview.vid,vid);event(panel,'keydown',{key:'ArrowRight'});A.equal(preview.t,-2.6);A.equal(root.querySelector('.airframe-inspector'),null);
    }
    const last=ids.at(-1);p('airframe-inspect');event(canvasEvent,'webglcontextlost');A.equal(ui.previewRect,null);A(root.querySelector('.airframe-status')!.textContent);choice(root,'back').click();p('spawn');A.equal(spawned,last);
    ui.respawn('air',0);p('airframe-inspect');ui.hide();A(!ui.endAircraftView&&!ui.previewRect);
    local=false;ui.respawn('air',0);A(!root.querySelector('#airframe-inspect'));
    const blocked=new Element();blockedAirframeRoster(blocked as any,ids);A.equal(blocked.querySelector('.blocked-air-roster')!.children[2].children.length,formalAirframes.length);
    output.push({viewport:dim,cases:ids.length,minProjectedWidthRatio:Math.min(...changes).toFixed(3),maxProjectedWidthRatio:Math.max(...changes).toFixed(3),spawn:spawned,blurOrCancel:true,contextLoss:true,leaveCleanup:true});
  }finally{ui.hide();}
}
console.log(JSON.stringify(output));
