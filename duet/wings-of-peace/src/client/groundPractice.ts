import * as T from 'three';
import {createBuildingMapPanel,MAP_CARDS} from './buildingMissionMaps';
import {districtBuildings} from './districtYard';
import {GroundState,turnDelta,type Ride,type FootControl} from './groundState';
import {SlateCabin} from './render/slateCabin';
import {GroundRange} from './groundRange';
import {guideGroundRides,type WalkGuide} from './groundGuide';
import {createGroundCrew,type CrewGear} from './groundCrew';
import {getLang} from './i18n';
import {FrameMeter} from './frameMeter';
import {FieldSurvey,surveyPosts,type SurveyId,AirGatePractice,airGateSplits,airGates,InspectionCourse,LandingPractice,courseZones,courseTime,groundModes,inCourseZone,landingEntries,landingMarker,type GroundMode,type LandingEntry,type LandingResult,type AirCourseResult} from './groundCourse';
import {PracticeSound} from './practiceSound';
import {audio} from './audio';

const txt=(zh:string,en:string,ja:string)=>getLang()==='zh-CN'?zh:getLang()==='ja'?ja:en;
export const districtTitle=()=>txt('街区巡检','Depot district','街区点検');
export const offlineMissionsLabel=()=>txt('离线任务','Offline missions','オフライン任務');
export const districtBrief=()=>txt('三栋楼，三份任务图。徒步或驾车推开软门，在地面标记停稳签到。无需联网。','Three halls, three floor maps. Walk or drive through the soft shutters and stop at each floor marker. No connection needed.','3棟の図面を確認し、徒歩か車で扉を通って床の印で停止。接続は不要です。');
export const groundLabel=()=>txt('徒步换乘','Field relay','乗り換え訓練');
const names={
  tank:()=>txt('砾岩 · 训练坦克','Slate · Training tank','スレート・訓練戦車'),
  jet:()=>txt('红隼 · 练习机','Kestrel · Trainer','ケストレル・練習機'),
};
const targetName=(kind:Ride)=>kind==='tank'?txt('坦克','Tank','戦車'):txt('飞机','Aircraft','練習機');
const dress:Record<CrewGear,()=>string>={
  vest:()=>txt('反光背心','Hi-vis vest','反射ベスト'),
  pack:()=>txt('工具背包','Tool pack','工具バッグ'),
  binoculars:()=>txt('望远镜','Binoculars','双眼鏡')
};
const choices=['vest','pack','binoculars'] as const;
// Only cosmetic gear, walk assist and HUD density persist. Course and input state never do.
const preferencesKey='steel-ground-preferences-v1';
function readPreferences():{gear:CrewGear;preciseWalk:boolean;compactHints:boolean}{
  const defaults={gear:'vest' as CrewGear,preciseWalk:false,compactHints:false};
  try{
    const raw=window.localStorage.getItem(preferencesKey);
    if(!raw||raw.length>256)return defaults;
    const saved:unknown=JSON.parse(raw);
    if(typeof saved!=='object'||saved===null||Array.isArray(saved))return defaults;
    const {gear,preciseWalk,compactHints}=saved as Record<string,unknown>;
    return {
      gear:choices.find(choice=>choice===gear)??defaults.gear,
      preciseWalk:preciseWalk===true,compactHints:compactHints===true
    };
  }catch{return defaults;}
}
const modeTitle=(m:GroundMode)=>m==='district'?txt('楼内巡检','Depot tour','構内巡回'):m==='free'?txt('自由换乘','Free relay','自由走行'):
  m==='inspection'?txt('场地巡检','Apron check','コース点検'):
    m==='landing'?txt('降落练习','Landing drill','着陸練習'):
      m==='survey'?txt('徒步观察','Field notes','徒歩観察'):txt('飞行穿环','Sky rings','空中リング');
const surveyLabel=(id:SurveyId)=>id==='A'?txt('停机坪','Apron','エプロン'):
  id==='B'?txt('草坡','Meadow','草地'):txt('地平线','Horizon','地平線');
const entryTitle=(entry:LandingEntry)=>entry==='straight'
  ?txt('直线进近','Straight in','正面進入'):txt('偏侧进近','Offset entry','横ずれ進入');
function tag<K extends keyof HTMLElementTagNameMap>(el:K,cl:string,content=''){
  const e=document.createElement(el);e.className=cl;if(content)e.textContent=content;return e;
}
function button(name:string,cl:string,fn:(fromKeyboard:boolean)=>void){
  const b=tag('button',cl,name);b.type='button';
  b.onclick=e=>{
    // Keyboard and assistive-tech activation are non-pointer clicks. Keep
    // native focus for visible controls; callers can hand it to a new screen.
    const fromKeyboard=e.detail===0;
    fn(fromKeyboard);
    if(!fromKeyboard)b.blur();
  };
  return b;
}
function print(e:HTMLElement,text:string){if(e.textContent!==text)e.textContent=text}
const keyCodes=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',
  'ShiftLeft','ShiftRight','Space','KeyR','KeyE','KeyG','KeyC','KeyX','KeyB','KeyP','KeyV','Digit1','Digit2','Digit3','Enter','Escape','KeyI','KeyJ','KeyK','KeyL']);
type TapFlight='climb'|'coast'|'land';
const tapFlightModes=['climb','coast','land'] as const;
const verticalInputKeys=new Set(['KeyW','KeyS','ArrowUp','ArrowDown','Space','ShiftLeft','ShiftRight']);
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
// A local-only time for this exact course, not a shared leaderboard.
const inspectionRecordKey='steel-ground-inspection-v1';
function readInspectionRecord(){
  try{
    const time=Number(window.localStorage.getItem(inspectionRecordKey));
    if(time>0&&Number.isSafeInteger(Math.round(time*100)))return time;
  }catch{/* local storage can be blocked or unavailable for offline files */}
  return null;
}
const airRecordKey='steel-ground-rings-v1';
// Separate from apron records and from any network or matchmaking state.
function readAirRecord():readonly number[]|null{
  try{
    const raw=window.localStorage.getItem(airRecordKey);
    if(!raw)return null;
    const c:unknown=JSON.parse(raw);
    if(validAirRecord(c))return c;
  }catch{/* blocked or corrupt local storage */}
  return null;
}
function validAirRecord(c:unknown):c is readonly number[]{
  return Array.isArray(c)&&c.length===airGates.length&&c.every((v,i)=>Number.isSafeInteger(v)&&v>(c[i-1]??0));
}
const direction=['↑','↗','→','↘','↓','↙','←','↖'];

/** A self-contained solo room; the app's match, steering, server and HUD stay off. */
export class GroundPractice{
  private state=new GroundState();
  private range=new GroundRange();
  private crew=createGroundCrew();
  private cam=new T.PerspectiveCamera(54,1,.24,1100);
  private meter=new FrameMeter();
  private sound=new PracticeSound(audio);
  private root=tag('section','');
  private stats=tag('span','gp-stats');
  private status=tag('b','gp-status');
  private note=tag('span','gp-note');
  private compactHints=false;
  private compactButton=button(txt('简洁提示','Compact hints','簡潔なヒント'),'gp-compact',()=>{
    this.compactHints=!this.compactHints;this.savePreferences();this.sync();
  });
  private travel=tag('div','gp-travel');
  private selectors=tag('div','gp-choices');
  private gearButtons:HTMLButtonElement[]=[];
  private modes=tag('div','gp-modes');
  private modeBlurb=tag('p','gp-mode-blurb');
  private modeButtons:Record<GroundMode,HTMLButtonElement>={
    free:button(modeTitle('free'),'gp-mode',()=>this.setMode('free')),
    inspection:button(modeTitle('inspection'),'gp-mode',()=>this.setMode('inspection')),
    landing:button(modeTitle('landing'),'gp-mode',()=>this.setMode('landing')),
    'air-gates':button(modeTitle('air-gates'),'gp-mode',()=>this.setMode('air-gates')),
    district:button(modeTitle('district'),'gp-mode',()=>this.setMode('district')),
    survey:button(modeTitle('survey'),'gp-mode',()=>this.setMode('survey')),
  };
  private entry:LandingEntry='straight';
  private entries=tag('div','gp-entry-options');
  private entryButtons:Record<LandingEntry,HTMLButtonElement>={
    straight:button(entryTitle('straight'),'gp-entry',()=>this.setEntry('straight')),
    offset:button(entryTitle('offset'),'gp-entry',()=>this.setEntry('offset')),
  };
  private mode:GroundMode='free';
  private firstStart=true;
  private introStage=-1;
  private introOrigin={x:0,z:0,view:0,pitch:0};
  private intro=tag('div','gp-intro');
  private introCopy=tag('p','gp-intro-copy');
  private introOpen=button(txt('新手引导','Quick guide','初めてガイド'),'gp-intro-open',keyboard=>this.openIntro(keyboard));
  private introSkip=button('','gp-intro-skip',keyboard=>{
    this.introStage=-1;this.sync();
    if(!keyboard)return;
    // The Guide opener is hidden aboard a ride. Keep keyboard focus on
    // an action still available to the player, not on the hidden Skip.
    const target=!this.introOpen.hidden?this.introOpen:
      !this.step.hidden&&!this.step.disabled?this.step:this.center;
    target.focus({preventScroll:true});
  });
  private introStart=button(txt('新手出发','Learn by doing','初めての練習'),'gp-intro-start',keyboard=>{
    if(!this.firstStart||this.mode!=='free'||!this.state.choosing)return;
    this.start();this.openIntro(keyboard);
  });
  private course:InspectionCourse|null=null;
  private landing:LandingPractice|null=null;
  private airCourse:AirGatePractice|null=null;
  private survey:FieldSurvey|null=null;
  private get airborneDrill(){return !!(this.landing||this.airCourse);}
  private get finished(){return !!((this.directDistrict&&this.state.district?.gates.every(g=>g.logged))||this.course?.result||this.landing?.result||this.airCourse?.result||this.survey?.complete);}
  private best:number|null=readInspectionRecord();
  private newBest=false;
  private airBest:readonly number[]|null=null;
  private airBestBefore:readonly number[]|null=null;
  private airBestSaved=false;
  private newAirBest=false;
  private clock=tag('span','gp-clock');
  private score=tag('section','gp-score');
  private total=tag('strong','gp-score-total');
  private scoreNote=tag('p','gp-score-note');
  private scoreEyebrow=tag('small','');
  private scoreHeading=tag('h2','');
  private scoreTiming=tag('dl','gp-splits');
  private airCompare=tag('p','gp-air-compare',txt('各段与原最佳对比','Splits vs. prior best','従来ベストとの区間比較'));
  private airTiming=tag('dl','gp-splits gp-air-splits');
  private airSplitRows=airGates.map(()=>{
    const value=tag('dd',''),time=tag('span','gp-air-time'),delta=tag('span','gp-air-delta');
    value.append(time,delta);
    return {value,time,delta};
  });
  private landingReview=tag('div','gp-landing-review');
  private landingPlot=tag('div','gp-landing-plot');
  private landingContact=tag('span','gp-landing-contact','●');
  private landingStop=tag('span','gp-landing-stop','□');
  private landingContactText=tag('dd','gp-landing-contact-text');
  private landingStopText=tag('dd','gp-landing-stop-text');
  private districtExit=button(txt('返回','Back','戻る'),'gp-district-exit',()=>this.exit());
  private scoreFree=button(modeTitle('free'),'gp-free',keyboard=>this.retry('free',keyboard));
  private scoreModes=button(txt('选择其他练习','Choose another drill','別の練習を選ぶ'),'gp-score-modes',keyboard=>this.chooseAfterScore(keyboard));
  private scoreRetry=button(txt('再跑一次','Run again','再挑戦'),'gp-retry',keyboard=>this.retry(this.mode,keyboard));
  private splits=[tag('dd',''),tag('dd',''),tag('dd','')];
  private dock=tag('div','gp-dock');
  private maps:ReturnType<typeof createBuildingMapPanel>|null=null;
  private districtMap=button(txt('建筑任务图','Building maps','建物マップ'),'gp-district-map',()=>{
    const s=this.state,y=s.district;if(!y||s.choosing||s.transfer)return;
    this.clear();this.sound.stop();
    this.maps??=createBuildingMapPanel({container:this.root,locale:getLang,onClose:()=>this.clear()});
    this.maps.open(districtBuildings[y.nearest(s.active?s.rides[s.active]:s.foot)].id);
  });
  private surveyRoute=tag('div','gp-survey-route');
  private scan=tag('details','gp-scope');
  private scanNear=true;
  private scanQuick=false;
  private scanSummary=tag('summary','',txt('训练路线扫描','Training route scan','練習ルートスキャン'));
  private scanMarks=surveyPosts.map(p=>tag('span','gp-scope-mark',p.id));
  private scanPlot=tag('div','gp-scope-plot');
  private scanCaption=tag('p','gp-scope-caption');
  private scanMode=button('','gp-scope-mode',()=>{this.scanQuick=!this.scanQuick;this.drawScan()});
  private scanRange=button('','gp-scope-range',()=>{this.scanNear=!this.scanNear;this.drawScan()});
  private surveyButtons=surveyPosts.map(post=>button('', 'gp-survey-stop',()=>this.pinSurveyPost(post.id)));
  private routeInfo=tag('div','gp-objective');
  private landingProgress=tag('div','gp-landing-progress');
  private ringProgress=tag('div','gp-ring-progress');
  private ringChips=airGates.map(()=>tag('span','gp-ring-chip'));
  private gateHeight=tag('div','gp-gate-height');
  private gateHeightText=tag('span','gp-gate-height-text');
  private gateHeightBand=tag('span','gp-gate-height-band');
  private gateHeightMarker=tag('i','gp-gate-height-marker');
  private retryBButton=button(txt('重试 B','Retry B','Bをやり直す'),'gp-retry-b',()=>this.retryB());
  private retryLandingButton=button(txt('重新进近','Restart approach','進入からやり直す'),'gp-restart-landing',()=>this.retryLanding());
  private retryAirButton=button(txt('从头飞','Restart rings','最初から'),'gp-restart-air',()=>this.requestRestart('air'));
  private resetButton=button(txt('重置','Reset','リセット'),'gp-reset',()=>this.requestRestart('reset'));
  private restartArm:{kind:'air'|'reset';until:number}|null=null;
  private targets=tag('div','gp-targets');
  private flightTools=tag('div','gp-flight-tools');
  private tapControls=button(txt('单指飞行','One-touch flight','片手で操作'),'gp-flight-toggle',()=>this.toggleTapFlight());
  private tapEnabled=false;
  private tapFlight:TapFlight='coast';
  private tapGroup=tag('div','gp-flight-pad');
  private holdGroup=tag('div','gp-row');
  private tapButtons:Record<TapFlight,HTMLButtonElement>={
    climb:button(txt('升高','Climb','上昇'),'gp-fly-action',()=>this.setTapFlight('climb')),
    coast:button(txt('松开','Release','解除'),'gp-fly-action',()=>this.setTapFlight('coast')),
    land:button(txt('降停','Land','着陸'),'gp-fly-action',()=>this.setTapFlight('land')),
  };
  private target:Ride='tank';
  private stampCount=0;
  private targetButtons:Record<Ride,HTMLButtonElement>={
    tank:button('','gp-target',()=>this.mark('tank')),
    jet:button('','gp-target',()=>this.mark('jet')),
  };
  private step=button('','gp-use',()=>this.interact());
  private handoverNotice=tag('span','gp-handover-notice');
  private cabin:SlateCabin|null=null;
  private cabinOn=false;
  private cabinSwitch=button(txt('驾驶位','Cab','運転席'),'gp-cab',()=>this.toggleCab());
  private rearView=false;
  private rear=button(txt('看车后','Look back','後方を見る'),'gp-rear',()=>this.toggleRear());
  private center=button(txt('视角回正','Recentre','視点リセット'),'gp-center',()=>this.centre());
  private outfit=button('','gp-outfit',keyboard=>{
    this.state.changeGear();this.clear();this.sync();
    if(keyboard)this.gearButtons.find(b=>b.dataset.gear===this.state.gear)?.focus();
  });
  private joystick=tag('div','gp-stick');
  private thumb=tag('i','gp-thumb');
  private lift=tag('button','gp-lift');
  private lower=tag('button','gp-lower');
  private preciseWalk=false;
  private pace=button(txt('慢走','Walk','歩き'),'gp-pace',()=>this.togglePace());
  private title=tag('b','gp-title',groundLabel());
  private trail=tag('div','gp-trail');
  private held=new Set<string>();
  private down=new Map<number,{type:'move'|'look'|'lift'|'lower';el:HTMLElement;x:number;y:number;r:number}>();
  private controls:FootControl={forward:0,right:0,run:false,lift:0};
  // Foreground walk input only; never replay a stale command after blur or a map.
  private priorWalk={forward:0,right:0,run:false,view:NaN};
  private stick={forward:0,right:0};
  private padKey:{code:string;type:'lift'|'lower'}|null=null;
  private yaw=0;
  private height=0;
  private cX=0;
  private cY=0;
  private cZ=0;
  private soft=false;
  private width=0;
  private heightPx=0;
  private disposed=false;
  private lastChoosing=false;
  private suitAz=0;
  private rigTime=0;
  private onBlur=()=>{this.clear();this.sound.stop();};
  private release=(id:number)=>{
    const old=this.down.get(id);if(!old)return;
    this.priorWalk.view=NaN;
    this.down.delete(id);
    if(old.el.hasPointerCapture?.(id))old.el.releasePointerCapture(id);
    if(old.type==='move'){this.stick.forward=this.stick.right=0;this.thumb.style.transform='';}
    if(old.type==='lift'||old.type==='lower')old.el.classList.remove('gp-lit');
  };
  private clear=()=>{
    this.priorWalk.view=NaN;
    this.tapFlight='coast';
    this.restartArm=null;
    if(this.cabinOn){this.cabinOn=false;this.soft=false;}
    this.rearView=false;
    this.padKey=null;
    this.held.clear();for(const id of [...this.down.keys()])this.release(id);
    this.state.halt();
  };
  private onKey=(e:KeyboardEvent)=>{
    if(this.disposed||this.maps?.isOpen)return;
    // Clear a released key even if focus or a modifier changed after keydown.
    if(e.type==='keyup'){
      if(this.held.has(e.code))this.priorWalk.view=NaN;
      this.held.delete(e.code);
      if(this.padKey?.code===e.code)this.padKey=null;
      if(e.code==='MetaLeft'||e.code==='MetaRight')this.held.clear();
      return;
    }
    if(document.hidden||!keyCodes.has(e.code)||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
    if((e.code==='Space'||e.code==='Enter')&&(e.target instanceof HTMLButtonElement||e.target===this.scanSummary))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat)return;
    this.priorWalk.view=NaN;
    if(e.code==='Escape'){this.exit();return;}
    const s=this.state;
    if(e.code==='KeyR'){this.requestRestart('reset');return;}
    if(s.transfer)return;
    if(e.code==='KeyB'){if(this.airCourse)this.requestRestart('air');else if(this.landing)this.retryLanding();else this.retryB();return;}
    if(this.finished&&e.code==='Enter'){this.retry(this.mode,true);return;}
    if(this.finished)return;
    if(s.choosing){
      if(e.code==='Enter'||e.code==='KeyE')this.start();
      else if(e.code.startsWith('Digit'))this.choose(choices[Number(e.code.slice(5))-1]);
      return;
    }
    if(e.code==='KeyE'||e.code==='Enter'){this.interact();return;}
    if(e.code==='KeyG'&&!s.active){s.changeGear();this.clear();this.sync();return;}
    if(this.survey&&e.code.startsWith('Digit')){
      const post=surveyPosts[Number(e.code.slice(5))-1];
      if(post)this.pinSurveyPost(post.id);
      return;
    }
    if(!s.active&&(e.code==='Digit1'||e.code==='Digit2')){
      this.mark(e.code==='Digit1'?'tank':'jet');return;
    }
    if(e.code==='KeyC'){this.centre();return;}
    if(e.code==='KeyP'){this.togglePace();return;}
    if(e.code==='KeyX'){this.toggleCab();return;}
    if(e.code==='KeyV'){this.toggleRear();return;}
    if(this.state.active==='jet'&&verticalInputKeys.has(e.code)){
      // A deliberate manual command always overrides a retained touch command.
      this.tapFlight='coast';
    }
    this.held.add(e.code);
  };
  constructor(private renderer:T.WebGLRenderer,private canvas:HTMLCanvasElement,private exit:()=>void,private readonly directDistrict=false){
    try{
      this.range.scene.add(this.crew.root);
      this.setup();
      this.bindPad(this.joystick,'move');
      this.bindPad(this.lift,'lift');
      this.bindPad(this.lower,'lower');
      this.bindPad(this.root,'look');
      const preferences=readPreferences();
      this.preciseWalk=preferences.preciseWalk;this.compactHints=preferences.compactHints;
      this.choose(preferences.gear,false);
      (canvas.parentElement??document.body).append(this.root);
      window.addEventListener('keydown',this.onKey,{capture:true});
      window.addEventListener('keyup',this.onKey,{capture:true});
      window.addEventListener('blur',this.onBlur);
      window.addEventListener('pagehide',this.onBlur);
      document.addEventListener('visibilitychange',this.onBlur);
      if(this.directDistrict){this.root.dataset.direct='district';this.setMode('district');this.start();}
      this.resize();this.sync();this.frame(0);
    }catch(error){this.dispose();throw error;}
  }
  private setup(){
    this.root.id='ground-practice';
    this.root.setAttribute('aria-label',groundLabel());
    const heading=tag('header','gp-head'),info=tag('div','gp-info'),actions=tag('div','gp-actions');
    this.status.setAttribute('role','status');
    info.append(this.title,this.stats,this.clock);
    actions.append(this.outfit,
      this.resetButton,
      button(txt('返回','Back','戻る'),'gp-exit',this.exit));
    heading.append(info,actions);
    const panel=tag('div','gp-kit');
    const name=tag('h2','',txt('选择装具','Pick your kit','装備を選択'));
    for(const [i,g] of choices.entries()){
      const b=button((i+1)+'  '+dress[g](),'gp-choice',()=>this.choose(g));
      b.dataset.gear=g;this.gearButtons.push(b);this.selectors.append(b);
    }
    this.modes.setAttribute('role','group');
    this.modes.setAttribute('aria-label',txt('练习方式','Practice mode','練習モード'));
    for(const mode of groundModes)this.modes.append(this.modeButtons[mode]);
    this.entries.setAttribute('role','group');
    this.entries.setAttribute('aria-label',txt('练习起点','Starting approach','進入開始位置'));
    for(const entry of landingEntries)this.entries.append(this.entryButtons[entry]);
    this.setEntry('straight');
    const kitActions=tag('div','gp-kit-actions');
    this.compactButton.title=txt('隐藏操作说明，保留目标、状态和成绩。','Hide control hints; keep objectives, status and results.','操作案内を隠し、目標・状態・結果を残します。');
    kitActions.append(this.compactButton,this.introStart,button(txt('出发  ↗','Start  ↗','スタート  ↗'),'gp-go',keyboard=>this.start(keyboard)));
    panel.append(tag('small','',txt('单人  /  无武装','SOLO  /  UNARMED','ソロ  /  非武装')),
      this.modes,this.modeBlurb,this.entries,name,this.selectors,kitActions);
    this.setMode('free');
    this.score.setAttribute('aria-label',txt('巡检成绩','Inspection result','点検結果'));
    this.score.tabIndex=-1;
    this.total.id='gp-score-total';this.scoreNote.id='gp-score-best';
    this.score.setAttribute('aria-describedby','gp-score-total gp-score-best');
    const labels=[txt('跑步及上车','Approach and board','戦車へ移動・乗車'),txt('驶入 A 并下车','Park at A','Aで停車'),txt('换乘并降落 B','Switch, fly and park at B','Bで着陸')];
    this.splits.forEach((d,i)=>this.scoreTiming.append(tag('dt','',labels[i]),d));
    this.airTiming.id='gp-air-splits';
    this.airTiming.setAttribute('aria-label',txt('各段用时','Ring splits','区間タイム'));
    this.airSplitRows.forEach(({value},i)=>{
      const from=i===0?txt('出发','Start','スタート'):txt('环 '+i,'Ring '+i,'リング '+i);
      const to=txt('环 '+(i+1),'Ring '+(i+1),'リング '+(i+1));
      this.airTiming.append(tag('dt','',from+' → '+to),value);
    });
    this.landingPlot.setAttribute('aria-hidden','true');
    this.landingPlot.append(tag('span','gp-landing-zone','B'),this.landingStop,this.landingContact);
    const debrief=tag('dl','gp-landing-readings');debrief.id='gp-landing-readings';
    debrief.append(tag('dt','gp-contact-key',txt('接地点','Touchdown','接地点')),this.landingContactText,
      tag('dt','gp-stop-key',txt('停稳点','Stopped','停止位置')),this.landingStopText);
    this.landingReview.append(this.landingPlot,debrief);
    const end=tag('div','gp-score-links');
    end.append(this.scoreRetry,this.scoreFree,this.scoreModes,this.districtExit);
    this.score.append(this.scoreEyebrow,this.scoreHeading,this.total,this.scoreNote,this.scoreTiming,this.airCompare,this.airTiming,this.landingReview,end);
    this.targets.setAttribute('role','group');
    this.targets.setAttribute('aria-label',txt('选一个目的地','Select a ride to follow','案内先を選択'));
    for(const k of ['tank','jet'] as const){
      this.targetButtons[k].dataset.ride=k;
      this.targets.append(this.targetButtons[k]);
    }
    this.retryBButton.setAttribute('aria-keyshortcuts','B');
    this.retryBButton.title=txt('保留 A 和用时；此次不参与最快纪录。','Keep station A and elapsed time; retried runs do not set records.','Aと経過時間を保持。最速記録の対象外。');
    this.tapControls.title=txt('起飞和降停不用同时按住摇杆；摇杆左右仍可转向。','Tap a command once. The stick still steers left and right.','タップで上昇・水平・着陸を保持。左右はスティックで操作。');
    this.retryLandingButton.setAttribute('aria-keyshortcuts','B');
    this.retryLandingButton.title=txt('回到同一个起点，不影响巡检纪录。','Return to the same start, without changing inspection records.','同じ開始位置へ。点検記録には影響しません。');
    this.retryAirButton.setAttribute('aria-keyshortcuts','B');
    this.flightTools.append(this.retryBButton,this.retryLandingButton,this.retryAirButton,this.tapControls);
    this.surveyRoute.setAttribute('role','group');
    this.surveyRoute.setAttribute('aria-label',txt('指定观察点，再按恢复就近','Pin a post, or press it again for nearest','観察先を選択、再押下で最寄りへ'));
    this.surveyRoute.append(...this.surveyButtons);
    this.scanPlot.setAttribute('aria-hidden','true');
    this.scanPlot.append(tag('i','gp-scope-sweep'),...this.scanMarks);
    this.scan.append(this.scanSummary,this.scanMode,this.scanRange,this.scanPlot,this.scanCaption);
    this.scan.ontoggle=()=>this.drawScan();
    this.gateHeightBand.setAttribute('aria-hidden','true');
    this.gateHeightBand.append(this.gateHeightMarker);
    this.gateHeight.append(this.gateHeightText,this.gateHeightBand);
    this.ringProgress.setAttribute('role','group');
    this.ringProgress.setAttribute('aria-label',txt('各环用时','Ring split times','各リングの区間タイム'));
    this.ringProgress.append(...this.ringChips);
    this.landingProgress.setAttribute('role','status');
    this.landingProgress.setAttribute('aria-atomic','true');
    this.introCopy.setAttribute('role','status');
    this.introCopy.setAttribute('aria-atomic','true');
    this.intro.append(this.introCopy,this.introSkip);
    this.travel.append(this.status,this.targets,this.introOpen,this.intro,this.routeInfo,this.landingProgress,this.ringProgress,this.gateHeight,this.surveyRoute,this.districtMap,this.scan,this.flightTools,this.note);
    this.joystick.setAttribute('aria-label',txt('移动摇杆','Movement stick','移動スティック'));
    this.joystick.append(this.thumb);
    const right=tag('div','gp-right');
    this.pace.setAttribute('aria-keyshortcuts','P');
    this.pace.title=txt('摇杆推到底也保持步行；按跑步仍可冲刺。','Keep full stick at walking pace; hold Run to sprint.','スティックを倒し切っても歩行。走るを押し続けるとダッシュ。');
    this.holdGroup.append(this.lift,this.lower,this.pace);
    for(const [el,type] of [[this.lift,'lift'],[this.lower,'lower']] as const){
      el.type='button';
      el.addEventListener('keydown',e=>{
        if(e.code!=='Space'&&e.code!=='Enter')return;
        if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
        if(this.disposed||document.hidden||this.state.choosing||this.state.transfer||this.finished||el.disabled||el.hidden)return;
        if(this.state.active==='jet'?this.tapEnabled:type==='lower')return;
        e.preventDefault();
        if(!e.repeat&&!this.padKey)this.padKey={code:e.code,type};
      });
      el.addEventListener('blur',()=>{if(this.padKey?.type===type)this.padKey=null;});
    }
    this.tapGroup.setAttribute('role','group');
    this.tapGroup.setAttribute('aria-label',txt('点按选择飞行状态','Tap a flight command','タップで飛行状態を選択'));
    for(const mode of tapFlightModes){this.tapButtons[mode].dataset.flight=mode;this.tapGroup.append(this.tapButtons[mode]);}
    this.tapButtons.climb.title=txt('加速并抬升','Accelerate and climb','加速して上昇');
    this.tapButtons.coast.title=txt('取消保持中的加速或升降','Cancel the held flight input','保持中の入力を解除');
    this.tapButtons.land.title=txt('仅降低高度并刹车，需自己对准场地','Descend and brake only; line up the strip yourself','降下とブレーキのみ。進入方向は手動。');
    const cameras=tag('div','gp-row gp-cameras');
    this.center.setAttribute('aria-keyshortcuts','C');
    this.center.title=txt('J/L 左右看 · I/K 上下看 · C 回正','J/L look left/right · I/K look up/down · C recentres','J/L 左右・I/K 上下・C 視点リセット');
    this.rear.setAttribute('aria-keyshortcuts','V');
    this.rear.title=txt('仅转动镜头，行驶方向不变。','Camera only; steering direction stays the same.','カメラだけ回転、操舵方向は変わりません。');
    this.cabinSwitch.setAttribute('aria-keyshortcuts','X');
    this.cabinSwitch.title=txt('切换巡检车驾驶位 / 外部视角','Switch crawler cab / exterior','運転席と外観を切り替え');
    cameras.append(this.center,this.rear,this.cabinSwitch);
    this.handoverNotice.setAttribute('role','status');
    this.handoverNotice.setAttribute('aria-atomic','true');
    right.append(this.step,this.handoverNotice,this.holdGroup,this.tapGroup,cameras);
    this.dock.append(this.joystick,right);
    this.root.append(heading,panel,this.travel,this.dock,this.trail,this.score);
  }
  private toggleCab(){
    const s=this.state;
    if(s.active!=='tank'||s.transfer||s.choosing||this.finished||this.maps?.isOpen)return;
    if(!this.cabin){this.cabin=new SlateCabin();this.range.scene.add(this.cabin.root);}
    this.centre();this.cabinOn=!this.cabinOn;this.soft=false;this.sync();
  }
  private moveLook(dx:number,dy:number){
    this.state.look(dx,dy);
    if(this.cabinOn){this.state.view=clamp(this.state.view,-1.03,1.03);this.state.pitch=clamp(this.state.pitch,-.16,.28);}
  }
  private toggleRear(){
    if(this.state.active!=='tank'||this.state.transfer||this.finished)return;
    if(this.cabinOn){this.cabinOn=false;this.soft=false;this.centre();}
    this.rearView=!this.rearView;this.sync();
  }
  private centre(){
    this.rearView=false;
    for(const [id,p] of this.down)if(p.type==='look')this.release(id);
    this.state.view=this.state.active?0:this.state.foot.yaw;this.state.pitch=0;
  }
  private reset(){
    this.maps?.close();
    this.newBest=false;this.newAirBest=false;this.airBestBefore=null;
    this.introStage=-1;this.course=null;this.landing=null;this.airCourse=null;this.survey=null;this.firstStart=true;this.target='tank';this.stampCount=0;
    this.state.reset();this.clear();this.sound.stop();this.soft=false;
    this.choose(this.state.gear);this.sync();
  }
  private savePreferences(){
    const {gear}=this.state;
    try{
      window.localStorage.setItem(preferencesKey,JSON.stringify({gear,preciseWalk:this.preciseWalk,...(this.compactHints?{compactHints:true}:{})}));
    }catch{/* keep the choice for this session if storage is unavailable */}
  }
  private choose(g:CrewGear,remember=true){
    if(!g||!this.state.choosing)return;
    const changed=g!==this.state.gear;
    this.state.outfit(g);
    if(changed&&remember)this.savePreferences();
    this.crew.setGear(g);this.suitAz=g==='pack'?Math.PI-.3:.35;
    this.gearButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.gear===g)));
  }
  private setMode(mode:GroundMode){
    if(!this.firstStart||!this.state.choosing)return;
    this.mode=mode;
    this.introStart.hidden=mode!=='free';
    for(const k of groundModes)this.modeButtons[k].setAttribute('aria-pressed',String(k===mode));
    print(this.modeBlurb,mode==='district'?txt('走路或驾驶训练坦克，推开三栋工棚的软门。在图上找任务点，停稳半秒签到。','Walk or drive through three soft shutters. Find the marked floor spots and stop for half a second.','徒歩か訓練車で3棟のソフトシャッターへ。地図の印で半秒止まって受付。'):mode==='free'?
      txt('沿箭头换乘，停稳后离开，收集两枚印章。','Follow the arrows, try both rides and stop before stepping out.','矢印をたどり、停止して降りるとスタンプ獲得。'):
      mode==='inspection'?txt('计时挑战：在 A 停好坦克，再驾驶飞机降落 B。','Timed route: park the tank at A, then land the trainer at B.','タイム計測：Aで停車、Bで着陸。'):
        mode==='landing'?txt('从空中开始，手动在青色 B 区内着陆并停稳。不计时。','Start airborne. Land and stop in teal zone B. Untimed.','空中から開始。青いB区画に着陸して停止。タイム計測なし。'):
          mode==='survey'?txt('任意顺序走到三个观察标牌，停稳后记一笔。不计时。','Visit three observation posts in any order. Stop to log each one. Untimed.','3つの観察地点を自由な順に訪れ、止まって記録。タイム計測なし。'):
          txt('从空中出发，自己转向，依次飞过三个亮起的圆环。','Start in the air. Steer through three rings as they light up.','空中から開始。旋回を操作し、光るリングを順に3つ通過。'));
    this.entries.hidden=mode!=='landing';
  }
  private setEntry(entry:LandingEntry){
    if(!this.firstStart||!this.state.choosing)return;
    this.entry=entry;
    for(const k of landingEntries)this.entryButtons[k].setAttribute('aria-pressed',String(k===entry));
  }
  private start(focusWalk=false){
    if(this.firstStart){
      if(this.mode==='district')this.state.startDistrict();
      if(this.mode==='survey'){
        this.survey=new FieldSurvey();
        this.state.foot.yaw=this.state.view=Math.PI;
      }
      if(this.mode==='inspection'){
        this.refreshBest();
        this.course=new InspectionCourse(this.best);
      }
      if(this.mode==='landing'){
        this.landing=new LandingPractice(this.state,this.entry);
        this.target='jet';
      }
      if(this.mode==='air-gates'){
        this.refreshAirBest();
        this.airCourse=new AirGatePractice(this.state);
        this.target='jet';
      }
    }
    this.firstStart=false;
    this.state.begin();this.clear();this.soft=false;this.sync();
    if(focusWalk){
      const target=this.targetButtons[this.target];
      (this.state.district?this.districtMap:this.survey?this.center:this.airCourse?this.retryAirButton:this.landing?this.retryLandingButton:target.disabled?this.outfit:target).focus({preventScroll:true});
    }
  }
  private refreshBest(){
    const saved=readInspectionRecord();
    if(saved!==null)this.best=Math.min(this.best??Infinity,saved);
  }
  private rememberFinish(course:InspectionCourse){
    if(!course.result||course.retries!==0)return;
    this.refreshBest();
    const time=course.result.time;
    if(time>0&&time<(this.best??Infinity)){
      this.best=time;
      this.newBest=true;
      try{window.localStorage.setItem(inspectionRecordKey,String(time));}catch{/* keep this session's result */}
    }
  }
  private retryB(){
    if(!this.course?.retryB(this.state))return;
    this.target='jet';this.clear();this.sound.stop();this.soft=false;this.sync();
  }
  private retryLanding(){
    if(!this.landing||this.state.choosing||this.state.transfer)return;
    const wasOnScore=this.finished;
    this.landing=new LandingPractice(this.state,this.entry);
    this.clear();this.sound.stop();this.soft=false;this.sync();
    if(wasOnScore)this.retryLandingButton.focus({preventScroll:true});
  }
  private refreshAirBest(){
    const saved=readAirRecord();
    if(saved&&saved.at(-1)!<=(this.airBest?.at(-1)??Infinity)){
      this.airBest=saved;this.airBestSaved=true;
    }
  }
  private rememberAirFinish(r:AirCourseResult){
    this.refreshAirBest();
    this.airBestBefore=this.airBest;
    if(!r.complete||!validAirRecord(r.crossings))return;
    if(r.crossings.at(-1)!<(this.airBest?.at(-1)??Infinity)){
      this.airBest=[...r.crossings];this.newAirBest=true;this.airBestSaved=false;
      try{
        window.localStorage.setItem(airRecordKey,JSON.stringify(this.airBest));
        this.airBestSaved=true;
      }catch{/* use this session's result without claiming it was saved */}
    }
  }
  private requestRestart(kind:'air'|'reset'){
    const air=this.airCourse;
    // Protect an active timed run once it has cleared a ring. Debrief and early restarts remain immediate.
    if(air&&air.count>0&&!air.result&&!this.state.choosing&&!this.state.transfer){
      if(this.restartArm?.kind!==kind||this.restartArm.until<=air.elapsed){
        this.restartArm={kind,until:air.elapsed+4};this.sync();return;
      }
    }
    this.restartArm=null;
    if(kind==='reset'){if(this.directDistrict)this.retry('district');else this.reset();}else this.retryAir();
  }
  private retryAir(){
    if(!this.airCourse||this.state.choosing||this.state.transfer)return;
    const wasOnScore=this.finished;
    this.refreshAirBest();this.newAirBest=false;this.airBestBefore=null;
    this.airCourse=new AirGatePractice(this.state);
    this.clear();this.sound.stop();this.soft=false;this.sync();
    if(wasOnScore)this.retryAirButton.focus({preventScroll:true});
  }
  private chooseAfterScore(keyboard:boolean){
    if(!this.finished)return;
    const mode=this.mode;
    this.reset();this.setMode(mode);
    // Do not auto-launch anything or overwrite the last completed result.
    // The previous drill is the starting selection so both retry and switch remain easy.
    if(keyboard)this.modeButtons[mode].focus({preventScroll:true});
  }
  private retry(mode:GroundMode=this.mode,focusWalk=false){this.reset();this.setMode(mode);this.start(focusWalk);}
  private togglePace(){
    if(this.state.active||this.state.transfer||this.state.choosing||this.finished)return;
    this.preciseWalk=!this.preciseWalk;this.savePreferences();this.sync();
  }
  private toggleTapFlight(){
    if(this.state.active!=='jet'||this.state.transfer)return;
    this.clear();this.tapEnabled=!this.tapEnabled;this.sync();
  }
  private setTapFlight(mode:TapFlight){
    if(!this.tapEnabled||this.state.active!=='jet'||this.state.transfer)return;
    const next=mode===this.tapFlight?'coast':mode;
    this.clear();this.tapFlight=next;this.sync();
  }
  private mark(kind:Ride){
    if(this.state.active||this.state.transfer||this.state.choosing||this.finished||this.state.district||this.airborneDrill||this.survey)return;
    this.target=kind;this.sync();
  }
  private interact(){
    if(this.finished||this.airborneDrill)return;
    if(this.survey){
      if(this.survey.log(this.state)){if(this.survey.complete)this.clear();this.sync();}
      return;
    }
    if(!this.state.swap(this.target))return;
    this.clear();this.sync();
  }
  private bindPad(el:HTMLElement,type:'move'|'look'|'lift'|'lower'){
    const moved=(e:PointerEvent)=>{
      const p=this.down.get(e.pointerId);if(!p||p.el!==el)return;
      // If the browser missed a mouse release, a hover must not keep
      // steering or looking. Touch/pen still use their capture lifecycle.
      if(e.type==='pointermove'&&e.pointerType==='mouse'&&(e.buttons&1)===0){
        this.release(e.pointerId);return;
      }
      const dx=e.clientX-p.x,dy=p.type==='move'&&this.tapEnabled&&this.state.active==='jet'?0:e.clientY-p.y;
      if(p.type==='move'){
        const d=Math.hypot(dx,dy),l=clamp((d/p.r-.09)/.87,0,1)/Math.max(d,.001);
        if(this.stick.right!==dx*l||this.stick.forward!==-dy*l)this.priorWalk.view=NaN;
        this.stick.right=dx*l;this.stick.forward=-dy*l;
        this.thumb.style.transform='translate('+(dx*l*p.r)+'px,'+(dy*l*p.r)+'px)';
      }else if(p.type==='look'){
        if(this.state.choosing)this.suitAz-=dx*.009;
        else this.moveLook(dx*.005,dy*.004);
        p.x=e.clientX;p.y=e.clientY;
      }
    };
    el.addEventListener('pointerdown',e=>{
      if(document.hidden||this.maps?.isOpen||e.button!==0||this.state.transfer||this.finished||this.down.has(e.pointerId))return;
      if(type==='look'&&(e.target as Element).closest('button,.gp-kit,.gp-stick,.gp-score'))return;
      if((type==='lift'||type==='lower')&&this.state.active==='jet'&&this.tapEnabled)return;
      for(const p of this.down.values())if(p.type===type)return;
      e.preventDefault();e.stopPropagation();el.setPointerCapture(e.pointerId);
      const b=el.getBoundingClientRect();
      this.down.set(e.pointerId,{type,el,x:type==='move'?b.left+b.width/2:e.clientX,y:type==='move'?b.top+b.height/2:e.clientY,r:Math.max(1,b.width*.34)});
      if(type==='lift'||type==='lower')el.classList.add('gp-lit');
      moved(e);
    });
    el.addEventListener('pointermove',moved);
    const up=(e:PointerEvent)=>{if(this.down.get(e.pointerId)?.el===el)this.release(e.pointerId)};
    el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('lostpointercapture',up);
  }
  private input(){
    const k=this.held,c=this.controls;
    const on=(a:string,b:string)=>+(k.has(a)||k.has(b));
    const tapped=this.tapEnabled&&this.state.active==='jet';
    c.forward=clamp((tapped?0:this.stick.forward)+on('KeyW','ArrowUp')-on('KeyS','ArrowDown'),-1,1);
    c.right=clamp(this.stick.right+on('KeyD','ArrowRight')-on('KeyA','ArrowLeft'),-1,1);
    let up=k.has('Space')||this.padKey?.type==='lift',down=!!on('ShiftLeft','ShiftRight')||this.padKey?.type==='lower';
    for(const p of this.down.values()){
      if(p.type==='lift')up=true;
      if(p.type==='lower')down=true;
    }
    c.run=down||up||(!(this.preciseWalk&&!this.state.active)&&Math.hypot(this.stick.right,this.stick.forward)>.83);
    if(this.state.active==='tank'&&up){c.forward=0;c.right=0;}
    c.lift=+up-+down;
    if(tapped&&this.tapFlight!=='coast'){
      const lift=this.tapFlight==='climb'?1:-1;
      c.forward=lift;c.lift=lift;
    }
    return c;
  }
  private nav(r:Ride,g:WalkGuide|undefined,ready:boolean){
    const s=this.state,done=this.course?this.course.count>=(r==='tank'?1:2):s.badges[r];
    const name=(done?'✓ ':'')+targetName(r);
    if(ready)return name+'  '+txt('在此','Here','到着');
    if(!g)return name+'  ·';
    const p=g.points[1],angle=turnDelta(s.view,Math.atan2(p.x-s.foot.x,p.z-s.foot.z));
    return name+'  '+direction[(Math.round(angle*4/Math.PI)+8)%8]+'  '+Math.ceil(g.length)+' m';
  }
  private courseHint(active:Ride|null){
    const c=this.course,s=this.state;
    if(!c||c.phase==='complete')return '';
    const ride=c.phase,z=courseZones[ride],stamp=z.letter;
    if(!active)return ride==='tank'?txt('第一站 A · 先上坦克','Station A · Board the tank','A地点・戦車に乗る'):
      c.justRetriedB?txt('A 已保留 · 重新登机','A kept · Board again','Aを保持・再搭乗'):
        txt('第二站 B · 换乘飞机','Station B · Switch to aircraft','B地点・練習機に乗る');
    if(active!==ride)return ride==='tank'?txt('先完成 A 站 · 换回坦克','Complete A first · Switch to tank','Aが先・戦車に乗り換え'):
      txt('A 已完成 · 请换乘飞机','A is done · Switch to aircraft','A完了・練習機に乗り換え');
    const v=s.rides[ride],inZone=inCourseZone(v,ride);
    if(s.canLeave&&inZone&&(ride==='tank'?s.qualified||s.badges.tank:c.touchedInZone))
      return txt(stamp+' 区已停稳 · 离开签到','Stopped at '+stamp+' · Get out to check in',stamp+'で停止・降りて記録');
    const a=turnDelta(v.yaw,Math.atan2(z.x-v.x,z.z-v.z)),arrow=direction[(Math.round(a*4/Math.PI)+8)%8];
    const target=stamp+' '+arrow+' '+Math.round(Math.hypot(z.x-v.x,z.z-v.z))+' m';
    if(ride==='tank')return inZone?txt('A 区 · 松开摇杆停车','A zone · Release the stick to stop','Aエリア・入力を離して停止'):
      txt('驶入黄框  ','Drive into the amber box  ','黄色い区画へ  ')+target;
    if(v.y===0&&c.touchdownAttempted&&!c.touchedInZone)
      return c.climbed?txt('落点不在 B · 可重试 B','Landed outside B · Retry available','Bの外に着陸・再挑戦できます'):
        txt('高度未到 4 米 · 可重试 B','Climb past 4 m first · Retry available','高度4m未達・再挑戦できます');
    if(v.y===0&&c.touchedInZone)
      return inZone?txt('已降在 B · 在框内停稳','Landed in B · Stop inside its lines','Bに着陸・枠内で停止'):
        txt('已滑出 B · 开回青框或重试','Rolled past B · Return inside or retry','Bの枠外・区画へ戻るか再挑戦');
    if(!c.climbed)return txt('沿跑道加速并升高  ','Accelerate and climb  ','滑走・上昇  ')+target;
    return txt('在青框内着陆  ','Land inside the teal box  ','青い区画に着陸  ')+target;
  }
  private syncLandingProgress(){
    const s=this.state;
    this.landingProgress.hidden=!this.landing||!!this.landing.result||s.choosing||s.active!=='jet'||!!s.transfer;
    if(this.landingProgress.hidden){print(this.landingProgress,'');return;}
    const contact=s.lastJetTouchdown;
    if(!contact){
      print(this.landingProgress,txt('接地：待完成 · 停稳：待完成','Touchdown: pending · Stop: pending','接地：未完了・停止：未完了'));
      return;
    }
    const touched=inCourseZone(contact,'jet'),inside=inCourseZone(s.rides.jet,'jet');
    print(this.landingProgress,(touched?txt('接地：B 内','Touchdown: in B','接地：B内'):txt('接地：B 外','Touchdown: outside B','接地：B外'))+
      (inside?txt(' · 滑行：B 内',' · Rolling: in B','・滑走：B内'):txt(' · 滑行：B 外',' · Rolling: outside B','・滑走：B外')));
  }
  private landingHint(){
    const s=this.state,v=s.rides.jet,z=courseZones.jet;
    if(s.lastJetTouchdown)return inCourseZone(s.lastJetTouchdown,'jet')?
      txt('接地点在 B · 在框内减速停稳','Touchdown in B · Brake and stop inside the box','B内に接地・枠内で減速して停止'):
      txt('接地点在 B 外 · 停稳看结果，或重新进近','Touchdown outside B · Stop or restart','B外に接地・停止またはやり直し');
    const a=turnDelta(v.yaw,Math.atan2(z.x-v.x,z.z-v.z)),arrow=direction[(Math.round(a*4/Math.PI)+8)%8];
    return txt('对准青框，降低高度  ','Line up the teal box, then descend  ','青い区画に向けて降下  ')+
      'B '+arrow+' '+Math.round(Math.hypot(z.x-v.x,z.z-v.z))+' m';
  }
  private airHint(){
    const c=this.airCourse!,g=airGates[c.count],v=this.state.rides.jet;
    const dx=g.x-v.x,dz=g.z-v.z;
    const a=turnDelta(v.yaw,Math.atan2(dx,dz)),arrow=direction[(Math.round(a*4/Math.PI)+8)%8];
    const steer=dz<0?txt('已飞过此环 · 转回圆环后方','Ring missed · Circle behind it','通過できず・手前に戻る'):
      txt('飞过亮环','Fly through lit ring','光るリングを通過');
    return steer+' '+(c.count+1)+' '+arrow+' '+Math.round(Math.hypot(dx,dz))+' m';
  }
  private syncRingProgress(){
    const course=this.airCourse;
    this.ringProgress.hidden=!course||!!course.result||this.state.choosing||this.state.active!=='jet';
    if(this.ringProgress.hidden||!course)return;
    this.ringChips.forEach((chip,i)=>{
      const split=course.gateSplit(i), phase=split!==undefined?'done':i===course.count?'next':'later';
      if(chip.dataset.phase===phase)return;
      chip.dataset.phase=phase;
      const splitText=split===undefined?'':courseTime(split/100);
      print(chip,(i+1)+(split!==undefined?' ✓ '+splitText:phase==='next'?' ◇':''));
      const status=split!==undefined?txt('已通过 ','Cleared in ','通過 ')+splitText:
        phase==='next'?txt('下一环','Next ring','次のリング'):txt('未通过','Not cleared','未通過');
      chip.setAttribute('aria-label',txt('圆环 ','Ring ','リング ')+(i+1)+' · '+status);
    });
  }
  private syncGateHeight(){
    const g=this.airCourse&&!this.airCourse.result?airGates[this.airCourse.count]:undefined;
    const v=this.state.rides.jet;
    this.gateHeight.hidden=!g||this.state.choosing||this.state.active!=='jet'||
      !!this.state.transfer||this.state.returning||v.z>=g.z||!Number.isFinite(v.y);
    if(this.gateHeight.hidden||!g)return;
    const d=v.y-g.y;
    const position=Math.round(50+Math.min(1,Math.max(-1,d/(g.halfY*2)))*46)+'%';
    if(this.gateHeightMarker.style.left!==position)this.gateHeightMarker.style.left=position;
    const zone=d<-g.halfY?'low':d>g.halfY?'high':'band';
    if(this.gateHeight.dataset.zone!==zone)this.gateHeight.dataset.zone=zone;
    const current=Math.round(v.y),delta=Math.ceil(Math.abs(d));
    const correction=d<-g.halfY?txt('升高','Climb','上昇'):d>g.halfY?txt('降低','Descend','降下'):
      delta<=1?txt('高度对正','Height centred','高度中央'):d<0?txt('环心在上','Centre above','中心は上'):txt('环心在下','Centre below','中心は下');
    print(this.gateHeightText,txt('高度','Altitude','高度')+' '+current+' / '+g.y+' m · '+correction);
  }
  private reviewLanding(r:LandingResult){
    const rows=[
      [landingMarker(r.contact),r.contactInB,this.landingContact,this.landingContactText],
      [landingMarker(r.parked),r.parkedInB,this.landingStop,this.landingStopText]
    ] as const;
    for(const [mark,inside,dot,readout] of rows){
      dot.style.left=mark.left+'%';dot.style.top=mark.top+'%';
      print(readout,(inside?txt('B 内','Inside B','B内'):txt('B 外','Outside B','B外'))+' · '+mark.distance+' m');
    }
    const cropped=rows.some(([mark])=>mark.clipped);
    print(this.scoreNote,(r.contactInB&&r.parkedInB
      ?txt('在 B 内接地并停稳。','Touchdown and stop both inside B.','B内に接地して停止。')
      :r.contactInB?txt('接地在 B 内，但滑出了青框。','Touchdown in B, but you rolled out.','B内に接地した後、枠外へ。')
      :txt('接地点在 B 外，滑进框内不算。','Touchdown was outside B. Taxiing in does not count.','接地点がB外。地上走行で枠内に入っても無効。'))
      +' '+txt('距离均从 B 中心量起。','Both distances are from the centre of B.','いずれもB中心からの距離。')
      +(cropped?' '+txt('图外点贴边显示。','Off-plot points sit at the edge.','図外の地点は縁に表示。'):''));
  }
  private reviewAir(r:AirCourseResult){
    const now=airGateSplits(r.crossings),before=airGateSplits(this.airBestBefore??[]);
    for(const [i,{time,delta}] of this.airSplitRows.entries()){
      print(time,now[i]===undefined?txt('未通过','Missed','未通過'):courseTime(now[i]/100));
      delta.hidden=now[i]===undefined||before[i]===undefined;
      if(!delta.hidden){
        const d=now[i]-before[i];
        delta.dataset.pace=d<0?'ahead':d>0?'behind':'even';
        print(delta,d===0?txt('持平','Even','同タイム'):(d<0?'−':'+')+courseTime(Math.abs(d)/100));
        delta.setAttribute('aria-label',d===0?txt('与原最佳持平','Matched prior best split','従来ベストと同タイム'):
          (d<0?txt('比原最佳快 ','Faster than prior best split by ','従来ベストより速い '):
            txt('比原最佳慢 ','Slower than prior best split by ','従来ベストより遅い '))+courseTime(Math.abs(d)/100));
      }
    }
    const best=this.airBest?.at(-1);
    const note=best===undefined?txt('完成三环才计入个人最佳。','Clear all three to set a personal best.','3リング完走で自己ベストを記録。'):
      (this.newAirBest?txt('刷新穿环纪录 · ','New ring record · ','リング記録更新 · '):'')+
      (this.airBestSaved?txt('本机最佳 ','Device best ','端末ベスト '):txt('本次打开的最佳 ','Session best ','セッションベスト '))+
      courseTime(best/100);
    print(this.scoreNote,r.complete?note:txt('提前落地不计纪录 · ','Early landing, no record · ','途中着陸は記録外 · ')+note);
  }
  private pinSurveyPost(id:SurveyId){
    const survey=this.survey;
    if(!survey||this.state.choosing||survey.complete||survey.logged.has(id))return;
    survey.preferred=survey.preferred===id?null:id;
    this.sync();
  }
  // This shows only the three pre-existing pedestrian course posts.
  // It never reads live vehicles, combat sensors, or network state.
  private drawScan(){
    const survey=this.survey;
    if(this.scan.hidden||!this.scan.open||!survey)return;
    const {x,z}=this.state.foot,r=this.scanNear?20:32;
    print(this.scanMode,this.scanQuick?txt('快刷','Quick refresh','高速更新'):txt('慢扫','Slow sweep','低速走査'));
    print(this.scanRange,this.scanNear?txt('近距','Near','近距離'):txt('广域','Wide','広域'));
    const pressed=String(this.scanQuick),wide=String(!this.scanNear);
    if(this.scanMode.getAttribute('aria-pressed')!==pressed)this.scanMode.setAttribute('aria-pressed',pressed);
    if(this.scanRange.getAttribute('aria-pressed')!==wide)this.scanRange.setAttribute('aria-pressed',wide);
    const style=this.scanQuick?'quick':'sweep';
    if(this.scan.dataset.style!==style)this.scan.dataset.style=style;
    const names:string[]=[];
    surveyPosts.forEach((p,i)=>{
      const dx=p.x-x,dz=p.z-z,pin=this.scanMarks[i];
      const hidden=survey.logged.has(p.id)||Math.hypot(dx,dz)>r;
      if(pin.hidden!==hidden)pin.hidden=hidden;
      if(hidden)return;
      const left=(50+41*dx/r).toFixed(1)+'%',top=(50-41*dz/r).toFixed(1)+'%';
      if(pin.style.left!==left)pin.style.left=left;
      if(pin.style.top!==top)pin.style.top=top;
      names.push(p.id+' '+surveyLabel(p.id));
    });
    print(this.scanCaption,names.length?names.join(' · '):txt('该范围内没有未记录路标','No unlogged posts in range','範囲内に未記録の地点なし'));
  }
  private syncSurvey(survey:FieldSurvey,changed:boolean){
    this.drawScan();
    const s=this.state;
    const progress=survey.logged.size+'/'+surveyPosts.length;
    print(this.title,modeTitle('survey')+' '+progress);
    const post=survey.guide(s);
    surveyPosts.forEach((p,i)=>{
      const b=this.surveyButtons[i],done=survey.logged.has(p.id);
      const pressed=String(survey.preferred===p.id),current=String(post?.id===p.id);
      if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed);
      if(b.getAttribute('aria-current')!==current)b.setAttribute('aria-current',current);
      const shortcut=String(i+1);
      if(done){
        if(b.getAttribute('aria-keyshortcuts')!==null)b.removeAttribute('aria-keyshortcuts');
      }else if(b.getAttribute('aria-keyshortcuts')!==shortcut)b.setAttribute('aria-keyshortcuts',shortcut);
      const label=p.id+' '+surveyLabel(p.id)+(done?' ✓':'');
      const title=done?label:label+' · '+shortcut;
      if(b.title!==title)b.title=title;
      if(b.disabled!==done)b.disabled=done;
      print(b,label);
    });
    if(survey.complete){
      this.score.setAttribute('aria-label',txt('徒步观察结果','Field notes result','徒歩観察結果'));
      this.score.setAttribute('aria-describedby','gp-score-best');
      this.total.hidden=true;this.scoreTiming.hidden=true;
      print(this.scoreEyebrow,modeTitle('survey')+' · '+progress);
      print(this.scoreHeading,txt('三处观察已记录','All posts logged','全地点の観察を記録'));
      print(this.scoreNote,[...survey.logged].map(surveyLabel).join(' · '));
      print(this.scoreRetry,txt('再走一次','Walk again','もう一度歩く'));
      if(changed)this.score.focus({preventScroll:true});
      return;
    }
    if(!post)return;
    // World +X is screen-left when the viewer faces +Z.
    const angle=turnDelta(s.view,Math.atan2(post.x-s.foot.x,post.z-s.foot.z));
    const arrow=direction[(Math.round(angle*4/Math.PI)+8)%8];
    const ready=survey.canLog(s,post.distance);
    print(this.status,txt('已记录 ','Logged ','記録済み ')+progress);
    if(this.surveyButtons.some(b=>b.disabled&&b===document.activeElement))this.center.focus({preventScroll:true});
    print(this.routeInfo,surveyLabel(post.id)+' '+post.id+'  '+arrow+'  '+Math.ceil(post.distance)+' m');
    print(this.note,txt('WASD 移动 · 1–3 选观察点 · 停稳后 E 记录','WASD move · 1–3 select a post · Stop and press E to log','WASD 移動・1～3で観察先・停止後 E で記録'));
    this.lower.hidden=true;this.lift.disabled=false;
    print(this.lift,txt('跑步','Run','走る'));
    this.step.hidden=false;
    this.handover(ready?txt('记录观察','Log note','観察を記録'):txt('到标牌旁停稳','Stop by a sign','標識で止まる'),
      ready,ready?txt('已停在标牌旁，可以记录。','Stopped by the sign: ready to log.','標識のそばで停止しました。記録できます。'):'');
    print(this.trail,txt('推摇杆移动 · 到标牌旁记录','Walk to a sign, then log','標識まで歩いて記録'));
  }
  private handover(label:string,available=false,announce=''){
    print(this.step,label);
    this.step.disabled=!available;
    if(available){
      if(this.step.getAttribute('aria-keyshortcuts')!=='E Enter')this.step.setAttribute('aria-keyshortcuts','E Enter');
    }else if(this.step.getAttribute('aria-keyshortcuts')!==null)this.step.removeAttribute('aria-keyshortcuts');
    const title=available?label+' · E / Enter':label;
    if(this.step.title!==title)this.step.title=title;
    print(this.handoverNotice,announce);
  }
  private openIntro(focusSkip=false){
    const s=this.state;
    if(this.mode!=='free'||s.active||s.transfer||s.choosing)return;
    this.introOrigin={x:s.foot.x,z:s.foot.z,view:s.view,pitch:s.pitch};
    this.introStage=0;
    this.sync();
    if(focusSkip&&!this.intro.hidden)this.introSkip.focus({preventScroll:true});
  }
  private syncIntro(){
    const s=this.state,usable=this.mode==='free'&&!s.choosing;
    this.introStart.hidden=this.mode!=='free'||!this.firstStart;
    this.introOpen.hidden=!usable||this.introStage>=0||!!s.active||!!s.transfer;
    this.intro.hidden=!usable||this.introStage<0;
    if(this.intro.hidden)return;
    const o=this.introOrigin;
    if(this.introStage===0&&Math.hypot(s.foot.x-o.x,s.foot.z-o.z)>.85){
      this.introStage=1;o.view=s.view;o.pitch=s.pitch;
    }else if(this.introStage===1&&(Math.abs(turnDelta(s.view,o.view))>.2||Math.abs(s.pitch-o.pitch)>.13)){
      this.introStage=2;
    }
    // Either ride can count. No guidance step blocks ordinary play.
    if(s.active&&!s.transfer&&this.introStage<3)this.introStage=3;
    if(!s.active&&!s.transfer&&this.introStage===3)this.introStage=4;
    const hints=[
      txt('1/4 走几步：WASD 或左摇杆；按住 Shift 或「跑步」可加速。','1/4 Move: WASD or left stick. Hold Shift or Run to sprint.','1/4 移動：WASD または左スティック。Shift または走るを長押し。'),
      txt('2/4 看看四周：拖动空白处，或用 I/J/K/L 转镜头。','2/4 Look around: drag an empty area or use I/J/K/L.','2/4 見回す：空白をドラッグ、または I/J/K/L。'),
      txt('3/4 跟着箭头到载具旁；按钮亮起时点按，或按 E。','3/4 Follow the arrows to a ride; press E or tap Board when available.','3/4 矢印で乗り物へ。乗車できたら E または乗るを押す。'),
      txt('4/4 停稳后按 E 或点离开按钮。飞起来了就先着陆。','4/4 Stop, then press E or tap Exit. Land first if airborne.','4/4 停止して E または降りる。飛行中なら先に着陸。'),
      txt('引导完成，可以继续自由换乘。','Guide complete. Keep exploring.','ガイド完了。自由に移動できます。'),
    ];
    print(this.introCopy,hints[this.introStage]);
    print(this.introSkip,this.introStage===4?txt('完成','Done','完了'):txt('跳过','Skip','スキップ'));
  }
  private sync(){
    const s=this.state,gear=s.gear,active=s.active,course=this.course,result=course?.result,landed=this.landing?.result;
    this.districtMap.hidden=!s.district||s.choosing||this.finished;
    this.districtExit.hidden=!s.district||!this.finished;
    this.scoreFree.hidden=this.scoreModes.hidden=this.directDistrict;
    this.districtMap.disabled=!!s.transfer;
    this.scan.hidden=!this.survey||s.choosing||this.finished;
    if(this.scan.hidden&&this.scan.open)this.scan.open=false;
    this.syncIntro();
    const compact=String(this.compactHints);
    if(this.compactButton.getAttribute('aria-pressed')!==compact)this.compactButton.setAttribute('aria-pressed',compact);
    this.note.hidden=this.trail.hidden=this.compactHints;
    this.root.dataset.mode=this.mode;
    this.rear.hidden=active!=='tank'||!!s.transfer||this.finished;
    this.cabinSwitch.hidden=this.rear.hidden||s.choosing;
    const cp=String(!this.cabinSwitch.hidden&&this.cabinOn);
    if(this.cabinSwitch.getAttribute('aria-pressed')!==cp)this.cabinSwitch.setAttribute('aria-pressed',cp);
    const rearPressed=String(!this.rear.hidden&&this.rearView);
    if(this.rear.getAttribute('aria-pressed')!==rearPressed)this.rear.setAttribute('aria-pressed',rearPressed);
    const air=this.airCourse,airResult=air?.result,timeTrial=course??air;
    if(!air||airResult||this.restartArm&&this.restartArm.until<=air.elapsed)this.restartArm=null;
    print(this.retryAirButton,this.restartArm?.kind==='air'?
      txt('再按一次，从头飞','Press again to restart','もう一度で再開') : txt('从头飞','Restart rings','最初から'));
    print(this.resetButton,this.restartArm?.kind==='reset'?
      txt('再按一次，重置','Press again to reset','もう一度でリセット') : txt('重置','Reset','リセット'));
    this.clock.hidden=!timeTrial||s.choosing||this.finished;
    if(timeTrial&&!this.clock.hidden)print(this.clock,courseTime(Math.floor(timeTrial.elapsed*10)/10).slice(0,-1));
    this.modes.hidden=!this.firstStart;
    this.modeBlurb.hidden=!this.firstStart;
    this.score.hidden=!this.finished;
    this.landingReview.hidden=!landed;
    this.syncLandingProgress();
    this.airTiming.hidden=!airResult;
    this.airCompare.hidden=!airResult?.crossings.length||!this.airBestBefore;
    this.total.hidden=!!landed;
    this.retryLandingButton.hidden=!this.landing||this.finished;
    this.retryAirButton.hidden=!air||this.finished;
    this.retryBButton.hidden=!course?.canRetryB||s.choosing||!!s.transfer;
    this.tapControls.hidden=active!=='jet'||!!s.transfer||s.choosing;
    this.flightTools.hidden=this.tapControls.hidden&&this.retryBButton.hidden&&this.retryLandingButton.hidden&&this.retryAirButton.hidden;
    const tap=active==='jet'&&this.tapEnabled;
    this.tapGroup.hidden=!tap;
    this.holdGroup.hidden=tap;
    if(!this.tapControls.hidden){
      const e=this.tapControls,on=String(tap);
      if(e.getAttribute('aria-pressed')!==on)e.setAttribute('aria-pressed',on);
    }
    const stickName=tap?txt('转向摇杆','Steering stick','旋回スティック'):txt('移动摇杆','Movement stick','移動スティック');
    if(this.joystick.getAttribute('aria-label')!==stickName)this.joystick.setAttribute('aria-label',stickName);
    for(const mode of tapFlightModes){
      const e=this.tapButtons[mode],pressed=String(mode===this.tapFlight);
      e.disabled=!!s.transfer;
      if(e.getAttribute('aria-pressed')!==pressed)e.setAttribute('aria-pressed',pressed);
    }
    if(this.root.dataset.flightInput!==(tap?'tap':'hold'))this.root.dataset.flightInput=tap?'tap':'hold';
    this.range.showAirCourse(air&&!airResult?air.count:undefined);
    this.syncRingProgress();
    this.syncGateHeight();
    this.range.showSurvey(!s.choosing?this.survey??undefined:undefined,s);
    this.range.showCourse(this.landing&&!landed?'jet':course&&course.phase!=='complete'&&!s.choosing?course.phase:undefined);
    if(this.lastChoosing!==s.choosing){
      this.lastChoosing=s.choosing;this.frameWindow();
    }
    const screen=this.finished?'score':s.choosing?'kit':active??'walk',changed=this.root.dataset.screen!==screen;
    if(changed)this.root.dataset.screen=screen;
    this.pace.hidden=s.choosing||!!active||!!s.transfer||this.finished;
    if(!this.pace.hidden){
      const on=String(this.preciseWalk);
      if(this.pace.getAttribute('aria-pressed')!==on)this.pace.setAttribute('aria-pressed',on);
    }
    this.outfit.hidden=s.choosing||!!active||!!s.transfer||this.finished;
    print(this.outfit,dress[gear]());
    this.surveyRoute.hidden=!this.survey||s.choosing||this.finished;
    this.targets.hidden=s.choosing||!!s.district||!!active||!!s.transfer||this.finished||!!this.survey;
    if(this.targets.hidden)this.range.showGuide();
    if(changed&&(s.choosing||this.finished||this.survey))this.handover('');
    if(this.survey&&!s.choosing){this.syncSurvey(this.survey,changed);return;}
    if(s.district&&this.finished){
      this.score.setAttribute('aria-label',districtTitle());this.score.setAttribute('aria-describedby','gp-score-best');
      this.total.hidden=true;this.scoreTiming.hidden=true;
      print(this.title,districtTitle()+'  3/3');print(this.scoreEyebrow,offlineMissionsLabel()+'  /  03');
      print(this.scoreHeading,txt('三栋巡检完成','District rounds complete','3棟の点検完了'));
      print(this.scoreNote,txt('✓ 维修车间：工具已送达　 ✓ 补给库：箱号已核对　 ✓ 检修棚：已签到','✓ Workshop: tools delivered　 ✓ Supply: crate verified　 ✓ Inspection: checked in','✓ 整備工場：工具引渡し　 ✓ 資材倉庫：箱番確認　 ✓ 点検小屋：受付完了'));
      print(this.scoreRetry,txt('重玩街区任务','Replay district','街区を再プレイ'));
      if(changed)this.score.focus({preventScroll:true});return;
    }
    if(landed){
      const success=landed.contactInB&&landed.parkedInB;
      this.score.setAttribute('aria-label',txt('降落结果','Landing result','着陸結果'));
      print(this.title,modeTitle(this.mode));
      this.score.setAttribute('aria-describedby','gp-score-best gp-landing-readings');
      print(this.scoreEyebrow,entryTitle(this.entry)+' · '+txt('不计时','untimed','タイム計測なし'));
      print(this.scoreHeading,success?txt('降落成功','Landing complete','着陸成功'):txt('未完成 B 区降落','B landing not completed','Bでの着陸未完了'));
      if(changed)this.reviewLanding(landed);
      print(this.scoreRetry,txt('再练一次','Try again','もう一度'));
      this.scoreTiming.hidden=true;
      if(changed)this.score.focus({preventScroll:true});
      return;
    }
    if(airResult){
      this.score.setAttribute('aria-describedby','gp-score-total gp-score-best gp-air-splits');
      this.score.setAttribute('aria-label',txt('飞行穿环结果','Sky ring result','リング結果'));
      print(this.title,modeTitle(this.mode));
      print(this.scoreEyebrow,modeTitle(this.mode)+' · '+airResult.gates+'/'+airGates.length);
      print(this.scoreHeading,airResult.complete?txt('三个圆环全部通过','All rings cleared','全リング通過'):
        txt('提前落地','Landed early','途中着陸'));
      print(this.total,courseTime(airResult.time));
      if(changed)this.reviewAir(airResult);
      print(this.scoreRetry,txt('再飞一次','Fly again','もう一度飛ぶ'));
      this.scoreTiming.hidden=true;
      if(changed)this.score.focus({preventScroll:true});
      return;
    }
    if(result&&course){
      this.score.setAttribute('aria-describedby','gp-score-total gp-score-best');
      this.score.setAttribute('aria-label',txt('巡检成绩','Inspection result','点検結果'));
      print(this.scoreEyebrow,txt('双站均已签到','BOTH STATIONS CHECKED','2地点クリア'));
      print(this.scoreHeading,txt('巡检完成','Inspection complete','点検完了'));
      print(this.scoreRetry,txt('再跑一次','Run again','再挑戦'));
      this.scoreTiming.hidden=false;
      print(this.title,modeTitle(this.mode));
      print(this.total,courseTime(result.time));
      const retries=course.retries;
      print(this.scoreNote,retries?txt('B 重试 '+retries+' 次 · 不计最快','B retries: '+retries+' · No record','Bの再挑戦 '+retries+'回・記録対象外'):
        this.newBest?txt('刷新个人最佳','New personal best','自己ベスト更新'):
          this.best!==null?txt('个人最佳 ','Personal best ','自己ベスト ')+courseTime(this.best):'');
      [result.approach,result.tank,result.air].forEach((v,i)=>print(this.splits[i],courseTime(v)));
      if(changed)this.score.focus({preventScroll:true});
      return;
    }
    if(s.choosing){print(this.title,groundLabel());return;}
    if(s.district){
      const y=s.district,who=active?s.rides[active]:s.foot,i=y.nearest(who),b=districtBuildings[i],card=MAP_CARDS[i],
        g=y.gates[i],lang=getLang()==='zh-CN'?'zh':getLang()==='ja'?'ja':'en',count=y.gates.filter(v=>v.logged).length,
        inside=Math.abs(who.x-b.x)<10&&Math.abs(who.z-b.z)<11,open=g.amount>=.99,
        can=active?s.canLeave:!!s.boardingGate('tank');
      print(this.title,(this.directDistrict?districtTitle():modeTitle('district'))+'  '+count+'/3');
      print(this.status,count===3?txt('三栋已签到 · 可继续探索','All three logged · Free roam','3棟を記録・自由探索'):card.number+' '+card.title[lang]+(g.logged?' ✓':''));
      print(this.routeInfo,inside?g.logged?txt('从原门出去，沿门前通道去下一栋。','Use the same door to leave; follow the apron to the next hall.','同じ扉から出て、次の建物へ。'):card.job[lang]+' '+txt('标记上停稳半秒。','Stop on the marker for ½ s.','印の上で半秒停止。'):
        !g.opening?txt('对准有色软门，向前走或开车推开。','Walk or drive into the coloured soft shutter.','色のついた扉に向かって前進。'):open?txt('门已打开，可直接进出。','Shutter open. Enter or back out.','扉が開きました。自由に通行できます。'):txt('软门卷起中…','Shutter rising…','扉が開いています…'));
      this.lower.hidden=true;this.step.hidden=false;this.lift.disabled=!!s.transfer;
      print(this.lift,active?txt('制动','Brake','制動'):txt('跑步','Run','走る'));
      this.handover(s.transfer?txt('换乘中…','Transferring…','乗降中…'):active?txt('下车','Exit tank','降車'):txt('上坦克','Board tank','乗車'),can&&!s.transfer);
      print(this.note,active?txt('W/S 进退 · A/D 转向 · 松开停车','W/S drive · A/D steer · Release to stop','W/S 前後・A/D 旋回・離して停車'):txt('WASD 移动 · E 上下车','WASD walk · E board/exit','WASD 移動・E 乗降'));
      print(this.trail,txt('任务图能切换三栋建筑','The map has a tab for each hall','地図のタブで3棟を切り替え'));
      return;
    }
    const count=course?.count??(+s.badges.jet + +s.badges.tank);
    if(count===1&&this.stampCount===0)this.target=course||s.badges.tank?'jet':'tank';
    this.stampCount=count;
    this.lower.hidden=active!=='jet';
    print(this.lift,active==='jet'?txt('升高','Climb','上昇'):active==='tank'?txt('制动','Brake','制動'):txt('跑步','Run','走る'));
    print(this.lower,txt('降落','Land','降下'));
    this.lift.disabled=this.lower.disabled=!!s.transfer;
    print(this.title,air?modeTitle(this.mode)+'  '+air.count+'/'+airGates.length:this.landing?modeTitle('landing'):(course?modeTitle(this.mode):groundLabel())+'  '+count+'/2');
    if(s.transfer){
      print(this.status,(s.transfer.enter?txt('登乘','Boarding','乗り込み'):txt('离开','Leaving','降車'))+' · '+names[s.transfer.kind]());
      print(this.routeInfo,'');print(this.note,'');
      this.handover(s.transfer.enter?txt('登乘中…','Boarding…','乗り込み中…'):txt('离开中…','Stepping out…','降車中…'));return;
    }
    if(active){
      const v=s.rides[active];
      print(this.status,names[active]()+'   '+Math.round(Math.abs(v.speed)*3.6)+' km/h'+(active==='jet'?'   '+Math.round(v.y)+' m':''));
      const stamp=s.qualified?txt('停稳离开，收下印章','Stop and exit for stamp','停止・降車でスタンプ'):
        active==='jet'?(tap?txt('点「升高」至 4 m 以上','Tap Climb to reach over 4 m','上昇をタップし、4 m を越える'):
          txt('加速，按住升高至 4 m 以上','Speed up, then hold Climb past 4 m','加速して上昇を長押しし、4 m を越える')):txt('行驶 8 m，停车后离开','Drive 8 m, stop and exit','8 m 走行後、停止して降車');
      print(this.routeInfo,s.returning?txt('场地边缘 · 自动回转','Edge · Turning back','場外周・自動旋回'):s.blocked?txt('请转向或倒车','Turn or reverse','旋回してください'):this.landing?this.landingHint():air?this.airHint():course?this.courseHint(active):stamp);
      print(this.note,active==='jet'?txt('W 加速 · S 减速着陆 · A/D 转向 · 空格升高 · Shift 降低','W speed · S brake and land · A/D turn · Space / Shift altitude','W 加速・S 減速着陸・A/D 旋回・Space / Shift 高度'):txt('W/S 进退 · A/D 转向 · 松开制动','W/S drive · A/D turn · Release to brake','W/S 前後・A/D 旋回・離すと停止'));
      this.step.hidden=this.airborneDrill;
      const exitLabel=active==='jet'?txt('离开飞机','Exit aircraft','練習機を降りる'):txt('下车','Exit tank','戦車を降りる');
      const canExit=!this.airborneDrill&&s.canLeave;
      this.handover(canExit?exitLabel:v.y>0?txt('先降落','Land first','着陸後'):txt('先停稳','Stop first','停止後'),
        canExit,canExit?txt('已停稳：可以离开载具。','Stopped: you can exit the vehicle.','停止しました。降りられます。'):'');
      print(this.trail,active==='jet'?(tap?
        txt('点「松开」取消 · 摇杆只转向','Release cancels · Stick steers only','解除で中止・スティックは左右'):
        txt('摇杆前推加速，后拉减速着陆','Stick forward to accelerate, back to land','上で加速、下で減速着陸')):txt('推摇杆行驶，松开停车','Move stick to drive · Release to stop','スティックで走行・離すと停止'));
    }else{
      this.step.hidden=false;
      const guides=guideGroundRides(s),gates={tank:s.boardingGate('tank'),jet:s.boardingGate('jet')};
      for(const k of ['tank','jet'] as const){
        const b=this.targetButtons[k],pressed=String(k===this.target);
        b.disabled=!guides[k]&&!gates[k];print(b,this.nav(k,guides[k],!!gates[k]));
        if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed);
      }
      const gate=gates[this.target];
      this.range.showGuide(gate?undefined:guides[this.target]);
      const ready=!!gate;
      // The button already states readiness and the ride name. Keep the
      // inspection objective visible even beside a different valid ride.
      print(this.status,course?this.courseHint(null):
        ready?txt('靠近了，可以换乘','Close enough to board','乗車できます'):
        count===2?txt('双印章集齐 · 自由探索','Both stamps earned · Free roam','達成・自由探索'):
          txt('选载具，沿箭头走','Pick a ride and follow the arrows','乗り物を選んで矢印をたどる'));
      print(this.routeInfo,'');
      print(this.note,txt('WASD 移动 · Shift 跑 · 1 / 2 选载具 · E 换乘','WASD move · Shift run · 1 / 2 select · E board','WASD 移動・Shift 走る・1 / 2 選択・E 乗車'));
      const boardLabel=this.target==='tank'?txt('上坦克','Board tank','戦車に乗る'):txt('登机','Board aircraft','練習機に乗る');
      this.handover(ready?boardLabel:txt('跟随箭头','Follow arrows','矢印をたどる'),ready,ready?
        (this.target==='tank'?txt('已到上车位置。','At the tank boarding point.','戦車の乗車位置です。'):
          txt('已到登机位置。','At the aircraft boarding point.','練習機の乗り込み位置です。')):'');
      print(this.trail,txt('拖动或 I/J/K/L 看四周 · C 回正','Drag or I/J/K/L to look · C recentres','ドラッグまたは I/J/K/L で視点移動・C で戻す'));
    }
  }
  private frameWindow(){
    const w=this.width,h=this.heightPx;
    if(!w||!h)return;
    this.cam.aspect=w/h;
    if(this.state.choosing){
      const tall=w<=900&&w<=h;
      this.cam.setViewOffset(w,h,tall?0:w*.194,tall?h*(h<690?.183:.155):0,w,h);
    }else this.cam.clearViewOffset();
    this.cam.updateProjectionMatrix();
  }
  resize(){
    const w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight);
    if(this.width===w&&this.heightPx===h)return;
    this.clear();this.width=w;this.heightPx=h;this.frameWindow();this.soft=false;
  }
  private camera(dt:number){
    const s=this.state,foot=s.foot,av=s.avatar;
    const interior=this.cabinOn&&s.active==='tank'&&!s.transfer&&!s.choosing&&!this.finished;
    if(this.cabin)this.cabin.root.visible=interior;
    if(interior&&this.cabin){
      const v=s.rides.tank;
      this.range.tank.root.visible=false; // range.update restores exterior next frame
      this.cabin.seat(this.cam,v.x,this.range.floor(v.x,v.z),v.z,v.yaw,s.view,s.pitch,v.speed);return;
    }
    if(s.choosing){
      const a=this.suitAz+foot.yaw,d=this.width<=900&&this.width<=this.heightPx?(this.heightPx<690?4.85:4.4):3.12;
      this.cam.position.set(foot.x+Math.sin(a)*d,1.27,foot.z+Math.cos(a)*d);
      this.cam.lookAt(foot.x,1.01,foot.z);this.soft=false;return;
    }
    const ride=s.transfer?.kind??s.active,v=ride?s.rides[ride]:null;
    const k=s.boarding,jet=ride==='jet',thin=clamp(.94/this.cam.aspect,1,1.72);
    const tx=av.x*(1-k)+(v?.x??0)*k,tz=av.z*(1-k)+(v?.z??0)*k;
    const ty=1.23*(1-k)+(jet?(v?.y??0)+2.09:1.55)*k;
    const view=(s.transfer?s.transfer.enter?s.view+turnDelta(v!.yaw,s.view)*k:v!.yaw+s.view*k:v?v.yaw+s.view:s.view)+(ride==='tank'&&!s.transfer&&this.rearView?Math.PI:0);
    const radius=(5.2*(1-k)+(jet?19.2:12.7)*k)*thin;
    let y=ty+1.38*(1-k)+(jet?5.48:4.43)*k+radius*s.pitch;
    if(k<.58){
      // Fade out the orbit lift during the handoff rather than snapping down
      // through the wing the instant boarding starts. Ignore the field rim.
      const walk=s.transfer?.outside??foot;
      const fade=clamp((.58-k)/.5,0,1);
      for(let i=1;i<=16;i++){
        const f=i/16;
        if(s.inBody({x:walk.x-Math.sin(view)*5.2*thin*f,z:walk.z-Math.cos(view)*5.2*thin*f})){
          const clearance=ty+Math.min(7.1,2.31/f);
          y+=Math.max(0,clearance-y)*fade*fade*(3-2*fade);break;
        }
      }
    }
    const ease=this.soft?1-Math.exp(-dt*13):1;
    this.yaw+=turnDelta(view,this.yaw)*ease;
    this.height+=(y-this.height)*ease;
    this.cX+=(tx-this.cX)*ease;this.cZ+=(tz-this.cZ)*ease;this.cY+=(ty-this.cY)*ease;
    this.soft=true;
    this.cam.position.set(this.cX-Math.sin(this.yaw)*radius,this.height,this.cZ-Math.cos(this.yaw)*radius);
    if(s.district){
      const a={x:this.cX,y:this.cY,z:this.cZ},k=s.district.clipOrbit(a,this.cam.position);
      if(k<1)this.cam.position.set(a.x+(this.cam.position.x-a.x)*k,a.y+(this.cam.position.y-a.y)*k,a.z+(this.cam.position.z-a.z)*k);
    }
    this.cam.lookAt(this.cX,this.cY,this.cZ);
  }
  frame(delta:number){
    if(this.disposed||document.hidden)return;
    const dt=Math.min(.12,Math.max(0,Number.isFinite(delta)?delta:0));
    const perf=this.meter.collect(delta);
    if(perf)print(this.stats,perf.fps+' FPS');
    const s=this.state;
    if(!this.finished&&!this.maps?.isOpen){
      if(!s.transfer&&!s.choosing){
        const dx=+this.held.has('KeyL')-+this.held.has('KeyJ');
        const dy=+this.held.has('KeyI')-+this.held.has('KeyK');
        if(dx||dy)this.moveLook(dx*dt*1.7,dy*dt*.7);
      }
      const control=this.input(),prev=this.priorWalk;
      const walking=(this.mode==='district'||this.mode==='free')&&!s.choosing&&!s.active&&!s.transfer;
      if(walking&&Number.isFinite(delta)&&delta>.12&&(control.forward||control.right)
        &&prev.forward===control.forward&&prev.right===control.right&&prev.run===control.run&&prev.view===s.view){
        // A held, unchanged command across a short foreground hitch can recover one
        // bounded interval. GroundState still resolves every obstacle at <= 1/60 s.
        // Do not extrapolate changes of input, catch up vehicles or score extra time.
        s.step(control,Math.min(.12,delta-dt));
      }
      prev.forward=control.forward;prev.right=control.right;prev.run=control.run;prev.view=walking?s.view:NaN;
      s.step(control,dt);
      if(s.active==='jet'&&!s.transfer&&s.canLeave&&this.tapFlight==='land')this.tapFlight='coast';
      this.course?.tick(s,dt);this.landing?.tick(s);this.airCourse?.tick(s,dt);
      if(this.finished){
        if(this.course?.result)this.rememberFinish(this.course);
        if(this.airCourse?.result)this.rememberAirFinish(this.airCourse.result);
        this.clear();this.sync();
      }
    }
    this.range.update(s,dt);
    const av=s.avatar;
    this.crew.root.visible=av.visible;
    this.crew.root.position.set(av.x,av.y+this.range.floor(av.x,av.z),av.z);
    this.crew.root.rotation.y=av.yaw;
    this.crew.update(dt,s.walkSpeed,s.boarding);
    this.camera(dt);
    this.rigTime+=dt;
    if(this.rigTime>.075){this.rigTime=0;this.sync();}
    const v=s.active?s.rides[s.active]:null;
    if(v&&!this.finished&&!this.maps?.isOpen)this.sound.frame(v.kind==='tank'?'prop':'jet',Math.abs(v.speed)/(v.kind==='tank'?14:49),Math.abs(v.speed),false,!s.transfer);
    else this.sound.stop();
    this.renderer.setRenderTarget(null);this.renderer.setScissorTest(false);
    this.renderer.setViewport(0,0,this.width,this.heightPx);
    this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=.92;
    this.renderer.render(this.range.scene,this.cam);
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    window.removeEventListener('keydown',this.onKey,{capture:true});
    window.removeEventListener('keyup',this.onKey,{capture:true});
    window.removeEventListener('blur',this.onBlur);window.removeEventListener('pagehide',this.onBlur);
    document.removeEventListener('visibilitychange',this.onBlur);
    this.maps?.destroy();this.clear();this.sound.stop();this.crew.dispose();this.cabin?.dispose();this.range.dispose();this.root.remove();
  }
}
