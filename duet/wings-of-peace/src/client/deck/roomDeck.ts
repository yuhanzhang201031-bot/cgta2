/**
 * Local-only game rule. The shared Room has already issued a validated hit.
 * This consumes virtual cards and adjusts the HP counter only. It never selects
 * an opponent, changes the original action, changes a flight path or opens a
 * socket. Full HP damage, flooding, fires and other periodic damage are not
 * duplicated. The same budget applies to AI ships.
 */
import type {Ent} from '../../shared/entity';
import type {Match} from '../../shared/match';
import {isNaval,isAir} from '../../shared/vehicles';
import {isWorkboat} from '../../shared/fleet';
import {layout,preset,Volley,play,type Side} from './catalog';
import {book} from './book';

export class RoomDeck {
 private bank=new WeakMap<Ent,Volley>();
 constructor(readonly match:Match,readonly pid:number){
  match.localArcadeEvent=(e)=>this.event(e);
 }
 forShip(e?:Ent|null){
  if(e?.kind!=='veh'||!isNaval(e.def.cls)||isWorkboat(e.def.id))return;
  let v=this.bank.get(e);
  if(!v){
   const l=layout(e.def);
   const ai=(['job','surf','streak','escort','mix','sky'] as const)[Math.abs(e.owner)%6];
   v=new Volley(l,e.owner===this.pid?book.read(l).current:preset(l,ai));
   this.bank.set(e,v);
  }
  return v;
 }
 get own(){return this.forShip(this.match.players.get(this.pid)?.ent);}
 toggle(side:Side){this.own?.toggle(side);}
 private event(ev:any){
  const m=this.match;
  if(ev.k==='spawn'||ev.k==='svc'){
   const e=m.ents.get(ev.e);
   if(e){
    const last=this.bank.get(e);
    if(ev.k==='svc')this.bank.delete(e);
    const next=this.forShip(e);
    // A refill restores supply, not a second scoring turn.
    if(last&&next&&last!==next){
     Object.assign(next.until,last.until);Object.assign(next.hold,last.hold);
    }
   }
   return;
  }
  if(ev.k!=='hit'||ev.blast||ev.torp||!Number.isFinite(ev.d)||ev.d<1||m.state!=='playing')return;
  const a=m.ents.get(ev.by),b=m.ents.get(ev.tgt);
  if(!b?.alive||!a||a.team===b.team||!isNaval(b.def.cls)||m.t<b.protectUntil||!Number.isFinite(b.hp))return;
  // Leave wreck / instantaneous knockout decisions to the base game.
  if(b.hp<=0||b.comp.filter(v=>v>0).length<2)return;
  const surf=a.alive?this.forShip(a):undefined;
  // Missing optional metadata is not a scoring category.
  const sky=isAir(a.def.cls)||a.kind==='drone';
  const p=play(m.t,ev.d,sky,surf,this.forShip(b));
  if(p.extra||p.saved){
   b.hp=Math.min(b.maxHp,b.hp+p.saved-p.extra);
   ev.d=p.result;
  }
 }
}
export function roomDeck(tr:{readonly local:boolean}){
 if(tr.local&&'deck' in tr&&tr.deck instanceof RoomDeck)return tr.deck;
}
