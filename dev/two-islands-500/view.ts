import {newMuseumAircraft,isMuseumAircraft,type MuseumId} from '../scenery-counter/ferry-museum';
import * as T from 'three';
import {CLOUD_RELIEF,WATER_LIGHT} from '../scenery-counter/island-light';
import {advance,start,TileWindow,mayContainLand,tileData,TILE,PATCH_INDICES,ROUTE,DIRECT,WAY,RADIUS,ISLANDS,waterPhase} from './land';
import {ScenicClock,kph,readTempo,STEP} from '../scenery-counter/pace';
import {TripLedger,duration,type Arrival} from '../scenery-counter/trip';
import {newScenicAircraft,isScenicAircraft,type ScenicAircraftId} from '../scenery-counter/scenic-aircraft';
import {newIslandSuAircraft,isIslandSuAircraft,type IslandSuAircraftId} from '../scenery-counter/island-su-aircraft';
import {newCaliperSurvey,SURVEY_ID} from '../scenery-counter/caliper-survey';
import {newNorthernScenicAircraft,type NorthernScenicId} from '../scenery-counter/northern-scenic-aircraft';
import {IslandRace,type Claim} from '../scenery-counter/island-race';
import {raceDisplay} from '../scenery-counter/island-race-view';

const $=<E extends HTMLElement>(q:string)=>document.querySelector<E>(q)!;
const sc=new T.Scene(), cam=new T.PerspectiveCamera(57,1,3,20000);
sc.fog=new T.Fog(0xa9c4cd,6500,11500);
const scSky=new T.Scene(), ortho=new T.OrthographicCamera(-1,1,1,-1);
const gold={value:0};
const sky=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:{gold,clock:{value:0},hd:{value:0},aspect:{value:1},coord:{value:new T.Vector2()}},
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 v;uniform float clock,hd,aspect,gold;uniform vec2 coord;
  float rnd(vec2 p){return fract(sin(dot(p,vec2(71.7,195.3)))*43758.5453);}
  float foglet(vec2 p){
   vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
   return mix(mix(rnd(i),rnd(i+vec2(1,0)),u.x),mix(rnd(i+vec2(0,1)),rnd(i+1.),u.x),u.y);
  }
  float field(vec2 p){return .52*foglet(p)+.27*foglet(p*2.22)+.14*foglet(p*4.31)+.07*foglet(p*8.33);}
  void main(){
   vec3 horizon=vec3(.3968,.5520,.6105),top=vec3(.097,.265,.46);
   float h=smoothstep(.32,1.,v.y);
   float lon=(v.x-.5)*aspect*.83+hd;
   // Continuous heading at the ±pi seam via a circular sample path.
   vec2 arc=vec2(cos(lon),sin(lon));
   float lowV=max(.04,v.y-.333),midV=max(.055,v.y-.30),highV=max(.065,v.y-.28);
   vec2 lo=arc*(.38/lowV)*1.42+vec2(clock*.009,.42)+coord*.00019;
   vec2 mi=arc*(.82/midV)*1.60+vec2(11.2,-clock*.0035)+coord*.000071;
   vec2 hi=arc*(1.42/highV)*1.93+vec2(19.3,-4.7+clock*.0011)+coord*.000028;
   ${CLOUD_RELIEF}
   gl_FragColor=vec4(rgb,1.);
   #include <colorspace_fragment>
  }`});
scSky.add(new T.Mesh(new T.PlaneGeometry(2,2),sky));
const sea=new T.Mesh(new T.PlaneGeometry(40000,40000),new T.ShaderMaterial({uniforms:{
  gold,time:{value:0},phase:{value:new Float32Array(5)}, haze:{value:new T.Color(0xa9c4cd)},
},vertexShader:`varying vec3 v;void main(){vec4 p=modelMatrix*vec4(position,1.);v=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
 fragmentShader:`varying vec3 v;uniform float time,gold;uniform float phase[5];uniform vec3 haze;
 void main(){
   vec2 x=v.xz;float d=length(v-cameraPosition);
   float swell=sin(x.x*.011+x.y*.006+phase[0]+time*.49)+.58*cos(x.x*.014-x.y*.017+phase[1]-time*.60);
   float fine=sin(x.x*.086+x.y*.062+phase[2]+time*.85+2.65*swell)+.50*cos(x.x*.19-x.y*.053+phase[3]-time*.96-1.64*swell);
   fine*=1.-smoothstep(.65,2.7,length(fwidth(x))*.105);
   float wash=cos(x.x*.0035-x.y*.0018+phase[4]+time*.077);
   float fade=1.-smoothstep(650.,4300.,d),mid=1.-smoothstep(2600.,8700.,d);
   vec3 c=vec3(.027,.135,.183)+vec3(.01,.027,.033)*wash*mid+vec3(.009,.025,.031)*mid*swell+
          vec3(.014,.022,.025)*fade*fine;
   float waveLight=fine+.35*swell;
   ${WATER_LIGHT}
   gl_FragColor=vec4(mix(c,haze,smoothstep(6500.,11500.,d)),1.);
   #include <colorspace_fragment>
 }`}));
sea.rotation.x=-Math.PI/2;sea.position.y=1;sc.add(sea);
sc.add(new T.HemisphereLight(0xe8f2ed,0x7a8c72,2.15));
const sun=new T.DirectionalLight(0xfff0cf,1.52);sun.position.set(-.7,1.0,-.45);sc.add(sun);
const skyLight=$<HTMLSelectElement>('#sky-light');
function pickLight(){
 const warm=skyLight?.value==='gold'; gold.value=Number(warm);
 const mist=warm?0xd0bbaa:0xa9c4cd;
 sc.fog!.color.setHex(mist);sea.material.uniforms.haze.value.setHex(mist);
 sun.color.setHex(warm?0xffd4a1:0xfff0cf);
}
skyLight?.addEventListener('change',pickLight);
const calm=window.matchMedia?.('(prefers-reduced-motion: reduce)');

const terrainMat=new T.MeshLambertMaterial({vertexColors:true});
const common=new T.BufferAttribute(PATCH_INDICES,1);
const chunks=new TileWindow((a,b)=>{
  const q=tileData(a,b),g=new T.BufferGeometry();
  for(const [k,v] of [['position',q.pos],['normal',q.normal],['color',q.color]] as const)
    g.setAttribute(k,new T.BufferAttribute(v,3));
  // Identical arrays; each geometry owns an index attribute so disposal of
  // an old tile does not evict another tile's WebGL buffer.
  g.setIndex(common.clone());g.computeBoundingSphere();
  const mesh=new T.Mesh(g,terrainMat);mesh.matrixAutoUpdate=false;sc.add(mesh);return mesh;
},m=>{sc.remove(m);m.geometry.dispose();},mayContainLand);

let reverse=false,fly=start(),follow=false,paused=true,last=0,paint=0;
const status=$('#state'),hint=$('#hint'),read=$('#readout'),map=$<HTMLCanvasElement>('#map');
const keys=new Set<string>(), gameBox=$('#stage');
const inputPose={yaw:0,rise:0,pace:250,follow:false};
const speedControl=$<HTMLInputElement>('#speed'),tempoControl=$<HTMLSelectElement>('#tempo');
const groundSpeed=$('#ground-speed'),chosen=$('#selected-speed'),clockCue=$('#clock-cue');
const scenic=new ScenicClock(),trip=new TripLedger();
const factories={tern:()=>newScenicAircraft('tern'),arclight:()=>newScenicAircraft('arclight'),
 su30:()=>newIslandSuAircraft('su30'),j20:()=>newIslandSuAircraft('j20'),
 mig31:()=>newNorthernScenicAircraft('mig31'),f15ex:()=>newNorthernScenicAircraft('f15ex'),
 caliper:()=>newCaliperSurvey(),j5:()=>newMuseumAircraft('j5'),f4c:()=>newMuseumAircraft('f4c')};
// Keep visited models for this scene only. Returning to a model reuses its geometry.
type Aircraft=ReturnType<(typeof factories)[keyof typeof factories]>;
const aircraft:Partial<Record<ViewAircraftId,Aircraft>>={};
let current:Aircraft;
type ContestAircraftId=IslandSuAircraftId|NorthernScenicId|typeof SURVEY_ID;
type ViewAircraftId=ScenicAircraftId|ContestAircraftId|MuseumId;
const isContestAircraft=(s:string|undefined):s is ContestAircraftId=>isIslandSuAircraft(s)||s==='mig31'||s==='f15ex'||s===SURVEY_ID;
let aircraftId:ViewAircraftId='arclight';
let race:IslandRace|null=null,raceVisual:ReturnType<typeof raceDisplay>|null=null;
let savedTour:{reverse:boolean;fly:typeof fly;paused:boolean;follow:boolean;tempo:string;aircraftId:ViewAircraftId}|null=null;
const raceEnter=document.querySelector<HTMLButtonElement>('#race-enter'),racePause=document.querySelector<HTMLButtonElement>('#race-pause'),
 raceExit=document.querySelector<HTMLButtonElement>('#race-exit'),raceRetry=document.querySelector<HTMLButtonElement>('#race-retry');
const raceHud=document.querySelector<HTMLElement>('#race-hud'),raceSummary=document.querySelector<HTMLElement>('#race-summary'),
 raceNext=document.querySelector<HTMLElement>('#race-next'),raceResult=document.querySelector<HTMLElement>('#race-result');
const aircraftPicker=[...document.querySelectorAll<HTMLButtonElement>('[data-aircraft-picker] button[data-aircraft]')];
function selectAircraft(id:ViewAircraftId){
 if(current)sc.remove(current.root);
 aircraftId=id;
 current=aircraft[id]??=factories[id]();
 sc.add(current.root);current.resetPose();
 for(const button of aircraftPicker){
  button.setAttribute('aria-pressed',String(button.dataset.aircraft===id));
  button.disabled=Boolean(race)&&!isContestAircraft(button.dataset.aircraft);
 }
 if(renderer)locate();
}
for(const button of aircraftPicker)button.addEventListener('click',()=>{
 const id=button.dataset.aircraft;
 if((((isScenicAircraft(id)||isMuseumAircraft(id))&&!race)||isContestAircraft(id))&&id!==aircraftId){keys.clear();selectAircraft(id);}
});
const tripDialog=$<HTMLDialogElement>('#trip-dialog'),tripOpen=$<HTMLButtonElement>('#trip-open');
const tripDepart=$('#trip-depart'),tripArrival=$('#trip-arrival'),tripDistance=$('#trip-distance');
const tripGame=$('#trip-game'),tripWall=$('#trip-wall'),tripAvg=$('#trip-avg');
function tripLabels(){
 const {departed,mode,elapsedGame,elapsedWall,kilometers,avgKph}=trip.snapshot();
 const a=reverse?'石门岛':'盐湾岛',b=reverse?'盐湾岛':'石门岛';
 tripDepart.textContent=a+(departed?' · 已出发':' · 尚未出发');
 tripArrival.textContent=b+(mode?(mode==='guided'?' · 引导抵达':' · 手动抵达'):' · 尚未抵达');
 tripDistance.textContent=kilometers.toFixed(2)+' km';
 tripGame.textContent=duration(elapsedGame);tripWall.textContent=duration(elapsedWall);
 tripAvg.textContent=departed?avgKph.toLocaleString('zh-CN')+' km/h':'—';
}
function paceLabels(){
 const stopped=paused||(follow&&fly.finish)||Boolean(race&&!race.running);
 const ratio=readTempo(Number(tempoControl.value));
 const v=kph(stopped?0:scenic.measuredMps);
 groundSpeed.textContent=v.toLocaleString('zh-CN');
 chosen.textContent=kph(Number(speedControl.value)).toLocaleString('zh-CN')+' km/h';
 speedControl.setAttribute('aria-valuetext',chosen.textContent+'（游戏速度设定）');
 clockCue.textContent=stopped?'暂停 · '+ratio+'×':ratio+'× · 现实 1 秒 = 游戏 '+ratio+' 秒';
}
speedControl.addEventListener('input',paceLabels);
tempoControl.addEventListener('change',paceLabels);

function resize(){
 const width=gameBox.clientWidth,height=gameBox.clientHeight;
 if(width<1||height<1)return;
 cam.aspect=width/height;cam.updateProjectionMatrix();sky.uniforms.aspect.value=cam.aspect;
 renderer!.setSize(width,height,false);
}
let renderer:T.WebGLRenderer|undefined;
try{renderer=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});}
catch{hint.textContent='这个浏览器无法开启 WebGL。请在支持 WebGL 2 的浏览器里打开此 HTML。';}
window.addEventListener('keydown',e=>{
 if(tripDialog.open)return;
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyW','KeyA','KeyS','KeyD','KeyG'].includes(e.code)){
   if((document.activeElement instanceof HTMLInputElement||document.activeElement instanceof HTMLSelectElement)&&
      (e.code.startsWith('Arrow')||e.code==='Space'))return;
   if(document.activeElement instanceof HTMLButtonElement&&e.code==='Space')return;
   e.preventDefault();keys.add(e.code);
   if(!e.repeat&&e.code==='Space')togglePause();
   if(!e.repeat&&e.code==='KeyG'&&!race)toggleFollow();
 }
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{keys.clear();last=0;scenic.reset();});
for(const control of [speedControl,tempoControl])control.addEventListener('focus',()=>keys.clear());
document.addEventListener('visibilitychange',()=>{keys.clear();last=0;scenic.reset();});
function togglePause(){
 if(race&&!race.playing)return;
 paused=!paused;scenic.reset();last=0;$('#go').textContent=paused?'继续飞行':'暂停飞行';paceLabels();raceLabels();
}
function toggleFollow(){follow=!follow;$('#guide').textContent=follow?'切回手动':'沿航线自动观景';if(paused)togglePause();}
function launch(rev:boolean){
 reverse=rev;fly=start(rev);paused=false;follow=false;scenic.reset();trip.reset();last=0;keys.clear();current.resetPose();
 $('#guide').textContent='沿航线自动观景';$('#go').textContent='暂停飞行';paceLabels();tripLabels();
}
$('#go').onclick=togglePause;$('#guide').onclick=toggleFollow;
$('#west').onclick=()=>launch(false);$('#east').onclick=()=>launch(true);
tripOpen.onclick=()=>{
 if(!paused&&!(follow&&fly.finish))togglePause();
 keys.clear();tripLabels();tripDialog.showModal();
};
$('#trip-close').onclick=()=>tripDialog.close();
$('#trip-reset').onclick=()=>{tripDialog.close();launch(reverse);};
$('#trip-reverse').onclick=()=>{tripDialog.close();launch(!reverse);};
tripDialog.addEventListener('close',()=>tripOpen.focus());

function scoreboard(c:Claim|null){return c==='player'?'你赢了':c==='rival'?'电脑获胜':'平局';}
function raceLabels(){
 if(!race||!raceSummary||!raceNext||!raceResult)return;
 const r=race,round='第 '+(r.round+1)+' / 2 轮',end=!r.playing,all=r.overall;
 raceSummary.textContent=round+' · 你 '+all.player+' : '+all.rival+' 电脑  ·  '+Math.ceil(r.remaining)+' 秒';
 if(r.phase==='countdown'){
  raceNext.textContent='起飞倒数 '+Math.ceil(r.countdown-1e-7)+' · 青色是当前争夺门，橙色是电脑';
 }else if(r.gate&&r.running){
  const g=r.gate,distance=Math.hypot(g.x-fly.x,g.z-fly.z),delta=Math.atan2(g.z-fly.z,g.x-fly.x)-fly.heading;
  const angle=Math.atan2(Math.sin(delta),Math.cos(delta)),dir=Math.abs(angle)<.065?'正前方':angle<0?'左侧':'右侧';
  const up=g.y-fly.y,hint=up>58?' · 稍升高':up<-58?' · 稍降高':'';
  const last=r.claims.at(-1),claim=last==='player'?' · 上一门你先到':last==='rival'?' · 上一门电脑先到':last==='draw'?' · 上一门同时到':'';
  raceNext.textContent='第 '+(r.gateIndex+1)+' / '+r.course.gates.length+' 门 · '+dir+' '+Math.round(distance)+' m'+hint+claim;
 }else raceNext.textContent='本轮得分：你 '+r.stage.player+' : '+r.stage.rival+' 电脑';
 const result=end?(r.phase==='match-end'?'比赛结束 · '+scoreboard(r.winner):'本轮结束 · '+scoreboard(r.roundWinner)):'';
 if(raceResult.textContent!==result)raceResult.textContent=result;
 raceResult.hidden=!end;
 if(racePause){racePause.disabled=end;racePause.textContent=paused?'继续比赛':'暂停比赛';}
 if(raceRetry){
  raceRetry.hidden=r.phase==='countdown';
  raceRetry.textContent=r.phase==='round-end'?'开始下一轮':r.phase==='match-end'?'整场重赛':'重新开赛';
  if(end&&document.activeElement===racePause)raceRetry.focus();
 }
}
function stageRace(){
 if(!race)return;
 const point=race.course.spawn;
 fly={...start(),...point,heading:race.spawnHeading};reverse=false;paused=false;follow=false;
 tempoControl.value='1';scenic.reset();last=0;keys.clear();current.resetPose();
 locate();labels();raceLabels();
}
function changeMode(active:boolean){
 if(raceHud)raceHud.hidden=!active;
 document.body.toggleAttribute('data-race-active',active);
 if(raceEnter)raceEnter.hidden=active;
 for(const k of ['guide','west','east','trip-open'])$<HTMLButtonElement>('#'+k).disabled=active;
 tempoControl.disabled=active;
}
function startRace(){
 if(race||!renderer)return;
 savedTour={reverse,fly,paused,follow,tempo:tempoControl.value,aircraftId};
 race=new IslandRace('500');raceVisual=raceDisplay(race);sc.add(raceVisual.root);
 changeMode(true);selectAircraft(isContestAircraft(aircraftId)?aircraftId:'su30');stageRace();racePause?.focus();
}
function exitRace(){
 if(!race||!savedTour||!raceVisual)return;
 sc.remove(raceVisual.root);raceVisual.dispose();raceVisual=null;race=null;
 const t=savedTour;savedTour=null;reverse=t.reverse;fly=t.fly;paused=t.paused;follow=t.follow;tempoControl.value=t.tempo;
 changeMode(false);selectAircraft(t.aircraftId);scenic.reset();last=0;keys.clear();
 $('#go').textContent=paused?'继续飞行':'暂停飞行';paceLabels();tripLabels();labels();raceEnter?.focus();
}
raceEnter?.addEventListener('click',startRace);
racePause?.addEventListener('click',togglePause);
raceExit?.addEventListener('click',exitRace);
raceRetry?.addEventListener('click',()=>{
 if(!race||!raceVisual)return;
 const focused=document.activeElement===raceRetry;
 race.retry(race.phase==='round-end');raceVisual.reset();stageRace();
 if(focused&&raceRetry.hidden)racePause?.focus();
});

for(const o of document.querySelectorAll<HTMLButtonElement>('button[data-move]')){
 const k=o.dataset.move!,clear=()=>keys.delete(k);
 o.onpointerdown=e=>{o.setPointerCapture(e.pointerId);keys.add(k);};
 o.onpointerup=clear;o.onpointercancel=clear;o.onlostpointercapture=clear;
}
const axis=(pos:string[],neg:string[])=>Number(pos.some(k=>keys.has(k)))-Number(neg.some(k=>keys.has(k)));
function locate(){
 if(chunks.update(fly.x,fly.z)){
  sea.material.uniforms.phase.value.set(waterPhase(chunks.baseX,chunks.baseZ));
  for(const [,{a,b,value:m}] of chunks.active){
   m.position.set(a*TILE-chunks.baseX,0,b*TILE-chunks.baseZ);m.updateMatrix();
  }
 }
 const chaseHeading=current.camera(cam,fly.x-chunks.baseX,fly.y,fly.z-chunks.baseZ,fly.heading);
 sea.position.set(0,1,0);

 sky.uniforms.hd.value=chaseHeading;
 sky.uniforms.coord.value.set(fly.x,fly.z);
}
function updateMap(){
 const c=map.getContext('2d')!,w=map.width,h=map.height,scale=(w-24)/(2*RADIUS);
 const X=(v:number)=>w/2+v*scale,Y=(v:number)=>h*.69+v*scale;
 c.clearRect(0,0,w,h);c.fillStyle='#18292f';c.fillRect(0,0,w,h);
 if(race){
  const points=[race.course.spawn,...race.course.gates],px=points.map(p=>p.x),pz=points.map(p=>p.z);
  const x0=Math.min(...px),x1=Math.max(...px),z0=Math.min(...pz),z1=Math.max(...pz);
  const k=Math.min((w-34)/Math.max(1,x1-x0),(h-30)/Math.max(1,z1-z0));
  const xx=(v:number)=>w/2+(v-(x0+x1)/2)*k,zz=(v:number)=>h/2+(v-(z0+z1)/2)*k;
  c.beginPath();points.forEach((p,i)=>i?c.lineTo(xx(p.x),zz(p.z)):c.moveTo(xx(p.x),zz(p.z)));
  c.strokeStyle='#699393';c.lineWidth=1.5;c.stroke();
  const pin=(x:number,z:number,colour:string,r:number)=>{
   c.beginPath();c.arc(Math.max(5,Math.min(w-5,xx(x))),Math.max(5,Math.min(h-5,zz(z))),r,0,Math.PI*2);c.fillStyle=colour;c.fill();
  };
  race.course.gates.forEach((g,i)=>pin(g.x,g.z,race!.claims[i]==='rival'?'#da8a53':
    race!.claims[i]==='player'?'#62e2c9':i===race!.gateIndex?'#f3e4a4':'#729594',i===race!.gateIndex?4:2.7));
  pin(race.rival.x,race.rival.z,'#ffa45d',4);
  pin(fly.x,fly.z,'#6ff0ca',4);return;
 }
 c.strokeStyle='#485b5f';c.strokeRect(10,13,w-20,h-26);
 for(const [x,z,rx,rz] of ISLANDS){c.beginPath();c.ellipse(X(x),Y(z),rx*scale,rz*scale,0,0,2*Math.PI);c.fillStyle='#50695d';c.fill();}
 const pts=reverse?[...WAY].reverse():WAY;
 c.beginPath();pts.forEach((p,i)=>i?c.lineTo(X(p.x),Y(p.z)):c.moveTo(X(p.x),Y(p.z)));
 c.strokeStyle='#bfb68c';c.lineWidth=2;c.stroke();
 pts.forEach((p,i)=>{c.beginPath();c.arc(X(p.x),Y(p.z),i===fly.next?4:2.5,0,Math.PI*2);
  c.fillStyle=i===fly.next?'#ffea99':'#9c9a80';c.fill();});
 c.beginPath();c.arc(X(fly.x),Y(fly.z),4,0,Math.PI*2);c.fillStyle='#8befd4';c.fill();
 c.beginPath();c.moveTo(X(fly.x),Y(fly.z));c.lineTo(X(fly.x)+Math.cos(fly.heading)*9,Y(fly.z)+Math.sin(fly.heading)*9);c.strokeStyle='#d1fff2';c.stroke();
}
const format=(d:number)=>(d/1000).toFixed(1);
function labels(){
 paceLabels();
 if(race){
  status.textContent='单人争点 · 共享穿门';
  hint.textContent=paused?'比赛暂停':'青色是你的机位，橙色是电脑';
  read.textContent='高度 '+Math.round(fly.y)+' m · 已到第 '+Math.min(race.gateIndex+1,race.course.gates.length)+' 门';
  raceLabels();updateMap();return;
 }
 const leg=WAY[reverse?WAY.length-1-fly.next:fly.next];
 status.textContent=fly.finish?'已抵达 · 换一个起点可以反向飞行':paused?'景观准备就绪':follow?'自动沿线观景':'手动飞行';
 hint.textContent=fly.limit?'抵达圆形景区边界，请转向。':fly.finish?'景观航线到达。':'下一景点：'+leg.name+'，约 '+format(Math.hypot(leg.x-fly.x,leg.z-fly.z))+' km';
 read.textContent='已飞 '+format(fly.distance)+' km  ·  高度 '+Math.round(fly.y)+' m  ·  载入 '+chunks.active.size+' 块';
 updateMap();
}
function tick(now:number){
 requestAnimationFrame(tick);if(!renderer)return;
 if(!last)last=now;
 const wall=(now-last)/1000,dt=Math.min(.075,wall);last=now;
 const turn=axis(['ArrowRight','KeyD'],['ArrowLeft','KeyA']),rise=axis(['ArrowUp','KeyW'],['ArrowDown','KeyS']);
 const pace=Number(speedControl.value),fast=race?1:readTempo(Number(tempoControl.value));
 if(follow&&(rise!==0||turn!==0))toggleFollow();
 const active=!paused&&!document.hidden&&!(follow&&fly.finish)&&(!race||race.playing);
 const headingBefore=fly.heading,heightBefore=fly.y;
 let quantum=0,arrival:Arrival|undefined;
 const steps=scenic.update(dt,fast,active,()=>fly.distance,q=>{
  quantum++;
  if(race){
   const before={x:fly.x,y:fly.y,z:fly.z};
   if(race.running)advance(fly,q,{...inputPose,follow:false,yaw:turn,rise,pace},false);
   race.step(q,before,fly);return;
  }
  const finishing=fly.finish;
  advance(fly,q,{...inputPose,follow,yaw:turn,rise,pace},reverse);
  if(!finishing&&fly.finish)arrival={distance:fly.distance,quantum,guided:follow};
 });
 if(active&&!race)trip.frame(wall,steps,fly.distance,arrival);
 const change=fly.heading-headingBefore,elapsed=steps*STEP;
 const rollInput=follow?(elapsed?Math.atan2(Math.sin(change),Math.cos(change))/(.66*elapsed):0):turn;
 const pitchInput=follow?(elapsed?(fly.y-heightBefore)/(70*elapsed):0):rise;
 current.motion(dt,rollInput,pitchInput,active&&(!race||race.running),fast);
 locate();raceVisual?.update(chunks.baseX,chunks.baseZ,dt,active&&Boolean(race?.running));
 const lightTime=calm?.matches?0:now/1000;
 sky.uniforms.clock.value=lightTime;sea.material.uniforms.time.value=lightTime;
 renderer.autoClear=false;renderer.clear();renderer.render(scSky,ortho);renderer.clearDepth();renderer.render(sc,cam);
 if(!paint||now-paint>200){paint=now;labels();if(tripDialog.open)tripLabels();}
}
paceLabels();tripLabels();selectAircraft(aircraftId);
if(renderer){
 gameBox.prepend(renderer.domElement);resize();new ResizeObserver(resize).observe(gameBox);
 locate();labels();requestAnimationFrame(tick);
}
$('#size').textContent='两座小岛 · 圆形景区直径 '+format(2*RADIUS)+' km · 两端直线 '+format(DIRECT)+' km · 设计航线 '+format(ROUTE)+' km';
