/**
 * CROSSWAKE • arcade inventory. These are invented card sockets, not physical
 * measurements, installation data or models of equipment. Fleet flags affect
 * the names and paint, never the score. No dependency on in-world munitions.
 */
import {signature,type Job} from './jobs';
export type Grade='S'|'M'|'L';
export type Side='surf'|'sky';
export type Label=readonly [string,string,string]; // zh, en, ja
export const SIDES:readonly Side[]=['surf','sky'];
export const PAGES=['job','mix','surf','escort','sky','streak'] as const;
export type Page=(typeof PAGES)[number];
export const names:Record<Page,Label>={
 job:['专属','Special','専用'],mix:['均衡','Balanced','均衡'],surf:['全反舰','All surface','全対艦'],
 escort:['防空优先','Escort','防空重視'],sky:['全防空','All air','全防空'],streak:['轻型连发','Rapid','連射']
};
export const role:Record<Side,Label>={surf:['反舰','Surface','対艦'],sky:['防空','Air guard','防空']};
export const size:Record<Grade,Label>={S:['小','Small','小'],M:['中','Medium','中'],L:['大','Large','大']};
export type Flag={sigil:string;label:Label; trim:number; motif:number};
const flag=(sigil:string,zh:string,en:string,ja:string,trim:number,motif:number):Flag=>({sigil,label:[zh,en,ja],trim,motif});
export const FLAGS:Readonly<Record<string,Flag>>={
 usa:flag('AL','星堤','Starpier','星堤',0x4273b4,0),japan:flag('WY','鹤岬','Cranecape','鶴岬',0xcc436a,1),
 china:flag('YN','云渡','Cloudway','雲渡',0xec573d,2),uk:flag('SQ','雾港','Misthaven','霧港',0x5d6bd0,3),
 germany:flag('WP','霜松','Frostpine','霜松',0xe5b447,4),france:flag('LC','月湾','Moonbay','月湾',0x3965c0,5),
 italy:flag('SA','橙帆','Suncloth','橙帆',0x168672,0),russia:flag('NR','雪岭','Snowcrest','雪嶺',0x5885a9,2),
 europe:flag('VI','翡翠','Jade','翡翠',0x228976,1),meridian:flag('MN','子午','Noontide','子午',0x9351ae,3),
 korea:flag('DO','晨岚','Dawnveil','朝霧',0x658bc5,5)
};
// The whole row is a fantasy loadout. Position is only queue order. Small
// sockets stay small even if every other socket is empty. Unitless points.
const ROW:Readonly<Record<string,string>>={
 iowa:'MSMSM', yamato:'SMLMS', burke:'MMSMS', type055:'LSSMS', type45:'SSMMSS',
 bismarck:'SMSMS', richelieu:'LMSSS', kgv:'MSLMS', sodak:'SSSMSS', vanguard:'MSSSM',
 littorio:'SSMMS', montana:'LMLS', h39:'MLSM', kirov:'SLLS', atago:'SMMLS', fremm:'SSSSSS',
 sh_sundog:'SSSSSM', sh_petrel:'MSSMS', sh_solace:'LSSSM', sh_vesper:'MLLM',
 sh_tico:'LSMMS', sh_sejong:'MSLSM', sh_sachsen:'SSSMS', sh_auriga:'SMSMM', sh_headland:'SMLSL'
};
export const RANK:Record<Grade,number>={S:1,M:2,L:3};
export const UNITS:Record<Grade,number>={S:3,M:4,L:6};
export type Vessel={id:string;nation:string};
export interface Card{
 id:string; title:Label; side:Side; grade:Grade; power:number; rest:number;
 shape:number; flag:Flag; crest?:number;
}
export type Layout={id:string; grade:Grade[]; cards:Card[]; flag:Flag; job:Job};
const templates:readonly (readonly [string,Label,Side,Grade,number,number])[]=[
 ['FL',['飞火','Flare','飛火'],'surf','S',9,3],
 ['CR',['赤潮','Ember','赤潮'],'surf','S',12,6],
 ['KD',['逐浪','Surge','波追'],'surf','M',21,7],
 ['BX',['崩星','Nova','崩星'],'surf','L',29,10],
 ['GL',['流萤','Glimmer','蛍火'],'sky','S',7,5],
 ['IL',['冰凌','Frost','氷花'],'sky','S',10,7],
 ['SP',['霁光','Halo','彩光'],'sky','M',15,8],
 ['VU',['天幕','Veil','天幕'],'sky','L',20,11]
];
export function layout(v:Vessel):Layout{
 const f=FLAGS[v.nation]??FLAGS.meridian;
 const r=Object.hasOwn(ROW,v.id)?ROW[v.id]:'MSMSM';
 const {job,badge,titles,crest}=signature(v.id);
 const cards:Card[]=templates.map(([code,title,side,grade,power,rest],shape)=>
  ({id:f.sigil+'-'+code,title,side,grade,power,rest,shape,flag:f}));
 SIDES.forEach((side,i)=>{
  const [power,rest]=job[side];
  cards.push({id:f.sigil+'-'+badge+(i?'B':'A'),title:titles[i],grade:job.grade,side,power,rest,
   shape:8+job.shade*2+i,flag:f,crest});
 });
 return {id:v.id,grade:r.split('') as Grade[],flag:f,cards,job};
}
export function fits(g:Grade,card:Card){return RANK[card.grade]<=RANK[g];}
export function quantity(g:Grade,card:Card){return fits(g,card)?Math.floor(UNITS[g]/RANK[card.grade]):0;}
export const valid=(l:Layout,raw:unknown):raw is string[]=>Array.isArray(raw)&&raw.length===l.grade.length&&l.grade.every((g,i)=>l.cards.some(c=>raw[i]===c.id&&fits(g,c)));
/** Balanced sockets split the point pool as equally as the shape allows. */
export function preset(l:Layout,key:Page){
 const len=l.grade.length, n=l.grade.map(g=>UNITS[g]), total=n.reduce((a,b)=>a+b,0);
 let pick=0,best=Infinity;
 // Deterministic subset partition; at most 64 candidates.
 if(key!=='surf'&&key!=='sky'){
  for(let mask=1;mask<(1<<len)-1;mask++){
   let a=0,repeats=0;for(let i=0;i<len;i++){
    if(mask&(1<<i))a+=n[i];
    if(i&&((mask>>i)&1)===((mask>>(i-1))&1))repeats++;
   }
   const goal=key==='job'?l.job.bias:key==='escort'?.22:.5;
   // Always feature a matching signature on the team's preferred lane.
   const feature=key==='job'&&!l.grade.some((g,i)=>g===l.job.grade&&!!(mask&(1<<i))===(goal>=.5))?1e4:0;
   const score=feature+Math.abs(a-total*goal)*100+repeats+(mask&1?0:.1);
   if(score<best){best=score;pick=mask;}
  }
 }
 return l.grade.map((g,i)=>{
  const side=key==='surf'||(key!=='sky'&&(pick&(1<<i)))?0:4;
  if(key==='job'&&g===l.job.grade)return l.cards[8+side/4].id;
  const variant=key==='streak'?0:g==='L'?3:g==='M'?2:((i+side)%2?0:1);
  return l.cards[side+variant].id;
 });
}
export const sanitize=(l:Layout,raw:unknown)=>valid(l,raw)?raw.slice():preset(l,'mix');
export const selection=(l:Layout,ids:string[])=>PAGES.find(key=>preset(l,key).join('|')===ids.join('|'));
export function equipped(l:Layout,raw:unknown){
 return sanitize(l,raw).map((id,i)=>{
  const item=l.cards.find(c=>c.id===id)!;
  return {item,i,count:quantity(l.grade[i],item)};
 });
}
export function summarize(l:Layout,raw:unknown){
 const r=equipped(l,raw);
 const result={surf:0,sky:0,power:{surf:0,sky:0}};
 for(const a of r){result[a.item.side]+=a.count;result.power[a.item.side]+=a.count*a.item.power;}
 return result;
}
export type Bank=ReturnType<typeof equipped>;
export type Flash={item:Card;i:number;delta:number;time:number};
export class Volley{
 readonly slots:Bank;
 readonly hold={surf:false,sky:false};
 readonly until={surf:0,sky:0};
 readonly remaining={surf:0,sky:0};
 readonly flashes:Partial<Record<Side,Flash>>={};
 private cursor={surf:0,sky:0};
 constructor(public l:Layout,readonly ids:string[]){
  this.slots=equipped(l,ids);
  for(const {item,count}of this.slots)this.remaining[item.side]+=count;
 }
 next(side:Side){
  const n=this.slots.length;
  for(let i=0;i<n;i++){const p=this.slots[(this.cursor[side]+i)%n];if(p.count>0&&p.item.side===side)return p;}
 }
 toggle(side:Side){if(this.remaining[side])this.hold[side]=!this.hold[side];}
 wait(side:Side,t:number){return Math.max(0,this.until[side]-t);}
 spend(side:Side,t:number,base:number,cap=Infinity){
  if(!Number.isFinite(t)||!Number.isFinite(base)||base<=0||this.hold[side]||this.wait(side,t)>0)return 0;
  const p=this.next(side);if(!p)return 0;
  const delta=Math.min(cap,Math.round(base*p.item.power/100));
  if(!delta)return 0;
  this.cursor[side]=(p.i+1)%this.slots.length;
  p.count--;this.remaining[side]--;this.until[side]=t+p.item.rest;
  this.flashes[side]={item:p.item,i:p.i,delta,time:t};
  return delta;
 }
}
/** Shared resolution for the paper trial and the solo match. A shield can
 * cancel a new combo or absorb a sky hit. No free shield on an all-sea fit. */
export function play(t:number,base:number,skyHit:boolean,actor?:Volley,victim?:Volley){
 const extra=actor?.spend('surf',t,base)??0;
 // Never compound a bonus on a bonus. The combo shield may remove at most
 // the newly-added points from a surface combo, not the underlying score.
 const saved=(extra||skyHit)?victim?.spend('sky',t,base,skyHit?Infinity:extra)??0:0;
 return {extra,saved,result:base+extra-saved};
}
