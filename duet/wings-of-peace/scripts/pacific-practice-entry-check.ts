import {strict as A} from 'node:assert';
import {readFileSync} from 'node:fs';
import {createRequire,registerHooks} from 'node:module';
import type {UI as UIType} from '../src/client/ui';
import {t,setLang} from '../src/client/i18n';
import {buildPracticeWorld} from '../src/client/practiceFields';
import {deckReady,practiceAircraft} from '../src/client/flightRoster';
import {carrierFor,pacificCarrier} from '../src/client/carrierPractice';
import {MAPS} from '../src/shared/maps';
import {buildWorld,HALF,WORLD_SIZE} from '../src/shared/world';

const noop=()=>{};
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
registerHooks({load(url,ctx,next){
  if(url.startsWith('file:')&&/\.(css|webp|png|jpg|svg)$/.test(url))return {format:'module',source:'export default {};',shortCircuit:true};
  return next(url,ctx);
}});
class Element extends EventTarget {
  id='';textContent='';hidden=false;className='';style={};kids:Element[]=[];parentElement?:Element;
  attr=new Map<string,string>();classList={add:noop,remove:noop,toggle:noop};
  constructor(readonly tag:string){super();}
  setAttribute(k:string,v:string){this.attr.set(k,v);}
  append(...items:Element[]){for(const child of items)child.parentElement=this;this.kids.push(...items);}
  appendChild(child:Element){this.append(child);return child;}
  querySelector(tag:string){return this.kids.find(x=>x.tag===tag);}
  focus(){}
  remove(){const p=this.parentElement;if(p)p.kids=p.kids.filter(x=>x!==this);}
  *walk():IterableIterator<Element>{yield this; for(const el of this.kids)yield* el.walk();}
}
const doc=Object.assign(new EventTarget(),{documentElement:{dataset:{}},body:new Element('body'),createElement:(tag:string)=>tag==='canvas'?createCanvas(1,1):new Element(tag)});
Object.assign(globalThis,{document:doc,window:new EventTarget(),innerWidth:1200,innerHeight:780,requestAnimationFrame:(fn:()=>void)=>setTimeout(fn,0),localStorage:{getItem:()=>null,setItem:noop}});
const {UI}=await import('../src/client/ui');
const {FlightPractice}=await import('../src/client/flightPractice');
const out:string[]=[];
for(const lang of ['zh-CN','en','ja'] as const){
  setLang(lang,false);
  let html='',section='';
  const clicks=new Map<string,()=>void>(),entered:unknown[][]=[];
  UI.prototype.offlineMissions.call({
    set:(code:string,cls:string)=>{html=code;section=cls},
    on:(id:string,_ev:string,fn:()=>void)=>clicks.set(id,fn),
    $:()=>({focus(){}}),
    host:{startFlightPractice:(...args:unknown[])=>entered.push(args)},
  } as unknown as UIType);
  A.equal(section,'offline-missions');
  A(html.includes('id="b-pacific-landing"')&&html.includes(t('fp.carrierEntry')));
  for(const key of ['fp.carrierEntry','fp.carrierEntryBrief','fp.deckApproach','fp.deckHint']){
    A.notEqual(t(key),key);
  }
  clicks.get('#b-pacific-landing')!();
  A.deepEqual(entered,[['pacific','j15']]);
  A(deckReady('j15')&&practiceAircraft.some(r=>r.id==='j15'));
  for(const id of ['tide-air','district-mission','tower-mission','metro-port'])A(clicks.has('#b-'+id));
  out.push(lang);
}
const def=MAPS.find(x=>x.id==='pacific')!;
const match=buildWorld(def,true), practice=buildPracticeWorld(true,'pacific');
const f=practice.airfields.find(carrierFor)!;
A.deepEqual(f,pacificCarrier.strip);
A.equal(match.airfields.filter(carrierFor).length,0);
// the match world has open sea there (its floating scenery deck, shared/floatingScenery.ts, sits on top; it is no airfield)
A(match.heightAt(f.x,f.z)<=0);
A.equal(practice.groundAt(f.x,f.z),f.y);
A.equal(practice.airfields.filter(carrierFor).length,1);
A.equal(buildPracticeWorld(true,'isles').airfields.filter(carrierFor).length,2);
A.equal(buildPracticeWorld(true,'mist').airfields.filter(carrierFor).length,0);
A.equal(buildPracticeWorld(true,'snow').airfields.filter(carrierFor).length,0);
A.equal(WORLD_SIZE,10240);A.equal(HALF*2,WORLD_SIZE);
A.deepEqual(MAPS.map(m=>m.id),['pacific','desert','alpine','metro']);
const source=(f:string)=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8');
A(source('client/main.ts').includes("app.startFlightPractice((practiceId[1] || 'isles') as PracticeRegion,practiceId[2])"));
A(source('client/game.ts').includes("if(def.id==='pacific')this.scene.add(carrierArt(pacificCarrier));"));
A(source('client/flightPractice.ts').includes("approach.textContent=t(this.clock.carrier?'fp.deckApproach':'fp.approach')"));
setLang('zh-CN',false);
const renderer={extensions:{has:()=>false}};
const controls={throttleAxis:0,pitch:0,roll:0,yaw:0,steer:0,brake:false};
const input={setFlightPractice:noop,setKind:noop,setEnabled:noop,releaseAll:noop,poll:noop,takeActions:()=>[],consumeLook:()=>({dx:0,dy:0,w:0}),c:controls};
const root=new Element('div'),canvas=new Element('canvas');root.append(canvas);
const {createModel}=await import('../src/client/render/models');
const proto=FlightPractice.prototype as any;
proto.resize=noop;proto.frame=noop;
proto.build=function(_world:any,def:any){this.plane=createModel(def.id,'factory',true,false);this.scene.add(this.plane.root);};
const session:any=new FlightPractice(renderer as any,input as any,canvas as any,noop,'pacific',undefined,'j15');
try{
  A.equal(session.clock.field.x,f.x);
  A.equal(session.clock.stage,'parked');
  const findButton=(text:string)=>[...session.root.walk()].find((el:any)=>el.tag==='button'&&el.textContent===text) as any;
  const start=findButton(t('fp.deckApproach'));A(start);start.onclick();
  A(session.clock.hookDown&&session.clock.state.gear);
  for(let i=0;i<720&&session.clock.stage!=='stopped'&&!session.clock.state.crashed;i++)session.clock.frame(1/60);
  A(session.clock.caught&&session.clock.stage==='stopped','3D scene deck button reaches the stopped landing checkpoint');
  const other=[...session.root.walk()].find((el:any)=>el.tag==='button'&&el.textContent.startsWith(t('fp.westField')+' · ')) as any;
  A(other);other.onclick();
  A(!session.clock.carrier&&findButton(t('fp.approach'))&&!findButton(t('fp.deckApproach')));
}finally{session.dispose();}
console.log(JSON.stringify({locales:out,actualPracticeButtonLandedAndLabelRestored:true,menuDelegates:['pacific','j15'],usualPacificCarrierSurface:false,practicePacificCarrierSurface:true,trainingIsles:2,practiceWithoutCarriers:['mist','snow'],worldSize:WORLD_SIZE,regularMaps:MAPS.length}));
