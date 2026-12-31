import * as T from 'three';
import {towerText as tr} from './metroTowerWords';
import {buildQuayAtlas} from './metroQuayAtlas';
import {buildSunprint,walkQuay,printNear} from './metroSunprint';
import {buildMetroQuayWalk,stops} from './render/metroQuayWalk';
const words=()=>({
 open:tr('走上海堤步道 · 蓝晒工坊','Walk the quay · Sunprint Yard','遊歩道を歩く・青写真工房'),title:tr('海堤手记','Along the quay','波止場の手帖'),
 how:tr('沿木道记下风铃和贝纹牌。走过尽头的小桥，还能做一张蓝晒画。','Log both exhibits, or cross the little bridge at the far end to make a sunprint.','風鈴と貝殻を記録。木道の奥の小橋を渡ると青写真工房へ。'),
 names:[tr('铜风铃','Brass chime','真鍮の風鈴'),tr('贝纹牌','Shell relief','貝殻の浮彫')],
 note:[tr('七根铜管长短不同。','Seven brass tubes hang at different lengths.','長さの違う7本の管が並んでいる。'),tr('三枚扇贝的脊线刻在蓝绿色底板上。','Three ribbed shells stand out against the teal panel.','青緑の板に3枚の貝殻が浮かぶ。')],
 yard:tr('蓝晒工坊','Sunprint Yard','青写真工房'),
 phases:[tr('在白纸桌前揭框','Open the frame at the paper table','紙の台で額を開く'),tr('去浅色水槽漂洗','Rinse in the pale enamel tray','白いトレーで水洗い'),tr('把蓝晒挂上晾绳','Hang your sunprint on the line','青写真をロープに干す'),tr('走回桥头领取印样','Walk back to the bridge to collect your print','橋のたもとに戻り作品を受け取る'),tr('完成 · 海藻蓝晒','Finished · seaweed sunprint','完成・海藻の青写真')],
 doPrint:[tr('揭开压框','Open the frame','額を開く'),tr('漂洗印样','Rinse the print','水洗いする'),tr('挂上晾绳','Hang up the print','干す'),tr('收下印样','Collect your print','作品を受け取る'),tr('再做一张','Make another','もう一枚作る')],
 log:tr('记录','Log','記録'),next:tr('寻找','Find','探す'),done:tr('巡检完成 · 2/2','Walk complete · 2/2','散策完了 · 2/2'),back:tr('回港区观景','Back to harbour','港の見学に戻る'),again:tr('重新巡检','Start over','もう一度'),
 dir:[tr('向前','Forward','前'),tr('向左','Left','左'),tr('向右','Right','右'),tr('向后','Back','後')]
});
export const quayWalkLabel=()=>words().open;
const key='sh:metro-quay-journal:1',bind:Record<string,number>={ArrowUp:0,KeyW:0,ArrowLeft:1,KeyA:1,ArrowRight:2,KeyD:2,ArrowDown:3,KeyS:3};
const el=(tag:string,cls:string,t='')=>{const a=document.createElement(tag);a.className=cls;a.textContent=t;return a;};
const button=(cls:string,t='')=>{const a=document.createElement('button');a.type='button';a.className=cls;a.textContent=t;return a;};
export class MetroQuayWalk{
 readonly art=buildMetroQuayWalk();
 readonly root=el('section','port-visit quay-walk');private w=words();private abort=new AbortController();
 private readonly atlas=buildQuayAtlas();
 readonly studio=buildSunprint(); printStage=0; private readonly printNote=el('p','quay-print-note'); private readonly printUse=button('port-visit-print');
 readonly keys=new Set<string>();private fingers=new Map<number,number>();
 x=0;z=14.4;heading=Math.PI;stride=0;bits=0;active=false;
 private last=-1;private readonly status=el('p','port-visit-score');private readonly line=el('p','quay-note');
 private readonly use=button('port-visit-use');private readonly back=button('port-visit-back',this.w.back);
 private readonly again=button('port-visit-again',this.w.again);private readonly labels:HTMLElement[]=[];
 constructor(private home:HTMLElement,p:{x:number;y:number;z:number},private close:()=>void){
  this.art.group.add(this.studio.root);
  try{const v=sessionStorage.getItem('sh:metro-sunprint:1');if(v&&/^[0-4]$/.test(v))this.printStage=Number(v);}catch{}
  this.art.group.position.set(p.x-6.8,p.y+.09,p.z-32);
  try{const raw=sessionStorage.getItem(key);if(raw!==null&&/^[0-3]$/.test(raw))this.bits=Number(raw);}catch{}
  this.root.tabIndex=-1;this.root.id='metro-quay-walk';this.root.hidden=true;this.art.group.visible=false;
  this.root.setAttribute('aria-label',this.w.title);
  const head=el('div','port-visit-head'),dir=el('div','port-visit-dir'),axes=el('div','port-visit-actions'),list=el('div','quay-log');
  this.status.setAttribute('role','status');head.append(el('h2','',this.w.title),el('p','port-visit-blurb',this.w.how),this.status);
  for(const [i,name] of this.w.names.entries()){const e=el('span','quay-stamp',name);e.dataset.stop=String(i+1);list.append(e);this.labels.push(e);}
  this.printUse.onclick=()=>this.advancePrint();head.append(list,this.line,this.printNote);this.back.onclick=()=>this.close();this.use.onclick=()=>this.log();
  this.again.onclick=()=>{this.x=0;this.z=14.4;this.heading=Math.PI;this.bits=0;this.last=-1;this.flush();this.store();this.refresh();this.root.focus({preventScroll:true});};
  axes.append(this.printUse,this.use,this.again,this.back);
  const ctl={signal:this.abort.signal};
  for(const [i,g] of ['▲','◀','▶','▼'].entries()){
   const e=button('port-visit-move',g);e.setAttribute('aria-label',this.w.dir[i]);
   e.addEventListener('pointerdown',v=>{if(!this.active||v.button!==0)return;v.preventDefault();this.fingers.set(v.pointerId,i);try{e.setPointerCapture(v.pointerId);}catch{}},ctl);
   e.addEventListener('lostpointercapture',v=>this.fingers.delete(v.pointerId),ctl);dir.append(e);
  }
  window.addEventListener('keydown',e=>{if(!this.active||document.hidden||e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return;
   if(e.code==='Escape'){e.preventDefault();this.close();}else if(e.code==='KeyE'){e.preventDefault();if(!e.repeat){if(this.printReady())this.advancePrint();else this.log();}}
   else if(bind[e.code]!==undefined){e.preventDefault();this.keys.add(e.code);}},ctl);
  window.addEventListener('keyup',e=>this.keys.delete(e.code),ctl);window.addEventListener('pointerup',e=>this.fingers.delete(e.pointerId),ctl);
  window.addEventListener('pointercancel',e=>this.fingers.delete(e.pointerId),ctl);window.addEventListener('blur',()=>this.flush(),ctl);document.addEventListener('visibilitychange',()=>this.flush(),ctl);
  const atlas=this.atlas;
  atlas.toggle.onclick=()=>{const open=atlas.panel.hidden;atlas.open(open);this.root.dataset.atlas=open?'open':'closed';atlas.sync(this.x,this.z,this.bits,this.printStage);};
  head.append(atlas.toggle);this.root.append(head,atlas.panel,dir,axes);this.home.parentElement!.append(this.root);
 }
 private yardView(){return this.z < -14||this.printStage===3;}
 private printReady(){return this.printStage<=2?printNear(this.x,this.z,this.printStage):(this.z>-15.7&&this.z<-13.9&&Math.abs(this.x)<1.45);}
 private advancePrint(){if(!this.active||document.hidden||!this.printReady())return;
  this.printStage=(this.printStage+1)%5;try{sessionStorage.setItem('sh:metro-sunprint:1',String(this.printStage));}catch{}
  this.refresh();this.root.focus({preventScroll:true});}
 private store(){try{sessionStorage.setItem(key,String(this.bits));}catch{}}
 private flush(){this.keys.clear();this.fingers.clear();}
 enter(){this.flush();this.active=true;this.home.hidden=true;this.root.hidden=false;this.art.group.visible=true;this.refresh();this.root.focus({preventScroll:true});}
 leave(){this.flush();this.active=false;this.root.hidden=true;this.art.group.visible=false;this.home.hidden=false;}
 private near(){return stops.findIndex((p,i)=>!(this.bits&(1<<i))&&Math.hypot(this.x-p.x,this.z-p.z)<1.52);}
 private log(){if(!this.active||document.hidden)return;const i=this.near();if(i<0)return;this.bits|=1<<i;this.last=i;this.store();this.refresh();this.root.focus({preventScroll:true});}
 private refresh(){
  const i=this.near(),next=stops.findIndex((_,j)=>!(this.bits&(1<<j)));this.root.dataset.progress=String(Number(!!(this.bits&1))+Number(!!(this.bits&2)));
  this.status.textContent=next<0?this.w.done:this.w.next+' · '+this.w.names[i<0?next:i]+' · '+this.root.dataset.progress+'/2';
  this.line.textContent=this.last<0?'':this.w.note[this.last];this.use.textContent=this.w.log+(i<0?'':' · '+this.w.names[i]);this.use.disabled=i<0;this.use.hidden=this.bits===3;this.again.hidden=this.bits!==3;
  this.studio.sync(this.printStage);const showPrint=this.yardView();
  this.root.dataset.sunprint=String(this.printStage);
  this.printNote.hidden=!showPrint&&this.printStage!==4;this.printNote.textContent=this.w.yard+' · '+this.w.phases[this.printStage];
  this.printUse.hidden=!showPrint||(this.printStage===4&&!this.printReady());this.printUse.disabled=!this.printReady();
  this.printUse.textContent=this.w.doPrint[this.printStage];if(showPrint&&i<0)this.use.hidden=true;
  this.atlas.sync(this.x,this.z,this.bits,this.printStage);
  this.labels.forEach((e,j)=>{e.textContent=(this.bits&(1<<j)?'✓ ':'○ ')+this.w.names[j];this.art.rings[j].visible=!(this.bits&(1<<j));});
 }
 frame(dt:number,cam:T.PerspectiveCamera,focus:T.Vector3){
  const p=new Set([...this.keys].map(k=>bind[k]).concat([...this.fingers.values()])),dx=+p.has(2)-+p.has(1),dz=+p.has(3)-+p.has(0),h=Math.hypot(dx,dz);
  const len=Number.isFinite(dt)&&!document.hidden?T.MathUtils.clamp(dt,0,.12)*4.45:0,old=this.near(),wasReady=this.printReady(),wasYard=this.yardView();
  if(h&&len){const x=this.x,z=this.z;const step=walkQuay(x,z,dx*len/h,dz*len/h);this.x=step.x;this.z=step.z;
   this.atlas.sync(this.x,this.z,this.bits,this.printStage);this.stride+=Math.hypot(this.x-x,this.z-z)*2.3;this.heading=Math.atan2(dx,dz);}
  if(old!==this.near()||wasReady!==this.printReady()||wasYard!==this.yardView())this.refresh();const a=this.art;const swing=h?Math.sin(this.stride)*.42:0;
  a.legs[0].rotation.x=swing;a.legs[1].rotation.x=-swing;a.person.rotation.y=this.heading;a.person.position.set(this.x,.052,this.z);
  const pos=a.group.position,portrait=cam.aspect<.9;
  focus.set(pos.x+this.x*(this.z<-18?.96:.74),pos.y+1.12,pos.z+this.z-1.45);
  cam.position.set(focus.x,focus.y+(portrait?4.3:3.25),focus.z+(portrait?6.7:5.9));
  cam.fov=portrait?62:58;cam.lookAt(focus);
 }
 dispose(){this.abort.abort();this.art.dispose();this.root.remove();}
}
