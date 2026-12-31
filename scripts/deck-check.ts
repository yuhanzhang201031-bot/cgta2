/**
 * Crosswake deterministic fixtures. Hits below are fixed synthetic HP events,
 * not field tests, physics tests or a prediction about live multiplayer.
 */
import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';
import {SHIPS,AIRCRAFT} from '../src/shared/vehicles';
import {Match,VID_LIST} from '../src/shared/match';
import {LocalTransport} from '../src/client/net';
import {sanitizeOpts} from '../src/shared/room';
import {PROTOCOL_VERSION} from '../src/shared/protocol';
import {Book,book} from '../src/client/deck/book';
import {layout,preset,valid,sanitize,fits,quantity,summarize,selection,Volley,play,PAGES,UNITS,SIDES,FLAGS,type Side} from '../src/client/deck/catalog';
import {Trial,totalTurns} from '../src/client/deck/trial';
import {setLang} from '../src/client/i18n';
import {summary} from '../src/client/deck/labels';
import {comet} from '../src/client/deck/ornament';
import {Mesh} from 'three';
const kv=new Map<string,string>();
const fake={getItem:(k:string)=>kv.get(k)??null,setItem:(k:string,v:string)=>{kv.set(k,v);}};
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}}},localStorage:fake,__matchSeed:308711});
const denied=new Book(()=>{throw Error('No storage');});
let placements=0,blocked=0,validPlaces=0,spawns=0,samples=0,trialCount=0;
const layouts=new Set<string>(),IDs=new Set<string>(),rows:any[]=[],models:number[]=[];
const trials=(v:Volley)=>{
 const t=new Trial(v);
 for(let i=0;i<12;i++){
  const [a,b]=t.pair;
  const p=(side:Side,x:number)=>t.ready(side)?Math.round(t.hand.next(side)!.item.power*x/100):0;
  const x=p('surf',a),y=p('sky',b);
  const first=y>x?'sky':x?'surf':'skip';
  assert(t.act(first));
  assert.equal(t.history[i].gain,Math.max(x,y));
 }
 assert(t.done);assert.equal(t.history.length,totalTurns);assert(!t.act('skip'));trialCount++;
 return {extra:t.bonus,saved:t.shield};
};
const hist=new Set<string>();
for(const v of SHIPS){
 const l=layout(v),all=preset(l,'surf'),no=preset(l,'sky'),def=preset(l,'mix');
 const slots=l.grade.join('');
 assert(FLAGS[v.nation]&&l.flag===FLAGS[v.nation]);
 assert(!layouts.has(slots));layouts.add(slots);
 for(const c of l.cards){
  if(IDs.has(c.id))continue;
  const g=comet(c);assert.equal(g.children.length,1);const m=g.children[0] as Mesh;assert(m.isMesh);
  const geo=m.geometry;const tris=(geo.index?.count??geo.attributes.position.count)/3;
  assert(tris>100&&tris<5500&&Array.from(geo.attributes.position.array).every(Number.isFinite));
  models.push(tris);geo.dispose();IDs.add(c.id);
 }
 const units=l.grade.reduce((s,g)=>s+UNITS[g],0);
 assert(units>=16&&units<=22);
 assert(!valid(l,null));assert(!valid(l,new Array(l.grade.length)));assert(!valid(l,['bogus']));
 assert.deepEqual(sanitize(l,['bogus']),def);
 const saved=book.read(l);assert.deepEqual(preset(l,'job'),saved.current);
 assert(book.save(l,{current:all,pin:no}));
 assert.deepEqual(new Book().read(l),{current:all,pin:no});
 assert(!book.save(l,{current:['wrong']}));assert.deepEqual(new Book().read(l).current,all);
 assert(denied.save(l,{current:no}));assert(denied.offline(l));assert.deepEqual(denied.read(l).current,no);
 const foreign=layout({id:v.id,nation:v.nation==='usa'?'meridian':'usa'});
 assert(!valid(l,preset(foreign,'mix')));
 for(const [i,g]of l.grade.entries())for(const c of l.cards){
  const edited=def.slice();edited[i]=c.id;
  const ok='SML'.indexOf(c.grade)<='SML'.indexOf(g);
  assert.equal(valid(l,edited),ok);assert.equal(fits(g,c),ok);assert.equal(!!quantity(g,c),ok);placements++;
  if(!ok){blocked++;assert.deepEqual(sanitize(l,edited),def);}else validPlaces++;
 }
 const fitsLog=[];
 for(const k of PAGES){
  const ids=preset(l,k);
  assert(valid(l,ids));assert.equal(selection(l,ids),k);
  const s=summarize(l,ids);
  assert(s.surf+s.sky<=units);
  if(k==='surf')assert(s.surf>0&&!s.sky);
  if(k==='sky')assert(s.sky>0&&!s.surf);
  if(k==='escort')assert(s.sky>s.surf&&s.surf>0);
  if(k==='job'){assert(ids.some(id=>l.cards.slice(8).some(c=>id===c.id)));assert(s.sky>0&&s.surf>0);}
  if(k==='mix')assert(s.sky>0&&s.surf>0);
  for(const lang of ['zh-CN','en','ja'] as const){
   setLang(lang,false);const text=summary(l,ids);assert(!/undefined|null|NaN/.test(text));
  }
  const d=new Volley(l,ids);
  for(const side of SIDES){
   const n=s[side];let score=0;
   if(n){
    d.toggle(side);assert(!d.spend(side,10,100));d.toggle(side);
    for(let i=0;i<n;i++){
     const t=13*i+20,got=d.spend(side,t,100);
     assert(got>=6&&got<=31);
     assert.equal(d.spend(side,t,100),0);
     assert.equal(d.remaining[side],n-i-1);
     score+=got;
    }
   }
   assert.equal(d.spend(side,1000,100),0);assert.equal(score,s.power[side]);
  }
  assert.deepEqual(d.remaining,{surf:0,sky:0});
  const cap=s.power.surf+s.power.sky;
  assert(cap>=6*units&&cap<=12*units);
  fitsLog.push({preset:k,surf:s.surf,sky:s.sky,points:s.power,trialScore:trials(new Volley(l,ids))});
 }
 rows.push({id:v.id,slots,units,presets:fitsLog});
 if(v.historic)hist.add(v.id);
}
assert.equal(layouts.size,25);assert.equal(IDs.size,138);
const sm=layout(SHIPS.find(x=>x.id==='fremm')!);
assert(sm.grade.length===6&&sm.grade.every(g=>g==='S'));
assert(!sm.cards.filter(c=>c.grade==='L').some(c=>sm.grade.some(g=>fits(g,c))));
assert.equal(new Set(VID_LIST).size,VID_LIST.length);
assert.equal(PROTOCOL_VERSION,3);
const opts=sanitizeOpts({map:'pacific',mode:'naval',bots:false,teamSize:2});
const tr=new LocalTransport(opts,'Player');
await new Promise(resolve=>setTimeout(resolve,6));tr.close();
const m=tr.room.match,d=tr.deck!;assert(d!==undefined);
const bare=new Match(opts,()=>{},m.w);assert(!bare.localArcadeEvent);
const modeChecks:any[]=[];
for(const mode of ['combined','ground','air']){
 const side=new LocalTransport(sanitizeOpts({...opts,mode}),'Player');
 await new Promise(resolve=>setTimeout(resolve,6));side.close();
 assert.equal(!!side.deck,mode==='combined');
 assert.equal(!!side.room.match.localArcadeEvent,mode==='combined');
 if(mode==='combined'){
   const hull=SHIPS.find(v=>v.id==='sh_tico')!,l=layout(hull);
   side.send({t:'spawn',vid:hull.id,loadout:0,at:'naval'});
   assert.deepEqual(side.deck!.own!.ids,book.read(l).current);
 }
 modeChecks.push({mode,hasDeck:!!side.deck});
}
const enemy=m.addEnt(SHIPS[0],'veh',1,-2,0,0,0,0);enemy.protectUntil=0;
const air=m.addEnt(AIRCRAFT[0],'veh',1,-3,0,0,0,0);
const same=m.addEnt(SHIPS[0],'veh',0,-4,0,0,0,0);
const foe=d.forShip(enemy)!;
if(foe.remaining.sky)foe.toggle('sky');
if(foe.remaining.surf)foe.toggle('surf');
for(const ship of SHIPS)for(const key of PAGES){
 const l=layout(ship),ids=preset(l,key);book.save(l,{current:ids});
 tr.send({t:'spawn',vid:ship.id,loadout:0,at:'naval'});
 const e=m.players.get(tr.pid)!.ent!;assert(e&&e.alive);spawns++;
 const v=d.own!;assert.deepEqual(v.ids,ids);assert.equal(v.l.id,ship.id);
 const s=summarize(l,ids);
 assert.equal(v.remaining.surf,s.surf);assert.equal(v.remaining.sky,s.sky);
 const before={...v.remaining};
 const hit=(a:typeof e,b:typeof e,more:object={})=>{
   b.hp=b.maxHp-100;
   const ev={k:'hit',by:a.id,tgt:b.id,d:100,...more};
   m.event(ev);assert.equal(b.hp,b.maxHp-ev.d);samples++;return ev.d;
 };
 e.protectUntil=m.t+1;assert.equal(hit(enemy,e),100);e.protectUntil=0;
 assert.equal(hit(e,same),100);assert.equal(hit(e,enemy,{blast:1}),100);
 assert.equal(hit(e,enemy,{torp:1}),100);
 assert.deepEqual(v.remaining,before);
 assert.equal(hit(enemy,e),100);assert.deepEqual(v.remaining,before);
 const out=hit(e,enemy),inc=hit(air,e);
 assert.equal(out>100,s.surf>0);assert.equal(inc<100,s.sky>0);
 assert.equal(hit(e,enemy),100);assert.equal(hit(air,e),100);
 assert.equal(v.remaining.surf,Math.max(0,s.surf-1));assert.equal(v.remaining.sky,Math.max(0,s.sky-1));
 const snap=m.privateFor(m.players.get(tr.pid)!);
 assert.equal(snap.hp,e.hp);assert(!('deck' in snap));
 m.event({k:'svc',e:e.id});
 assert.deepEqual(d.own!.remaining,before);
 m.despawn(e);assert(!d.own);
 m.t+=11;
}
const mirror=layout(SHIPS.find(v=>v.id==='sh_tico')!);
const duel=(a:'surf'|'sky',b:'surf'|'sky')=>play(0,100,false,new Volley(mirror,preset(mirror,a)),new Volley(mirror,preset(mirror,b)));
const contrast={bothSurface:duel('surf','surf'),surfaceVsShield:duel('surf','sky'),bothShield:duel('sky','sky')};
assert(contrast.bothSurface.result===129&&contrast.surfaceVsShield.result===109&&contrast.bothShield.result===100);
const report={fixture:'Breakwater • fictional local modifiers, synthetic 100 HP and turn fixtures only',ships:SHIPS.length,historic:hist.size,uniqueLayouts:layouts.size,skins:IDs.size,meshes:1,triangles:[Math.min(...models),Math.max(...models)],placements,blocked,validPlaces,spawns,samples,trialCount,networkVersion:PROTOCOL_VERSION,modeChecks,contrast};
console.log(JSON.stringify(report,null,2));
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify({report,rows},null,2)+'\n');
