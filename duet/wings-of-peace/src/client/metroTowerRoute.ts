import * as T from 'three';
import {MAP_BY_ID} from '../shared/maps';
import {buildWorld} from '../shared/world';
import {createGroundCrew} from './groundCrew';
import {createMetroTowerExhibit,metroExhibitLots} from './street/metroTowerExhibit';
import {MetroTowerState} from './metroTowerState';
import {towerText as l,towerTitle} from './metroTowerWords';
import {makeTowerDeck,makeTowerSkyline} from './render/metroTowerDecks';

const titles=()=>[l('大厅','Lobby','ロビー'),l('空中花园','Sky garden','空中庭園'),l('港湾观景台','Harbor lookout','港湾展望台')];
const goals=()=>[l('登记参观','Check in','受付'),l('查看花园状态','Check the garden','庭園を確認'),l('确认港湾景色','Log the harbor view','港湾の眺めを記録')];
const keyMap:Record<string,number>={KeyW:0,ArrowUp:0,KeyA:1,ArrowLeft:1,KeyS:2,ArrowDown:2,KeyD:3,ArrowRight:3};
function dom<K extends keyof HTMLElementTagNameMap>(tag:K,cls='',txt=''){
 const e=document.createElement(tag);e.className=cls;e.textContent=txt;return e;
}
function lamp(scene:T.Scene,back:number){
 scene.background=new T.Color(back);
 scene.add(new T.HemisphereLight(0xe8f3ed,0x849793,2.04));
 const a=new T.DirectionalLight(0xffe0b4,2.18);a.position.set(-34,61,-44);scene.add(a);
}
export class MetroTowerRoute {
 state=new MetroTowerState();
 private readonly stop=new AbortController();
 private readonly root=dom('section','tower-route');
 private readonly live=dom('div','tower-instructions');
 private readonly step=dom('span','tower-step');
 private readonly floorBadge=dom('div','tower-floor');
 private readonly viewButton=dom('button','tower-view');
 private readonly actionButton=dom('button','tower-use');
 private readonly retry=dom('button','tower-retry',l('重新参观','Replay tour','再プレイ'));
 private readonly transit=dom('div','tower-transit');
 private readonly routeUi=dom('div','tower-controls');
 private readonly mini=dom('span','tower-keys',l('WASD / 方向键走路 · E 互动','WASD / arrows move · E interact','WASD / 矢印で歩く・Eで操作'));
 private readonly keys=new Set<string>();
 private readonly pointers=new Map<number,number>();
 private readonly scene=new T.Scene();
 private readonly showcase=new T.Scene();
 private readonly camera=new T.PerspectiveCamera(50,1,.12,1500);
 private readonly galleryCam=new T.PerspectiveCamera(42,1,.12,900);
 private readonly crew=createGroundCrew();
 private readonly lot=metroExhibitLots(buildWorld(MAP_BY_ID.metro,false))[0];
 private readonly exterior=createMetroTowerExhibit(this.lot,{view:'exterior'});
 private readonly cutaway=createMetroTowerExhibit(this.lot,{view:'cutaway'});
 private readonly floorPick=[0,Math.floor(this.exterior.storeys.length*.5)-1,this.exterior.storeys.length-1].map(i=>this.exterior.storeys[i]);
 private readonly decks=this.floorPick.map(({y,number},i)=>makeTowerDeck(i,y,number));
 private activePreview=false;
 private angle=.52;
 private disposed=false;
 private frameHeight=0;
 private lastFloor=-1;
 private lastUi='';
 constructor(private renderer:T.WebGLRenderer,exit:()=>void){
   if(!this.lot)throw new Error('Tideglass map anchor not found');
   this.root.id='metro-tower-route';this.root.setAttribute('aria-label',towerTitle());this.root.tabIndex=-1;
   const head=dom('header','tower-head'),eyebrow=dom('div','tower-eyebrow','M4421-084  ·  EAST ASIA PORT');
   const titles=dom('div','tower-head-title');titles.append(eyebrow,dom('h2','',towerTitle()));
   const exits=dom('button','tower-exit',l('返回','Back','戻る'));exits.type='button';
   head.append(titles,exits);this.viewButton.type='button';this.actionButton.type='button';this.retry.type='button';
   this.live.setAttribute('aria-live','polite');this.live.setAttribute('role','status');
   this.transit.setAttribute('aria-hidden','true');this.transit.textContent=l('电梯运行中','Lift in motion','移動中');
   const panel=dom('div','tower-status');panel.append(this.floorBadge,this.step,this.live);
   const buttons=dom('div','tower-actions');buttons.append(this.viewButton,this.actionButton,this.retry);
   this.routeUi.setAttribute('aria-label',l('行走','Move','歩く'));
   for(const [i,[txt,dir]] of ([['↑',l('前进','Forward','前進')],['←',l('向左','Left','左')],['↓',l('后退','Backwards','後退')],['→',l('向右','Right','右')]] as const).entries()){
     const btn=dom('button','tower-dir',txt);btn.type='button';btn.setAttribute('aria-label',dir);btn.dataset.move=String(i);
     btn.addEventListener('pointerdown',e=>{e.preventDefault();if(this.activePreview||this.state.ride||this.state.complete)return;
       this.pointers.set(e.pointerId,i);btn.setPointerCapture?.(e.pointerId);},{signal:this.stop.signal});
     for(const k of ['pointerup','pointercancel','lostpointercapture'] as const)
       btn.addEventListener(k,e=>this.pointers.delete(e.pointerId),{signal:this.stop.signal});
     this.routeUi.appendChild(btn);
   }
   this.root.append(head,panel,this.routeUi,buttons,this.mini,this.transit);
   document.getElementById('app')!.appendChild(this.root);
   const ctl={signal:this.stop.signal};
   exits.addEventListener('click',exit,ctl);
   this.viewButton.addEventListener('click',()=>{this.activePreview=!this.activePreview;this.clear();this.sync();},ctl);
   this.actionButton.addEventListener('click',()=>this.use(),ctl);
   this.retry.addEventListener('click',()=>{this.state=new MetroTowerState();this.activePreview=false;this.clear();this.sync();this.root.focus();},ctl);
   addEventListener('keydown',e=>{
     if(this.disposed||document.hidden||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
     if(e.code==='Escape'){e.preventDefault();if(this.activePreview){this.activePreview=false;this.sync();}else exit();return;}
     if(e.code==='KeyE'){e.preventDefault();if(!e.repeat)this.use();return;}
     if(keyMap[e.code]===undefined)return;
     e.preventDefault();if(!this.activePreview&&!this.state.ride&&!this.state.complete)this.keys.add(e.code);
   },ctl);
   addEventListener('keyup',e=>this.keys.delete(e.code),ctl);
   addEventListener('blur',()=>this.clear(),ctl);
   document.addEventListener('visibilitychange',()=>this.clear(),ctl);
   lamp(this.scene,0xa0adb2);this.scene.fog=new T.FogExp2(0xb8c5c5,.004);
   lamp(this.showcase,0x253b48);
   this.showcase.add(this.exterior.mesh,this.cutaway.mesh);this.exterior.mesh.position.x=-this.lot.lot.w*.55;this.cutaway.mesh.position.x=this.lot.lot.w*.55;
   this.scene.add(this.crew.root,makeTowerSkyline(this.lot.lot.h),...this.decks.map(x=>x.group));this.crew.setGear('vest');
   this.resize();this.sync();this.root.focus({preventScroll:true});
 }
 private clear(){this.keys.clear();this.pointers.clear();}
 private use(){if(this.activePreview||document.hidden)return;if(this.state.use()==='lift')this.clear();this.sync();}
 resize(){this.camera.aspect=innerWidth/Math.max(1,innerHeight);this.camera.updateProjectionMatrix();
  this.galleryCam.aspect=this.camera.aspect;this.galleryCam.updateProjectionMatrix();}
 private sync(){
  const q=this.state,state=q.action(),floor=q.floor;
  const key=[floor,q.stage,q.ride>0,state,this.activePreview].join();
  if(this.lastUi===key)return;this.lastUi=key;
  this.root.dataset.floor=String(floor+1);this.root.dataset.checks=String(q.stage);this.root.dataset.preview=String(this.activePreview);
  this.floorBadge.textContent=this.activePreview?l('全楼外观 / 剖面','Whole tower / cutaway','建物外観・断面'):
   'F'+String(this.floorPick[floor].number).padStart(2,'0')+'  /  '+titles()[floor];
  this.step.textContent=q.stage+' / 3';
  this.live.textContent=this.activePreview?l('50 个展示楼层，3 个可步行楼层。','50 visual floors; 3 playable floors.','展示50階、歩行可能3階。'):
   q.complete?l('已完成三层巡检。','Three-floor tour complete.','3フロアの巡回が完了。'):
   q.ride?l('电梯正在前往下一层。','Lift is heading to the next floor.','次の階へ移動中。'):
   floor===q.stage?l('走到带颜色的圆环，按 E 或点互动。','Walk to the colored ring, then press E or Interact.','色付きの印へ歩き、Eか操作ボタン。'):
    l('回到电梯标记，按 E 上楼。','Return to the lift marker and press E to go up.','エレベーターの印に戻り、Eで上へ。');
  this.actionButton.hidden=this.activePreview||q.complete;
  this.actionButton.disabled=!state;
  this.actionButton.textContent=state==='lift'?l('搭电梯 E','Take lift E','上へ E'):state==='goal'?goals()[floor]+ ' E':l('互动 E','Interact E','操作 E');
  this.viewButton.textContent=this.activePreview?l('继续参观','Resume walk','巡回に戻る'):l('外观 / 剖面','Tower / cutaway','外観・断面');
  this.retry.hidden=!q.complete||this.activePreview;
  this.routeUi.hidden=q.complete||this.activePreview;this.mini.hidden=q.complete||this.activePreview;
  if(floor!==this.lastFloor){this.lastFloor=floor;this.frameHeight=this.floorPick[floor].y;
    for(const [i,x] of this.decks.entries())x.group.visible=i===floor;}
  const d=this.decks[floor];d.goal.visible=q.stage===floor;d.plate.visible=!q.complete&&q.stage>floor;
 }
 frame(dt:number){
  if(this.disposed)return;
  const s=this.state,renderer=this.renderer;
  renderer.setRenderTarget(null);renderer.setScissorTest(false);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.86;
  if(this.activePreview){
    this.angle+=Math.min(.1,dt)*.10;
    const h=this.lot.lot.h, wide=this.galleryCam.aspect<1?1/Math.max(.5,this.galleryCam.aspect):1;
    this.galleryCam.position.set((.70+Math.sin(this.angle)*.11)*h,h*.69,-h*(1.61*wide));
    this.galleryCam.lookAt(0,h*.49,0);renderer.render(this.showcase,this.galleryCam);return;
  }
  const input=new Set([...this.keys].map(x=>keyMap[x]).concat([...this.pointers.values()]));
  s.tick(dt,Number(input.has(3))-Number(input.has(1)),Number(input.has(2))-Number(input.has(0)));
  this.sync();
  const opacity=s.ride?Math.min(1,6*(.86-s.ride),6*s.ride):0;
  this.transit.style.opacity=String(opacity);
  const {x,z}=s.pos,y=this.frameHeight,mob=this.camera.aspect<.86?1.3:1;
  this.crew.root.position.set(x,y,z);this.crew.root.rotation.y=s.yaw;
  this.crew.update(dt,s.speed);this.camera.position.set(x,y+5.7*mob,z+8.3*mob);
  this.camera.lookAt(x,y+1.13,z-2.65);renderer.render(this.scene,this.camera);
 }
 dispose(){
   if(this.disposed)return;this.disposed=true;this.stop.abort();this.clear();this.root.remove();this.crew.dispose();
   for(const s of [this.scene,this.showcase]){s.remove(this.crew.root);s.traverse(o=>{
     if(!(o instanceof T.Mesh))return;
     o.geometry.dispose();for(const m of (Array.isArray(o.material)?o.material:[o.material])){
       m.map?.dispose();m.dispose();
     }
   });s.clear();}
 }
}
