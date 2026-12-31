import {SIDES,role,type Volley,type Flash,type Side} from './catalog';
import {text,tr,stat,html,rank,fitLabel} from './labels';
import {getLang} from '../i18n';
import {plate} from './identity';
import {roomDeck} from './roomDeck';
import {readyThumb} from './ornament';
import type {Game} from '../game';

/** This feedback is an animated card, not a simulated projectile. The
 * miniature is a cached projection of the same 3D model as the editor. */
export function cardFx(root:HTMLElement,f:Flash) {
 const e=document.createElement('div');e.className='cw-flash '+f.item.side;
 // The receipt belongs to the card just played, not the newly advanced slot.
 e.dataset.card=f.item.id;
 const src=readyThumb(f.item);
 e.innerHTML=`<span>${src?`<img alt="" src="${src}">`:'<u></u>'}<i></i></span><b>${tr(f.item.title)}</b><strong>${f.item.side==='surf'?'+':'−'}${f.delta} HP</strong>`;
 root.replaceChildren(e);
 e.addEventListener('animationend',ev=>{if(ev.target===e)e.remove();});
}
export class DeckHud{
 readonly panel=document.createElement('div');
 private buttons:Record<Side,HTMLButtonElement>;
 private last:Partial<Record<Side,Flash>>={};
 private lastKey={surf:'',sky:''};
 private lastHand?:Volley;
 private manifest=document.createElement('section');
 private manifestHand?:Volley;
 private manifestKey='';
 private effects:Record<Side,HTMLElement>;
 constructor(private game:Game){
  this.panel.className='cw-combat';this.panel.hidden=true;
  const effect=()=>document.createElement('section');
  this.effects={surf:effect(),sky:effect()};
  this.buttons={surf:document.createElement('button'),sky:document.createElement('button')};
  for(const s of SIDES){
   const b=this.buttons[s];b.className=s;
   b.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    e.stopPropagation();e.preventDefault();this.toggle(s);
   });
   b.addEventListener('click',e=>{if(e.detail===0)this.toggle(s);});
   this.panel.appendChild(b);
  }
  const hint=document.createElement('div');
  hint.className='cw-keyhint';this.panel.append(this.effects.surf,this.effects.sky,hint);
  this.manifest.className='cw-manifest';
 }
 toggle(s:Side) {
  const g=this.game,hand=roomDeck(g.transport)?.own;
  if(!hand||hand.l.id!==g.myVid||g.paused||!g.alive||g.kindKey!=='ship')return;
  if(!hand.remaining[s]){g.hud.buttonReceipt(text('库存已空','Out of stock','残りなし'),true);return;}
  hand.toggle(s);
  g.hud.note(tr(role[s])+' · '+(hand.hold[s]?text('已保留','Held','保留中'):text('自动联动','Auto combo','自動連携')));
  this.update();
 }
 /** Reuse the same sheet on scoreboard ticks. Only read the local live
  * inventory (not the editor or settings); never substitute the base bar. */
 showManifest(board:HTMLElement){
  const g=this.game,def=g.myDef;
  const hand=g.alive&&g.kindKey==='ship'?roomDeck(g.transport)?.own:undefined;
  if(!hand||!def||hand.l.id!==g.myVid||def.id!==g.myVid){
   if(this.manifest.parentNode)this.manifest.remove();
   return;
  }
  const slots=hand.slots;
  const surf=hand.next('surf'),sky=hand.next('sky');
  const key=[getLang(),surf?.i,sky?.i,...slots.map(s=>s.count+':'+!!readyThumb(s.item))].join('/');
  if(this.manifestHand!==hand||this.manifestKey!==key){
   this.manifestHand=hand;this.manifestKey=key;
   const intro=text('本局配装','Current deck','現在の編成');
   const info=text('亮边为下一张 · 只影响单机加成，基础栏独立','Outlined: next · Solo bonuses, separate from base bar','枠付きが次 · ソロ加点のみ、基本バーとは別');
   this.manifest.innerHTML=`<header><b>${intro}　/　${html(plate(def))}　·　${html(fitLabel(hand.l,hand.ids))}</b><small>${info}</small></header>
    <div class="cw-hand">${slots.map(s=>{
     const c=s.item,src=readyThumb(c);
     return `<div data-card="${c.id}" data-i="${s.i}" class="cw-owned ${c.side} ${s===surf||s===sky?'next':''} ${s.count?'':'empty'}">
       <small>${rank(s.i+1)}　${c.id}　${c.grade}</small>
       ${src?`<img alt="" src="${src}">`:''}
       <strong>${html(tr(c.title))} ×${s.count}</strong>
       <span>${tr(role[c.side])}　${stat(c)}　◷ ${c.rest}</span>
      </div>`;
    }).join('')}</div>`;
  }
  if(this.manifest.parentNode!==board)board.prepend(this.manifest);
 }
 update(){
  const g=this.game;
  const d=g.alive&&g.kindKey==='ship'?roomDeck(g.transport):undefined;
  const v=d?.own;
  if(!v||!d||v.l.id!==g.myVid||g.showBoard||g.paused){
   if(!this.panel.hidden)this.panel.hidden=true;
   return;
  }
  if(this.lastHand!==v){
   this.last={};this.lastKey={surf:'',sky:''};
   for(const s of SIDES)this.effects[s].replaceChildren();
   this.lastHand=v;
  }
  if(this.panel.hidden)this.panel.hidden=false;
  const t=d.match.t;
  for(const s of SIDES){
   const b=this.buttons[s],n=v.remaining[s],key=s==='surf'?'Y':'U';
   const wait=Math.ceil(v.wait(s,t)),slot=v.next(s),item=slot?.item;
   const state=!n?text('耗尽','Empty','空'):v.hold[s]?text('保留','Held','保留'):wait?'◷ '+wait:text('自动','Auto','自動');
   const label=tr(role[s]);
   const status=`${n}/${state}/${label}/${item?.id}/${slot?.i}/${slot?.count}`;
   if(status!==this.lastKey[s]){
    this.lastKey[s]=status;
    b.disabled=!n;
    b.setAttribute('aria-pressed',String(!v.hold[s]&&n>0));
    if(slot&&item){
     b.dataset.card=item.id;b.dataset.i=String(slot.i);
    }else{
     delete b.dataset.card;delete b.dataset.i;
    }
    const name=item?tr(item.title):'—';
    const left=text('余 ','left ','残り ')+n;
    const detail=item&&slot?`${rank(slot.i+1)} · ${item.id} · ${name} ×${slot.count} · ${stat(item)} · `:'';
    b.title=detail+label+' · '+left+' · '+state+' · '+text('切换自动 / 保留','Toggle auto / hold','自動・保留切替');
    b.setAttribute('aria-label',key+' · '+b.title);
    b.innerHTML=`<kbd>${key}</kbd><b>${html(name)}</b><strong>${slot?'×'+slot.count:''}</strong><small>${html(label)} · ${left} · ${state}</small><i></i>`;
    if(s==='surf')this.panel.lastElementChild!.textContent=g.input.touchActive?
      text('战绩页 · 本局配装','Score · Deck','戦績 · 編成'):text('Tab · 查看全部配装','Tab · Full deck','Tab · 編成一覧');
   }
   const f=v.flashes[s];
   if(f&&f!==this.last[s]){
    this.last[s]=f;
    if(t-f.time<1.2)cardFx(this.effects[s],f);
   }
  }
 }
}
