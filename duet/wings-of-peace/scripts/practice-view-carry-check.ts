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

const {createModel}=await import('../src/client/render/models');
const {capturePracticeView,carryPracticeView,recordPracticeRoute}=await import('../src/client/practiceViewCarry');
const {t,setLang}=await import('../src/client/i18n');setLang('zh-CN',false);
const path={pathname:'/index.html',search:'?keep=1',hash:''};
const values:string[]=[];
const hist={state:{old:true},replaceState(st:unknown,_:string,url:string){
  A.equal(st,this.state); A(url.startsWith('/index.html?keep=1#flight-practice/'));
  values.push(url);path.hash=new URL(url,'https://example.test').hash;
}};
Object.assign(globalThis,{location:path,history:hist});
const menu=new Element(),launch=new Element('button'),name=new Element('input');
menu.named.set('#b-flight-practice',launch);menu.named.set('#name',name);
const stage=new Element(),canvas=new Element('canvas');stage.append(canvas);
const queue:string[]=[];
let reads=0;
const input={touchActive:false,setFlightPractice:noop,setKind:noop,setEnabled:noop,releaseAll:()=>{queue.length=0;},
 cancelPracticeDrag:()=>{reads++;},takeActions:()=>queue.splice(0),poll:noop,consumeLook:()=>({dx:0,dy:0,w:0}),
 c:{throttleAxis:0,steer:0,pitch:0,roll:0,yaw:0,brake:false}};
const renderer={extensions:{has:()=>false}};
let practice:any;
const p=FlightPractice.prototype as any;
p.resize=noop;p.frame=noop;
p.build=function(_world:any,d:any){this.plane=createModel(d.id,'factory',true,false);this.scene.add(this.plane.root);};
function start(region:any='isles',vid?:string,v?:any){
 if(practice)practice.dispose();
 practice=new FlightPractice(renderer as any,input as any,canvas as any,noop,region,start,vid,v,recordPracticeRoute);
}
const ui=new UI(menu as any,{startFlightPractice:()=>start('isles','kestrel')} as any,{resetView:noop} as any);
ui.mainMenu();A(menu.innerHTML.includes('id="b-flight-practice"'));launch.dispatchEvent(new Event('click'));
function choose(tag:string,val:string){
 const el=[...practice.root.walk()].find(e=>e.tag==='select'&&e.attr.get('aria-label')===t('fp.'+tag));
 A(el);el.value=val;el.onchange();
}
const near=(a:number,b:number)=>A(Math.abs(a-b)<1e-8);
async function waitFor(vid:string){for(let tries=0;tries<100&&practice.clock.plane.id!==vid;tries++)await new Promise(r=>setTimeout(r,2));A.equal(practice.clock.plane.id,vid);}
for(const [w,h,touch] of [[1280,800,false],[390,844,true],[844,390,true]] as const){
 Object.assign(globalThis,{innerWidth:w,innerHeight:h});input.touchActive=touch;
 start('isles','kestrel');
 A.equal(path.hash,'#flight-practice/isles/kestrel');
 const c=practice.clock;c.toggleInspection();c.lookYaw=-.56;c.lookPitch=.18;c.inspectBearing=c.state.yaw+.28;
 choose('aircraft','manta');choose('aircraft','heron'); // request replaced before commit
 A.equal(path.hash,'#flight-practice/isles/kestrel');
 await waitFor('heron');A.equal(path.hash,'#flight-practice/isles/heron');A(!values.some(x=>x.endsWith('/manta')));
 A.equal(practice.clock.inspectView,true);near(practice.clock.lookYaw,-.56);near(practice.clock.lookPitch,.18);
 near(practice.clock.inspectBearing-practice.clock.state.yaw,.28);
 choose('region','snow');
 A.equal(path.hash,'#flight-practice/snow/heron');A.equal(practice.clock.stage,'parked');
 A.equal(practice.clock.inspectView,true);near(practice.clock.lookYaw,-.56);near(practice.clock.lookPitch,.18);
 near(practice.clock.inspectBearing-practice.clock.state.yaw,.28);
 queue.push('frontView');practice.clock.frame(0);near(practice.clock.lookYaw,.93);near(practice.clock.lookPitch,.37);
 A(reads>0);practice.clock.toggleInspection();
 practice.clock.cockpit=true;practice.clock.lookYaw=.24;practice.clock.lookPitch=-.09;
 choose('region','mist');
 A.equal(path.hash,'#flight-practice/mist/heron');A.equal(practice.clock.cockpit,!!practice.plane.cockpit);near(practice.clock.lookYaw,.24);
 const v=capturePracticeView(practice.clock);carryPracticeView(practice.clock,v,false);A.equal(practice.clock.cockpit,false,'no false seat on unsupported types');
 const [,r,i]=path.hash.split('/');start(r,i);
 A.equal(practice.clock.plane.id,'heron');A.equal(practice.clock.inspectView,false);near(practice.clock.lookYaw,0);
 A.equal(practice.clock.stage,'parked');
 console.log(w+'x'+h+': menu, swap, relative inspect across map, seat fallback, fresh reload, home and parked start PASS');
}
const calls=values.length;recordPracticeRoute('mist','heron');A.equal(values.length,calls,'no duplicate history writes');
recordPracticeRoute('mist','bad/id');A.equal(values.length,calls);
// Unknown, syntactically valid retired ID falls back to the real chosen ID.
start('isles','retired_test_model');A.equal(path.hash,'#flight-practice/isles/'+practice.clock.plane.id);
A.notEqual(practice.clock.plane.id,'retired_test_model');
const beforeFail=path.hash;const oldStage=p.stageForDraw;const oldWarn=console.warn;
p.stageForDraw=()=>Promise.reject(Error('fixture warmup unavailable'));console.warn=()=>{};
try{
 choose('aircraft','heron');
 for(let i=0;i<100 && practice.swapStatus.textContent!==t('fp.switchFailed');i++)await new Promise(r=>setTimeout(r,2));
 A.equal(practice.swapStatus.textContent,t('fp.switchFailed'));A.equal(path.hash,beforeFail);
}finally{p.stageForDraw=oldStage;console.warn=oldWarn;}
const uri=hist.replaceState;hist.replaceState=()=>{throw Error('fixture nonwritable embed');};
try{choose('region','mist');A(practice.clock);A.equal(practice.clock.stage,'parked');}finally{hist.replaceState=uri;}
console.log('Unknown model, cancelled request, failed warmup and restricted file/embedded URL gracefully handled.');
practice.dispose();
