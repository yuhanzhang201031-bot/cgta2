/** Tideline: independent, local one-player mission. Never creates a room,
 * signs in, changes an existing loadout, or emits a network packet. */
import './mode.css';
import { BRAND_CAPS } from '../brand';
import {getLang,type Lang,LANGS} from '../i18n';
import {EXPLORERS,ROUTES,explorerById,type Words} from './fleet';
import {exploreStudy} from './craft';
import {Expedition,clamp,type EventKind} from './mission';
import {DeepSea,viewOfBoat} from './scene';
import {studio,sprite} from './water';
const {min,max,round,PI}=Math;
const label=(lang:Lang,p:Words)=>p[lang==='zh-CN'?0:lang==='ja'?2:1];
export const diveName=()=>label(getLang(),['潜航救援','Dive Rescue','潜航救助']);
const time=(s:number)=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s)%60).padStart(2,'0');
const stars=(n:number)=>'★'.repeat(n)+'☆'.repeat(3-n);
const padded=(n:number)=>String(n).padStart(2,'0');
type RecordBook={stars:number,score:number,seconds:number};
function bestOf(k:string):RecordBook|undefined{
 try{
   const d=JSON.parse(localStorage.getItem(k)||'null');
   if(!d||![d.stars,d.score,d.seconds].every(n=>Number.isFinite(n)&&n>0)||d.stars>3||!Number.isInteger(d.stars))return;
   return {stars:d.stars,score:d.score,seconds:d.seconds};
 }catch{return;}
}
function record(k:string,m:Expedition){
 const prev=bestOf(k);
 const rec={stars:max(m.stars,prev?.stars||0),score:max(m.score,prev?.score||0),seconds:min(m.t,prev?.seconds??Infinity)};
 try{localStorage.setItem(k,JSON.stringify(rec));return true;}catch{return false;}
}
const frames=(c:HTMLCanvasElement,w:number,h:number,d:number)=>{
 if(c.width!==round(w*d)||c.height!==round(h*d)){c.width=round(w*d);c.height=round(h*d);}
 const p=c.getContext('2d')!;p.setTransform(d,0,0,d,0,0);return p;
};
let active=false;
export const diveActive=()=>active;
type DiveOptions={id?:string,close?:()=>void};
export function openDive(opts:DiveOptions={}){
 if(active)return;
 active=true;
 const focused=document.activeElement as HTMLElement|null;
 const root=document.getElementById('dockyard')??document.getElementById('app');
 const wasInert=root?.hasAttribute('inert');
 root?.setAttribute('inert','');document.body.classList.add('sea-on');document.documentElement.classList.add('sea-on');
 const el=document.createElement('section');
 el.id='expedition';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
 document.body.appendChild(el);
 const get=<T extends HTMLElement=HTMLElement>(id:string)=>el.querySelector<T>('#dv-'+id)!;
 const btn=(id:string)=>get<HTMLButtonElement>(id);
 const on=(id:string,f:()=>void)=>{btn(id).onclick=f;};
 const board=(id:string)=>get<HTMLCanvasElement>(id);
 let sub=explorerById(opts.id??'')??EXPLORERS[0],route=ROUTES[0];
 let lang=getLang();
 const local=(x:Words)=>label(lang,x),copy=(zh:string,en:string,ja:string)=>local([zh,en,ja]);
 const title=()=>copy('潜航救援','Dive Rescue','潜航救助');
 const archive=()=>['steelhorizon.dive.v1',sub.id,route.id].join('/');
 let tickId=0,clean=new AbortController(),observer:ResizeObserver|undefined;
 const reset=()=>{
  clean.abort();clean=new AbortController();observer?.disconnect();observer=undefined;
  cancelAnimationFrame(tickId);el.replaceChildren();el.scrollTop=0;
  el.setAttribute('aria-label',title());el.lang=lang;
 };
 const close=()=>{
  reset();active=false;el.remove();
  document.body.classList.remove('sea-on');document.documentElement.classList.remove('sea-on');
  if(!wasInert)root?.removeAttribute('inert');focused?.focus({preventScroll:true});opts.close?.();
 };
 function choose(){
  reset();el.className='dv-home';
  el.innerHTML=`
  <div class="dv-outer">
   <header class="dv-head">
    <button id="dv-back" aria-label="${copy('返回','Back','戻る')}">‹ <span>${copy('返回','Back','戻る')}</span></button>
    <div class="dv-heading"><small>${BRAND_CAPS} <i>/</i> TIDELINE</small><h1>${title()}</h1></div>
    <select id="dv-locale" aria-label="${copy('语言','Language','言語')}">${LANGS.map(l=>' <option value="'+l.id+'"'+(l.id===lang?' selected':'')+'>'+l.label+'</option>').join('')}</select>
   </header>
   <main class="dv-layout">
    <section class="dv-gallery">
     <div id="dv-hero">
       <canvas id="dv-scene"></canvas>
       <div class="dv-tag"><b id="dv-code"></b><span>${copy('单人科考','Solo expedition','ソロ調査')}</span></div>
       <div class="dv-pose"><span>${copy('拖动旋转','Drag to rotate','ドラッグで回転')}</span><button id="dv-reset" aria-label="${copy('复位视角','Reset view','視点リセット')}">↺</button></div>
     </div>
     <div class="dv-boats" role="group" aria-label="${copy('选择潜艇','Choose a sub','潜水艇を選択')}">
       ${EXPLORERS.map((b,i)=>`<button id="dv-ship-${i}"><canvas id="dv-mini-${i}" width="280" height="134" aria-hidden="true"></canvas>
       <b>${local(b.names)}</b><span>${local(b.role)}</span></button>`).join('')}
     </div>
    </section>
    <section class="dv-config">
     <section class="dv-profile">
       <h2><b id="dv-name"></b><span id="dv-kind"></span></h2>
       <p id="dv-desc"></p>
       <div class="dv-stats">${[copy('航速','Speed','速さ'),copy('续航','Range','持続'),copy('回收范围','Pickup','回収範囲')].map((n,i)=>`<div>${n}<i><span id="dv-bar-${i}"></span></i></div>`).join('')}</div>
     </section>
     <section class="dv-routes">
       <h3>${copy('选择航线','Choose your route','海域選択')}</h3>
       <div class="dv-route-list">
         ${ROUTES.map((r,i)=>`<button id="dv-route-${i}"><i>${padded(i+1)}</i><b>${local(r.title)}</b><span>${r.pods.length} ${copy('舱','pods','基')}</span></button>`).join('')}
       </div>
       <p id="dv-bio"></p><div id="dv-best"></div>
     </section>
     <footer class="dv-depart">
      <button id="dv-start" class="dv-primary">${copy('开始潜航','Start dive','潜航開始')} <span>→</span></button>
      <p>${copy('点海图或用方向键移动。按 G 引导，到舱边按空格回收。','Tap the map or steer with arrows. G guides. Space collects a pod.','タップか矢印で移動。G で誘導、近くでスペースを押し回収。')}</p>
     </footer>
    </section>
   </main>
   <p class="dv-note">${copy('三艘潜艇、航线和数值均为虚构。成绩只保存在本机。','All subs, routes and values are fictional. Scores stay on this device.','潜水艇・海域・数値は架空のものです。記録はこの端末だけに保存されます。')}</p>
  </div>`;
  on('back',close);
  get<HTMLSelectElement>('locale').onchange=e=>{lang=(e.target as HTMLSelectElement).value as Lang;choose();};
  const scene=board('scene'),hero=get('hero');
  let az=PI-.59,elev=.24;
  const bg=sprite(620,370),plane=sprite(800,464);
  function model(fast=false){
    const W=hero.clientWidth,H=hero.clientHeight;if(!W||!H)return;
    const d=min(2,devicePixelRatio||1,1500/W,950/H);
    const c=frames(scene,W,H,d);c.drawImage(bg,0,0,W,H);
    const w=min(W*.91,H*1.73),h=w*.589,scale=fast?.62:d;
    plane.width=round(w*scale);plane.height=round(h*scale);
    exploreStudy(sub).draw(plane,{az,elev,fast});
    c.save();c.shadowColor='#011724a6';c.shadowBlur=16*d;c.shadowOffsetY=14*d;
    c.drawImage(plane,(W-w)*.5,(H-h)*.5,w,h);c.restore();
  }
  function standard(){az=PI-.59;elev=.24;model();}
  function refresh(){
    el.style.setProperty('--hull',sub.color);
    get('code').textContent=sub.code;get('name').textContent=local(sub.names);
    get('kind').textContent=local(sub.role);get('desc').textContent=local(sub.caption);
    [sub.speed/85,sub.charge/136,sub.radius/37].forEach((v,i)=>{get('bar-'+i).style.width=round(v*100)+'%';});
    EXPLORERS.forEach((b,i)=>btn('ship-'+i).setAttribute('aria-pressed',String(b===sub)));
    ROUTES.forEach((r,i)=>btn('route-'+i).setAttribute('aria-pressed',String(route===r)));
    get('bio').textContent=local(route.bio);
    const rec=bestOf(archive());
    get('best').textContent=rec?
      copy('本艇最佳 ','Best • ','最高 ')+stars(rec.stars)+'   '+time(rec.seconds)+'    '+rec.score+' pt':
      copy('三星目标：','Three stars: ','星 3 つ：')+time(route.budget)+copy(' 内完成，收集 ',' · Collect ',' 以内に ')+Math.ceil(route.rings.length*.6)+'/'+route.rings.length+copy(' 个电环，不断电。',' cells. No outages.',' 個の電池、電切れなし。');
    studio(bg.getContext('2d')!,bg.width,bg.height,route.tone,2.3);
    model();
  }
  EXPLORERS.forEach((b,i)=>{
    const v=board('mini-'+i),p=v.getContext('2d')!,u=viewOfBoat(b);
    p.drawImage(u,16,1,247,134);
    on('ship-'+i,()=>{sub=b;az=PI-.59;elev=.24;refresh();});
  });
  ROUTES.forEach((r,i)=>on('route-'+i,()=>{route=r;refresh();}));
  on('reset',standard);on('start',play);
  let activeId=-1,px=0,py=0;
  scene.onpointerdown=e=>{scene.setPointerCapture(e.pointerId);activeId=e.pointerId;px=e.clientX;py=e.clientY;};
  scene.onpointermove=e=>{
   if(e.pointerId!==activeId)return;
   az+=(e.clientX-px)*.011;elev=clamp(elev+(e.clientY-py)*.009,-1.47,1.55);
   px=e.clientX;py=e.clientY;cancelAnimationFrame(tickId);tickId=requestAnimationFrame(()=>model(true));
  };
  scene.onlostpointercapture=()=>{activeId=-1;cancelAnimationFrame(tickId);model();};
  window.addEventListener('keydown',e=>{e.stopImmediatePropagation();if(e.code==='Escape'){e.preventDefault();close();}},{capture:true,signal:clean.signal});
  observer=new ResizeObserver(()=>model());observer.observe(hero);refresh();
  btn('start').focus({preventScroll:true});
 }
 function play(){
  reset();el.className='dv-run';
  const m=new Expedition(sub,route);
  let world:DeepSea;
  try{world=new DeepSea(m);}catch(e){
   console.warn('Cannot initialize dive',e);
   choose();get('best').textContent=copy('模型加载失败，请刷新后重试。','Could not load this vessel. Please reload.','モデルを読み込めません。再読み込みしてください。');
   return;
  }
  el.innerHTML=`
   <section id="dv-bridge">
    <header class="dv-hud">
     <div class="dv-place"><small>${sub.code} / ${local(sub.names)}</small><b>${local(route.title)}</b></div>
     <div class="dv-battery"><small>${copy('电量','Power','電池')} <b id="dv-energy">100%</b></small><i><span id="dv-level"></span></i></div>
     <div><small>${copy('深度','Depth','深度')}</small><b id="dv-depth"></b></div>
     <div><small>${copy('回收','Pods','回収')}</small><b id="dv-count"></b></div>
     <div class="dv-cells"><small>${copy('电环','Cells','電池環')}</small><b id="dv-cells"></b></div>
     <div class="dv-clock"><small>${copy('用时','Time','時間')}</small><b id="dv-time"></b></div>
     <button id="dv-pause" aria-label="${copy('暂停','Pause','一時停止')}"><span>Ⅱ</span><span>${copy('暂停','Pause','一時停止')}</span></button>
    </header>
    <main id="dv-playfield">
      <canvas id="dv-game" aria-label="${copy('海面和水下，点任意位置前往','Tap the sea to navigate','海面と海中。タップで移動')}"></canvas>
      <div id="dv-bubble" role="status" aria-live="polite"></div>
      <div id="dv-jog" role="group" aria-label="${copy('拖动操纵杆','Drag to steer','ドラッグして移動')}"><i></i><em></em><span id="dv-knob"></span></div>
      <div id="dv-overview"><canvas id="dv-map" aria-label="${copy('航线图，点一下前往','Route chart • tap to travel','海図・タップで移動')}"></canvas></div>
    </main>
    <footer class="dv-panel">
     <section class="dv-goal"><b id="dv-task" aria-live="polite"></b><span id="dv-help"></span></section>
     <div class="dv-actions">
       <button id="dv-chart" aria-pressed="true"><kbd>M</kbd>${copy('海图','Chart','海図')}</button>
       <button id="dv-water"><kbd>R</kbd><span>${copy('上浮','Surface','浮上')}</span></button>
       <button id="dv-watch"><kbd>P</kbd><span>${copy('潜望镜','Periscope','潜望鏡')}</span></button>
       <button id="dv-main" class="dv-primary"><kbd></kbd><span></span></button>
     </div>
    </footer>
   </section>
   <div id="dv-cover" hidden></div>`;
  const scene=board('game'),map=board('map'),overview=get('overview'),hud=get('bridge');
  const cover=get('cover'),notice=get('bubble'),joystick=get('jog'),knob=get('knob');
  const keys=new Set<string>();let sx=0,sy=0,jid=-1;
  let last=performance.now(),pause=false,over=false;
  const status:Record<EventKind,string>={
   lift:copy('正在固定舱体…','Securing pod…','回収中…'),
   ring:copy('拾取电环 · 电量 +22','Cell collected · +22 charge','電池環を回収 · 電量 +22'),
   low:copy('电量不足，请上浮或寻找电环','Low power. Surface or find a cell.','電池残量低下。浮上か電池環を。'),
   floor:copy('已到海床，往上开一点','Seabed. Steer up.','海底です。少し上に移動。'),
   home:copy('已全部回收，返回母船','All pods aboard. Return to the ship.','全回収。母船へ戻りましょう。'),
   done:copy('救援完成','Rescue complete','救助完了'),
   empty:copy('电量耗尽，自动上浮','Empty battery. Rising automatically.','電切れのため自動浮上。'),
   clear:copy('回收成功，前往下一舱','Pod safe. Move to the next one.','回収成功。次のポッドへ。'),
   scope:copy('潜望镜 · 左右移动，按 P 返回','Periscope · steer sideways. P to return.','潜望鏡 · 左右移動。P で戻る。'),
   far:copy('靠近黄色标记再回收','Move closer to the gold marker.','黄色の印に近づいてください。'),
   power:copy('在海面充电','Recharging at the surface','海面で充電中')
  };
  const info={
    reset:copy('重新开始','Restart','再出発'),quit:copy('返回选艇','Choose a sub','潜水艇選択'),
    resume:copy('继续潜航','Resume','再開'),done:copy('救援完成','Rescue complete','救助完了'),next:copy('下一条航线','Next route','次の海域'),
    charge:copy('上浮充电中','Recharging','充電中'),pick:copy('回收救生舱','Collect pod','回収'),guide:copy('航点引导','Guide me','誘導'),
    stop:copy('取消引导','Stop guide','誘導解除'),return:copy('返回母船','Go home','母船へ'),
    esc:copy('收起潜望镜','Close scope','潜望鏡を閉じる'),observe:copy('潜望镜','Periscope','潜望鏡'),
    raise:copy('上浮','Surface','浮上'),hold:copy('停止上浮','Stop rising','浮上中止'),
    piloting:copy('点击水面或水下移动，也可用 WASD。','Tap the water or use WASD to steer.','タップまたは WASD で移動。'),
    guideOn:copy('引导中，到达后点回收。','Guiding. Collect when close.','誘導中。近づいたら回収。'),
    pickNow:copy('靠近了！按空格或点回收。','Ready. Press Space or tap Collect.','スペースか回収ボタンで回収。'),
    goal:copy('前往救生舱 ','Reach pod ','ポッドへ '),units:copy(' u',' u',' u'),
    map:copy('点海图可直接选择目的地。','Tap the chart to set a waypoint.','海図をタップして目的地を設定。'),
    wait:copy('正在上浮…','Rising…','浮上中…'),
    flat:copy('自动充电','Charging','充電中'),working:copy('回收中…','Securing…','回収中…'),
    home:copy('回到母船旁的水面。','Surface beside the ship.','母船の横で浮上。'),
    back:copy('退出观察','Exit scope','視点を戻す'),
    observeTip:copy('左右移动可查看母船，点潜望镜返回。','Move sideways to view the ship. Press P to close.','左右で移動、P で戻る。')
  };
  const main=btn('main'),hot=main.querySelector('kbd')!,mainTxt=main.querySelector('span')!;
  const watch=btn('watch'),surface=btn('water');
  const sTxt=surface.querySelector('span')!,wTxt=watch.querySelector('span')!;
  const ui={
    depth:get('depth'),time:get('time'),count:get('count'),cells:get('cells'),
    energy:get('energy'),level:get('level'),help:get('help'),task:get('task')
  };
  const update=(e:HTMLElement,x:string)=>{if(e.textContent!==x)e.textContent=x;};
  let lastGui=0;
  function draw(){
    const W=scene.clientWidth,H=scene.clientHeight;if(!W||!H)return;
    const d=min(2,devicePixelRatio||1,max(.65,Math.sqrt(2100000/(W*H))));
    const p=frames(scene,W,H,d);
    world.paint(p,W,H);
    if(!overview.hidden){
      const w=map.clientWidth,h=map.clientHeight;
      if(w>0&&h>0)world.chart(frames(map,w,h,min(2,devicePixelRatio||1)),w,h);
    }
    const now=performance.now();
    if(lastGui&&now-lastGui<67&&!m.done)return;lastGui=now;
    const locked=m.phase==='lift'||m.phase==='flat';
    const guiding=m.phase==='guide',observing=m.phase==='observe',surfacing=m.phase==='surface';
    update(ui.time,time(m.t));update(ui.count,m.next+'/'+route.pods.length);update(ui.depth,round(m.y)+info.units);
    update(ui.cells,m.rings.size+'/'+route.rings.length);update(ui.energy,round(m.battery)+'%');
    ui.level.style.width=round(m.battery)+'%';ui.level.style.background=m.battery<24?'#ff9661':'#6fe5cf';
    const suffix=round(Math.hypot(m.goal.x-m.x,m.goal.y-m.y))+info.units;
    update(ui.task,(m.final?info.return:info.goal+padded(m.next+1))+' · '+suffix);
    update(ui.help,observing?(m.scope?info.observeTip:info.wait):surfacing?info.wait:
      locked?status[m.phase==='lift'?'lift':'empty']:m.ready?info.pickNow:m.final?info.home:
      guiding?info.guideOn:m.y<3.1&&m.battery<99?info.charge:m.phase==='point'?info.map:info.piloting);
    const cta=locked?(m.phase==='lift'?info.working:info.flat):observing?info.back:m.ready?info.pick:guiding?info.stop:m.final?info.return:info.guide;
    update(hot,locked?'':observing?'P':m.ready?'Space':'G');update(mainTxt,cta);
    main.disabled=locked;surface.disabled=locked;watch.disabled=locked;
    watch.setAttribute('aria-pressed',String(observing));surface.setAttribute('aria-pressed',String(surfacing));
    update(sTxt,surfacing?info.hold:info.raise);update(wTxt,observing?info.esc:info.observe);
    const u=m.cue;
    const msg=u&&m.t-u.t<(u.kind==='lift'?1.02:2.15)?status[u.kind]:'';
    update(notice,msg);notice.hidden=!msg;
    main.dataset.step=locked?'hold':m.ready?'pick':guiding?'stop':'go';
  }
  function loop(now:number){
    if(pause||over||clean.signal.aborted)return;
    const dt=clamp((now-last)/1000,0,.08);last=now;
    const input=(a:string,b:string)=>Number(keys.has(a)||keys.has(b));
    m.step(dt,clamp(sx+input('KeyD','ArrowRight')-input('KeyA','ArrowLeft'),-1,1),clamp(sy+input('KeyS','ArrowDown')-input('KeyW','ArrowUp'),-1,1));
    draw();if(m.done){finish(true);return;}
    tickId=requestAnimationFrame(loop);
  }
  const free=()=>{jid=-1;sx=sy=0;knob.style.transform='';};
  const release=()=>{free();keys.clear();};
  function resume(){
    if(over||!pause)return;
    pause=false;hud.removeAttribute('inert');cover.hidden=true;cover.replaceChildren();
    last=performance.now();tickId=requestAnimationFrame(loop);btn('pause').focus({preventScroll:true});
  }
  function finish(done=false){
    if(pause||over)return;
    over=done;pause=true;cancelAnimationFrame(tickId);release();
    hud.setAttribute('inert','');cover.hidden=false;
    const saved=done?record(archive(),m):false;
    const score=`<strong>${stars(m.stars)}</strong>
     <div class="dv-result"><div><small>${copy('得分','Score','得点')}</small><b>${m.score}</b></div>
      <div><small>${copy('用时','Time','時間')}</small><b>${time(m.t)}</b></div>
      <div><small>${copy('电环','Cells','電池環')}</small><b>${m.rings.size}/${route.rings.length}</b></div></div>
     <p>${copy('已回收全部 ','Recovered all ','回収完了：')+m.next+copy(' 个救生舱。',' pods.',' 基。')}
      ${saved?copy('已记入本艇成绩。','Saved on device.','端末に保存しました。'):copy('浏览器未允许保存。','Storage unavailable.','保存できませんでした。')}</p>
     ${m.stars<3?'<p>'+time(route.budget)+copy(' 内完成、收集 ',' · Collect ',' 以内に ')+Math.ceil(route.rings.length*.6)+copy(' 个电环且不断电可得三星。',' cells with no outages for three stars.',' 個の電池環、電切れなしで星 3 つ。')+'</p>':''}`;
    const guide=`<div class="dv-directions">
     <p>${copy('点水里或海图就能前往。也可用方向键、WASD 或拖动左下角摇杆。','Tap the water or the chart to travel. Arrows, WASD and the joystick also steer.','海中や海図をタップ。方向キー、WASD、左下のスティックでも移動。')}</p>
     <p>${copy('G 跟随黄色标记，靠近后按空格回收。全部回收后，到母船旁上浮。','G follows the gold marker. Space collects a nearby pod. Finish at the surface by the ship.','G で黄色の印へ。近くでスペースを押し回収。全回収後は母船の隣で浮上。')}</p>
     <p>${copy('P 看潜望镜，R 上浮补电。青色电环能补电并加分。没电会自动上浮，进度保留。','P opens the periscope. R surfaces. Turquoise cells refill energy and earn points. An empty battery triggers an ascent, not a reset.','P は潜望鏡、R は浮上充電。緑の電池環で補給と加点。電切れでも自動浮上して続行できます。')}</p>
    </div>`;
    cover.innerHTML=`<section class="dv-modal" role="dialog" aria-modal="true" aria-label="${done?info.done:copy('已暂停','Paused','一時停止')}">
      <small>${local(route.title)} / ${local(sub.names)}</small>
      <h2>${done?info.done:copy('已暂停','Paused','一時停止')}</h2>
      ${done?score:guide}
      <button id="dv-continue" class="dv-primary">${done?(route===ROUTES[ROUTES.length-1]?info.quit:info.next):info.resume} →</button>
      <div class="dv-buttons"><button id="dv-restart">${info.reset}</button><button id="dv-lobby">${info.quit}</button></div>
    </section>`;
    on('continue',()=>{if(done){const n=ROUTES.indexOf(route)+1;if(n<ROUTES.length){route=ROUTES[n];play();}else choose();}else resume();});
    on('restart',play);on('lobby',choose);btn('continue').focus({preventScroll:true});
  }
  function action(){
    m.command(m.phase==='observe'?'observe':m.ready?'pick':'guide');
  }
  function hide(){
   overview.hidden=!overview.hidden;btn('chart').setAttribute('aria-pressed',String(!overview.hidden));
  }
  on('main',action);on('water',()=>m.command('surface'));on('watch',()=>m.command('observe'));
  on('pause',()=>finish());on('chart',hide);
  const move=(e:PointerEvent)=>{
    if(e.pointerId!==jid)return;
    const b=joystick.getBoundingClientRect();const x=e.clientX-b.left-b.width*.5,y=e.clientY-b.top-b.height*.5;
    const u=max(Math.hypot(x,y),b.width*.32);sx=x/u;sy=y/u;
    knob.style.transform='translate('+round(sx*b.width*.305)+'px,'+round(sy*b.height*.305)+'px)';
  };
  joystick.onpointerdown=e=>{if(jid!==-1||pause)return;joystick.setPointerCapture(e.pointerId);jid=e.pointerId;move(e);};
  joystick.onpointermove=move;joystick.onlostpointercapture=free;
  scene.onpointerdown=e=>{
    if(pause||e.button!==0)return;
    const b=scene.getBoundingClientRect();
    if(m.scope){m.command('observe');return;}
    const q=world.world(e.clientX-b.left,e.clientY-b.top);
    if(m.ready&&Math.hypot(q.x-m.goal.x,q.y-m.goal.y)<max(18,25/world.s)){m.command('pick');return;}
    m.plot(q.x,q.y);
  };
  map.onpointerdown=e=>{
    if(pause||e.button!==0)return;
    const b=map.getBoundingClientRect();
    m.plot((e.clientX-b.left-12)/(b.width-24)*route.length,(e.clientY-b.top-10)/(b.height-17)*route.water);
  };
  const opt={capture:true,signal:clean.signal};
  window.addEventListener('keydown',e=>{
   if(e.altKey||e.metaKey||e.ctrlKey)return;
   e.stopImmediatePropagation();
   const k=e.code;
   if(k==='Escape'){e.preventDefault();if(!e.repeat){if(over)choose();else if(pause)resume();else finish();}return;}
   if(pause||k==='Tab'||k==='Enter')return;
   if(!['ArrowUp','ArrowLeft','ArrowRight','ArrowDown','KeyW','KeyA','KeyS','KeyD','KeyG','KeyP','KeyR','KeyM','Space'].includes(k))return;
   e.preventDefault();if(e.repeat)return;keys.add(k);
   if(k==='KeyG')m.command('guide');
   if(k==='KeyP')m.command('observe');
   if(k==='KeyR')m.command('surface');
   if(k==='KeyM')hide();
   if(k==='Space')m.command('pick');
  },opt);
  window.addEventListener('keyup',e=>{keys.delete(e.code);e.stopImmediatePropagation();},opt);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)finish();},opt);
  window.addEventListener('blur',()=>{if(!document.hasFocus())finish();},opt);
  observer=new ResizeObserver(()=>draw());observer.observe(scene);
  draw();last=performance.now();tickId=requestAnimationFrame(loop);
 }
 choose();
}

