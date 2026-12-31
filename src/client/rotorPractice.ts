import {PracticeSound} from './practiceSound';
import {audio} from './audio';
import * as T from 'three';
import {FrameMeter} from './frameMeter';
import {getLang,t} from './i18n';
import {larkPhoto,rotorCraft,type LarkFit} from './rotorCraft';
import {RotorState,rotorPads} from './rotorState';
import {rotorConnector} from './rotorConnector';
import {HoverSurvey,hoverBeacon,rotorCue} from './rotorMission';
import {larkTidepool} from './rotorCoast';

const controls=['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','Space','ShiftLeft','ShiftRight'];
const zh=()=>getLang()==='zh-CN';
const str=(c:string,e:string)=>zh()?c:e;
const shoreText=(zh:string,en:string,ja:string)=>getLang()==='zh-CN'?zh:getLang()==='ja'?ja:en;
type View='flight'|'exterior'|'cabin';
// Keep the familiar wide-screen poses. A portrait lens uses this much of
// its horizontal/vertical field to fit the moving rotor, tail or cabin.
const framing:Record<View,readonly [number,number]>={
 flight:[.76,.34],exterior:[1.18,.56],cabin:[1,.60],
};
const uiCSS=`
#rotor-practice{position:absolute;inset:0;z-index:20;pointer-events:none;color:#e9f1f4;font:600 14px/1.35 system-ui}
#rotor-practice *{box-sizing:border-box}
#rotor-practice .rotor-head{position:absolute;top:max(env(safe-area-inset-top),10px);left:12px;right:12px;max-width:430px;background:#10232cec;padding:10px;border:1px solid #72969c;border-radius:8px;display:grid;gap:5px}
#rotor-practice .rotor-title{font-size:17px;color:#ffe8a3}
#rotor-practice .rotor-survey-status{color:#b7eaca;font-size:12px}
#rotor-practice .rotor-survey-status:empty{display:none}
#rotor-practice .rotor-note{color:#b8d7de;font-size:12px}
#rotor-practice .rotor-row{display:flex;gap:6px;flex-wrap:wrap}
#rotor-practice .rotor-track{pointer-events:auto;align-self:center;color:#b8d7de;font-size:12px;min-height:44px;display:inline-grid;align-items:center;padding:3px 5px}
#rotor-practice :is(button,a):focus-visible{outline:2px solid #f0d072;outline-offset:2px}
#rotor-practice button{pointer-events:auto;touch-action:none;min-height:44px;background:#183643;border:1px solid #789ca3;color:white;border-radius:6px;padding:5px 8px;font:inherit}
#rotor-practice button.rotor-lit{background:#e9ce78;color:#20323a}
#rotor-practice .rotor-pad{position:absolute;bottom:max(13px,env(safe-area-inset-bottom));display:grid;grid-template-columns:repeat(3,48px);gap:4px}
#rotor-practice .rotor-pad.left{left:max(12px,env(safe-area-inset-left))}
#rotor-practice .rotor-pad.right{right:max(12px,env(safe-area-inset-right));grid-template-columns:repeat(2,48px)}
@media(max-height:550px) and (orientation:portrait){
 #rotor-practice .rotor-head{font-size:12px;padding:8px;gap:4px}
 #rotor-practice .rotor-title{font-size:15px}
 #rotor-practice .rotor-note{display:none}
 #rotor-practice .rotor-head button{padding:4px 6px}
}

`;

/** Isolated game room. No shared battle inputs, network, or weapon logic. */
export class RotorPractice {
 private state=new RotorState();
 private sound=new PracticeSound(audio);
 private meter=new FrameMeter();
 private frameStats=document.createElement('div');
 private scene=new T.Scene();
 private cam=new T.PerspectiveCamera(58,1,.15,1400);
 private craft=rotorCraft();
 private flightQ=new T.Euler();
 private view:View='flight';
 private fit:LarkFit='rescue';
 private viewTarget=new T.Vector3();
 private hudHead?:HTMLElement;
 private pads:HTMLElement[]=[];
 private cameraRoom=1;
 private held=new Set<string>();
 private touch=new Map<number,string>();
 private readout=document.createElement('div');
 private mission=document.createElement('div');
 private root=document.createElement('section');
 private guide=new T.Group();
 private survey?:HoverSurvey;
 private coast?:T.Group;
 private courseButton?:HTMLButtonElement;
 private beacon?:T.Group;
 private surveyStatus?:HTMLElement;
 private observer?:ResizeObserver;
 private disposed=false;
 private close:(e:KeyboardEvent)=>void;
 private onUp=(e:KeyboardEvent)=>{this.held.delete(e.code);};
 private clear=()=>{this.held.clear();this.touch.clear();this.survey?.interrupt();this.paintButtons();};
 private onVisibility=()=>{if(document.hidden)this.clear();};
 private onDown=(e:KeyboardEvent)=>{
  if(document.hidden)return;
  if(e.code==='Escape'){this.close(e);return;}
  if(controls.includes(e.code)){
   if((e.code==='Space'||e.code==='Enter')&&(e.target instanceof HTMLButtonElement||(e.target as HTMLElement|null)?.tagName==='A'))return;
   e.preventDefault();e.stopImmediatePropagation();this.held.add(e.code);
  }
 };
 constructor(private renderer:T.WebGLRenderer, private canvas:HTMLCanvasElement,onExit:()=>void,mission=false){
  if(mission)this.survey=new HoverSurvey();
  this.close=e=>{e.preventDefault();e.stopImmediatePropagation();onExit();};
  this.scene.background=new T.Color(0xa5c8dc);
  this.scene.fog=new T.FogExp2(0xb8d1df,.0045);
  const hemi=new T.HemisphereLight(0xf7f3de,0x4f6450,2.25),sun=new T.DirectionalLight(0xffebcc,2.15);
  sun.position.set(-35,38,24);this.scene.add(hemi,sun,this.craft.root);
  this.buildRange();
  if(this.survey)this.buildBeacon();
  this.buildInterface(onExit);
  const parent=canvas.parentElement??document.body;parent.append(this.root);
  window.addEventListener('keydown',this.onDown,true);
  window.addEventListener('keyup',this.onUp,true);
  window.addEventListener('blur',this.clear);
  document.addEventListener('visibilitychange',this.onVisibility);
  if(typeof ResizeObserver!=='undefined'){
   this.observer=new ResizeObserver(()=>this.resize());
   this.observer.observe(canvas);
   if(this.hudHead)this.observer.observe(this.hudHead);
   for(const pad of this.pads)this.observer.observe(pad);
  }
  this.resize();this.frame(0);
 }
 private buildInterface(onExit:()=>void){
  this.root.id='rotor-practice';this.root.setAttribute('aria-label',str('轻型直升机训练','Light helicopter practice'));
  const css=document.createElement('style');css.textContent=uiCSS;
  const head=document.createElement('div');head.className='rotor-head';this.hudHead=head;
  const title=document.createElement('b');title.className='rotor-title';
  title.textContent=this.survey?t('rotor.missionTitle'):str('云雀 H-2 · 双坪训练','Lark H-2 · Two-pad practice');
  const note=document.createElement('div');note.className='rotor-note';
  note.textContent=str('WASD 平移 · Q/E 转向 · 空格升高 · Shift 下降','WASD move · Q/E yaw · Space up · Shift down');
  const row=document.createElement('div');row.className='rotor-row';
  for(const [label,click] of [[this.survey?t('rotor.retryMission'):str('重置','Reset'),()=>{this.state.reset();this.survey?.reset();this.clear();}],[str('返回','Back'),onExit]] as const){
   const b=document.createElement('button');b.type='button';b.textContent=label;
   b.onclick=()=>{click();b.blur();};row.append(b);
  }
  if(this.survey){
   const course=document.createElement('button');course.type='button';this.courseButton=course;
   course.dataset.rotorcourse='switch';
   const label=()=>this.survey!.course==='classic'?shoreText('换线：潮池 C','Switch: tidepool C','変更：潮だまり C'):shoreText('换线：经典 A','Switch: classic A','変更：標準 A');
   course.textContent=label();course.title=shoreText('停稳或结算后切换航线','Switch routes while parked or after finishing','着地後または終了後にコースを変更');
   course.onclick=()=>{if(!this.state.onGround&&this.survey!.phase!=='complete')return;
    this.state.reset();this.clear();this.survey!.choose(this.survey!.course==='classic'?'coast':'classic');
    if(this.survey!.course==='coast'&&!this.coast){this.coast=larkTidepool();this.scene.add(this.coast);}
    if(this.coast)this.coast.visible=this.survey!.course==='coast';
    course.textContent=label();course.blur();this.frame(0);
   };row.append(course);
  }
  const optional=document.createElement('div');optional.className='rotor-row';
  const view=document.createElement('button'),fit=document.createElement('button'),reference=document.createElement('a');
  view.type=fit.type='button';
  const describeView=()=>str(
   this.view==='flight'?'视角：飞行':this.view==='exterior'?'视角：外观':'视角：舱内剖视',
   this.view==='flight'?'View: flight':this.view==='exterior'?'View: exterior':'View: cabin cutaway');
  const describeFit=()=>str(this.fit==='rescue'?'涂装：救援':'涂装：巡测',this.fit==='rescue'?'Fit: rescue':'Fit: survey');
  view.textContent=describeView();fit.textContent=describeFit();
  view.onclick=()=>{
   this.view=this.view==='flight'?'exterior':this.view==='exterior'?'cabin':'flight';
   this.craft.setCabinCutaway(this.view==='cabin');view.textContent=describeView();this.resize();view.blur();
  };
  fit.onclick=()=>{
   this.fit=this.fit==='rescue'?'survey':'rescue';
   this.craft.setFit(this.fit);fit.textContent=describeFit();fit.blur();
  };
  view.title=str('切换飞行、外观和舱内剖视','Cycle flight, exterior and cabin cutaway');
  fit.title=str('切换涂装和舱内道具，不影响飞行','Change finish and cabin props without changing handling');
  reference.className='rotor-track';reference.href=larkPhoto;reference.target='_blank';reference.rel='noopener noreferrer';
  reference.textContent=str('外观参考','Visual reference');
  optional.append(view,fit,reference);
  this.frameStats.className='rotor-note';
  head.append(title,this.readout,this.mission);
  if(this.survey){
   this.surveyStatus=document.createElement('div');this.surveyStatus.setAttribute('role','status');
   this.surveyStatus.className='rotor-survey-status';head.append(this.surveyStatus);
  }
  head.append(note,this.frameStats,row,optional);
  const touchGroup=(side:string,buttons:[string,string,string][])=>{
   const box=document.createElement('div');box.className='rotor-pad '+side;
   for(const [label,key,accessible] of buttons){
    const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.rotorkey=key;
    b.setAttribute('aria-label',accessible);
    b.onpointerdown=e=>{if(document.hidden||e.button!==0)return;e.preventDefault();e.stopPropagation();b.setPointerCapture(e.pointerId);this.touch.set(e.pointerId,key);this.paintButtons();};
    const end=(e:PointerEvent)=>{this.touch.delete(e.pointerId);this.paintButtons()};
    b.onpointerup=end;b.onpointercancel=end;b.onlostpointercapture=end;
    box.append(b);
   }
   this.pads.push(box);return box;
  };
  this.root.append(css,head,
   touchGroup('left',[['←','KeyA',str('左移','Left')],['↑','KeyW',str('前移','Forward')],['→','KeyD',str('右移','Right')],['↶','KeyQ',str('左转','Yaw left')],['↓','KeyS',str('后移','Reverse')],['↷','KeyE',str('右转','Yaw right')]]),
   touchGroup('right',[['＋','Space',str('上升','Rise')],['－','ShiftLeft',str('下降','Descend')]]));
 }
 private paintButtons(){
  const keys=new Set(this.touch.values());
  this.root.querySelectorAll<HTMLElement>('[data-rotorkey]').forEach(b=>b.classList.toggle('rotor-lit',keys.has(b.dataset.rotorkey!)));
 }
 private buildRange(){
  const ground=new T.Mesh(new T.PlaneGeometry(1800,1800),new T.MeshStandardMaterial({color:0x64816b,roughness:.94}));
  ground.rotation.x=-Math.PI/2;ground.position.y=-.045;this.scene.add(ground);
  const asphalt=new T.MeshStandardMaterial({color:0x35434a,roughness:.93}),white=new T.MeshStandardMaterial({color:0xeee8d5,roughness:.88});
  const decal=(w:number,d:number,x:number,z:number,m:T.Material,y=.013)=>{
   const a=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),m);a.position.set(x,y,z);this.scene.add(a);return a;
  };
  for(const p of rotorPads){
   decal(18,18,p.x,p.z,asphalt,0);
   const ring=new T.Mesh(new T.RingGeometry(6.05,6.20,60).rotateX(-Math.PI/2),white);ring.position.set(p.x,.018,p.z);this.scene.add(ring);
   for(const x of [-2.8,2.8])decal(.36,5.6,p.x+x,p.z,white);
   decal(5.6,.37,p.x,p.z,white);
   for(const x of [-8,8]) for(const z of [-8,8])decal(.67,.67,p.x+x,p.z+z,white);
  }
  const guideRing=new T.Mesh(new T.RingGeometry(7.2,7.42,60).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffd24e,transparent:true,opacity:.87,side:T.DoubleSide}));
  this.guide.add(guideRing);this.scene.add(this.guide);
  this.scene.add(rotorConnector(rotorPads[0],rotorPads[1]));
  const pineGeo=new T.ConeGeometry(1,1,7), pineMat=new T.MeshStandardMaterial({color:0x3e624c,roughness:.95});
  const trees=new T.InstancedMesh(pineGeo,pineMat,58),o=new T.Object3D();
  for(let i=0;i<58;i++){
   const a=i*2.39996,r=78+(i*67%78),h=3.1+(i*97%47)*.13;
   o.position.set(Math.cos(a)*r+19,h*.48,Math.sin(a)*r+26);o.scale.set(1.2+h*.17,h,1.2+h*.17);
   o.rotation.y=a;o.updateMatrix();trees.setMatrixAt(i,o.matrix);
  }
  this.scene.add(trees);
  const groundRidges=new T.InstancedMesh(new T.SphereGeometry(1,14,10),new T.MeshStandardMaterial({color:0x718a76,roughness:1}),11);
  for(let i=0;i<11;i++){
   const a=i*.58;const r=200+(i*7%6)*14;
   o.position.set(20+Math.cos(a)*r,-20,31+Math.sin(a)*r);o.scale.set(54+(i%4)*11,35+i%3*13,59);o.updateMatrix();groundRidges.setMatrixAt(i,o.matrix);
  }
  this.scene.add(groundRidges);
 }
 private buildBeacon(){
  const p=hoverBeacon,color=new T.MeshBasicMaterial({color:0xffd24e,transparent:true,opacity:.85,side:T.DoubleSide});
  this.beacon=new T.Group();this.beacon.name='Civil hover survey marker';
  const ring=new T.Mesh(new T.RingGeometry(p.radius-.19,p.radius,56).rotateX(-Math.PI/2),color);
  this.beacon.add(ring);
  const tickGeometry=new T.BoxGeometry(.16,.86,.16);
  for(let i=0;i<4;i++){
   const tick=new T.Mesh(tickGeometry,color),θ=i*Math.PI/2;
   tick.position.set(Math.cos(θ)*p.radius,0,Math.sin(θ)*p.radius);this.beacon.add(tick);
  }
  this.beacon.position.set(p.x,p.y,p.z);this.scene.add(this.beacon);
 }
 resize(){
  const w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight);
  this.cam.clearViewOffset();
  this.cam.aspect=w/h;
  let clearHeight=1;
  if(w<=h&&this.hudHead&&this.pads.length){
   const origin=this.canvas.getBoundingClientRect().top;
   const top=Math.max(0,this.hudHead.getBoundingClientRect().bottom-origin+9);
   const bottom=Math.min(h,...this.pads.map(p=>p.getBoundingClientRect().top-origin-9));
   if(bottom-top>=60){
    clearHeight=(bottom-top)/h;
    // Move the image into the usable band without stretching it or skewing
    // the control/camera orientation. Layout is read only on size/view changes.
    this.cam.setViewOffset(w,h,0,Math.round((h-top-bottom)*.5),w,h);
   }
  }
  const [width,height]=framing[this.view];
  this.cameraRoom=Math.max(1,width/this.cam.aspect,height/clearHeight);
  this.cam.updateProjectionMatrix();
 }
 frame(dt:number){
  if(this.disposed)return;
  const perf=this.meter.collect(dt);if(perf)this.frameStats.textContent=`${perf.fps} FPS · P95 ${perf.p95} ms`;
  const pressed=(s:string)=>this.held.has(s)||Array.from(this.touch.values()).includes(s);
  const s=this.state;
  if(this.survey)s.goal=this.survey.landingPad;
  s.step({lift:Number(pressed('Space'))-Number(pressed('ShiftLeft')||pressed('ShiftRight')),
   forward:Number(pressed('KeyW'))-Number(pressed('KeyS')),side:Number(pressed('KeyD'))-Number(pressed('KeyA')),
   turn:Number(pressed('KeyE'))-Number(pressed('KeyQ'))},dt);
  if(!document.hidden)this.survey?.update(s,dt);
  this.craft.root.position.set(s.x,s.y,s.z);this.flightQ.set(s.pitch,s.yaw,s.roll,'YXZ');this.craft.root.quaternion.setFromEuler(this.flightQ);
  this.craft.rotor.rotation.y=s.phase;
  this.sound.frame('rotor',.38+Math.abs(s.vy)*.09,Math.hypot(s.vx,s.vz),false,!document.hidden);
  this.craft.tailRotor.rotation.x=-s.phase*2.24;
  this.craft.blur.material.opacity=Math.max(0,(s.spin-.48)*.19);
  const p=rotorPads[this.survey?this.survey.landingPad:s.goal];this.guide.position.set(p.x,.026,p.z);
  const dist=Math.round(Math.hypot(s.x-p.x,s.z-p.z));
  const readout=str(`高度 ${s.y.toFixed(1)} · 平移 ${Math.hypot(s.vx,s.vz).toFixed(1)} · ${s.onGround?'着地':'空中'}`,`Height ${s.y.toFixed(1)} · Speed ${Math.hypot(s.vx,s.vz).toFixed(1)} · ${s.onGround?'Grounded':'Airborne'}`);
  let mission=s.hardLanding?str('接地过重：下降前先减速。','Hard landing: slow down before contact.'):str(`目标 ${s.goal===0?'A':'B'} 坪 · 距离 ${dist} · 平稳着陆 ${s.landings}`,`Pad ${s.goal===0?'A':'B'} · Distance ${dist} · Smooth landings ${s.landings}`);
  if(this.survey&&this.beacon&&this.surveyStatus){
   const {phase,held}=this.survey;
   const coast=this.survey.course==='coast',mark=this.survey.beacon;
   this.beacon.position.set(mark.x,mark.y,mark.z);
   if(this.courseButton)this.courseButton.disabled=!s.onGround&&phase!=='complete';
   this.beacon.visible=phase==='hover';
   this.guide.visible=phase==='land';
   const live=phase==='complete'?(coast?shoreText('巡测完成：已记录潮池 C，并返回 A 坪。','Survey logged at C. Returned to pad A.','観察完了：潮だまり C を記録し A に帰着。'):t('rotor.hoverComplete')):'';
   if(this.surveyStatus.textContent!==live)this.surveyStatus.textContent=live;
   if(phase==='hover')mission=held>.05?t('rotor.hoverProgress',{held:(Math.floor(held*10)/10).toFixed(1)}):t('rotor.hoverStart');
   if(phase==='land'&&!s.hardLanding)mission=t('rotor.hoverLand',{dist});
   if(coast&&phase==='hover'){
    const cue=rotorCue(mark.x-s.x,mark.z-s.z,s.yaw);
    const gap=Math.round(Math.hypot(s.x-mark.x,s.z-mark.z)),seconds=(Math.floor(held*10)/10).toFixed(1);
    mission=cue+' '+shoreText('潮池 C · 距离 '+gap+' · 高度 7–13 · 悬停 '+seconds+'/3 秒','Tidepool C · '+gap+' away · height 7–13 · hold '+seconds+'/3 s','潮だまり C · 距離 '+gap+' · 高さ 7–13 · 静止 '+seconds+'/3 秒');
   }
   if(coast&&phase==='land'&&!s.hardLanding)mission=rotorCue(p.x-s.x,p.z-s.z,s.yaw)+' '+shoreText('记录完毕，返回 A 坪 · 距离 '+dist,'Survey complete. Return to A · '+dist+' away','記録完了。A に帰着 · 距離 '+dist);
   if(phase==='complete')mission='';
  }
  if(this.readout.textContent!==readout)this.readout.textContent=readout;
  if(this.mission.textContent!==mission)this.mission.textContent=mission;
  // The camera never inherits model roll or pitch, even when framing has
  // pulled back to clear two thumb pads and the status header.
  if(this.view==='flight'){
   this.cam.position.set(s.x+12,s.y+8.7,s.z-16);this.viewTarget.set(s.x,s.y+1.38,s.z+2);
  }else{
   const close=this.view==='cabin',c=Math.cos(s.yaw),t=Math.sin(s.yaw);
   const x=close?3.42:6.25,y=close?2.83:4.25,z=close?-1.19:6.61;
   this.cam.position.set(s.x+x*c+z*t,s.y+y,s.z+z*c-x*t);
   const p=close?.27:-.18;
   this.viewTarget.set(s.x+p*t,s.y+(close?1.46:1.62),s.z+p*c);
  }
  if(this.cameraRoom>1)this.cam.position.sub(this.viewTarget).multiplyScalar(this.cameraRoom).add(this.viewTarget);
  this.cam.lookAt(this.viewTarget);
  this.renderer.setRenderTarget(null);this.renderer.setScissorTest(false);
  this.renderer.setViewport(0,0,Math.max(1,this.canvas.clientWidth),Math.max(1,this.canvas.clientHeight));
  this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=.88;
  this.renderer.render(this.scene,this.cam);
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;this.sound.stop();this.clear();this.observer?.disconnect();
  window.removeEventListener('keydown',this.onDown,true);window.removeEventListener('keyup',this.onUp,true);window.removeEventListener('blur',this.clear);
  document.removeEventListener('visibilitychange',this.onVisibility);
  const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>();
  this.scene.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();if(o instanceof T.Mesh){gs.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])ms.add(m);}});
  gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());this.scene.clear();this.root.remove();
 }
}
