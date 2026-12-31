import {plate} from './deck/identity';
import { BRAND_CAPS, GAME_NAME } from './brand';
import {openAirGroundStudy,airStudyName,airStudyActive} from './render/airGroundStudy';
/**
 * A read-only, on-demand study room. The camera below does not share state
 * with the match and does not change the player's lineup or paint scheme.
 */
import './dock.css';
import {deckName,deckActive,openDeck} from './deck/editor';
import {REFIT} from './render/boatyard';
import {EXPLORERS,explorerById} from './dive/fleet';
import {researchCraft,exploreStudy} from './dive/craft';
import {diveName,openDive,diveActive} from './dive/mode';
import {studio,sprite} from './dive/water';
import { SHIPS } from '../shared/vehicles';
import { isWorkboat } from '../shared/fleet';
import { getLang, setLang, LANGS, t, td, type Lang } from './i18n';
import { createModel, disposeModel } from './render/models';
import { STUDIES,VESSELS } from './render/register';
import { PHOTOS, RIGHTS } from './render/photos';
import { ASSETS } from './render/photo-assets';
import { seaStudy } from './render/studioSea';
import { OrthoStudy, type Pose } from './render/ortho';
import { SHEET_RATIO, numberTag, studySheet } from './render/studySheet';

const copy=(zh:string,en:string,ja:string)=>getLang()==='zh-CN'?zh:getLang()==='ja'?ja:en;
const html=(s:string)=>String(s).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]!));
const link=(url:string,title:string)=>'<a target="_blank" rel="noopener noreferrer" href="'+html(url)+'">'+html(title)+' ↗</a>';
export const dockName=()=>copy('舰船图鉴','Ship gallery','艦艇図鑑');
const tag=(n:number)=>String(n).padStart(2,'0');
const list=[...STUDIES,...SHIPS.map(v=>v.id).filter(k=>!STUDIES.includes(k)),...EXPLORERS.map(x=>x.id)];
const name=(id:string)=>{const q=explorerById(id);return q?copy(q.names[0],q.names[1],q.names[2]):plate(SHIPS.find(v=>v.id===id)!);};
const approx=(id:string)=>VESSELS[id]?.basis!=='official';
const group=[...STUDIES,'type055','fremm'];
const compact=(id:string)=>({
  type055:'055',fremm:'FREMM',
  sh_tico:copy('提康德罗加','Ticonderoga','タイコンデロガ'),
  sh_sejong:copy('世宗大王','Sejong','世宗大王'),
  sh_sachsen:copy('萨克森','Sachsen','ザクセン')
} as Record<string,string>)[id]??name(id);
const reference=(id:string)=>{
  const sub=explorerById(id);
  if(sub)return copy(sub.caption[0],sub.caption[1],sub.caption[2])+' '+copy('本艇为原创。点上方“潜航救援”即可驾驶，u 为游戏单位。','An original sub for Dive Rescue. Dimensions are in game units.','オリジナル潜水艇。「潜航救助」で操縦できます。u はゲーム単位です。');
  const v=VESSELS[id];
  if(isWorkboat(id))return td(SHIPS.find(s=>s.id===id)!.desc)+' '+copy('仅可在单机出航。','Available for solo sailing only.','シングルプレイのみで航行できます。');
  if(!v)return SHIPS.find(s=>s.id===id)?.unbuilt?
    copy('这是未建成的方案。这里展示的是游戏美术版本，没有拿别的实舰来凑照片。','An unbuilt design. The two views describe the game artwork only.','未完成の計画艦です。ゲーム内のイメージであり、実艦写真ではありません。'):
    copy('这艘船是 Meridian 系列的游戏原创设计。图中的数值只描述游戏模型。','An original Meridian design. Its dimensions describe the game mesh only.','Meridian シリーズのオリジナル艦です。寸法はゲームのモデルのみを示します。');
  if(getLang()==='zh-CN')return v.caption;
  if(id==='sh_tico')return copy('',"USS Port Royal’s published length and beam are 567 × 55 ft. Note the stepped stern, separate deckhouses and taller after mast.","ポート・ロイヤルの公表値 567 × 55 フィートを換算。段差のある艦尾と後方が高い二本のマストに注目。");
  if(id==='sh_sachsen')return copy('',"Photograph of sister ship Hamburg. The tapered upper tower, low bridge and rear cap define this silhouette.","同型艦ハンブルクの写真。先細りの塔、低い艦橋、後部の黒い上端が特徴です。");
  if(id==='sh_sejong')return copy('',"The yard’s rounded HDD-10000 figures approximate this hull, not the later 170 m design. The mast and aft hangar follow the broadside photograph.","造船所の HDD-10000 参考値を採用。後続型の 170 m とは異なります。主塔と後部格納庫を写真に合わせました。");
  return approx(id)?copy('',"The exterior proportions use rounded or archival figures. An oblique photograph is not a scaled drawing.","公開情報の概数や史料に基づいた外形です。斜めからの写真は縮尺図ではありません。"):
    copy('',"Overall dimensions follow the cited source. The photograph may show a different member or period of the class.","公表された寸法を参照しています。写真の同型艦や年代により、外見は異なります。");
};
type Mode='model'|'mix'|'sheet';
export type DockOptions={id?:string;close?:()=>void;blocked?:boolean;notice?:string};
let active=false;
export const dockActive=()=>active;
export function openDock(options:DockOptions={}){
  if(active)return;
  active=true;
  const el=document.createElement('section');
  el.id='dockyard';el.lang=getLang();
  el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label',dockName());
  const focused=document.activeElement as HTMLElement|null;
  const app=document.getElementById('app');
  app?.setAttribute('inert','');
  document.body.classList.add('dock-open');document.documentElement.classList.add('dock-open');
  document.body.appendChild(el);
  const get=<E extends HTMLElement=HTMLElement>(sel:string)=>el.querySelector<E>(sel)!;
  const all=(sel:string)=>Array.from(el.querySelectorAll<HTMLElement>(sel));
  const event=(id:string,f:()=>void)=>get('#ds-'+id).addEventListener('click',f);
  const modelLabel=copy('看模型','Model','模型'),mixLabel=copy('叠实拍','Photo overlay','写真を重ねる'),sheetLabel=copy('看外形图','Profiles','外形図');
  const enter=copy('选择舰船','Choose a ship','艦艇を選択');
  const reset=copy('复位','Reset','リセット');
  const openPhoto=copy('看完整照片','Full photo','写真を拡大');
  const back=copy('返回游戏','Back to game','ゲームに戻る');
  const head=copy('可叠图的舰船','Photo comparisons','写真比較の艦艇');
  const textOnly=options.notice?t(options.notice):copy('当前浏览器未启用 WebGL 2。这里仍能玩潜航救援、看模型和照片。水面战斗需要开启硬件加速。','Dive Rescue and the gallery work without WebGL 2. Enable hardware acceleration to start a battle.','WebGL 2 なしでも潜航救助と図鑑が使えます。通常戦にはハードウェアアクセラレーションが必要です。');
  const closeLabel=copy('关闭','Close','閉じる');
  const prev=copy('上一艘','Previous ship','前の艦'),next=copy('下一艘','Next ship','次の艦');
  el.innerHTML=`
   <div class="ds-wrap">
    <header>
      <div class="ds-mark"><span>THE WING </span>OF PEACE <i></i> <strong>${dockName()}</strong></div>
      ${options.blocked?'<select id="ds-lang" aria-label="Language / 语言">'+LANGS.map(x=>'<option value="'+x.id+'">'+x.label+'</option>').join('')+'</select>':''}
      <div id="ds-new"><button id="ds-deck">${deckName()} ↗</button><button id="ds-air">${airStudyName()} ↗</button></div>
      <button id="ds-dive">${diveName()} <span>↗</span></button>
      <button id="ds-back" class="ds-back" ${options.blocked?'hidden':''}>←　${back}</button>
    </header>
    ${options.blocked?'<div class="ds-warning">'+textOnly+'</div>':''}
    <div class="ds-nav">
      <div class="ds-featured" aria-label="${head}">${group.map(id=>'<button data-ship="'+id+'">'+html(compact(id))+'</button>').join('')}</div>
      <div class="ds-select">
        <button id="ds-prev" aria-label="${prev}" title="${prev}">‹</button>
        <select id="ds-menu" aria-label="${enter}">${list.map((id,i)=>'<option value="'+id+'">'+tag(i+1)+'　'+html(name(id))+'</option>').join('')}</select>
        <button id="ds-next" aria-label="${next}" title="${next}">›</button>
      </div>
    </div>
    <main>
      <div class="ds-main">
       <div class="ds-top">
         <div><div class="ds-count" id="ds-count"></div><h1 id="ds-name"></h1></div>
         <div class="ds-tabs">
          <button data-mode="model">${modelLabel}</button><button data-mode="mix">${mixLabel}</button><button data-mode="sheet">${sheetLabel}</button>
         </div>
       </div>
       <div id="ds-stage">
         <img id="ds-under" alt="" draggable="false" hidden/>
         <canvas id="ds-canvas" role="img"></canvas>
         <span id="ds-legend"></span>
         <div id="ds-busy" role="status" aria-live="polite">${copy('准备模型…','Building the model…','モデルを準備中…')}</div>
       </div>
       <div class="ds-bottom">
         <div data-bar="model" class="ds-controls">
           <div><button id="ds-side">${copy('正侧','Side','側面')}</button><button id="ds-top">${copy('俯视','Top','上面')}</button><button id="ds-oblique">${copy('斜视','Angle','斜め')}</button><button id="ds-water" aria-pressed="false">${copy('海面','At sea','海上')}</button></div>
           <div><button id="ds-minus" aria-label="${copy('缩小','Zoom out','縮小')}">−</button><button id="ds-reset">${reset}</button><button id="ds-plus" aria-label="${copy('放大','Zoom in','拡大')}">＋</button><button id="ds-shot">PNG ↓</button></div>
         </div>
         <div data-bar="mix" class="ds-controls">
          <label for="ds-blend">${copy('原照','Photo','写真')}</label><input type="range" min="0" max="100" id="ds-blend" value="62" aria-label="${mixLabel}">
          <span id="ds-readout"></span>
          <button id="ds-ghost" aria-pressed="false">${copy('高亮轮廓','Highlight','強調')}</button>
         </div>
         <div data-bar="sheet" class="ds-controls"><span>${copy('侧视与俯视用同一比例','Matched side and top views','側面・上面は同一縮尺')}</span><button id="ds-save">${copy('保存外形图 PNG','Save PNG','PNG 保存')} ↓</button></div>
         <p id="ds-hint"></p>
       </div>
      </div>
      <aside>
       <div id="ds-photo-wrap">
        <button id="ds-photo" aria-label="${openPhoto}"><img id="ds-img" draggable="false" alt=""/><span>${openPhoto} ↗</span></button>
        <h2 id="ds-vessel"></h2>
        <div id="ds-author"></div>
       </div>
       <div id="ds-dims"></div>
       <p id="ds-description"></p>
       <div id="ds-sources"></div>
      </aside>
    </main>
    <footer><span>${BRAND_CAPS}　/　DOCKYARD</span><span>${copy('外形图由游戏模型生成，不是原厂图纸。照片仅供参考，不代表来源机构认可本游戏。','Profiles use the game mesh, not original plans. No endorsement by the image sources is implied.','外形図はゲームのモデルから生成したもので、設計図ではありません。写真提供元の推奨を示すものではありません。')}</span></footer>
   </div>
   <div id="ds-full" hidden><button id="ds-cancel">${closeLabel} ×</button><img alt="" id="ds-big-photo"><div id="ds-full-credits"></div></div>`;
  const stage=get('#ds-stage'),canvas=get<HTMLCanvasElement>('#ds-canvas'),under=get<HTMLImageElement>('#ds-under');
  const menu=get<HTMLSelectElement>('#ds-menu'),blend=get<HTMLInputElement>('#ds-blend'),full=get('#ds-full');
  let i=Math.max(0,list.indexOf(options.id??STUDIES[0])),mode:Mode='model',selected='',view:OrthoStudy|undefined;
  let state:Pose={az:0,elev:0},stamp=0,raf=0,highlight=false,fullShown=false;
  let beam=0,alive=true,queued=false;
  const side=()=>explorerById(selected)||PHOTOS[selected]?.left===false?Math.PI:0;
  const deep=sprite(990,540);studio(deep.getContext('2d')!,deep.width,deep.height,0);
  const limit=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
  const updateBlend=()=>{
    get('#ds-readout').textContent=copy('模型 ','Model ','模型 ')+blend.value+'%';
    canvas.style.opacity=mode==='mix'?String(blend.valueAsNumber/100):'1';
  };
  const photoLine=()=>{
    const p=PHOTOS[selected]; if(!p)return '';
    const r=RIGHTS[p.license];
    const text=p.license==='sa'?copy('原图','Unchanged','原画像'):copy('缩放预览','Resized preview','縮小表示');
    return (p.original?link(p.original,p.author):html(p.author))+'<br>'+link(p.source,copy('照片出处','Photo source','写真出典'))+' · '+link(r.href,r.label)+' · '+text;
  };
  const sheet=()=>{
    if(!view)return;
    const desc=VESSELS[selected];
    const badge=desc?(approx(selected)?copy('资料近似值','Approximate dimensions','参考値'):copy('公开外形尺寸','Published dimensions','公表寸法')):copy('仅游戏外形','Game model only','ゲーム内のみ');
    studySheet(canvas,view,{name:name(selected),order:i+1,beam,bowLeft:PHOTOS[selected]?.left,unit:desc?'m':'u',source:desc?.source??GAME_NAME.en,
      legend:badge+'   /   '+copy('侧面与俯视同尺','Matched scale','同一縮尺')});
  };
  const render=(fast=false)=>{
    if(!alive||!view||!stage.clientWidth||!stage.clientHeight)return;
    const photo=PHOTOS[selected];
    if(mode==='sheet'){
      canvas.width=2400;sheet();return;
    }
    const ratio=stage.clientHeight/stage.clientWidth;
    const width=fast?Math.min(788,Math.max(428,Math.floor(stage.clientWidth*.93))):
      Math.min(2440,Math.max(1168,Math.round(stage.clientWidth*Math.max(2,window.devicePixelRatio||1))));
    const height=Math.max(1,Math.round(width*ratio));
    if(canvas.width!==width)canvas.width=width;
    if(canvas.height!==height)canvas.height=height;
    if(mode==='mix'&&photo?.frame){
      const [l,r,w]=photo.frame;
      const line=.846;
      const sourceH=under.naturalWidth>0?under.naturalHeight/under.naturalWidth*stage.clientWidth:0;
      under.style.top=(line*stage.clientHeight-sourceH*w)+'px';
      canvas.style.transformOrigin=((l+r)*50)+'% '+(line*100)+'%';
      canvas.style.transform=photo.tilt?'rotate('+photo.tilt+'deg)':'';
      view.draw(canvas,{az:side(),elev:0,frame:[l,r,line],afloat:true});
      if(highlight){
        const ctx=canvas.getContext('2d')!;
        ctx.save();ctx.globalCompositeOperation='source-in';ctx.fillStyle='#08deed';ctx.fillRect(0,0,width,height);ctx.restore();
      }
    }else{
      const sub=explorerById(selected);
      const pose={...state,fast,afloat:!sub&&state.afloat};
      const frame=view.draw(canvas,pose);
      if(sub&&state.afloat){
        const ctx=canvas.getContext('2d')!;
        ctx.save();ctx.globalCompositeOperation='destination-over';ctx.drawImage(deep,0,0,width,height);ctx.restore();
      }else if(state.afloat)seaStudy(canvas,view,pose,frame,beam);
    }
    updateBlend();
  };
  const paint=(fast=false)=>{
    if(queued)return;
    queued=true;raf=requestAnimationFrame(()=>{queued=false;render(fast);});
  };
  const hardPaint=()=>{if(queued)cancelAnimationFrame(raf);queued=false;paint();};
  const selectMode=(nextMode:Mode)=>{
    mode=nextMode==='mix'&&!PHOTOS[selected]?.frame?'model':nextMode;
    stage.dataset.mode=mode;
    canvas.style.transform='';
    stage.style.aspectRatio=mode==='sheet'?String(SHEET_RATIO):mode==='mix'?(selected==='type055'?'3.38':'2.45'):'2.08';
    all('[data-mode]').forEach(b=>{
      b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
      b.hidden=b.dataset.mode==='mix'&&!PHOTOS[selected]?.frame;
    });
    all('[data-bar]').forEach(b=>{b.hidden=b.dataset.bar!==mode;});
    under.hidden=mode!=='mix';
    get('#ds-water').setAttribute('aria-pressed',String(!!state.afloat));
    get('#ds-legend').textContent=mode==='sheet'?'':mode==='model'?'3D   /   '+copy('游戏模型','Game mesh','ゲームモデル'):'02   /   '+copy('实拍与游戏叠图','Photo overlay','写真比較');
    get('#ds-hint').textContent=mode==='mix'?
      copy('按船长和水线对齐。原照有透视和波浪，个别游戏部件会超出照片轮廓。','Aligned to overall length and waterline. Perspective, waves and game fittings cause visible differences.','全長と水線で合わせています。遠近感・波・ゲーム上の装飾の差があります。'):
      mode==='sheet'?copy('图中只标船体总长和最大宽度，未标实测高度。','Only outer hull length and beam are annotated. No measured heights are implied.','全長と最大幅のみを表示。実測の高さは示していません。'):
      copy('拖动旋转，滚轮或双指缩放。放大后按住 Shift 拖动平移。','Drag to rotate. Scroll or pinch to zoom. Shift-drag to pan.','ドラッグで回転、ホイールかピンチでズーム。Shift＋ドラッグで移動。');
    updateBlend();hardPaint();
  };
  const camera=(az:number,elev:number)=>{
    state={az,elev,zoom:1,dx:0,dy:0,afloat:state.afloat};
    hardPaint();
  };
  const startPose=()=>camera(side()+(side()===0?.68:-.68),.31);
  const zoom=(mult:number,fast=false)=>{
    const z=state.zoom=limit((state.zoom??1)*mult,.64,4.6);
    const pan=Math.max(0,(z-1)*.47);
    state.dx=limit(state.dx??0,-pan,pan);state.dy=limit(state.dy??0,-pan,pan);
    if(fast)paint(true);else hardPaint();
  };
  const clearBusy=()=>{get('#ds-busy').hidden=true;};
  const show=(nextIndex:number,newMode?:Mode)=>{
    const was=selected;
    i=(nextIndex+list.length)%list.length;
    selected=list[i];menu.value=selected;
    const token=++stamp,id=selected,photo=PHOTOS[id],desc=VESSELS[id];
    const msg=get('#ds-busy');
    msg.hidden=false;msg.textContent=copy('准备模型…','Building model…','モデルを準備中…');
    stage.classList.add('ds-pending');view=undefined;
    get('#ds-name').textContent=name(id);get('#ds-count').textContent='SH / '+tag(i+1)+'   ·   '+(photo?.title??BRAND_CAPS);
    canvas.setAttribute('aria-label',name(id));
    all('[data-ship]').forEach(b=>b.setAttribute('aria-pressed',String(id===b.dataset.ship)));
    get('#ds-photo-wrap').hidden=!photo;
    if(photo){
      const img=get<HTMLImageElement>('#ds-img');img.src=ASSETS[id];img.alt=photo.title;
      if(photo.frame){
        under.onload=()=>{if(mode==='mix'&&token===stamp)hardPaint();};
        under.src=ASSETS[id];
      }else under.removeAttribute('src');
      get('#ds-vessel').textContent=photo.title;get('#ds-author').innerHTML=photoLine();
    }
    const unit=desc?'m':'u';
    const basis=!desc?copy('游戏轮廓','Artwork only','ゲーム外形'):
       desc.basis==='official'?copy('公开尺寸','Published','公表値'):
       desc.basis==='archive'?copy('历史资料 · 约','Historical · approx.','史料・概数'):copy('近似参考','Approximate','概数');
    const dims=(length:number,width:number)=>{
      const fact=(label:string,size:number)=>'<div><small>'+label+'</small><strong>'+numberTag(size)+' <i>'+unit+'</i></strong></div>';
      get('#ds-dims').innerHTML='<div class="ds-basis">'+basis+'</div><div class="ds-values">'+
        fact(copy('总长','Length','全長'),length)+fact(copy('最大宽度','Beam','最大幅'),width)+
        '<div><small>'+copy('长宽比','Ratio','縦横比')+'</small><strong>'+numberTag(length/width)+' <i>: 1</i></strong></div></div>';
    };
    if(desc)dims(desc.length,desc.beam);else get('#ds-dims').replaceChildren();
    const study=REFIT[id];
    get('#ds-description').textContent=reference(id)+(study?' '+copy('本次细节：'+study[7],'Look closer at the boarding station and workboat on the hull side.','舷側の作業艇と乗降ステップもご覧ください。'):'');
    get('#ds-water').textContent=explorerById(id)?copy('海底','Dive','水中'):copy('海面','At sea','海上');
    get('#ds-sources').innerHTML=desc?
      '<div>'+copy('尺寸出处','Dimension sources','寸法出典')+'</div>'+link(desc.url,desc.source)+(desc.extra?' · '+link(desc.extra.url,desc.extra.source):''):'';
    if(!was||id!==was){
      state={az:side(),elev:0,zoom:1,dx:0,dy:0,afloat:state.afloat??false};
      if(!photo?.frame&&mode!=='sheet')startPose();
    }
    selectMode(newMode??mode);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(!alive||token!==stamp)return;
      try{
        const sub=explorerById(id);
        if(sub){
          const m=researchCraft(sub);beam=m.beam;dims(m.length,beam);view=exploreStudy(sub);
        }else{
        const v=createModel(id);
        try{
          const shell=v.root.userData.shell;
          const length=desc?.length??shell.length;beam=desc?.beam??shell.beam;
          if(!desc)dims(length,beam);
          view=new OrthoStudy(v.root,length);
        }finally{disposeModel(v);}
        }
        stage.classList.remove('ds-pending');render();
        clearBusy();
      }catch(err){
        msg.textContent=copy('图鉴加载失败，请切到另一艘后重试。','Cannot load this model. Switch ships and retry.','読み込めません。艦を切り替えて再試行してください。');
        console.error('Ship gallery',err);
      }
    }));
  };
  const resize=new ResizeObserver(()=>{if(alive)hardPaint()});resize.observe(stage);
  const closePhoto=()=>{full.hidden=true;fullShown=false;get('#ds-photo').focus({preventScroll:true});};
  const dispose=()=>{
    alive=false;active=false;cancelAnimationFrame(raf);resize.disconnect();
    window.removeEventListener('keydown',keys,true);
    el.remove();document.body.classList.remove('dock-open');document.documentElement.classList.remove('dock-open');app?.removeAttribute('inert');
    focused?.focus?.({preventScroll:true});
  };
  const close=()=>{
    if(options.blocked)return;
    dispose();options.close?.();
  };
  const keys=(e:KeyboardEvent)=>{
    if(diveActive()||deckActive()||airStudyActive())return;
    if(e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();
      if(fullShown)closePhoto();else close();
      return;
    }
    if(fullShown||e.altKey||e.metaKey||e.ctrlKey||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();e.stopImmediatePropagation();
      show(i+(e.key==='ArrowLeft'?-1:1));
    }
  };
  window.addEventListener('keydown',keys,true);
  event('photo',()=>{
    const pic=get<HTMLImageElement>('#ds-big-photo');pic.src=ASSETS[selected];pic.alt=PHOTOS[selected].title;
    get('#ds-full-credits').innerHTML=html(PHOTOS[selected].title)+' · '+photoLine();
    full.hidden=false;fullShown=true;get('#ds-cancel').focus({preventScroll:true});
  });
  event('cancel',closePhoto);full.addEventListener('click',e=>{if(e.target===full)closePhoto();});
  event('dive',()=>openDive({id:selected}));
  event('deck',()=>openDeck({id:selected}));
  event('air',()=>openAirGroundStudy());
  event('prev',()=>show(i-1));event('next',()=>show(i+1));event('back',close);
  all('[data-mode]').forEach(b=>b.onclick=()=>selectMode(b.dataset.mode as Mode));
  all('[data-ship]').forEach(b=>b.onclick=()=>show(list.indexOf(b.dataset.ship!),mode));
  menu.onchange=()=>show(list.indexOf(menu.value));
  blend.oninput=updateBlend;
  event('side',()=>camera(side(),0));event('top',()=>camera(side(),Math.PI/2));
  event('oblique',startPose);event('reset',()=>camera(side(),0));
  event('water',()=>{
    state.afloat=!state.afloat;
    if(state.afloat)state.elev=Math.max(0,state.elev);
    get('#ds-water').setAttribute('aria-pressed',String(state.afloat));hardPaint();
  });
  event('ghost',()=>{
    highlight=!highlight;get('#ds-ghost').setAttribute('aria-pressed',String(highlight));hardPaint();
  });
  event('minus',()=>zoom(1/1.25));event('plus',()=>zoom(1.25));
  const saveCanvas=()=>{
    if(mode==='mix'||!view)return;
    const key=selected+(mode==='sheet'?'-profile':state.afloat?'-sea':'-model');
    render();
    canvas.toBlob(blob=>{
      if(!blob)return;
      const a=document.createElement('a'),u=URL.createObjectURL(blob);
      a.href=u;a.download='SH-Dockyard-'+key+'.png';a.click();
      setTimeout(()=>URL.revokeObjectURL(u),30000);
    },'image/png');
  };
  event('save',saveCanvas);event('shot',saveCanvas);
  const ptr=new Map<number,{x:number;y:number}>();
  const pinch=()=>{
    const [a,b]=Array.from(ptr.values());
    return {d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)*.5,y:(a.y+b.y)*.5};
  };
  const pan=(dx:number,dy:number)=>{
    const bound=Math.max(0,((state.zoom??1)-1)*.47);
    state.dx=limit((state.dx??0)+dx/stage.clientWidth,-bound,bound);
    state.dy=limit((state.dy??0)+dy/stage.clientHeight,-bound,bound);
  };
  canvas.onpointerdown=e=>{
    if(mode!=='model'||!view)return;
    ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    const prev=ptr.get(e.pointerId);if(!prev||mode!=='model')return;
    const dx=e.clientX-prev.x,dy=e.clientY-prev.y;
    const first=ptr.size>1?pinch():null;
    ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(first){const p=pinch();zoom(p.d/first.d,true);pan(p.x-first.x,p.y-first.y);}
    else if(e.shiftKey||e.buttons===2)pan(dx,dy);
    else{state.az-=dx/Math.max(60,stage.clientWidth)*4.39;state.elev=limit(state.elev+dy/Math.max(60,stage.clientHeight)*2.42,state.afloat?0:-1.36,Math.PI/2);}
    paint(true);
  };
  const release=(e:PointerEvent)=>{
    if(!ptr.delete(e.pointerId))return;
    if(!ptr.size)hardPaint();
  };
  canvas.onpointerup=release;canvas.onpointercancel=release;canvas.onlostpointercapture=release;
  canvas.ondblclick=()=>{if(mode==='model')camera(side(),0);};
  canvas.oncontextmenu=e=>{if(mode==='model')e.preventDefault();};
  canvas.addEventListener('wheel',e=>{if(mode!=='model')return;e.preventDefault();zoom(Math.exp(-e.deltaY*.0014));},{passive:false});
  if(options.blocked){
    const lang=get<HTMLSelectElement>('#ds-lang');
    lang.value=getLang();
    lang.onchange=()=>{
      const choice=lang.value as Lang;
      dispose();setLang(choice);
      openDock({...options,id:selected});
    };
  }
  show(i);
  menu.focus({preventScroll:true});
}

