/** Head-up display symbology per type family, drawn on a 2D canvas that the
 * combiner (hudCombiner.ts) shows as a collimated, additive overlay. Symbols are
 * placed by angle (tangent mapping), so from the design eye point the pitch ladder
 * and velocity vector line up with the outside world.
 *
 * Arrangements follow public descriptions and photos of each family's HUD
 * (General Dynamics/Lockheed F-16, McDonnell Douglas F-15/F/A-18, Russian ILS-31 /
 * IKSh-1M, Chinese holographic HUDs, European wide-angle HUDs, and the older
 * optical gun sights). Artwork is original; readouts use only the local game
 * values from avionics.ts. There is no target, lock, range or weapon symbol: the
 * gun sights show their fixed reticle only. */
import type {Avio} from './avionics';
import {CW_HUDS} from './galleryCabinColdWar';
import {HERITAGE_HUDS} from './heritageCabins';

export type HudFamily='usGD'|'usMD'|'usNavy'|'usA10'|'hmd'|'ru'|'ru5'|'zh'|'euro'|'sight';
export type Sight='asp'|'lcoss'|'ggs'|'csf'|'asp17';
export type HudCfg={family:HudFamily;fovH:number;fovV:number;color:string;units:'imp'|'met';sight?:Sight;lang?:'en'|'ru'|'zh'|'fr'|'sv';
 /** degrees the gun-sight reticle sits below the boresight */ depress?:number;basis:string};
export type HudIn={speed:number;y:number;pitch:number;roll:number;yaw?:number;thr?:number;gear?:boolean;hook?:boolean;av?:Avio};
/** Canvas geometry: boresight at (cx,by); F = pixels per unit tangent. */
export type HudGeo={w:number;h:number;cx:number;by:number;F:number};

const tau=Math.PI*2,D=Math.PI/180;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const hdgOf=(yaw:number)=>((180-yaw*180/Math.PI)%360+360)%360;
const pad3=(n:number)=>String(Math.round(n+360)%360).padStart(3,'0');

type Pen=CanvasRenderingContext2D;
function ln(c:Pen,a:number,b:number,x:number,y:number){c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.stroke();}
function tx(c:Pen,s:string,x:number,y:number,px:number,al:CanvasTextAlign='center'){c.font='bold '+Math.round(px)+'px "DejaVu Sans Mono", ui-monospace, Consolas, monospace';c.textAlign=al;c.textBaseline='middle';c.fillText(s,x,y);}

export function paintHud(c:Pen,g:HudGeo,cfg:HudCfg,f:HudIn,time=0){
 const {w,h,cx,by,F}=g,u=w/512,col=cfg.color,av=f.av;
 c.clearRect(0,0,w,h);
 c.save();c.strokeStyle=col;c.fillStyle=col;c.lineWidth=Math.max(1.2,2*u);c.lineCap='round';
 // soft phosphor bloom; cheap on canvas, baked into the same pass
 c.shadowColor=col;c.shadowBlur=3*u;
 const px=(deg:number)=>F*Math.tan(deg*D);
 const imp=cfg.units==='imp';
 const spd=Math.round((av?av.ias:f.speed)*(imp?1.94384:3.6)),altv=Math.round(f.y*(imp?3.28084:1));
 const hdg=f.yaw===undefined?0:hdgOf(f.yaw),pitchD=f.pitch/D,rollR=f.roll;
 const fpmX=cx+px((av?.drift??0)/D),fpmY=by-px((av?.fpa??0)/D);
 const fam=cfg.family;
 if(fam==='sight'){sight(c,g,cfg,u,px);c.restore();return;}

 // ---------------- pitch ladder ----------------
 const ladC=fam==='usGD'||fam==='usNavy'||fam==='usA10'||fam==='hmd'||fam==='zh'?{x:fpmX,y:fpmY}:{x:cx,y:by};
 c.save();c.beginPath();c.rect(w*.14,h*.06,w*.72,h*.86);c.clip();
 c.translate(ladC.x,ladC.y);c.rotate(-rollR);
 const ru=fam==='ru'||fam==='ru5';
 for(let d=-90;d<=90;d+=5){
  if(ru&&d%10)continue;
  // a rung at pitch d sits (pitch - d) degrees below the boresight
  const dd=pitchD-d;if(Math.abs(dd)>80)continue;
  const y0=(by-ladC.y)+F*Math.tan(dd*D);
  if(Math.abs(y0)>h*1.1)continue;
  if(d===0){
   const gap=ru?60*u:40*u,len=ru?220*u:190*u;
   ln(c,-len,y0,-gap,y0);ln(c,gap,y0,len,y0);
   if(ru){ln(c,-gap,y0,-gap,y0+8*u);ln(c,gap,y0,gap,y0+8*u);}
   continue;
  }
  const half=ru?46*u:58*u,gap=ru?18*u:26*u,neg=d<0;
  if(neg&&!ru)c.setLineDash([9*u,6*u]);
  // US ladders bend the rung ends toward the horizon; negative rungs slope down progressively
  const slope=neg&&(fam==='usGD'||fam==='hmd'||fam==='usNavy')?Math.min(18,-d*.5)*u*.4:0;
  ln(c,-half,y0+slope,-gap,y0);ln(c,gap,y0,half,y0+slope);
  c.setLineDash([]);
  if(!ru){const tick=neg?-8*u:8*u;ln(c,-half,y0+slope,-half,y0+slope+tick);ln(c,half,y0+slope,half,y0+slope+tick);}
  const lab=String(Math.abs(d));
  tx(c,lab,half+16*u,y0+slope,14*u,'center');if(!ru)tx(c,lab,-half-16*u,y0+slope,14*u,'center');
 }
 c.restore();

 // ---------------- fixed symbols ----------------
 // waterline / gun cross at the boresight
 if(fam==='usGD'||fam==='hmd'||fam==='usA10'){ln(c,cx-22*u,by,cx-9*u,by);ln(c,cx-9*u,by,cx-4*u,by+7*u);ln(c,cx+22*u,by,cx+9*u,by);ln(c,cx+9*u,by,cx+4*u,by+7*u);}
 else if(fam==='usMD'||fam==='usNavy'){ln(c,cx-14*u,by,cx-5*u,by);ln(c,cx+5*u,by,cx+14*u,by);ln(c,cx,by-9*u,cx,by-4*u);}
 else if(ru){ // Russian aircraft symbol: wings and fin, banks with the aircraft (outside-in)
  c.save();c.translate(cx,by);
  ln(c,-34*u,0,-10*u,0);ln(c,10*u,0,34*u,0);c.beginPath();c.arc(0,0,10*u,0,tau);c.stroke();ln(c,0,-10*u,0,-20*u);c.restore();
 }else{ln(c,cx-16*u,by,cx-6*u,by);ln(c,cx+6*u,by,cx+16*u,by);ln(c,cx,by-6*u,cx,by+6*u);}
 // flight path marker (velocity vector)
 c.beginPath();c.arc(fpmX,fpmY,7*u,0,tau);c.stroke();ln(c,fpmX-20*u,fpmY,fpmX-7*u,fpmY);ln(c,fpmX+7*u,fpmY,fpmX+20*u,fpmY);ln(c,fpmX,fpmY-7*u,fpmX,fpmY-15*u);
 // AoA bracket beside the FPM with the gear down (US/NATO approach symbology)
 if(f.gear&&av&&!av.ground&&(fam==='usGD'||fam==='usNavy'||fam==='usMD'||fam==='euro')){
  const on=fam==='usNavy'?8.1:13,dy=px(av.aoa-on);
  const bx=fpmX-30*u,y1=fpmY+dy-px(1.5),y2=fpmY+dy+px(1.5);ln(c,bx,y1,bx,y2);ln(c,bx,y1,bx+6*u,y1);ln(c,bx,y2,bx+6*u,y2);
 }

 // ---------------- speed / altitude ----------------
 const big=18*u,small=14*u;
 // data blocks hang off an anchor inside the glass; only ladder, FPM and waterline are conformal
 const ay=clamp(by,h*.34,h*.52);
 if(fam==='usGD'||fam==='hmd'){
  tapeV(c,cx-150*u,ay+20*u,40*u,180*u,spd,imp?10:20,5,true,u);tapeV(c,cx+150*u,ay+20*u,48*u,180*u,altv,imp?100:50,5,false,u);
  if(av){tx(c,av.mach.toFixed(2),cx-150*u,ay+128*u,small,'center');tx(c,av.g.toFixed(1),cx-150*u,ay-94*u,small,'center');
   tx(c,'α '+av.aoa.toFixed(1),cx-150*u,ay-72*u,small,'center');tx(c,av.gMax.toFixed(1),cx-150*u,ay+150*u,small*.85,'center');}
  if(av)tx(c,'VV '+Math.round(av.vs*(imp?196.85:1)),cx+150*u,ay+128*u,small*.85,'center');
  headingTape(c,cx,fam==='hmd'?ay-110*u:h-44*u,hdg,u,col);
  bankScale(c,cx,h-76*u,rollR,u,false);
 }else if(fam==='usMD'||fam==='usNavy'||fam==='usA10'){
  // boxed digital speed (left) and altitude (right), heading tape at top (F-15/F-18/F-22); A-10 keeps it at the bottom
  boxNum(c,cx-140*u,ay+10*u,String(spd),70*u,big);boxNum(c,cx+140*u,ay+10*u,String(altv),88*u,big);
  if(av){tx(c,'α '+av.aoa.toFixed(1),cx-140*u,ay+50*u,small,'center');tx(c,'M '+av.mach.toFixed(2),cx-140*u,ay+72*u,small,'center');
   tx(c,'G '+av.g.toFixed(1),cx-140*u,ay+94*u,small,'center');
   if(fam!=='usA10')tx(c,'VV '+Math.round(av.vs*(imp?196.85:1)),cx+140*u,ay+50*u,small*.9,'center');}
  headingTape(c,cx,fam==='usA10'?h-30*u:16*u,hdg,u,col);
  if(fam==='usA10')bankScale(c,cx,h-64*u,rollR,u,false);
 }else if(ru){
  // ILS-31 style: speed "V" and height "H" as numbers in the upper corners, heading scale across the top,
  // bank scale under the aircraft symbol, AoA and G read out on the left
  tx(c,String(spd),cx-150*u,ay-60*u,big,'right');tx(c,'V',cx-196*u,ay-60*u,small,'center');
  tx(c,String(altv),cx+150*u,ay-60*u,big,'left');tx(c,'H',cx+130*u,ay-60*u,small,'center');
  if(av){tx(c,'α'+av.aoa.toFixed(0),cx-200*u,ay+10*u,small,'left');tx(c,'n'+av.g.toFixed(1),cx-200*u,ay+34*u,small,'left');
   tx(c,'M'+av.mach.toFixed(2),cx-200*u,ay+58*u,small,'left');
   // vertical speed on the right as a short moving pointer
   const vs=clamp(av.vs,-100,100);ln(c,cx+200*u,ay,cx+200*u,ay+80*u);const vy=ay+40*u-vs*.4*u;ln(c,cx+192*u,vy,cx+208*u,vy);tx(c,'Vy',cx+200*u,ay+96*u,small*.8,'center');}
  arcHeading(c,cx,fam==='ru5'?20*u:28*u,hdg,u);
  bankScale(c,cx,ay+120*u,rollR,u,true);
  if(fam==='ru5'&&av)tx(c,av.ab?'Ф':'',cx,h-40*u,big,'center');
 }else if(fam==='zh'){
  tapeV(c,cx-150*u,ay+20*u,44*u,170*u,spd,20,5,true,u);tapeV(c,cx+150*u,ay+20*u,52*u,170*u,altv,50,5,false,u);
  headingTape(c,cx,16*u,hdg,u,col);
  if(av){tx(c,'α '+av.aoa.toFixed(1),cx-150*u,ay-84*u,small,'center');tx(c,'G '+av.g.toFixed(1),cx-150*u,ay+122*u,small,'center');
   tx(c,'M'+av.mach.toFixed(2),cx+150*u,ay+122*u,small,'center');}
  bankScale(c,cx,h-40*u,rollR,u,false);
 }else if(fam==='euro'){
  boxNum(c,cx-140*u,ay+16*u,String(spd),74*u,big);boxNum(c,cx+140*u,ay+16*u,String(altv),88*u,big);
  headingTape(c,cx,16*u,hdg,u,col);
  if(av){tx(c,'M'+av.mach.toFixed(2),cx-140*u,ay+56*u,small,'center');tx(c,'G '+av.g.toFixed(1),cx-140*u,ay+78*u,small,'center');
   tx(c,'α'+av.aoa.toFixed(0),cx-140*u,ay+100*u,small,'center');}
  bankScale(c,cx,h-40*u,rollR,u,false);
 }
 if(f.gear&&fam!=='ru'&&fam!=='ru5')tx(c,cfg.lang==='zh'?'起落架':'GEAR',cx+150*u,clamp(by,h*.34,h*.52)-80*u,14*u,'center');
 if(av?.brk)tx(c,cfg.lang==='ru'?'ЩИТКИ':cfg.lang==='zh'?'减速板':'SPD BRK',cx,h-14*u,small*.85,'center');
 void time;
 c.restore();
}

function boxNum(c:Pen,x:number,y:number,s:string,w:number,px:number){c.strokeRect(x-w/2,y-px*.75,w,px*1.5);tx(c,s,x,y,px,'center');}
/** Vertical moving tape with a boxed current value; scale step and labels every `lab` steps. */
function tapeV(c:Pen,x:number,y:number,w:number,hh:number,v:number,step:number,lab:number,left:boolean,u:number){
 c.save();c.beginPath();c.rect(x-w,y-hh/2,w*2,hh);c.clip();
 const ppu=hh/(step*lab*2.2),base=Math.floor(v/step)*step;
 for(let k=-14;k<=14;k++){const val=base+k*step,yy=y-(val-v)*ppu;if(val<0)continue;
  const big=(val/step)%lab===0,t0=left?x+w/2:x-w/2,t1=left?t0-(big?12:6)*u:t0+(big?12:6)*u;ln(c,t0,yy,t1,yy);
  if(big)tx(c,String(val),left?t1-4*u:t1+4*u,yy,12*u,left?'right':'left');}
 c.restore();
 const bw=w*1.4,bx=left?x-bw*.6:x-bw*.4;c.clearRect(bx,y-10*u,bw,20*u);c.strokeRect(bx,y-10*u,bw,20*u);tx(c,String(Math.round(v)),bx+bw/2,y,15*u,'center');
}
function headingTape(c:Pen,cx:number,y:number,hdg:number,u:number,col:string){
 const span=160*u,ppd=span/30;c.save();c.beginPath();c.rect(cx-span,y-16*u,span*2,34*u);c.clip();
 for(let d=Math.floor(hdg/5)*5-35;d<=hdg+35;d+=5){const x=cx+(d-hdg)*ppd,big=d%10===0;ln(c,x,y,x,y+(big?9:5)*u);
  if(big)tx(c,String(((d%360)+360)%360/10|0).padStart(2,'0'),x,y-8*u,12*u,'center');}
 c.restore();ln(c,cx,y+12*u,cx-5*u,y+19*u);ln(c,cx,y+12*u,cx+5*u,y+19*u);
 c.save();c.fillStyle=col;tx(c,pad3(hdg),cx,y+30*u,13*u,'center');c.restore();
}
function arcHeading(c:Pen,cx:number,y:number,hdg:number,u:number){
 const span=150*u,ppd=span/40;c.save();c.beginPath();c.rect(cx-span,y-14*u,span*2,34*u);c.clip();
 for(let d=Math.floor(hdg/10)*10-40;d<=hdg+40;d+=10){const x=cx+(d-hdg)*ppd;ln(c,x,y,x,y+8*u);
  if(d%30===0)tx(c,String(((d%360)+360)%360/10|0),x,y-7*u,12*u,'center');}
 c.restore();c.beginPath();c.moveTo(cx,y+10*u);c.lineTo(cx-5*u,y+18*u);c.lineTo(cx+5*u,y+18*u);c.closePath();c.fill();
}
function bankScale(c:Pen,cx:number,y:number,roll:number,u:number,arcUp:boolean){
 const r=60*u;
 for(const d of [-60,-45,-30,-20,-10,0,10,20,30,45,60]){const a=(arcUp?-Math.PI/2:Math.PI/2)+d*D,big=d%30===0;
  ln(c,cx+Math.cos(a)*r,y+Math.sin(a)*r*(arcUp?1:-1)+(arcUp?0:-0),cx+Math.cos(a)*(r+(big?10:6)*u),y+Math.sin(a)*(r+(big?10:6)*u)*(arcUp?1:-1));}
 const a=(arcUp?-Math.PI/2:Math.PI/2)-roll;const px=cx+Math.cos(a)*(r-6*u),py=y+Math.sin(a)*(r-6*u)*(arcUp?1:-1);
 c.beginPath();c.arc(px,py,3.5*u,0,tau);c.fill();
}
/** Fixed optical gun-sight reticles (no target, no lead computation). */
function sight(c:Pen,g:HudGeo,cfg:HudCfg,u:number,px:(d:number)=>number){
 const x=g.cx,y=g.by+px(cfg.depress??2);
 const mil=(m:number)=>g.F*m/1000;
 switch(cfg.sight){
  case 'ggs':{ // gyro gunsight: six diamonds round a centre dot, fixed cross behind
   c.beginPath();c.arc(x,y,2.5*u,0,tau);c.fill();const R=mil(50);
   for(let k=0;k<6;k++){const a=k*tau/6-Math.PI/2,dx=x+Math.cos(a)*R,dy=y+Math.sin(a)*R;c.beginPath();c.moveTo(dx,dy-5*u);c.lineTo(dx+4*u,dy);c.lineTo(dx,dy+5*u);c.lineTo(dx-4*u,dy);c.closePath();c.stroke();}
   c.globalAlpha=.6;ln(c,x-mil(100),y,x-mil(20),y);ln(c,x+mil(20),y,x+mil(100),y);ln(c,x,y-mil(100),x,y-mil(20));ln(c,x,y+mil(20),x,y+mil(100));c.globalAlpha=1;break;}
  case 'asp':case 'asp17':{ // ASP: fixed cross plus a ring of diamonds with a central pipper
   c.beginPath();c.arc(x,y,2.5*u,0,tau);c.fill();const R=mil(cfg.sight==='asp'?60:45);
   for(let k=0;k<8;k++){const a=k*tau/8,dx=x+Math.cos(a)*R,dy=y+Math.sin(a)*R;c.beginPath();c.moveTo(dx-3*u,dy);c.lineTo(dx,dy-3*u);c.lineTo(dx+3*u,dy);c.lineTo(dx,dy+3*u);c.closePath();c.fill();}
   ln(c,x-mil(140),y,x-mil(90),y);ln(c,x+mil(90),y,x+mil(140),y);ln(c,x,y+mil(90),x,y+mil(140));
   if(cfg.sight==='asp17'){c.beginPath();c.arc(x,y,mil(85),0,tau);c.stroke();}break;}
  case 'lcoss':{ // lead-computing optical sight: 50-mil ring with tick marks and a pipper
   c.beginPath();c.arc(x,y,2.5*u,0,tau);c.fill();c.beginPath();c.arc(x,y,mil(50),0,tau);c.stroke();
   for(let k=0;k<12;k++){const a=k*tau/12,r0=mil(50),r1=mil(k%3?56:62);ln(c,x+Math.cos(a)*r0,y+Math.sin(a)*r0,x+Math.cos(a)*r1,y+Math.sin(a)*r1);}
   ln(c,x-mil(110),y-px(cfg.depress??2),x-mil(80),y-px(cfg.depress??2));ln(c,x+mil(80),y-px(cfg.depress??2),x+mil(110),y-px(cfg.depress??2));break;}
  case 'csf':{ // CSF 97: pipper, ring and a fixed horizon datum
   c.beginPath();c.arc(x,y,2.5*u,0,tau);c.fill();c.beginPath();c.arc(x,y,mil(40),0,tau);c.stroke();
   for(const s of [-1,1])ln(c,x+s*mil(60),g.by,x+s*mil(130),g.by);break;}
 }
}

// ------------------------------------------------------------------ per type
const G='#64ff8a',GR='#5cff7e';
const us=(family:HudFamily,fovH:number,fovV:number,basis:string):HudCfg=>({family,fovH,fovV,color:G,units:'imp',lang:'en',basis});
const ruH=(family:HudFamily,fovH:number,fovV:number,basis:string):HudCfg=>({family,fovH,fovV,color:GR,units:'met',lang:'ru',basis});
const zhH=(fovH:number,fovV:number,basis:string):HudCfg=>({family:'zh',fovH,fovV,color:G,units:'met',lang:'zh',basis});
const eu=(fovH:number,fovV:number,basis:string,units:'imp'|'met'='imp'):HudCfg=>({family:'euro',fovH,fovV,color:G,units,lang:'en',basis});
const sightH=(sight:Sight,basis:string,units:'imp'|'met',depress=2):HudCfg=>({family:'sight',fovH:16,fovV:12,color:sight==='ggs'?'#ffb070':'#ff8a52',units,sight,depress,basis});
/** null = the real aircraft has no head-up display. */
export const HUDS:Record<string,HudCfg|null>={
 f16a:us('usGD',20,16,'F-16A：广角平显，左速度带、右高度带、下方航向带，俯仰梯负角虚线并逐级下弯'),
 f16b:us('usGD',20,16,'同 F-16A'),
 f16c:us('usGD',25,21,'F-16C：广角光栅平显，速度/高度带，航向带在下，左上过载，下方坡度刻度'),
 f16d:us('usGD',25,21,'同 F-16C'),
 kf21:us('usGD',30,22,'KF-21：广角平显（公开资料只说明有广角平显，符号布局按美式推断）'),
 f15a:us('usMD',20,16,'F-15：速度和高度为方框数字，航向带在上，左侧迎角/马赫/过载'),
 f15c:us('usMD',20,16,'同 F-15A'),f15e:us('usMD',22,18,'F-15E：同 F-15 系平显布局'),f15ex:us('usMD',24,20,'F-15EX：同 F-15 系平显布局'),
 f22:us('usMD',30,25,'F-22：广角平显，速度/高度方框，航向带在上'),
 f117:us('usMD',20,15,'F-117：平显布局按美式（方框速度高度、航向在上）'),
 fa18e:us('usNavy',20,20,'F/A-18：航向带在上，左速度框右高度框，左侧迎角/马赫/过载，放下起落架显示迎角括号（着舰 8.1°）'),
 f14d:us('usNavy',20,16,'F-14D：同海军平显布局'),av8b:us('usNavy',20,16,'AV-8B：同海军平显布局'),
 a10:us('usA10',20,16,'A-10C：速度、高度为数字，航向带在下，坡度刻度在下'),
 f35a:{...us('hmd',40,30,'F-35A 没有平显，飞行符号显示在头盔上；这里画在机体前方固定位置（不随头转动），是近似'),color:'#7dfcff'},
 su27:ruH('ru',20,16,'苏-27（ИЛС-31）：左上速度 V、右上高度 H，上方航向刻度，左侧迎角 α 与过载 n'),su27ub:ruH('ru',20,16,'同苏-27'),su33:ruH('ru',20,16,'同苏-27'),
 mig29:ruH('ru',20,16,'米格-29（ИЛС-31）：同苏-27 系布局'),mig31:ruH('ru',18,14,'米格-31BM：俄式平显布局'),
 su30sm:ruH('ru',20,16,'苏-30SM：俄式平显布局'),su34:ruH('ru',20,16,'苏-34：俄式平显布局'),
 su35:ruH('ru5',30,20,'苏-35S（ИКШ）：视场 20×30°，俄式新布局'),su57:ruH('ru5',30,22,'苏-57：广角平显，俄式新布局'),
 j10c:zhH(24,18,'歼-10C：全息平显，速度/高度带，航向在上（布局按公开照片推断）'),j11b:zhH(20,16,'歼-11B：国产平显（推断）'),
 j15:zhH(20,16,'歼-15：国产平显（推断）'),j16:zhH(24,18,'歼-16：全息平显（推断）'),
 j20:zhH(30,24,'歼-20：广角全息平显'),j35:zhH(30,24,'歼-35：广角平显（推断）'),
 typhoon:eu(35,25,'台风：广角平显，方框速度高度、航向在上（推断细节）'),rafale:eu(30,22,'阵风：广角平显'),gripen:eu(28,22,'鹰狮：广角平显'),
 m2000:eu(30,20,'幻影 2000-5：平显'),tornado:eu(20,16,'狂风 IDS：平显'),viggen:eu(20,15,'AJ 37：平显（公制）','met'),
 mig21:sightH('asp','米格-21bis：АСП-ПФ 光学瞄准具，只画固定瞄准环','met',2),
 su25:sightH('asp17','苏-25：АСП-17 瞄准具，只画固定瞄准环','met',3),
 f4e:sightH('lcoss','F-4E：AN/ASG-26 前置计算光学瞄准具，只画固定 50 密位环','imp',2),
 f5e:sightH('lcoss','F-5E：AN/ASG-31 光学瞄准具，只画固定环','imp',2),
 meteorf8:sightH('ggs','Meteor F.8：Mk.II 陀螺瞄准具，只画固定环','imp',1),
 mirage3c:sightH('csf','幻影 IIIC：CSF 97 瞄准具，只画固定环与水平基准','imp',2),
 b1b:null,b2:null,b21:null,h6k:null,h6n:null,tu22m:null,t4:null,
};
Object.assign(HUDS,CW_HUDS,HERITAGE_HUDS);
export const hudOf=(id:string)=>HUDS[id]??undefined;
