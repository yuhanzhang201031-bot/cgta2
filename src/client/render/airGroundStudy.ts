import {settings,saveSettings} from '../settings';
import { BRAND_CAPS } from '../brand';
import {b1aReference} from './b1aPortrait';
import {heritage,heritageJet,heritageChapters} from '../heritageCatalog';
import {heavyAir,museumHeavy,museumSweep} from '../heavyCatalog';
import { getLang, t, td } from '../i18n';
import { deckReady } from '../flightRoster';
import { skinsFor } from '../../shared/skins';
import { airStudyModel, studyJets, studyTanks, studyInfo, studySkin, studioPose, studyWingTop,
  studioProjection, type StudioCamera, type StudioModel, type StudyFocus, type SurfaceStudy } from './airStudyMesh';
import type { DetachedWingArt } from './wingArtFixture';

const local=(zh:string,en:string,ja:string)=>getLang()==='zh-CN'?zh:getLang()==='ja'?ja:en;
export const airStudyName=()=>local('陆空图鉴','Air & land','空陸図鑑');
let active=false;
export const airStudyActive=()=>active;
const captions:Record<string,[string,string,string]>={
  f22:['F-22 · 猛禽','F-22 Raptor','F-22 ラプター'],
  f35a:['F-35A · 闪电Ⅱ','F-35A Lightning II','F-35A ライトニング II'],
  j20:['歼-20 · 威龙','J-20','J-20'],
  j35:['歼-35 · 舰载外观','J-35 · Carrier exterior','J-35・艦載仕様'],
  kestrel:['红隼 T-1 · 训练机','Kestrel T-1 · Trainer','ケストレル T-1'],
  ternjet:['燕鸥 T-2 · 甲板训练机','Tern T-2 · Deck trainer','ターン T-2'],
  j15:['歼-15 · 舰载练习','J-15 · Carrier practice','J-15・甲板練習'],
  j11b:['歼-11B','J-11B','J-11B'],
  su27:['苏-27S','Su-27S','Su-27S'],
  su27ub:['苏-27UB · 双座','Su-27UB · Tandem','Su-27UB・複座'],
  su30sm:['苏-30SM · 双座','Su-30SM · Tandem','Su-30SM・複座'],
  su33:['苏-33 · 舰载练习','Su-33 · Carrier practice','Su-33・甲板練習'],
  manta:['蝠鲼 R-2 · 飞翼研究机','Manta R-2 · Flying-wing research','マンタ R-2・全翼研究機'],
  horizon:['天际 H-3 · 圆盘机体','Horizon H-3 · Radome airframe','ホライズン H-3'],
  heron:['苍鹭 T-4 · 四桨运输机','Heron T-4 · Four-prop transport','ヘロン T-4'],
  swan:['白天鹅 H-1 · 重型机体','Swan H-1 · Heavy airframe','スワン H-1・大型機体'],
  su35:['苏-35S','Su-35S','Su-35S']
};
const nameOf=(id:string)=>heritageJet(id)?local(heritage[id].zh,heritage[id].en,heritage[id].ja):museumHeavy(id)?local(heavyAir[id].zh,heavyAir[id].en,heavyAir[id].ja):captions[id]?local(...captions[id]):td(studyInfo(id)!.name);
const sourceUS='https://www.dvidshub.net/image/6245005/f-35-and-f-22-flying-operations';
const sourceF16='https://www.usafa.af.mil/News/Features/Display/Article/963096/the-contrails-aircraft-weapons-systems-f-16abcd-fighting-falcon/';
const source:Record<string,string>={
  ...Object.fromEntries(Object.entries(heritage).map(([k,item])=>[k,item.source])),
  t4:'https://commons.wikimedia.org/wiki/File:Sukhoi_T4_at_Monino_Museum.jpg',
  h6k:'https://eng.chinamil.com.cn/2025xb/M_251449/P_251468/16495224.html',
  h6n:'https://eng.chinamil.com.cn/CHINA_209163/WeaponryEquipment/News_209182/16011430.html',
  tu22m:'https://uacrussia.ru/en/aircraft/lineup/lineup/tu-22m3/',
  b1a:b1aReference,
  b1b:'https://www.af.mil/News/Photos/igtag/B-1B/',
  b2:'https://static.e-publishing.af.mil/production/1/af_a1/publication/afh1/afh1.pdf#page=78',
  b21:'https://www.af.mil/News/Photos/igphoto/2003550559/',
  horizon:'https://www.af.mil/About-Us/Fact-Sheets/Display/Article/104504/e-3-sentry-awacs/',
  heron:'https://www.navy.mil/Resources/Photo-Gallery/igphoto/2002915851/',
  swan:'https://uacrussia.ru/en/aircraft/lineup/special/tu-160/',
  f16a:sourceF16,f16b:sourceF16,f16c:sourceF16,
  f16d:'https://www.misawa.af.mil/News/Photos/igphoto/2001533498/',
  f15a:'https://www.nationalmuseum.af.mil/Upcoming/Photos/igphoto/2002312925/',
  f15c:'https://www.kadena.af.mil/News/Photos/igphoto/2002193805/',
  f15e:'https://www.af.mil/News/Photos/igphoto/2003563630/',
  j15:'https://eng.chinamil.com.cn/2025xb/M_251449/P_251468/16468451_3.html',
  j11b:'https://eng.chinamil.com.cn/2025xb/M_251449/P_251468/16483082.html',
  su27:'https://commons.wikimedia.org/wiki/Category:Sukhoi_Su-27_at_Ukrainian_Air_Force_Museum_in_Vinnytsya',
  su27ub:'https://www.nationalmuseum.af.mil/Visit/Museum-Exhibits/Fact-Sheets/Display/Article/3566120/sukhoi-su-27ub-flanker-c-trainer/',
  su30sm:'https://uacrussia.ru/en/aircraft/lineup/military/su-30sme/',
  su33:'https://commons.wikimedia.org/wiki/File:Sukhoi_Su-33_at_MAKS-2007_airshow.jpg',
  f22:'https://www.af.mil/News/Photos/igphoto/2003697259/',f35a:sourceUS,
  f14d:'https://airandspace.si.edu/collection-objects/grumman-f-14dr-tomcat/nasm_A20040156000',
  j20:'https://english.news.cn/20241113/038e4d5f33bf478289575b558b8f51c2/c.html',
  j35:'https://english.news.cn/20250922/f51d39ef905b4a9db58549108f38337d/c.html',
  su35:'https://eng.chinamil.com.cn/BILINGUAL/Photos_209204/16350795_7.html',
};
const css=`
html.ag-view,body.ag-view{touch-action:manipulation}
#ag-view{position:fixed;inset:0;margin:0;min-width:100%;width:100vw;max-width:100vw;height:100%;height:100dvh;max-height:100dvh;overflow:hidden;color:#e7f3fe;background:#091520;border:0;padding:0;font:500 14px system-ui,-apple-system,"Segoe UI",sans-serif;touch-action:manipulation}
#ag-view::backdrop{background:#08141e}
#ag-view .ag-shell{height:100%;padding:max(env(safe-area-inset-top),12px) max(env(safe-area-inset-right),3vw) max(env(safe-area-inset-bottom),14px) max(env(safe-area-inset-left),3vw);display:grid;grid-template-rows:auto auto minmax(120px,1fr) auto auto;gap:12px;max-width:1900px;margin:auto;overflow:auto;overscroll-behavior:contain;touch-action:pan-y}
#ag-view :is(header,footer,.ag-tools,.ag-row,.ag-nav,.ag-picks,.ag-colour){display:flex;align-items:center;gap:8px;min-width:0}
#ag-view header{justify-content:space-between;min-height:44px}
#ag-view .ag-brand{display:flex;align-items:baseline;gap:12px;font-size:18px;letter-spacing:.02em;font-weight:750;white-space:nowrap}
#ag-view .ag-brand small{font:700 11px/1 monospace;letter-spacing:.17em;color:#80ced1}
#ag-view .ag-row{justify-content:space-between}
#ag-view :is(button,select){font:inherit;color:#d2e1ec;min-height:40px;background:#112534;border:1px solid #284456;border-radius:7px;padding:7px 13px;cursor:pointer;white-space:nowrap;transition:background .12s;touch-action:manipulation}
#ag-view :is(button,select):hover{background-color:#1d394b;color:#fff}
#ag-view :is(button,select,a):focus-visible{outline:2px solid #f7c774;outline-offset:2px}
#ag-view button[aria-pressed="true"]{background:#93e0db;color:#09232f;border-color:#93e0db;font-weight:700}
#ag-view .ag-nav{flex:0 1 auto}
#ag-view .ag-nav button,#ag-view .ag-tool{padding:3px;min-width:41px;font-size:23px;line-height:1}
#ag-view .ag-nav select{display:block;min-width:0;max-width:min(285px,45vw);text-overflow:ellipsis;overflow:hidden}
#ag-view .ag-picks{flex:0 1 auto;overflow:auto;padding:3px 0;scrollbar-width:none;touch-action:pan-x;overscroll-behavior:contain}
#ag-view .ag-picks button{background:none;padding:5px 9px;border-color:transparent;min-height:36px;color:#b6cfdd}
#ag-view .ag-picks button[aria-pressed=true]{background:#204453;color:#adfbf1}
#ag-view .ag-stage{display:grid;grid-template-rows:auto minmax(0,1fr) auto;position:relative;border-radius:14px;border:1px solid #254354;background:radial-gradient(ellipse 62% 80% at 55% 45%,#314e63 0%,#162c3e 57%,#102331 100%);overflow:hidden;min-height:0}
#ag-view .ag-stage:before{position:absolute;inset:0;content:"";background-image:linear-gradient(0deg,#adcfe70a 1px,transparent 1px),linear-gradient(90deg,#adcfe70a 1px,transparent 1px);background-size:42px 42px;pointer-events:none}
#ag-view .ag-labels{display:flex;position:relative;gap:15px;align-items:flex-start;justify-content:space-between;padding:17px 22px 0}
#ag-view .ag-heading{min-width:0}
#ag-view .ag-count{font:600 11px/1.2 monospace;color:#80cfcc;letter-spacing:.14em}
#ag-view h2{font-size:clamp(22px,2.6vw,34px);line-height:1.18;letter-spacing:.005em;font-weight:680;color:#f6fbfd;margin:6px 0 0;overflow-wrap:anywhere}
#ag-view .ag-note{font-size:13px;color:#f1d298;margin-top:6px}
#ag-view .ag-note:empty{display:none}
#ag-view .ag-wing-picker{align-self:flex-start;display:grid;gap:5px;min-width:0;color:#9cd4d7;font-size:12px;font-weight:650}
#ag-view .ag-wing-picker select{width:100%;max-width:min(42vw,186px);min-height:44px;text-overflow:ellipsis;padding-right:8px}
#ag-view .ag-wing-picker label{font-size:inherit}
#ag-view a{color:#a7d7e7;font-size:13px;white-space:nowrap;text-decoration:none}
#ag-view .ag-screen{position:relative;min-height:0;display:grid;place-items:center}
#ag-view canvas{display:block;width:100%;height:100%;position:absolute;inset:0;cursor:grab;touch-action:none;filter:drop-shadow(0 15px 14px rgba(2,12,20,.36));user-select:none}
#ag-view canvas[data-move=true]{cursor:move}
#ag-view canvas:active{cursor:grabbing}
#ag-view .ag-status{position:relative;color:#cee0ea;pointer-events:none;text-align:center}
#ag-view .ag-tools{position:relative;justify-content:space-between;padding:6px 18px 14px}
#ag-view .ag-tools button{background:#0b1d2bdf}
#ag-view .ag-tools button[aria-pressed=true]{background:#90d8d3}
#ag-view #ag-control{max-width:min(175px,34vw);min-width:0;overflow:hidden;text-overflow:ellipsis;padding:5px 7px}
#ag-view .ag-tools output{font:600 13px monospace;color:#a5d7e4;width:54px;text-align:center}
#ag-view .ag-cameras{display:flex;align-items:center;justify-content:center;gap:8px;min-width:0;overflow:auto;touch-action:pan-x;scrollbar-width:none}
#ag-view .ag-cameras button{flex:1;min-width:fit-content}
#ag-view footer{justify-content:space-between;color:#90b1c5;font-size:13px;min-height:38px}
#ag-view footer select{max-width:185px;min-height:38px}
#ag-view [hidden]{display:none!important}
/* Keep the native picker but give its label a real line box. With touch
   emulation the intrinsic height previously cropped the name to a few pixels. */
#ag-view .ag-nav select,#ag-view footer select{
 appearance:none;-webkit-appearance:none;height:40px;line-height:32px;
 padding:0 23px 0 8px;
 background-image:linear-gradient(45deg,transparent 50%,#b9d4df 50%),linear-gradient(135deg,#b9d4df 50%,transparent 50%);
 background-size:5px 5px;background-position:calc(100% - 13px) 50%,calc(100% - 8px) 50%;background-repeat:no-repeat
}
@media (max-width:930px){#ag-view .ag-picks{display:none}#ag-view .ag-cameras{justify-content:flex-start}#ag-view .ag-cameras button{padding:7px 9px}}
@media (max-width:630px){
 #ag-view .ag-shell{gap:9px;padding-left:max(11px,env(safe-area-inset-left));padding-right:max(11px,env(safe-area-inset-right));grid-template-rows:auto auto minmax(250px,1fr) auto auto}
 #ag-view .ag-brand{flex-direction:column;align-items:flex-start;gap:3px;font-size:16px}#ag-view .ag-brand small{font-size:9px}
 #ag-view .ag-row,#ag-view .ag-nav{gap:5px}
 #ag-view .ag-nav select{flex:1;padding:0 23px 0 6px;font-size:13px;max-width:40vw}
 #ag-view .ag-nav button,#ag-view .ag-tool{min-width:36px}
 #ag-view :is(button,select){font-size:13px;padding:7px 8px}
 #ag-view .ag-labels{padding:14px 12px 0;gap:8px}
 #ag-view .ag-count{font-size:10px}
 #ag-view .ag-note,#ag-view a{font-size:12px}
 #ag-view .ag-tools{padding:2px 10px 10px;gap:3px}
 #ag-view .ag-tools .ag-row{gap:4px}
 #ag-view .ag-tools output{width:42px;font-size:12px}
 #ag-view #ag-control{max-width:31vw}
 #ag-view .ag-tools:has(#ag-control:not([hidden])) output{display:none}
 #ag-view .ag-cameras{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;overflow:visible}
 #ag-view .ag-cameras button{padding:7px 2px;min-width:0;white-space:normal;line-height:1.2;font-size:12px}
 #ag-view .ag-cameras button:nth-child(7):last-child{grid-column:span 2}
 #ag-view footer{gap:10px;font-size:12px}
 #ag-view footer select{max-width:47vw;min-width:0;width:100%;text-overflow:ellipsis}
 #ag-view footer select{padding:0 23px 0 8px}
 #ag-view footer .ag-colour{flex:1}
 #ag-view footer>span{display:none}
 #ag-view footer button{flex:0 0 auto}
}
@media (orientation:landscape) and (max-height:570px){
 #ag-view .ag-shell{gap:5px;grid-template-columns:1fr auto;grid-template-rows:auto minmax(150px,1fr) auto auto;padding-top:max(5px,env(safe-area-inset-top));padding-bottom:max(5px,env(safe-area-inset-bottom))}
 #ag-view header{min-height:36px;justify-content:flex-start;gap:10px}
 #ag-view .ag-brand small,#ag-view .ag-picks,#ag-view footer>span,#ag-view .ag-count{display:none}
 #ag-view footer{grid-column:1/-1;min-height:32px}
 #ag-view footer select{min-height:34px}
 #ag-view .ag-brand{font-size:14px}
 #ag-view .ag-stage,#ag-view .ag-cameras{grid-column:1/-1}
 #ag-view .ag-stage{grid-template-rows:auto minmax(0,1fr)}
 #ag-view .ag-labels{padding:6px 12px 0;align-items:center}
 #ag-view h2{font-size:17px;margin:0}
 #ag-view .ag-note{margin:0;font-size:11px}
 #ag-view .ag-wing-picker{grid-auto-flow:column;align-items:center;gap:7px}
 #ag-view .ag-nav select{width:152px}
 #ag-view .ag-tools{position:absolute;inset:auto 8px 8px;display:flex;justify-content:space-between;padding:0;pointer-events:none}
 #ag-view .ag-tools .ag-row{pointer-events:auto}
 #ag-view button,#ag-view select{font-size:12px;min-height:34px;padding:5px 8px}
 #ag-view .ag-nav select,#ag-view footer select{height:34px;line-height:29px;padding:0 23px 0 7px}
 #ag-view .ag-tools output{display:none}
 #ag-view .ag-cameras{display:flex;gap:5px}
 #ag-view .ag-cameras button{white-space:nowrap;min-width:max-content}
}
`;

export function openAirGroundStudy(options:{id?:string;skin?:string;close?:()=>void}={}){
  if(active)return;
  const el=document.createElement('dialog');
  el.id='ag-view';el.lang=getLang();el.setAttribute('aria-label',airStudyName());
  const back=local('返回','Back','戻る'),airLabel=local('飞机','Air','航空機'),landLabel=local('坦克','Tanks','戦車');
  const reset=local('复位','Reset','リセット'),choose=local('选择模型','Choose a model','機体・車両の選択');
  const prev=local('上一个','Previous','前へ'),next=local('下一个','Next','次へ');
  const less=local('缩小','Zoom out','縮小'),more=local('放大','Zoom in','拡大');
  const paint=local('外观','Paint','塗装');
  const pan=local('平移','Pan','移動');
  const load=local('正在生成模型…','Building the model…','モデルを読み込み中…');
  const prompt=local('拖动旋转，双指缩放。按「平移」可移动视角。','Drag to rotate. Pinch or scroll to zoom. Use Pan to move.','ドラッグで回転。ピンチで拡大。「移動」で位置を調整。');
  const photos=local('实拍参考','Reference photo','参考写真');
  const motionName=local('操纵面检查','Check surfaces','動翼チェック');
  const wingHeading=local('机翼外观演示','Wing appearance demo','主翼の外観デモ');
  const wingOptions:Record<DetachedWingArt,string>={
    none:local('完整','Intact','両翼あり'),
    left:local('左翼脱落','Left wing removed','左翼なし'),
    right:local('右翼脱落','Right wing removed','右翼なし'),
    both:local('双翼脱落','Both wings removed','両翼なし'),
  };
  const downloaded=local('保存图片','Save image','画像保存');
  const h=(s:string)=>s.replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]!));
  const esc=(s:string)=>h(s);
  el.innerHTML=`<style>${css}</style>
  <div class="ag-shell">
    <header><div class="ag-brand"><small>${BRAND_CAPS}</small>${airStudyName()}</div><button id="ag-back">← &nbsp;${back}</button></header>
    <div class="ag-row">
      <div class="ag-row"><button id="ag-air">${airLabel}</button><button id="ag-land">${landLabel}</button></div>
      <div class="ag-picks"></div>
      <div class="ag-nav"><button aria-label="${prev}" id="ag-prev">‹</button><select aria-label="${choose}" id="ag-model"></select><button id="ag-next" aria-label="${next}">›</button></div>
    </div>
    <div class="ag-stage">
      <div class="ag-labels"><div class="ag-heading" aria-live="polite"><div class="ag-count"></div><h2></h2><div class="ag-note" id="ag-study-note"></div></div><a hidden target="_blank" rel="noopener noreferrer">${photos} <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M1 11 10 2M3 2H10V9" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></a>
        <div class="ag-wing-picker" hidden><label for="ag-wing">${esc(wingHeading)}</label>
          <select id="ag-wing" aria-describedby="ag-study-note">${Object.entries(wingOptions).map(([key,label])=>'<option value="'+key+'">'+esc(label)+'</option>').join('')}</select></div>
      </div>
      <div class="ag-screen"><canvas role="img" tabindex="0"></canvas><span class="ag-status" role="status"></span></div>
      <div class="ag-tools"><div class="ag-row"><button id="ag-pan" aria-pressed="false">${pan}</button><button id="ag-reset">${reset}</button><select id="ag-control" aria-label="${motionName}" hidden></select></div>
        <div class="ag-row"><button id="ag-minus" class="ag-tool" aria-label="${less}">−</button><output>100%</output><button id="ag-plus" class="ag-tool" aria-label="${more}">+</button></div>
      </div>
    </div>
    <div class="ag-cameras"></div>
    <footer><div class="ag-colour"><select id="ag-colour" aria-label="${paint}"></select></div><span>${prompt}</span><button id="ag-save">${downloaded} ↓</button></footer>
  </div>`;
  const $=<E extends HTMLElement=HTMLElement>(q:string)=>el.querySelector<E>(q)!;
  const e=(id:string,fn:()=>void)=>$('#ag-'+id).onclick=fn;
  const canvas=$<HTMLCanvasElement>('canvas'),screen=$('.ag-screen'),message=$('.ag-status');
  const menu=$<HTMLSelectElement>('#ag-model'),paintMenu=$<HTMLSelectElement>('#ag-colour');
  const prevFocus=document.activeElement as HTMLElement|null;
  document.body.append(el);document.documentElement.classList.add('ag-view');document.body.classList.add('ag-view');
  if(typeof el.showModal==='function')el.showModal();
  else{ el.setAttribute('open','');el.style.zIndex='2147483000'; }
  active=true;
  let live=true,id=options.id==='j20'&&options.skin==='carrier35'?'j35':options.id||'f22';
  if(!studyInfo(id))id='f22';
  let entries=studyJets,skin=studySkin(id,options.skin??(studyJets.includes(id)?settings.skins[id]:undefined)),motion:SurfaceStudy='neutral',wings:DetachedWingArt='none';
  const wingPicker=$('.ag-wing-picker'), wingMenu=$<HTMLSelectElement>('#ag-wing');
  function canvasLabel(){
    canvas.setAttribute('aria-label',nameOf(id)+(id==='kestrel'?' · '+wingOptions[wings]:'')+' · '+prompt);
  }
  wingMenu.onchange=()=>{
    if(id!=='kestrel')return;
    const key=wingMenu.value;
    const next=key==='left'||key==='right'||key==='both'?key:'none';
    wingMenu.value=next;
    if(next===wings)return;
    wings=next;canvasLabel();loadMesh();
  };
  const control=$<HTMLSelectElement>('#ag-control');
  control.onchange=()=>{
    motion=control.value as SurfaceStudy;
    if(motion==='bank'||motion==='sweep')preset('top');else if(motion==='hook')preset('belly');else if(id==='t4'&&(motion==='neutral'||motion==='droop'))preset('side');else preset('detail');
    loadMesh();
  };
  let current:StudioModel|undefined,raf=0,loadFrame=0,revision=0,panning=false,wheelDone=0;
  const pointers=new Map<number,{x:number;y:number}>();
  const camera:StudioCamera={focus:'gallery',...studioPose('gallery',true),dx:0,dy:0,zoom:1};
  const bound=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi));
  const flag=(node:HTMLElement,on:boolean)=>node.setAttribute('aria-pressed',String(on));
  const status=(s:string)=>message.textContent=s;
  const failure=()=>{status(local('此视角未能加载。换一个模型再试。','Cannot draw this view. Try another model.','別のモデルを選んでください。'));};
  function render(fast=false){
    if(!live||!current)return;
    const w=screen.clientWidth,h=screen.clientHeight;
    if(w<1||h<1)return;
    const k=Math.min(fast?.8:2.25,Math.sqrt((fast?230000:1920000)/(w*h)));
    const W=Math.max(1,Math.round(w*k)),H=Math.max(1,Math.round(h*k));
    if(canvas.width!==W)canvas.width=W;
    if(canvas.height!==H)canvas.height=H;
    try{
      current.model.draw(canvas,studioProjection(current,camera,W,H,fast));
      status('');canvas.style.opacity='1';
    }catch(err){console.warn('Gallery render',err);failure();}
    $('output').textContent=Math.round(camera.zoom*100)+'%';
  }
  function queue(fast=false){
    cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>render(fast));
  }
  function panState(v:boolean){panning=v;flag($('#ag-pan'),v);canvas.dataset.move=String(v);}
  function preset(f:StudyFocus){
    const angle=id==='kestrel'&&f==='top'?studyWingTop:studioPose(f,entries===studyJets);
    Object.assign(camera,{focus:f,...angle,zoom:1,dx:0,dy:0});
    panState(false);
    el.querySelectorAll<HTMLElement>('[data-focus]').forEach(b=>flag(b,b.dataset.focus===f));
    queue();
  }
  function loadMesh(){
    const r=++revision;
    cancelAnimationFrame(loadFrame);current=undefined;canvas.style.opacity='0';status(load);
    $('#ag-save').toggleAttribute('disabled',true);
    loadFrame=requestAnimationFrame(()=>{loadFrame=requestAnimationFrame(()=>{
      if(!live||r!==revision)return;
      try{
        current=airStudyModel(id,skin,motion,wings);
        $('#ag-save').toggleAttribute('disabled',false);
        render();
      }catch(error){console.warn('Gallery model',error);failure();}
    });});
  }
  function show(item:string,sk?:string){
    if(!studyInfo(item))return;
    const wasAir=entries===studyJets;
    id=item;skin=studySkin(item,sk??(studyJets.includes(item)?settings.skins[item]:undefined));
    const air=studyJets.includes(item);
    motion='neutral';control.hidden=!air;
    wings='none';wingMenu.value='none';wingPicker.hidden=id!=='kestrel';
    const poses:[SurfaceStudy,string][]=[
      ['neutral',motionName],['up',local('抬头 · 机尾','Pitch up · tail','機首上げ')],
      ['down',local('低头 · 机尾','Pitch down · tail','機首下げ')],['bank',local('侧滚 · 翼片','Bank · surfaces','ロール')]
    ];
    if(id==='t4'){poses[0][1]=local('平直机鼻','Straight nose','標準ノーズ');poses.push(['droop',local('下垂机鼻 · 展示','Lowered nose · display','下げたノーズ・展示')]);}
    if(id==='f14d'||id==='swan'||id==='mig23ml'||id==='su17m4'||museumSweep(id))poses.push(['sweep',local('收翼 · 俯视','Sweep back · top','後退翼')]);
    if(deckReady(id))poses.push(['hook',local('放钩 · 机腹','Hook down · underside','フック展開')]);
    control.innerHTML=poses.map(([key,label])=>'<option value="'+key+'">'+esc(label)+'</option>').join('');
    entries=air?studyJets:studyTanks;
    const pos=entries.indexOf(id);
    flag($('#ag-air'),air);flag($('#ag-land'),!air);
    $('.ag-count').textContent=(air?'AIR':'LAND')+'    /    '+String(pos+1).padStart(2,'0')+'   –   '+entries.length;
    $('h2').textContent=nameOf(id);canvasLabel();
    const selectedNote=heritageJet(id)?heritage[id].note:undefined;
    $('.ag-note').textContent=selectedNote?local(selectedNote[0],selectedNote[1],selectedNote[2]):id==='kestrel'?local('在下方选择涂装，单人试飞沿用。点「俯视」看翼面。机翼脱落仅作外观演示。','Choose paint below to carry it into solo flight. Inspect the wings in Top view. Wing removal is visual only.','下の塗装は単独飛行にも適用。「上面」で主翼を確認。主翼の取り外しは展示のみ。'):id==='t4'?local('101 号原型外观。可切换机鼻展示姿态。','Prototype 101 exterior. Switch the nose display pose.','試作機101の外観。ノーズの展示姿勢を選べます。'):id==='b1a'?local('74-0158 号试验涂装。试试「座舱」和「机尾特写」。','74-0158 test finish. Try Canopy and Tail close-up.','74-0158号機の試験塗装。「キャノピー」と「機尾拡大」へ。'):museumHeavy(id)?local('外观展示和单人试飞，不含挂载。','Exterior study and solo practice only.','外観展示と単独練習のみ。'):id==='j35'?local('独立外形，可进单人甲板练习。','Separate airframe in solo deck practice.','甲板練習は独立機体。'):id==='swan'?local('图-160 外观启发；无武装，单人练习专用。','Tu-160-inspired exterior; unarmed solo practice only.','Tu-160を参考にした無武装の練習機。'):'';
    const link=$<HTMLAnchorElement>('a');link.hidden=!source[id];
    if(!link.hidden)link.href=source[id];else link.removeAttribute('href');
    const list=(ids:string[])=>ids.map(k=>'<option value="'+k+'">'+esc(nameOf(k))+'</option>').join('');
    menu.innerHTML=air?list(entries.filter(k=>!museumHeavy(k)&&!heritageJet(k)))+
      '<optgroup label="'+esc(local('重型机收藏','Heavy aircraft collection','大型機コレクション'))+'">'+list(entries.filter(museumHeavy))+'</optgroup>'+
      heritageChapters.map(ch=>'<optgroup label="'+esc(t('fp.filter.'+ch))+'">'+
        list(entries.filter(k=>heritageJet(k)&&heritage[k].chapter===ch))+'</optgroup>').join(''):list(entries);
    menu.value=id;
    const choices=air?studyJets.slice(0,5):['m1a2','leo2a7','type99a','t90m','k2'];
    const short=air?['F-22','F-35A',local('歼-35','J-35','J-35'),local('歼-20','J-20','J-20'),local('苏-35S','Su-35S','Su-35S')]:['M1A2','Leopard 2',local('99A','Type 99A','99A'),'T-90M','K2'];
    $('.ag-picks').innerHTML=choices.map((k,i)=>'<button data-study="'+k+'" aria-pressed="'+(k===id)+'">'+short[i]+'</button>').join('');
    const paints=skinsFor(studyInfo(item)!).filter(k=>k!=='carrier35');
    paintMenu.innerHTML=paints.map(k=>'<option value="'+k+'">'+esc(t('skin.'+k))+'</option>').join('');
    paintMenu.value=skin;paintMenu.disabled=paints.length===1;
    const cameras:[StudyFocus,string][]=[
      ['gallery',local('总览','Overview','全景')],['front',local('正面','Front','正面')],
      ['side',local('侧面','Side','側面')],['top',local('俯视','Top','上面')],['tail',local('后侧','Rear','後方')],
      ['nose',air?local('座舱','Canopy','キャノピー'):local('车顶','Roof','車体上部')],
      ['detail',air?local('机尾特写','Tail close-up','機尾拡大'):local('履带特写','Tracks','履帯拡大')]
    ];
    if(air)cameras.splice(6,0,['cheek',id==='b1a'?local('机鼻侧面','Nose side','機首側面'):local('进气口','Intakes','吸気口')],['belly',local('尾部机腹','Aft underside','後部下面')]);
    $('.ag-cameras').innerHTML=cameras.map(([key,text])=>'<button data-focus="'+key+'">'+text+'</button>').join('');
    preset(air===wasAir?camera.focus:'gallery');
    loadMesh();
  }
  function cycle(dir:number){show(entries[(entries.indexOf(id)+dir+entries.length)%entries.length]);}
  function zoom(ratio:number){camera.zoom=bound(camera.zoom*ratio,.55,5);queue();}
  menu.onchange=()=>show(menu.value);
  paintMenu.onchange=()=>{skin=studySkin(id,paintMenu.value);if(studyJets.includes(id)){settings.skins[id]=skin;saveSettings();}loadMesh();};
  e('air',()=>{if(entries!==studyJets)show(studyJets[0]);});e('land',()=>{if(entries!==studyTanks)show(studyTanks[0]);});
  e('prev',()=>cycle(-1));e('next',()=>cycle(1));e('pan',()=>panState(!panning));
  e('reset',()=>{
    const changed=motion!=='neutral'||wings!=='none';
    motion='neutral';control.value='neutral';wings='none';wingMenu.value='none';canvasLabel();
    preset('gallery');if(changed)loadMesh();
  });e('minus',()=>zoom(.8));e('plus',()=>zoom(1.25));
  $('.ag-cameras').onclick=event=>{const f=(event.target as HTMLElement).dataset.focus;if(f)preset(f as StudyFocus);};
  $('.ag-picks').onclick=event=>{const choice=(event.target as HTMLElement).dataset.study;if(choice)show(choice);};
  e('save',()=>{
    if(!current)return;
    const tmp=document.createElement('canvas');
    const ratio=screen.clientHeight/Math.max(1,screen.clientWidth);
    tmp.width=Math.max(1,Math.round(Math.min(2400,Math.sqrt(3400000/ratio))));tmp.height=Math.max(1,Math.round(tmp.width*ratio));
    current.model.draw(tmp,studioProjection(current,camera,tmp.width,tmp.height));
    const link=document.createElement('a');link.download='Steel-Horizon-'+id+'-'+skin+(wings==='none'?'':'-preview-'+wings)+'.png';
    link.href=tmp.toDataURL('image/png');link.click();
    tmp.width=tmp.height=1;
  });
  const shift=(x:number,y:number)=>{
    camera.dx=bound(camera.dx+x/Math.max(1,canvas.clientWidth),-2.5,2.5);
    camera.dy=bound(camera.dy+y/Math.max(1,canvas.clientHeight),-2.5,2.5);
  };
  const turn=(x:number,y:number)=>{
    camera.az+=x*.009;camera.elev=bound(camera.elev+y*.008,-1.57,1.57);
  };
  canvas.onpointerdown=event=>{
    if(event.button!==0&&event.button!==2||pointers.size>=2)return;
    event.preventDefault();canvas.focus({preventScroll:true});
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});canvas.setPointerCapture(event.pointerId);
  };
  canvas.onpointermove=event=>{
    const a=pointers.get(event.pointerId);if(!a)return;
    const b=[...pointers.values()].find(v=>v!==a),x=event.clientX,y=event.clientY;
    if(b){
      const len=Math.hypot(a.x-b.x,a.y-b.y);
      if(len>2)camera.zoom=bound(camera.zoom*Math.hypot(x-b.x,y-b.y)/len,.55,5);
      shift((x-a.x)/2,(y-a.y)/2);
    }else if(panning||event.shiftKey||event.buttons===2)shift(x-a.x,y-a.y);
    else turn(x-a.x,y-a.y);
    a.x=x;a.y=y;queue(true);
  };
  const end=(event:PointerEvent)=>{ if(pointers.delete(event.pointerId))queue(); };
  canvas.onpointerup=end;canvas.onpointercancel=end;canvas.onlostpointercapture=end;
  canvas.oncontextmenu=ev=>ev.preventDefault();
  canvas.ondblclick=()=>preset('gallery');
  canvas.addEventListener('wheel',evt=>{
    evt.preventDefault();camera.zoom=bound(camera.zoom*Math.exp(-.00135*evt.deltaY),.55,5);queue(true);
    clearTimeout(wheelDone);wheelDone=window.setTimeout(()=>queue(),130);
  },{passive:false});
  function keys(event:KeyboardEvent){
    if(!live)return;
    if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();return;}
    if(event.target instanceof HTMLSelectElement)return;
    const dx=event.key==='ArrowLeft'?-11:event.key==='ArrowRight'?11:0;
    const dy=event.key==='ArrowUp'?11:event.key==='ArrowDown'?-11:0;
    if(dx||dy){
      event.preventDefault();event.stopImmediatePropagation();
      if(panning)shift(dx*2,dy*2);else turn(dx,dy);queue();return;
    }
    if(event.key==='+'||event.key==='=')zoom(1.25);else if(event.key==='-')zoom(.8);
    else if(event.key==='0')preset('gallery');else return;
    event.preventDefault();event.stopImmediatePropagation();
  }
  const size=new ResizeObserver(()=>queue());size.observe(screen);
  function close(){
    if(!live)return;
    live=false;active=false;current=undefined;
    cancelAnimationFrame(loadFrame);cancelAnimationFrame(raf);clearTimeout(wheelDone);
    window.removeEventListener('keydown',keys,true);size.disconnect();pointers.clear();
    if(el.open&&el.close)el.close();el.remove();document.body.classList.remove('ag-view');document.documentElement.classList.remove('ag-view');
    if(prevFocus?.isConnected)prevFocus.focus({preventScroll:true});
    options.close?.();
  }
  e('back',close);
  el.oncancel=event=>{event.preventDefault();close();};
  el.onclose=close;
  window.addEventListener('keydown',keys,true);
  show(id,skin);
}
