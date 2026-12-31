/** Deterministic UI / fictional score checks. No rendering, aim, projectile
 * or physical simulation. Run with node --import tsx scripts/breakwater-check.ts
 * (optional second argument: previous-version inventory JSON export). */
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {SHIPS,AIRCRAFT} from '../src/shared/vehicles';
import {Match} from '../src/shared/match';
import {LocalTransport} from '../src/client/net';
import {sanitizeOpts} from '../src/shared/room';
import {PROTOCOL_VERSION} from '../src/shared/protocol';
import {Book} from '../src/client/deck/book';
import {plate,identity} from '../src/client/deck/identity';
import {layout,preset,valid,Volley,play,PAGES} from '../src/client/deck/catalog';
import {BLINK,REST,BEAT,Dodge,shiftText,dodgeText,seats,selected,turn,rules} from '../src/client/deck/arcade';
import {tr,summary} from '../src/client/deck/labels';
import {setLang} from '../src/client/i18n';

const kv=new Map<string,string>();
const fake={getItem:(k:string)=>kv.get(k)??null,setItem:(k:string,v:string)=>{kv.set(k,v);}};
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}}},localStorage:fake,__matchSeed:308711});
function opts(mode:string){return sanitizeOpts({map:'pacific',mode,bots:false,teamSize:2});}
async function room(mode:string){
 const t=new LocalTransport(opts(mode),'Arcade QA');
 await new Promise(resolve=>setTimeout(resolve,8));t.close();
 assert.equal(t.room.match.state,'playing');assert.equal(rules(t),t.arcade);
 assert.equal(t.room.match.localArcade,t.arcade);
 return t;
}
const old=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf-8')):null;
let saved=0,labels=0,passiveSamples=0,budgetSamples=0,fair=0,base=0,remaining=0,gestures=0,accepted=0,attempts=0,combos=0;
const jobCards=new Set(),jobs:Record<string,number>={},hist:Record<string,number>={};
for(const v of SHIPS){
 const l=layout(v),job=preset(l,'job'),key='steelhorizon.crosswake.v1.'+v.id;
 jobs[l.job.key]=(jobs[l.job.key]||0)+1;
 assert.equal(l.cards.length,10);
 const seen=l.cards.slice(8);
 assert(job.some(id=>seen.some(c=>c.id===id)));
 for(const c of seen)jobCards.add(c.id);
 for(const lang of ['zh-CN','en','ja'] as const){
  setLang(lang,false);
  for(const txt of [plate(v),identity(v),tr(l.job.label),summary(l,job)]){
   assert(txt.length>0&&!/undefined|NaN|null/.test(txt));labels++;
  }
 }
 for(const k of PAGES.slice(1)){
  const legacy=old?.[v.id][k]??preset(l,k);
  const page={current:legacy,pin:old?.[v.id].surf??preset(l,'surf')};
  kv.set(key,JSON.stringify(page));
  assert.deepEqual(preset(l,k),legacy);assert.deepEqual(new Book().read(l),page);saved++;
 }
 kv.delete(key);assert.deepEqual(new Book().read(l).current,job);
 for(const a of l.cards.filter(c=>c.side==='surf'))for(const b of l.cards.filter(c=>c.side==='sky')){
  // Separate one-token test hands, independent of a matching player's selection.
  const m={...l,grade:['L' as const]};
  for(const value of [1,5,43,100,394]){
   const x=new Volley(m,[a.id]),y=new Volley(m,[b.id]);assert(valid(m,[a.id]));
   const p=play(10,value,false,x,y);
   assert(p.result>=value&&p.result<=value+Math.round(.31*value));
   assert(p.saved<=p.extra&&p.saved<=Math.round(value*.21));
   assert.equal(play(10,value,false,x,y).result,value);
   combos++;
  }
 }
}
assert.deepEqual(Object.values(jobs),[5,5,5,5,5]);assert.equal(jobCards.size,50);
for(let n=1;n<=10;n++)for(let manual=-1;manual<n;manual++){
 const activations=Array(n).fill(0);
 const cycle=n-Number(manual>=0);
 for(let step=0;step<Math.max(cycle,1)*4;step++){
  const start=turn(step*BEAT,cycle,17),set=activations.map((_,j)=>selected(n,j,start,manual));
  assert.equal(set.filter(Boolean).length,seats(n));if(manual>=0)assert(set[manual]);
  set.forEach((on,j)=>{if(on)activations[j]++;});budgetSamples++;
 }
 const other=activations.filter((_,i)=>i!==manual);
 assert(new Set(other).size<=1);fair++;
}
const nav=await room('naval'),m=nav.room.match,r=nav.arcade;
for(const v of SHIPS){
 nav.send({t:'spawn',vid:v.id,loadout:0,at:'naval'});
 const e=r.pilot!;assert(e?.alive);
 const slots=r.groups(e);hist[slots.length]=(hist[slots.length]||0)+1;
 base+=slots.length;remaining+=seats(slots.length);
 for(let t=0;t<12;t++){
  m.t+=BEAT+.002;
  for(const held of [-1,...slots]){
   for(const i of slots)e.wpn[i].held=i===held;
   assert.equal(slots.filter(i=>r.passive(e,i)).length,seats(slots.length));
   for(const i of slots){
    const wait=r.wait(i);const txt=shiftText(wait);assert(!txt.includes('Infinity'));
    if(r.passive(e,i))assert.equal(wait,0);
    else if(held>=0&&slots.length===2)assert.equal(wait,Infinity);
    else assert(wait>0&&wait<=slots.length*BEAT);
   }
   passiveSamples++;
  }
 }
 const last=nav.deck!.own!;last.until.sky=m.t+5;last.hold.surf=true;
 m.event({k:'svc',e:e.id});assert.equal(nav.deck!.own!.until.sky,m.t+5);assert(nav.deck!.own!.hold.surf);
 m.despawn(e);
}
assert(remaining<base);assert(!r.display);assert.equal(PROTOCOL_VERSION,3);
const standalone=new Match(opts('naval'),()=>{},m.w);
assert(!standalone.localArcade&&!standalone.localArcadeEvent);
assert(!rules({local:false}));
for(const mode of ['air','combined']){
 const t=await room(mode),m=t.room.match,arc=t.arcade;
 for(const a of AIRCRAFT){
  t.send({t:'spawn',vid:a.id,loadout:0,at:'air'});
  const e=arc.pilot!,read=()=>arc.display!;
  assert(e.alive);const before=e.flares,view=()=>m.privateFor(m.players.get(t.pid)!);
  assert.equal(read().state,'covered');assert.equal(read().count,before/2);assert.equal(view().prot,1);
  const act=(want:boolean)=>{
   const prev=e.flares,idx=m.ev.length;
   t.send({t:'act',a:'flare'});
   const events=m.ev.slice(idx).filter(x=>x.k==='flare'&&x.e===e.id);
   assert.equal(events.length,+want);assert.equal(prev-e.flares,want?2:0);
   attempts++;if(want)accepted++;
  };
  act(false);
  m.t=e.protectUntil+.25;assert.equal(read().state,'ready');assert.equal(view().prot,0);
  const start=m.t;act(true);assert.equal(read().state,'active');assert.equal(view().prot,1);
  assert.equal(e.protectUntil,start+BLINK);assert.equal(arc.grace(e),e.protectUntil);
  assert(dodgeText(read()).endsWith('1.6'));
  act(false);act(false);m.t=start+BLINK-.02;act(false);assert.equal(view().prot,1);
  m.t=start+BLINK;assert.equal(read().state,'rest');assert.equal(view().prot,0);act(false);
  m.t=start+REST-.002;act(false);m.t=start+REST;assert.equal(read().state,'ready');
  e.flares=2;act(true);assert.equal(read().state,'active');assert.equal(read().count,0);assert.equal(e.flares,0);
  m.t+=REST;assert.equal(read().state,'empty');act(false);assert.equal(view().prot,0);
  assert(!('localArcade'in view()));m.despawn(e);assert(!arc.display);gestures++;
 }
}
const d=new Dodge();assert(!d.press(NaN,1));assert(!d.press(-1,2));assert(!d.press(0,1));assert(!d.press(0,Infinity));assert(d.press(0,2));assert(!d.press(0,2));
console.log(JSON.stringify({protocol:PROTOCOL_VERSION,jobCards:jobCards.size,jobs,labels,saved,archived:!!old,combos,
 passive:{base,remaining,hist,passiveSamples,budgetSamples,fair},
 dodge:{modes:2,gestures,attempts,accepted,blocked:attempts-accepted,blink:BLINK,interval:REST}},null,2));
