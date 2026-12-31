/**
 * BREAKWATER · local arcade abilities only. No aiming or flight data.
 * Two clocks: a generic invulnerability pickup and a carousel of automatic
 * ability buttons. Both the player and CPU follow the same clocks.
 */
import type {Ent}from '../../shared/entity';
import type {Match}from '../../shared/match';
import {isAir,isNaval}from '../../shared/vehicles';
import {text}from './labels';

export const BLINK=1.6, REST=6, BEAT=2;
export type State='ready'|'empty'|'active'|'rest'|'covered';
export type Readout={state:State; left:number; count:number};
export const uses=(tokens:number)=>Math.max(0,Math.floor(tokens/2));
export class Dodge{
 end=0;
 readyAt=0;
 get(t:number,tokens:number,cover=0):Readout{
  const count=uses(tokens);
  if(t<this.end)return {state:'active',left:this.end-t,count};
  if(!count)return {state:'empty',left:0,count};
  if(t<this.readyAt)return {state:'rest',left:this.readyAt-t,count};
  if(t<cover)return {state:'covered',left:cover-t,count};
  return {state:'ready',left:0,count};
 }
 press(t:number,tokens:number,cover=0){
  if(!Number.isFinite(t)||!Number.isFinite(tokens)||t<0||this.get(t,tokens,cover).state!=='ready')return false;
  this.end=t+BLINK;this.readyAt=t+REST;return true;
 }
}
/** At most two automatic buttons are in rotation together. A manual
 * selection occupies a place, rather than adding a bonus place. */
export function seats(total:number){return total===2?1:Math.min(2,total);}
export function turn(t:number,n:number,offset=0){return n>0?(Math.floor(t/BEAT)+offset)%n:0;}
// The carousel excludes a held button. Advancing through the full count
// would give its immediate neighbour a second turn on every cycle.
function cycle(n:number,manual:number){return n-Number(manual>=0&&manual<n);}
export function selected(n:number,j:number,step:number,manual=-1){
 if(j<0||j>=n)return false;
 if(j===manual)return true;
 const size=cycle(n,manual),held=size<n;
 const position=j-Number(held&&j>manual);
 return (position+size-step%size)%size < seats(n)-Number(held);
}
export class RoundRules {
 private flickers=new WeakMap<Ent,Dodge>();
 private keys=new WeakMap<Ent,number[]>();
 constructor(readonly match:Match,readonly pid:number){
  match.localArcade=this;
 }
 private state(e:Ent){
  let s=this.flickers.get(e);
  if(!s){s=new Dodge();this.flickers.set(e,s);}
  return s;
 }
 get pilot(){return this.match.players.get(this.pid)?.ent;}
 get display():Readout|undefined{
  const e=this.pilot;
  if(!e?.alive||!isAir(e.def.cls))return;
  return this.state(e).get(this.match.t,e.flares,e.protectUntil);
 }
 // The game already supports a spawn shield. A new solo ability starts
 // the same protected HP state with its own clock, not an equipment model.
 press(e:Ent,a:string){
  if(a!=='flare'||!isAir(e.def.cls))return false;
  if(!e.alive||this.match.state!=='playing')return true;
  const d=this.state(e);
  if(!d.press(this.match.t,e.flares,e.protectUntil))return true;
  e.flares-=2;e.protectUntil=d.end;
  this.match.event({k:'flare',e:e.id});
  return true;
 }
 grace(e:Ent){return this.flickers.get(e)?.end??0;}
 groups(e:Ent){
  let keys=this.keys.get(e);
  if(!keys){
   keys=[];if(isNaval(e.def.cls))e.wpn.forEach((w,i)=>{if(w.slot.kind==='ad')keys!.push(i);});
   this.keys.set(e,keys);
  }
  return keys;
 }
 passive(e:Ent,index:number){
  const list=this.groups(e),n=list.length;
  if(n<=1)return true;
  let manual=-1;
  for(let j=0;j<n;j++)if(e.wpn[list[j]].held){manual=j;break;}
  return selected(n,list.indexOf(index),turn(this.match.t,cycle(n,manual),e.id),manual);
 }
 wait(i:number){
  const e=this.pilot;
  if(!e||this.passive(e,i))return 0;
  const list=this.groups(e),n=list.length,j=list.indexOf(i);
  const manual=list.findIndex(k=>e.wpn[k].held),size=cycle(n,manual),start=turn(this.match.t,size,e.id);
  for(let steps=1;steps<size;steps++){
   if(selected(n,j,start+steps,manual))return Math.max(.1,steps*BEAT-this.match.t%BEAT);
  }
  return Infinity; // a held seat; no guessed countdown
 }
}
export function rules(tr:{readonly local:boolean}){
 return tr.local&&'arcade'in tr&&tr.arcade instanceof RoundRules?tr.arcade:undefined;
}
export function dodgeText(r:Readout,touch=false){
 const left=(Math.max(1,Math.ceil(r.left*10-1e-7))/10).toFixed(1);
 switch(r.state){
  case 'active':return text('闪避中','Dodge','回避中')+' '+left;
  case 'rest':return text('冷却','Rest','冷却')+' '+left;
  case 'covered':return text('已保护','Safe','保護中')+' '+left;
  case 'empty':return text('已用完','Empty','残りなし');
  default:return text(touch?'诱饵':'诱饵闪避','Dodge','回避')+' ×'+r.count;
 }
}
export const shiftText=(t:number)=>Number.isFinite(t)?text('轮休','Wait','休止')+' '+Math.ceil(t):text('轮休','Held','休止');
