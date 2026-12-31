import './editor.css';
import {plate} from './identity';
import {SHIPS as allShips} from '../../shared/vehicles';
import {isWorkboat} from '../../shared/fleet';
import {getLang,LANGS,setLang,type Lang,t} from '../i18n';
import {layout,names,preset,PAGES,role,size,summarize,equipped,fits,quantity,selection,UNITS,SIDES,type Side,type Page,type Card,Volley} from './catalog';
import {text as T,tr,deckName,html,rank,stat,fitLabel,summary} from './labels';
import {thumb,display,prepare,readyThumb} from './ornament';
import {book} from './book';
import {Trial,totalTurns} from './trial';
import {cardFx} from './battle';
export {deckName};
const SHIPS=allShips.filter(s=>!isWorkboat(s.id));
let active=false;
export const deckActive=()=>active;
export function deckButton(id:string){
 const ship=SHIPS.find(s=>s.id===id);if(!ship)return '';
 const l=layout(ship);
 const ids=book.read(l).current,slots=equipped(l,ids);
 prepare(slots.map(s=>s.item),()=>!!document.querySelector('.cw-edit'));
 const list=slots.map(s=>`<small data-deck-id="${s.item.id}" title="${s.item.id} · ${stat(s.item)}">${tr(s.item.title)} ×${s.count}</small>`).join(' ');
 return `<button class="cw-edit"><b>${deckName()} ↗　·　${T('单机加成','Solo bonus','ソロ効果')}</b><span>${summary(l,ids)}</span><span class="cw-receipt">${list}</span></button>`;
}
type Options={id?:string;close?:()=>void;play?:(vid:string)=>void;fixed?:boolean;language?:boolean};
export function openDeck(opts:Options={}){
 if(active)return;
 active=true;
 const initialLang=getLang();
 const old=document.activeElement as HTMLElement|null;
 const el=document.createElement('dialog');
 el.id='crosswake';el.setAttribute('aria-modal','true');
 document.body.appendChild(el);
 document.documentElement.classList.add('cw-on');document.body.classList.add('cw-on');
 if(el.showModal)el.showModal();else el.setAttribute('open','');
 const get=<E extends HTMLElement=HTMLElement>(id:string)=>el.querySelector<E>('#cw-'+id)!;
 const click=(id:string,fn:()=>void)=>{const b=get(id);if(b)b.onclick=fn;};
 const hot=(q:string,fn:(b:HTMLElement)=>void)=>el.querySelectorAll<HTMLElement>(q).forEach(b=>b.onclick=()=>fn(b));
 const current=(key:string)=>SHIPS.find(x=>x.id===key)??SHIPS.find(v=>v.id==='sh_tico')!;
 let ship=current(opts.id??''),l=layout(ship),data=book.read(l);
 const featured=(ids:string[])=>Math.max(0,ids.findIndex(id=>l.cards.some(c=>c.crest!==undefined&&c.id===id)));
 let idx=featured(data.current),prior:string[]|undefined,peek:Card|undefined,trial:Trial|undefined,frameId=0;
 let guide={az:Math.PI-.48,elev:.24};
 let shutting=false;
 function close(play=false){
  if(shutting)return;shutting=true;
  cancelAnimationFrame(frameId);active=false;
  window.removeEventListener('keydown',keys,true);
  el.close?.();el.remove();
  document.body.classList.remove('cw-on');document.documentElement.classList.remove('cw-on');
  if(getLang()!==initialLang)setLang(initialLang,false);
  old?.focus?.({preventScroll:true});
  if(play&&opts.play)opts.play(ship.id);else opts.close?.();
 }
 const keys=(e:KeyboardEvent)=>{
  if(e.target instanceof HTMLSelectElement&&e.key!=='Escape')return;
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='Escape'){
   e.preventDefault();e.stopImmediatePropagation();if(trial)backToDeck();else close();return;
  }
  if(trial){
   const s=e.code==='KeyY'?'surf':e.code==='KeyU'?'sky':e.code==='KeyN'?'skip':null;
   if(!s)return;
   e.stopImmediatePropagation();e.preventDefault();if(!e.repeat)step(s);
  }else if(/^Digit[1-6]$/.test(e.code)){
   e.stopImmediatePropagation();e.preventDefault();const k=Number(e.code.slice(-1))-1;
   if(k<l.grade.length)choose(k);
  }
 };
 el.addEventListener('cancel',e=>{e.preventDefault();if(trial)backToDeck();else close();});
 window.addEventListener('keydown',keys,true);
 const manual=(id:string)=>{
  const nxt=current(id);if(opts.fixed||nxt===ship)return;
  ship=nxt;l=layout(ship);data=book.read(l);idx=featured(data.current);peek=prior=undefined;
  draw();
 };
 const navigate=(dir:number)=>manual(SHIPS[(SHIPS.indexOf(ship)+dir+SHIPS.length)%SHIPS.length].id);
 const save=(ids:string[],msg='')=>{
  if(data.current.join()!==ids.join())prior=data.current.slice();
  data.current=ids.slice();peek=undefined;book.save(l,data);refresh(msg);
 };
 const choose=(k:number)=>{idx=k;peek=undefined;refresh();};
 const amount=(c:Card)=>c.side==='surf'?T('追加伤害','Extra damage','追加ダメージ'):T('抵消伤害','Damage reduced','被ダメージ軽減');
 const roleTag=(s:Side)=>`<em class="${s}">${s==='surf'?'◆':'⬡'} ${tr(role[s])}</em>`;
 const header=()=>`<header class="cw-head">
    <strong><span>STEEL</span> HORIZON</strong>
    <h1>${deckName()}</h1>
    ${opts.language?`<label class="cw-locale"><span aria-hidden="true">${LANGS.find(a=>a.id===getLang())!.label} ⌄</span><select id="cw-lang" aria-label="Language / 语言">${LANGS.map(a=>`<option value="${a.id}" ${a.id===getLang()?'selected':''}>${a.label}</option>`).join('')}</select></label>`:''}
    <button id="cw-exit">${T('返回','Back','戻る')}　×</button></header>`;
 function bindHeader(){
  click('exit',()=>close());
  if(opts.language)get<HTMLSelectElement>('lang').onchange=()=>{
   setLang(get<HTMLSelectElement>('lang').value as Lang,false);
   if(trial)drawTrial();else draw();
  };
 }
 function draw(){
  el.lang=getLang();el.setAttribute('aria-label',deckName());
  const i=SHIPS.indexOf(ship);
  el.innerHTML=`<main class="cw-frame">
    ${header()}
    <section class="cw-top">
      <div class="cw-select">
       ${opts.fixed?`<h2>${html(plate(ship))}</h2>`:`<button id="cw-prev" aria-label="${T('上一艘','Previous ship','前の艦')}">‹</button>
       <label class="cw-ship-select"><strong aria-hidden="true">${html(plate(ship))}</strong><span aria-hidden="true">⌄</span>
       <select id="cw-ship" aria-label="${T('切换舰船','Change ship','艦を選択')}">${SHIPS.map((s,k)=>`<option value="${s.id}" ${k===i?'selected':''}>${rank(k+1)}　${html(plate(s))}</option>`).join('')}</select></label>
       <button id="cw-next" aria-label="${T('下一艘','Next ship','次の艦')}">›</button>`}
      </div>
      <div id="cw-options"></div>
    </section>
    <div class="cw-facts">
     <span>${html(t('nat.'+ship.nation))}　/　${tr(l.flag.label)}　/　★ ${tr(l.job.label)}　·　${ship.historic?T('虚构改装，不改变原舰外观','Fictional refit · unchanged hull','架空改装・元の外観はそのまま'):T('虚构弹库','Fictional inventory','架空の装備庫')}</span>
     <span>${T('单机海战、综合战加成 · 不替换基础栏','Solo naval & combined · Separate from base bar','ソロ海戦・統合戦のみ · 基本バーとは別')}</span>
    </div>
    <div class="cw-grid">
     <section class="cw-work">
       <div class="cw-stage" id="cw-stage">
        <div class="cw-piece" id="cw-piece"></div>
        <canvas id="cw-canvas" width="1260" height="372" role="img"></canvas>
        <div class="cw-line">
         <span>${T('拖动旋转','Drag to rotate','ドラッグで回転')}</span>
         <button id="cw-reset">${T('视角复位','Reset view','視点リセット')}</button>
        </div>
       </div>
       <div class="cw-heading"><h2>${T('垂发槽','Deck slots','発射スロット')}</h2><b id="cw-split"></b></div>
       <div id="cw-rule"></div>
       <div id="cw-banks"></div>
       <div class="cw-tools">
        <button id="cw-pin">${T('存为备用','Pin fit','編成を保存')}</button>
        <button id="cw-take">${T('调用备用','Use pinned','編成を呼出')}</button>
        <button id="cw-undo">↶ ${T('撤销','Undo','元に戻す')}</button>
        <span id="cw-saved"></span>
       </div>
     </section>
     <section class="cw-library">
       <div class="cw-heading"><h2 id="cw-title"></h2><span id="cw-caption"></span></div>
       <div class="cw-roles">${roleTag('surf')}${roleTag('sky')}</div>
       <div id="cw-cards"></div>
       <div id="cw-note" role="status" aria-live="polite"></div>
       <div class="cw-actions">
        <button id="cw-trial">${T('试配 12 回合','12-turn trial','12ターン試遊')} →</button>
        ${opts.play?`<button class="cw-primary" id="cw-play">${T('带入单机','Solo match','ソロ海戦')} 6v6</button>`:`<button class="cw-primary" id="cw-finish">${T('完成','Done','完了')}</button>`}
       </div>
     </section>
    </div>
    <details class="cw-tips"><summary>${T('Y / U 切换加成 · Tab 查看本局配装','Y / U toggle bonuses · Tab shows the deck','Y / U で切替 · Tab で編成一覧')}</summary>
    <footer class="cw-how">
     <p><b>Y　${tr(role.surf)}</b>　${T('直接命中敌舰时，自动花一发追加伤害。','A direct hit on an enemy ship spends one charge for bonus damage.','敵艦への直撃で1発を消費してダメージを追加。')}</p>
     <p><b>U　${tr(role.sky)}</b>　${T('空中直击按基础分减伤。对舰连携只抵消追加分。','Air hits use the base score. Surface combos can only lose bonus points.','空中の直撃は基本点から軽減。艦の連携は追加分のみ軽減。')}</p>
     <p>${T('按键或点战斗面板可切换自动和保留。两类独立冷却。槽位和数值只用于游戏。','Press a key or tap a HUD button to hold or resume. Each side has its own cooldown. All values are fictional.','キーかHUDで自動・保留を切替。冷却は系統別。数値はすべてゲーム用。')}</p>
    </footer></details></main>`;
  bindHeader();
  if(!opts.fixed){
    get<HTMLSelectElement>('ship').onchange=()=>manual(get<HTMLSelectElement>('ship').value);
    click('prev',()=>navigate(-1));click('next',()=>navigate(1));
  }
  click('play',()=>close(true));click('finish',()=>close());
  click('trial',()=>{trial=new Trial(new Volley(l,data.current.slice()));drawTrial();el.scrollTop=0;});
  click('pin',()=>{data.pin=data.current.slice();book.save(l,data);refresh(T('已备份本舰配装。','Fit pinned for this ship.','この艦の編成を保存しました。'));});
  click('take',()=>{if(data.pin)save(data.pin);});
  click('undo',()=>{if(prior)save(prior);});
  initTurntable();refresh();
 }
 let study:ReturnType<typeof display>|undefined,studyId='';
 const paint=(fast=false)=>{
  const c=get<HTMLCanvasElement>('canvas');if(!c||!study)return;
  c.width=fast?648:1260;c.height=fast?196:372;
  study.draw(c,{...guide,fast,zoom:.96});
 };
 function initTurntable(){
  const c=get<HTMLCanvasElement>('canvas');let drag:{x:number;y:number;az:number;elev:number;id:number}|undefined;
  c.onpointerdown=e=>{
   if(drag||e.button!==0)return;
   c.setPointerCapture(e.pointerId);
   drag={x:e.clientX,y:e.clientY,...guide,id:e.pointerId};
  };
  c.onpointermove=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   guide.az=drag.az+(e.clientX-drag.x)*.009;
   guide.elev=Math.max(-1.42,Math.min(1.42,drag.elev+(e.clientY-drag.y)*.014));
   cancelAnimationFrame(frameId);frameId=requestAnimationFrame(()=>paint(true));
  };
  c.onlostpointercapture=()=>{drag=undefined;cancelAnimationFrame(frameId);paint();};
  click('reset',()=>{guide={az:Math.PI-.48,elev:.24};paint();});
 }
 function refresh(msg=''){
  const q=summarize(l,data.current),sel=selection(l,data.current);
  const g=l.grade[idx],s=equipped(l,data.current);
  const hero=peek??s[idx].item;
  get('options').innerHTML=PAGES.map(k=>`<button aria-pressed="${k===sel}" data-preset="${k}">${k==='job'?'★ '+tr(l.job.label):tr(names[k])}</button>`).join('');
  hot('[data-preset]',b=>{const key=b.dataset.preset as Page,ids=preset(l,key);if(key==='job')idx=featured(ids);save(ids);});
  get('piece').innerHTML=`<div><small>${hero.id}　/　${hero.grade} ${tr(size[hero.grade])}　·　${roleTag(hero.side)}</small>
   <strong>${tr(hero.title)}${peek?` <small>${T('仅预览','Preview only','プレビュー')}</small>`:''}</strong></div>
   <div class="cw-score ${hero.side}"><small>${amount(hero)}</small><b>${stat(hero)}</b></div>`;
  if(studyId!==hero.id||!study){study=display(hero);studyId=hero.id;}
  get('canvas').setAttribute('aria-label',tr(hero.title)+' 3D');
  get('stage').dataset.side=hero.side;
  cancelAnimationFrame(frameId);frameId=requestAnimationFrame(()=>paint());
  get('split').innerHTML=`<span>${fitLabel(l,data.current)}</span>　${roleTag('surf')} ${q.surf}　${roleTag('sky')} ${q.sky}`;
  get('rule').innerHTML=`<i style="width:${100*q.surf/(q.surf+q.sky)}%"></i>`;
  const bn=get('banks');
  bn.style.setProperty('--slots',String(l.grade.length));
  bn.innerHTML=s.map(({item,count,i})=>`<button data-slot="${i}" data-deck-id="${item.id}" title="${item.id} · ${stat(item)}" class="${item.side}" aria-pressed="${i===idx}">
    <span><small>${rank(i+1)}</small> <b>${l.grade[i]}</b></span>
    <strong>${tr(item.title)}</strong>
    <small>${tr(role[item.side])} ×${count}</small>
   </button>`).join('');
  hot('[data-slot]',b=>choose(Number(b.dataset.slot)));
  get('title').textContent=T('槽 ','Slot ','スロット ')+rank(idx+1)+' · '+g+' '+tr(size[g]);
  get('caption').textContent=T('★ 本舰专属','★ Ship exclusive','★ この艦専用');
  const cards=l.cards;
  get('cards').innerHTML=[8,9,0,4,1,5,2,6,3,7].map(k=>{
   const c=cards[k],n=quantity(g,c),ok=fits(g,c),chosen=c.id===s[idx].item.id;
   const detail=ok?`×${n}　·　${stat(c)}　·　◷ ${c.rest}`:T('需 '+c.grade+' 槽或更大','Needs '+c.grade+' or larger',c.grade+' 以上が必要');
   return `<button class="cw-card ${c.side} ${ok?'':'locked'}" data-card="${c.id}" title="${c.id} · ${detail}" aria-pressed="${chosen}" aria-label="${tr(c.title)} ${c.grade} ${detail}">
     <span><b>${c.crest!==undefined?'★ ':''}${tr(c.title)}</b> <small>${c.grade}</small></span>
     <img alt="" ${readyThumb(c)?`src="${readyThumb(c)}"`:''}>
     <small>${ok?`×${n} · ${stat(c)} · ◷ ${c.rest}`:detail}</small>
    </button>`;
  }).join('');
  prepare(cards,()=>el.isConnected&&!trial,(c,url)=>{
   const img=el.querySelector<HTMLImageElement>('[data-card="'+c.id+'"] img');
   if(img)img.src=url;
  });
  hot('[data-card]',b=>{
   const c=cards.find(x=>x.id===b.dataset.card)!;
   if(!fits(g,c)){
    peek=c;refresh(T(g+' 槽放不下 '+c.grade+' 型。小槽不能合并，当前配装没变。',c.grade+' does not fit '+g+'. Slots cannot combine. Preview only.',g+' に '+c.grade+' は入りません。合算不可。プレビューのみ。'));return;
   }
   const arr=data.current.slice();arr[idx]=c.id;save(arr);
  });
  get<HTMLButtonElement>('undo').disabled=!prior;
  get<HTMLButtonElement>('take').disabled=!data.pin;
  get('saved').textContent=book.offline(l)?T('本次有效','Session only','今回のみ'):T('自动保存','Autosave','自動保存');
  const warn=peek||!q.sky||!q.surf;
  get('note').classList.toggle('cw-amber',!!warn);
  get('note').textContent=msg||(!q.sky?T('全反舰：没有连携防空减伤。','No combo shield on this all-surface fit.','全対艦：防空の軽減効果はありません。'):!q.surf?T('全防空：没有连携反舰加成。','No surface bonus on this all-air fit.','全防空：対艦ボーナスはありません。'):T('◷ 为冷却。S 小槽不能合并，M、L 槽可选小型弹。','◷ Cooldown. Small slots cannot combine. Larger slots accept smaller cards.','◷ 冷却。小スロットは合算不可。大きい枠には小型も入ります。'));
 }
 function backToDeck(){trial=undefined;draw();el.scrollTop=0;}
 function step(s:Side|'skip'){
  const z=trial;if(!z||!z.act(s))return;
  trialUpdate();
  if(s!=='skip'){
   const f=z.hand.flashes[s];if(f)cardFx(get('effect'),f);
  }
 }
 function drawTrial(){
  if(!trial)return;
  el.lang=getLang();el.setAttribute('aria-label',deckName());
  el.innerHTML=`<main class="cw-frame">
   ${header()}
   <section class="cw-game">
    <div class="cw-heading"><h2>${html(plate(ship))}</h2><span id="cw-round"></span></div>
    <div class="cw-facts">${summary(l,data.current)}</div>
    <div class="cw-tape" id="cw-tape"></div>
    <div id="cw-result" aria-live="polite"></div>
    <div id="cw-effect"></div>
    <div id="cw-turn"></div>
    <div class="cw-actions">
     <button id="cw-out">← ${T('改配装','Edit fit','編成に戻る')}</button>
     <button id="cw-skip">${T('跳过','Pass','見送り')} · N</button>
     <button class="cw-primary" id="cw-again">${T('再来一轮','Restart','再挑戦')}</button>
    </div>
    <p class="cw-lesson">${T('每回合二选一：反舰加伤，或防空减伤。选数值更高的一边能多拿分，注意保留足够弹量。试配共 12 回合，不消耗实战库存。','Pick one each turn: add surface damage or block incoming damage. Play for points over 12 turns. The trial never uses your battle inventory.','各ターンに対艦加算か防空軽減のどちらかを選び、12ターンで得点を競います。本戦の在庫は減りません。')}</p>
   </section></main>`;
  bindHeader();
  click('out',backToDeck);click('skip',()=>step('skip'));click('again',()=>{trial=new Trial(new Volley(l,data.current.slice()));drawTrial();});
  trialUpdate();
 }
 function trialUpdate(){
  if(!trial)return;
  const z=trial,h=z.hand;
  get('round').textContent=z.done?T('试配结束','Trial complete','試遊終了'):rank(z.turn+1)+' / '+totalTurns;
  get('tape').innerHTML=Array.from({length:totalTurns},(_,i)=>`<i class="${z.history[i]?.side??(i===z.turn?'now':'')}">${z.history[i]?.gain??'·'}</i>`).join('');
  get('result').innerHTML=`<strong>${z.bonus+z.shield}<small> ${T('分','points','点')}</small></strong><span>${roleTag('surf')} +${z.bonus}　${roleTag('sky')} −${z.shield}</span>`;
  get('turn').innerHTML=z.done?`<p>${T('本次使用','Charges used','消費数')} ${z.spent}　·　${T('剩余','Remaining','残り')} ${h.remaining.surf+h.remaining.sky}</p>`:SIDES.map((s,i)=>{
   const next=h.next(s)?.item,ready=z.ready(s);
   const hint=!next?T('已耗尽','Empty','残りなし'):!ready?T('冷却中','Cooling','冷却中'):tr(next.title)+' '+stat(next);
   return `<button class="cw-choose ${s}" data-side="${s}" ${ready?'':'disabled'}>
    <span>${i?'U':'Y'} · ${tr(role[s])} ×${h.remaining[s]}</span>
    ${next?`<img alt="" src="${thumb(next)}">`:'<div></div>'}
    <small>${hint}</small><b>${i?T('承受 ','Incoming ','受ける '):T('打出 ','Outgoing ','与える ')}${z.pair[i]}</b>
    <strong>${ready?'+'+Math.round(next!.power*z.pair[i]/100):'–'}</strong></button>`;
  }).join('');
  get('skip').hidden=z.done;
  hot('[data-side]',b=>step(b.dataset.side as Side));
 }
 draw();
}

