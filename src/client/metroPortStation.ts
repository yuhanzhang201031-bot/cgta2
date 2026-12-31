import * as T from 'three';
import {getLang} from './i18n';
import {buildPortStation} from './render/metroPortStationArt';
import {MetroPortStationWalk,stationAnchor,stationFixtures,stationStops,stationWalls,readingRoom,roomWalls,roomFixtures,boardFront,stationPass,storedStationPass,useStationPass,stationPassKey,type StationPass} from './metroPortStationState';
const dictionary={
 'zh-CN':{open:'走进访客站 · 渡口候船厅',board:'翻看下一班',boardRoutes:['03 · 白沙渡','07 · 芦湾渡','12 · 松堤渡'],annex:'候船厅',boardName:'船班牌',title:'防波堤访客站',back:'回到港机观景',walk:'用方向键、WASD 或触屏走进门内。可穿过北门，去候船厅翻船班牌。沙盘和港机窗打卡后，回门外交验。',atlas:'查看航线沙盘',window:'登记港机窗',exit:'交验参观卡',complete:'参观完成 · 两处均已登记',redo:'再走一遍',map:'路线示意，非建筑平面图',stamps:'已登记',go:'走到光圈里再确认',art:'01 航线沙盘 · 02 港机窗 · 03 出口',keys:'E 确认 · Esc 返回',directions:['向前','向左','向右','向后']},
 en:{open:'Visitor centre · ferry hall',board:'Turn the timetable',boardRoutes:['03 · Sandbank','07 · Reed Bay','12 · Pine Quay'],annex:'Ferry hall',boardName:'Timetable',title:'Breakwater Visitor Centre',back:'Back to quay overlook',walk:'Walk inside with the arrows, WASD or touch. Try the timetable through the north doorway. Log the model and crane window, then return outside.',atlas:'Inspect route model',window:'Log crane window',exit:'Hand in visitor card',complete:'Visit complete · both stops logged',redo:'Walk it again',map:'Game route sketch, not a floor plan',stamps:'Logged',go:'Walk to a marker to check in',art:'01 Route model · 02 Crane window · 03 Exit',keys:'E to confirm · Esc to return',directions:['Forward','Left','Right','Back']},
 ja:{open:'案内所・渡船待合室',board:'次の便を表示',boardRoutes:['03・白砂渡船','07・葦湾渡船','12・松堤渡船'],annex:'待合室',boardName:'時刻表',title:'防波堤ビジターセンター',back:'港の見学に戻る',walk:'矢印、WASD またはタッチで中へ。北の扉から待合室の時刻表へ。模型とクレーン窓を巡り、外でカードを渡す。',atlas:'航路模型を確認',window:'クレーン窓口を記録',exit:'見学カードを渡す',complete:'見学完了 · 2地点を記録',redo:'もう一度見学',map:'ゲーム内の略図・建築図ではない',stamps:'記録',go:'光る目印まで移動',art:'01 航路模型 · 02 クレーン窓口 · 03 出口',keys:'Eで確認 · Escで戻る',directions:['前','左','右','後']},
};
const passWords={
 'zh-CN':{resume:'继续参观',review:'重访已完成路线',restart:'从门外重走',confirm:'确认清空本次参观卡',keep:'保留进度'},
 en:{resume:'Resume visit',review:'Revisit completed walk',restart:'Start at the entrance',confirm:'Confirm: reset this visit',keep:'Keep my progress'},
 ja:{resume:'見学を再開',review:'見学済みルートへ',restart:'入口からやり直す',confirm:'今回の見学をリセット',keep:'記録を残す'}
};
export const portStationLabel=(p:StationPass|null=storedStationPass(new MetroPortStationWalk()))=>{
 const l=getLang();if(!p)return dictionary[l].open;
 return (p.finished?passWords[l].review:passWords[l].resume)+' · '+dictionary[l].title+' · '+(Number(!!(p.stamps&1))+Number(!!(p.stamps&2)))+'/2';
};
const node=<K extends keyof HTMLElementTagNameMap>(k:K,cls:string,text='')=>{
 const a=document.createElement(k);a.className=cls;a.textContent=text;return a;
};
const keys:Record<string,number>={ArrowUp:0,KeyW:0,ArrowLeft:1,KeyA:1,ArrowRight:2,KeyD:2,ArrowDown:3,KeyS:3};
export class MetroPortStation {
 readonly art=buildPortStation();
 readonly walk=new MetroPortStationWalk();
 readonly root=node('section','port-visit');
 private readonly w=dictionary[getLang()];
 private readonly abort=new AbortController();
 private readonly held=new Set<string>();
 private readonly touches=new Map<number,number>();
 private readonly score=node('p','port-visit-score');
 private readonly action=node('button','port-visit-use');
 private readonly replay=node('button','port-visit-again');
 private readonly keep=node('button','port-visit-keep');
 private readonly pw=passWords[getLang()];
 private saved=storedStationPass(this.walk);private confirmReset=false;
 get entryLabel(){return portStationLabel(this.saved);}
 private readonly back=node('button','port-visit-back');
 private readonly point=document.createElementNS('http://www.w3.org/2000/svg','circle');
 active=false;
 constructor(private home:HTMLElement,y:number,private close:()=>void) {
  this.art.group.position.set(stationAnchor.x,y,stationAnchor.z);
  const w=this.w,caption=node('div','port-visit-head'),h=node('h2','',w.title);
  this.root.id='metro-port-station';this.root.setAttribute('aria-label',w.title);
  this.root.tabIndex=-1;this.root.hidden=true;
  const directions=node('div','port-visit-dir'),actions=node('div','port-visit-actions');
  this.score.setAttribute('role','status');caption.append(h,node('p','port-visit-blurb',w.walk),this.score);
  const guide=node('figure','port-visit-map'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','-12 -18.5 24 32.5');svg.setAttribute('aria-hidden','true');
  const rect=(x:number,z:number,width:number,height:number,fill:string)=>{
   const r=document.createElementNS('http://www.w3.org/2000/svg','rect');
   for(const [k,v] of Object.entries({x:x-width/2,y:z-height/2,width,height,fill}))r.setAttribute(k,String(v));svg.append(r);
  };
  rect(0,0,20,15,'#567577');
  rect(readingRoom.x,readingRoom.z,readingRoom.w,readingRoom.d,'#427c83');
  [...stationWalls,...roomWalls].forEach(b=>rect(b.x,b.z,b.w,b.d,'#bbcebd'));
  [...stationFixtures,...roomFixtures].forEach(b=>rect(b.x,b.z,b.w,b.d,'#263e43'));
  rect(boardFront.x,boardFront.z,.65,.50,'#f6d97a');
  for(const b of stationStops){
   const r=document.createElementNS('http://www.w3.org/2000/svg','circle');
   for(const [k,v] of Object.entries({cx:b.x,cy:b.z,r:.48,fill:'#'+b.color.toString(16)}))r.setAttribute(k,String(v));svg.append(r);
  }
  this.point.setAttribute('r','.36');this.point.setAttribute('fill','#fff');
  this.point.setAttribute('stroke','#1a222c');this.point.setAttribute('stroke-width','.18');
  svg.append(this.point);guide.append(svg,node('figcaption','',w.map),node('small','',w.art),node('small','',w.annex+' · '+w.boardName));
  const ctl={signal:this.abort.signal};
  for(const [i,glyph] of ['▲','◀','▶','▼'].entries()){
   const b=node('button','port-visit-move',glyph);b.type='button';b.dataset.dir=String(i);
   b.setAttribute('aria-label',w.directions[i]);
   b.addEventListener('pointerdown',e=>{
    if(!this.active||this.confirmReset||this.walk.finished||e.button!==0)return;
    e.preventDefault();this.touches.set(e.pointerId,i);try{b.setPointerCapture(e.pointerId);}catch{}
   },ctl);
   b.addEventListener('lostpointercapture',e=>this.touches.delete(e.pointerId),ctl);directions.append(b);
  }
  this.action.type=this.replay.type=this.keep.type=this.back.type='button';this.keep.textContent=this.pw.keep;
  this.back.textContent=w.back;this.replay.textContent=w.redo;
  this.action.onclick=()=>this.checkIn();this.back.onclick=()=>this.close();
  this.replay.onclick=()=>{
   if(!this.walk.finished&&!this.confirmReset){this.confirmReset=true;this.clear();this.sync();this.keep.focus({preventScroll:true});return;}
   this.confirmReset=false;this.walk.reset();this.remember();this.clear();this.sync();this.root.focus({preventScroll:true});
  };
  this.keep.onclick=()=>{this.confirmReset=false;this.clear();this.sync();this.replay.focus({preventScroll:true});};
  actions.append(this.action,this.replay,this.keep,this.back,node('small','port-visit-keys',w.keys));
  this.root.append(caption,guide,directions,actions);this.home.parentElement!.append(this.root);
  window.addEventListener('keydown',e=>{
   if(!this.active||document.hidden||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
   if(e.code==='Escape'){e.preventDefault();e.stopPropagation();if(this.confirmReset){this.keep.click();}else this.close();return;}
   if(this.confirmReset)return;
   if(e.code==='KeyE'){e.preventDefault();if(!e.repeat)this.checkIn();return;}
   if(keys[e.code]!==undefined){e.preventDefault();if(!this.walk.finished)this.held.add(e.code);}
  },ctl);
  window.addEventListener('keyup',e=>this.held.delete(e.code),ctl);
  window.addEventListener('pointerup',e=>this.touches.delete(e.pointerId),ctl);
  window.addEventListener('pointercancel',e=>this.touches.delete(e.pointerId),ctl);
  const pause=()=>{this.clear();if(this.active)this.remember();};
  window.addEventListener('blur',pause,ctl);window.addEventListener('pagehide',pause,ctl);
  document.addEventListener('visibilitychange',pause,ctl);
  this.art.badge.visible=false;this.art.markers.forEach(m=>m.visible=false);
 }
 enter(){
  useStationPass(this.walk,this.saved);this.confirmReset=false;this.active=true;this.home.hidden=true;this.root.hidden=false;
  this.clear();this.sync();this.root.focus({preventScroll:true});
 }
 leave(){
  if(this.active)this.remember();this.confirmReset=false;this.active=false;this.root.hidden=true;this.home.hidden=false;
  this.clear();this.art.badge.visible=false;this.art.upper.visible=true;this.art.markers.forEach(m=>m.visible=false);
 }
 private remember(){
  this.saved=stationPass(this.walk);
  try{if(this.saved)sessionStorage.setItem(stationPassKey,JSON.stringify(this.saved));else sessionStorage.removeItem(stationPassKey);}catch{/* in-memory continues within this visit */}
 }
 private clear(){this.held.clear();this.touches.clear();}
 private checkIn(){
  if(document.hidden||this.confirmReset)return;
  const a=this.walk.use();if(a)this.remember();this.sync();
  if(a==='exit'){this.clear();this.replay.focus({preventScroll:true});}
  else if(a)this.root.focus({preventScroll:true});
 }
 private sync(){
  const s=this.walk,b=this.art,bits=Number(!!(s.stamps&1))+Number(!!(s.stamps&2));
  const progress=String(bits),complete=String(s.finished);
  if(this.root.dataset.progress!==progress)this.root.dataset.progress=progress;
  if(this.root.dataset.complete!==complete)this.root.dataset.complete=complete;
  const score=s.finished?this.w.complete:s.position.z<-7.5?this.w.annex+' · '+this.w.boardRoutes[s.boardPage]:this.w.stamps+' '+bits+'/2';
  b.boardPage(s.boardPage);
  if(this.score.textContent!==score)this.score.textContent=score;
  const a=s.action(),label=a?this.w[a]:this.w.go;
  if(this.action.textContent!==label)this.action.textContent=label;
  this.action.disabled=!a||this.confirmReset;this.action.hidden=s.finished||this.confirmReset;
  this.keep.hidden=!this.confirmReset;
  // Do not add a moving button under a player's thumb as they take a first step.
  // The restart action appears after a check-in or on a resumed visit.
  this.replay.hidden=!s.finished&&!this.saved;
  const againLabel=this.confirmReset?this.pw.confirm:s.finished?this.w.redo:this.pw.restart;
  if(this.replay.textContent!==againLabel)this.replay.textContent=againLabel;
  this.point.setAttribute('cx',s.position.x.toFixed(2));this.point.setAttribute('cy',s.position.z.toFixed(2));
  b.badge.visible=true;b.upper.visible=false;
  b.badge.position.set(s.position.x,0,s.position.z);b.badge.rotation.y=s.heading;
  b.markers[0].visible=!(s.stamps&1);b.markers[1].visible=!(s.stamps&2);b.markers[2].visible=s.stamps===3&&!s.finished;
 }
 frame(dt:number,cam:T.PerspectiveCamera,focus:T.Vector3){
  const pressed=new Set([...this.held].map(a=>keys[a]).concat([...this.touches.values()]));
  this.walk.tick(document.hidden?0:dt,+pressed.has(2)-+pressed.has(1),+pressed.has(3)-+pressed.has(0));
  this.sync();
  const {x,z}=this.walk.position,p=this.art.group.position,wide=cam.aspect<.86;
  focus.set(p.x+x*.66,p.y+.63,p.z+z*.60+Math.min(0,z+7.5)*.40-.8);
  cam.position.set(focus.x,focus.y+(wide?19:13.7),focus.z+(wide?17.4:13.6));
  cam.fov=wide?54:48;cam.lookAt(focus);
 }
 dispose(){if(this.active)this.remember();this.abort.abort();this.art.dispose();this.root.remove();}
}
