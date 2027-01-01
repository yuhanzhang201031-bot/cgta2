/** Original instrument-panel artwork for the local gallery seat. 2D canvas only:
 * no three.js, input, network, target, contact, range or weapon state. Readouts
 * use the local game speed, height and attitude, plus heading, power, gear and
 * hook when the caller passes them. Faces are stylised game art, not calibrated
 * replicas; anything without a photo reference is original. */
export type Pen=CanvasRenderingContext2D;
import type {Avio} from './avionics';
import {typePainter,typeBox,isType,type TypeInst} from './typeDials';
export type Values={speed:number;y:number;/** metres above the ground, deck or sea below (radio altimeter); `y` is above sea level */ agl?:number;pitch:number;roll:number;yaw?:number;thr?:number;gear?:boolean;hook?:boolean;laser?:boolean;av?:Avio};
export type Lang='en'|'ru'|'zh'|'fr'|'sv';
export type Grain='crinkle'|'smooth'|'enamel'|'carbon'|'matte';
export type Theme={
 panel:[string,string];grain:Grain;bezel:string;face:string;mark:string;needle:string;
 ink:string;screen:string;label:string;accent:string;lang:Lang;
 sky:[string,string];ground:[string,string];
 /** imp: knots, feet, ft/min, lb (US, NATO, France); met: km/h, metres, m/s, kg (USSR/Russia, China, Sweden pre-NATO) */
 units?:'imp'|'met';
 /** lettering that replaces the built-in word of this language (German, Italian and Japanese cockpits) */
 words?:Record<string,string>;
};
export type Page='pfd'|'adi'|'hsi'|'eng'|'sys'|'chart'|'scope'|'data'|'periscope'|'check'|'tapes'|'tv';
export type Inst=
 |{k:'asi';x:number;y:number;r:number;max:number;machWin?:boolean}
 |{k:'alt';x:number;y:number;r:number;style:'3hand'|'drum'|'1hand'}
 |{k:'adi';x:number;y:number;r:number;outside?:boolean}
 |{k:'hsi';x:number;y:number;r:number}
 |{k:'vsi';x:number;y:number;r:number;max?:number}
 |{k:'turn';x:number;y:number;r:number}
 |{k:'mach';x:number;y:number;r:number}
 |{k:'mini';x:number;y:number;r:number;label:string;src:'thr'|'fuel'|'oil'|'hyd'|'fix';v?:number}
 /** Row of small round signal lamps: g = gear down (lit with the gear), a = afterburner, others stay dark. */
 |{k:'lamps';x:number;y:number;n:number;dx:number;r:number;colors:string;label?:string}
 |{k:'clock';x:number;y:number;r:number}
 /** Round threat-warning azimuth scope, shown with nothing detected (no contacts are ever drawn). */
 |{k:'rwr';x:number;y:number;r:number}
 |{k:'mfd';x:number;y:number;w:number;h:number;page:Page;keys?:'osb'|'side'|'top'|'none';mono?:string;title?:string}
 |{k:'wide';x:number;y:number;w:number;h:number;panes:Page[];tabs?:boolean;title?:string}
 |{k:'tape';x:number;y:number;w:number;h:number;src:'spd'|'alt'|'thr'}
 |{k:'lcd';x:number;y:number;w:number;h:number;src:'spd'|'alt'|'hdg'|'mach'|'vs';color?:string}
 |{k:'text';x:number;y:number;w:number;h:number;color?:string}
 |{k:'keypad';x:number;y:number;cols:number;rows:number;kw:number;kh:number;labels?:string}
 |{k:'annun';x:number;y:number;cols:number;rows:number;cw:number;ch:number;labels:string[]}
 |{k:'switches';x:number;y:number;n:number;dx:number;guard?:boolean}
 |{k:'knobs';x:number;y:number;n:number;dx:number;r:number}
 |{k:'gearLamp';x:number;y:number;hook?:boolean}
 |{k:'bars';x:number;y:number;w:number;h:number;n:number}
 |{k:'plate';x:number;y:number;text:string;size?:number;align?:CanvasTextAlign}
 |{k:'eng';x:number;y:number;r:number;src:'rpm'|'egt'|'noz'|'ff'|'oil'|'hyd'|'fuel';e?:number;dual?:boolean;digits?:boolean;label?:string}
 |{k:'aoa';x:number;y:number;r:number;max:number;mode:'units'|'deg';on?:number}
 |{k:'gm';x:number;y:number;r:number;min?:number;max?:number;limit?:number}
 |{k:'uap';x:number;y:number;r:number;amax?:number;gmax?:number}
 |{k:'kus';x:number;y:number;r:number;max:number}
 |{k:'fuelq';x:number;y:number;r:number}
 |{k:'aoaIdx';x:number;y:number;on?:number}
 |{k:'edp';x:number;y:number;w:number;h:number;color?:string;title?:string}
 |TypeInst;
export type Face={id:string;name:string;theme:Theme;plates:[number,number,number,number][];inst:Inst[]};

export const W=864,H=288;
/** Canvas pixels per face unit: the board fills the screen, so the dials need more than the 864 units they are laid out in. */
export const RES=2;
const tau=Math.PI*2;
const MONO='"DejaVu Sans Mono", ui-monospace, Consolas, "Noto Sans CJK SC", "Microsoft YaHei", "WenQuanYi Zen Hei Mono", monospace';
export const SANS='"Bahnschrift SemiCondensed", "DIN Condensed", "Roboto Condensed", "Arial Narrow", "Liberation Sans Narrow", "DejaVu Sans Condensed", "DejaVu Sans", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", "WenQuanYi Zen Hei", sans-serif';
const WORDS:Record<Lang,Record<string,string>>={
 en:{spd:'KM/H',alt:'ALT · M',hdg:'HDG',vs:'V/S',mach:'MACH',turn:'TURN',pwr:'PWR',gear:'GEAR',hook:'HOOK',up:'UP',dn:'DN',att:'ATT',
  fuel:'FUEL',oil:'OIL',hyd:'HYD',rpm:'RPM',egt:'EGT',clock:'CLOCK'},
 ru:{spd:'КМ/Ч',alt:'ВЫС · М',hdg:'КУРС',vs:'ВАР',mach:'М',turn:'ПОВ',pwr:'ТЯГА',gear:'ШАССИ',hook:'ГАК',up:'УБР',dn:'ВЫП',att:'АГ',
  fuel:'ТОПЛ',oil:'МАСЛ',hyd:'ГИДР',rpm:'ОБ',egt:'Т°',clock:'ЧАСЫ'},
 zh:{spd:'速度',alt:'高度 米',hdg:'航向',vs:'升降',mach:'马赫',turn:'转弯',pwr:'油门',gear:'起落架',hook:'尾钩',up:'收',dn:'放',att:'姿态',
  fuel:'燃油',oil:'滑油',hyd:'液压',rpm:'转速',egt:'排温',clock:'时钟'},
 fr:{spd:'KM/H',alt:'ALT · M',hdg:'CAP',vs:'VARIO',mach:'MACH',turn:'VIRAGE',pwr:'PUIS',gear:'TRAIN',hook:'CROSSE',up:'RENT',dn:'SORTI',att:'HORIZON',
  fuel:'CARBU',oil:'HUILE',hyd:'HYDR',rpm:'N %',egt:'T°',clock:'MONTRE'},
 sv:{spd:'KM/H',alt:'HÖJD · M',hdg:'KURS',vs:'STIG',mach:'MACH',turn:'SVÄNG',pwr:'GAS',gear:'STÄLL',hook:'KROK',up:'IN',dn:'UT',att:'HORISONT',
  fuel:'BRÄNSLE',oil:'OLJA',hyd:'HYDR',rpm:'VARV',egt:'TEMP',clock:'KLOCKA'},
};
const IMPW:Record<Lang,Record<string,string>>={en:{spd:'KNOTS',alt:'FEET',vs:'FT/MIN ×1000'},ru:{spd:'УЗЛ',alt:'ФУТ'},zh:{spd:'节',alt:'英尺'},fr:{spd:'KT',alt:'FT',vs:'FT/MN ×1000'},sv:{spd:'KNOP',alt:'FOT'}};
export const word=(t:Theme,k:string)=>t.words?.[k]??(t.units==='imp'?IMPW[t.lang][k]:undefined)??WORDS[t.lang][k]??k;

// ---------- primitives ----------
export const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** Indicated airspeed (m/s) when avionics are present, else the raw game speed. */
const iasOf=(f:Values)=>f.av?f.av.ias:Math.max(0,f.speed);
const kmh=(f:Values)=>Math.max(0,Math.round(iasOf(f)*3.6));
const metres=(f:Values)=>Math.max(0,Math.round(f.y));
const imp=(t:Theme)=>t.units==='imp';
/** Speed / height / climb in the type's own units. */
const spdU=(f:Values,t:Theme)=>imp(t)?Math.max(0,Math.round(iasOf(f)*1.94384)):kmh(f);
const altU=(f:Values,t:Theme)=>imp(t)?Math.max(0,Math.round(f.y*3.28084)):metres(f);
const machOf=(f:Values)=>f.av?f.av.mach:Math.max(0,f.speed)/340.3;
const vsU=(f:Values,t:Theme)=>imp(t)?climb(f)*196.85:climb(f);
/** North = up on the game map (-Z). World yaw zero faces +Z (same rule as flightPanel). */
export const heading=(yaw:number)=>((180-yaw*180/Math.PI)%360+360)%360;
const deg3=(n:number)=>String(Math.round(n+360)%360).padStart(3,'0');
/** Vertical speed estimated from game speed and pitch, m/s. Display only. */
const climb=(f:Values)=>f.av?f.av.vs:f.speed*Math.sin(f.pitch);
export function rect(c:Pen,x:number,y:number,w:number,h:number,col:string|CanvasGradient,r=0){
 c.fillStyle=col;c.beginPath();if(r)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);c.fill();
}
export function disk(c:Pen,x:number,y:number,r:number,col:string|CanvasGradient){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill();}
export function seg(c:Pen,x:number,y:number,X:number,Y:number,col:string,w=2){
 c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
}
export function say(c:Pen,s:string,x:number,y:number,px:number,col:string,align:CanvasTextAlign='center',bold=true){
 c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;
 c.font=(bold?'bold ':'')+px+'px '+MONO;c.fillText(s,x,y);
}
export function grad(c:Pen,y:number,h:number,a:string,b:string){
 const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,a);g.addColorStop(1,b);return g;
}
function screw(c:Pen,x:number,y:number,r:number,t:Theme){
 disk(c,x,y,r,grad(c,y-r,2*r,'#a9aca3','#3a3f3c'));seg(c,x-r*.6,y+r*.4,x+r*.6,y-r*.4,'#1c1f1e',Math.max(1,r*.3));
 void t;
}
/** Pointer from the dial centre at angle a: a tapered blade with its shadow on the card and a dark counterweight. */
export function needle(c:Pen,x:number,y:number,a:number,len:number,col:string,w=4,tail=.18){
 const blade=(ox:number,oy:number,fill:string,back:string)=>{
  c.save();c.translate(x+ox,y+oy);c.rotate(a);c.fillStyle=back;c.beginPath();c.moveTo(-len*tail,-w*.8);c.lineTo(len*.12,-w*.62);c.lineTo(len*.12,w*.62);c.lineTo(-len*tail,w*.8);c.closePath();c.fill();
  c.fillStyle=fill;c.beginPath();c.moveTo(len*.1,-w*.62);c.lineTo(len*.86,-w*.42);c.lineTo(len,0);c.lineTo(len*.86,w*.42);c.lineTo(len*.1,w*.62);c.closePath();c.fill();c.restore();
 };
 blade(1.1,1.7,'#00000080','#00000080');blade(0,0,col,'#1a1c1d');
}
export function hub(c:Pen,x:number,y:number,r:number){disk(c,x,y,r*1.25,'#0a0b0b');disk(c,x,y,r,grad(c,y-r,2*r,'#4b4f50','#151717'));}
/** Case of a round instrument: square flange (Western) or round flange (Soviet), black card, lit from above. */
export function dialFace(c:Pen,x:number,y:number,r:number,t:Theme){
 const R=r*1.1+2;
 if(t.lang!=='ru'&&r>=20){
  const q=R+1;rect(c,x-q,y-q,2*q,2*q,'#050606',q*.24);rect(c,x-q+1,y-q+1,2*q-2,2*q-2,grad(c,y-q,2*q,'#2c3032','#121415'),q*.22);
 }
 disk(c,x,y,R,'#050606');
 const g=c.createLinearGradient(x-r*.6,y-r,x+r*.5,y+r);g.addColorStop(0,'#5d6263');g.addColorStop(.4,t.bezel);g.addColorStop(1,'#0c0d0e');
 disk(c,x,y,r*1.07,g);
 const f=c.createRadialGradient(x,y-r*.3,r*.1,x,y,r);f.addColorStop(0,'#17191a');f.addColorStop(1,'#08090a');disk(c,x,y,r,f);
}
function ticks(c:Pen,x:number,y:number,r:number,a0:number,sweep:number,n:number,major:number,t:Theme){
 for(let k=0;k<=n;k++){
  const a=a0+sweep*k/n,big=k%major===0;if(!big&&r<17)continue;
  const d=r*(big?.8:.88);
  seg(c,x+Math.cos(a)*d,y+Math.sin(a)*d,x+Math.cos(a)*r*.95,y+Math.sin(a)*r*.95,big?t.mark:t.mark+'b0',big?Math.max(1.5,r*.045):Math.max(.8,r*.02));
 }
}
/** Numerals round a scale, upright, thinned out until neighbours clear each other. */
export function numerals(c:Pen,x:number,y:number,r:number,list:[number,string][],t:Theme,at=.63,size=.2){
 const px=Math.max(6.2,r*size);c.font='600 '+px+'px '+SANS;
 const w=Math.max(...list.map(l=>c.measureText(l[1]).width),px);
 const need=Math.max(w*1.18,px*1.15),step=list.length>1?Math.abs(list[1]![0]-list[0]![0])*r*at:99;
 let every=1;while(step*every<need&&every<list.length)every*=2;
 list.forEach(([a,s],k)=>{if(k%every)return;tag(c,s,x+Math.cos(a)*r*at,y+Math.sin(a)*r*at+px*.04,px,t.mark);});
}
/** Instrument lettering: condensed sans, like engraved or silk-screened dial markings. */
export function tag(c:Pen,s:string,x:number,y:number,px:number,col:string,align:CanvasTextAlign='center'){
 c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;c.font='600 '+px+'px '+SANS;c.fillText(s,x,y);
}
/** Name of the instrument, shrunk to the free width of the card. */
export function legendOn(c:Pen,s:string,x:number,y:number,r:number,t:Theme,size=.13,max=.9){
 let px=Math.max(5.4,r*size);c.font='600 '+px+'px '+SANS;const w=c.measureText(s).width;if(w>r*max)px*=r*max/w;if(px<3.7)return;tag(c,s,x,y,px,t.label);
}
/** Counter drums behind a window: white on black, the last drum rolls. */
export function drums(c:Pen,s:string,x:number,y:number,h:number,light=0){
 const w=h*.68,n=s.length,x0=x-n*w/2;rect(c,x0-1.6,y-h/2-1.6,n*w+3.2,h+3.2,'#000',1.5);
 for(let k=0;k<n;k++){const inv=k<light;rect(c,x0+k*w+.3,y-h/2,w-.6,h,inv?'#d9d5c6':'#0d0f10');const g=c.createLinearGradient(0,y-h/2,0,y+h/2);g.addColorStop(0,'#000000a0');g.addColorStop(.35,'#00000000');g.addColorStop(.7,'#00000000');g.addColorStop(1,'#000000a0');
  tag(c,s[k]!,x0+(k+.5)*w,y+h*.05,h*.86,inv?'#101112':'#f1eddf');rect(c,x0+k*w+.3,y-h/2,w-.6,h,g);}
}
/** Cover glass is real geometry on the solid panel (galleryPanel3d.ts), so nothing is painted here. */
function glass(_c:Pen,_x:number,_y:number,_r:number){}

/** Attitude field. Inside-out (horizon rolls) by default; outside-in keeps the
 * horizon level and banks the aircraft symbol instead. Roll sign follows the
 * V164 flightPanel (horizon rotates by -roll). */
function attitude(c:Pen,cx:number,cy:number,w:number,h:number,f:Values,t:Theme,o:{k:number;ladder?:boolean;outside?:boolean;mono?:string;round?:boolean;symbol?:boolean}){
 c.save();c.beginPath();
 if(o.round)c.arc(cx,cy,w/2,0,tau);else c.rect(cx-w/2,cy-h/2,w,h);
 c.clip();c.translate(cx,cy);
 if(!o.outside)c.rotate(-f.roll);
 const off=clamp(f.pitch*o.k,-h*.95,h*.95),span=Math.max(w,h)*1.6;
 if(o.mono){
  rect(c,-span,-span,span*2,span*2,'#020a06');
  c.fillStyle=o.mono+'22';c.fillRect(-span,off,span*2,span);
 }else{
  c.fillStyle=grad(c,off-h,h,t.sky[0],t.sky[1]);c.fillRect(-span,off-span,span*2,span);
  c.fillStyle=grad(c,off,h,t.ground[0],t.ground[1]);c.fillRect(-span,off,span*2,span);
 }
 const ln=o.mono??'#f4f2e4';
 seg(c,-span,off,span,off,ln,Math.max(2,h*.012));
 if(o.ladder!==false){
  for(const d of [-30,-20,-10,-5,5,10,20,30]){
   const yy=off-d*Math.PI/180*o.k;if(Math.abs(yy)>h)continue;
   const half=(d%10===0?.16:.08)*Math.min(w,h*1.6);
   seg(c,-half,yy,half,yy,ln+(d%10?'aa':''),d%10?1:2);
   if(d%10===0&&h>70)say(c,String(Math.abs(d)),half+12,yy,Math.max(9,h*.06),ln,'center');
  }
 }
 c.restore();
 if(o.symbol!==false){
  c.save();c.translate(cx,cy);if(o.outside)c.rotate(f.roll);
  const s=Math.min(w,h*1.4)*.2,col=o.mono??'#ffcf6a';
  for(const k of [-1,1]){seg(c,k*s*1.7,0,k*s*.55,0,'#141414',7);seg(c,k*s*1.7,0,k*s*.55,0,col,3.5);seg(c,k*s*.55,0,k*s*.55,s*.22,col,3);}
  rect(c,-3,-3,6,6,col);c.restore();
 }
}
function rose(c:Pen,cx:number,cy:number,r:number,hdg:number,col:string,dim:string,full=true){
 c.save();c.translate(cx,cy);c.rotate(-hdg*Math.PI/180);
 for(let d=0;d<360;d+=5){
  const a=d*Math.PI/180-Math.PI/2,big=d%30===0,mid=d%10===0;
  const d0=r*(big?.82:mid?.88:.92);
  if(!full&&Math.abs(((d-hdg+540)%360)-180)<100){/* lower half hidden */}
  seg(c,Math.cos(a)*d0,Math.sin(a)*d0,Math.cos(a)*r,Math.sin(a)*r,big?col:dim,big?2.2:1);
  if(big){
   c.save();c.rotate(a+Math.PI/2);
   const lab=d===0?'N':d===90?'E':d===180?'S':d===270?'W':String(d/10);
   say(c,lab,0,-r*.66,Math.max(9,r*.17),d%90===0?col:dim);c.restore();
  }
 }
 c.restore();
}

// ---------- panel background ----------
function grain(c:Pen,t:Theme){
 const n=t.grain==='crinkle'?2600:t.grain==='matte'?1600:t.grain==='enamel'?700:t.grain==='carbon'?0:300;
 for(let i=0;i<n;i++)rect(c,i*137%W,(i*71+i*i%59)%H,1+i%5,1,i%3?'#e8e2d012':'#0000002a');
 if(t.grain==='carbon'){
  for(let y=0;y<H;y+=6)for(let x=(y/6%2)*6;x<W;x+=12)rect(c,x,y,6,6,'#ffffff07');
 }
 if(t.grain==='enamel')for(let y=0;y<H;y+=3)rect(c,0,y,W,1,'#ffffff05');
}
function platePanel(c:Pen,[x,y,w,h]:[number,number,number,number],t:Theme){
 rect(c,x-2,y-2,w+4,h+4,'#05070888',6);
 rect(c,x,y,w,h,grad(c,y,h,t.panel[0],t.panel[1]),5);
 c.strokeStyle='#ffffff18';c.lineWidth=1;c.beginPath();c.moveTo(x+5,y+1.5);c.lineTo(x+w-5,y+1.5);c.stroke();
 for(const sx of [x+7,x+w-7])for(const sy of [y+7,y+h-7])screw(c,sx,sy,3.2,t);
}

/** Soft contact shadow and a lit top edge, baked once, so each unit sits in the panel. */
function shadowUnder(c:Pen,i:Inst,t:Theme){
 if(i.k==='plate'||i.k==='stripe'||i.k==='sub'||i.k==='slab'||i.k==='annun'||i.k==='switches'||i.k==='knobs'||i.k==='lamps')return;
 const [x0,y0,x1,y1]=box(i);
 c.save();c.shadowColor='#000000b0';c.shadowBlur=12;c.shadowOffsetY=4;c.fillStyle=t.panel[1];c.beginPath();
 if('r' in i)c.arc(i.x,i.y,(x1-x0)/2-1,0,tau);else c.roundRect(x0+1,y0+1,x1-x0-2,y1-y0-2,6);
 c.fill();c.restore();
 c.save();c.strokeStyle='#ffffff1c';c.lineWidth=1.2;c.beginPath();
 if('r' in i)c.arc(i.x,i.y,(x1-x0)/2+1,Math.PI*1.08,Math.PI*1.92);else{c.moveTo(x0+4,y0-1);c.lineTo(x1-4,y0-1);}
 c.stroke();c.restore();
}

// ---------- instruments ----------
export type Painter={bg(c:Pen):void;fg(c:Pen,f:Values):void};
function asi(i:Extract<Inst,{k:'asi'}>,t:Theme):Painter{
 const {x,y,r,max}=i,a0=-.42*Math.PI,sw=1.78*Math.PI,ang=(v:number)=>a0+sw*Math.pow(clamp(v/max,0,1),.8);
 return{
  bg(c){
   dialFace(c,x,y,r,t);const st=max>1500?200:100,sub=max>1500?50:20;
   for(let v=0;v<=max;v+=sub){const big=v%st===0,a=ang(v);if(!big&&r<22)continue;seg(c,x+Math.cos(a)*r*(big?.8:.88),y+Math.sin(a)*r*(big?.8:.88),x+Math.cos(a)*r*.95,y+Math.sin(a)*r*.95,big?t.mark:t.mark+'a0',big?Math.max(1.5,r*.04):Math.max(.8,r*.018));}
   numerals(c,x,y,r,Array.from({length:Math.floor(max/st)},(_,k)=>[ang((k+1)*st),imp(t)?String(k+1):String((k+1)*st/100)]),t,.64,.19);
   // limit speed: red and white barber pole on the outer edge
   for(let k=0;k<5;k++){const a=ang(max*(.9+k*.012));seg(c,x+Math.cos(a)*r*.82,y+Math.sin(a)*r*.82,x+Math.cos(a)*r*.96,y+Math.sin(a)*r*.96,k%2?'#e9e5d6':'#d23a28',Math.max(1.2,r*.03));}
   legendOn(c,word(t,'spd'),x,y-r*.27,r,t);
  },
  fg(c,f){
   const v=spdU(f,t);if(r>=24){if(i.machWin)drums(c,machOf(f).toFixed(2),x,y+r*.33,r*.2);else drums(c,String(v).padStart(4,'0'),x,y+r*.33,r*.2);}
   needle(c,x,y,ang(v),r*.84,t.needle,Math.max(2.2,r*.06));hub(c,x,y,r*.11);
  }};
}
function alt(i:Extract<Inst,{k:'alt'}>,t:Theme):Painter{
 const {x,y,r,style}=i;
 if(style==='1hand'){
  const top=imp(t)?50000:16000,ang=(h:number)=>(.75+1.5*clamp(h/top,0,1))*Math.PI;
  return{
   bg(c){
    dialFace(c,x,y,r,t);ticks(c,x,y,r,.75*Math.PI,1.5*Math.PI,32,4,t);
    numerals(c,x,y,r,Array.from({length:9},(_,k)=>[(.75+1.5*k/8)*Math.PI,imp(t)?String(Math.round(k*6.25)):String(k*2)]),t);
    legendOn(c,word(t,'alt')+' ×1000',x,y-r*.28,r,t);
   },
   fg(c,f){const h=altU(f,t);if(r>=24)drums(c,String(h).padStart(5,'0'),x,y+r*.62,r*.2);needle(c,x,y,ang(h),r*.84,t.needle,Math.max(2.2,r*.06));hub(c,x,y,r*.11);}};
 }
 // metric two-pointer heights read 1000 m per turn of the long hand, feet altimeters 1000 ft
 return{
  bg(c){
   dialFace(c,x,y,r,t);ticks(c,x,y,r,-Math.PI/2,tau,50,5,t);
   numerals(c,x,y,r,Array.from({length:10},(_,k)=>[-Math.PI/2+tau*k/10,String(k)]),t,.68,.22);
   legendOn(c,word(t,'alt'),x,y-r*.36,r,t,.12,.7);
  },
  fg(c,f){
   const h=altU(f,t);
   if(style==='drum'){const s=String(Math.floor(h/100)).padStart(3,'0');drums(c,s,x-r*.1,y+r*.02,r*.25,1);tag(c,'00',x+r*.33,y+r*.03,r*.15,t.label);}
   else{
    needle(c,x,y,-Math.PI/2+tau*(h%100000)/100000,r*.9,'#d8d2bc',1.2,0);
    needle(c,x,y,-Math.PI/2+tau*(h%10000)/10000,r*.52,t.needle,Math.max(3,r*.085));
   }
   needle(c,x,y,-Math.PI/2+tau*(h%1000)/1000,r*.84,t.needle,Math.max(2,r*.055));if(style!=='drum')hub(c,x,y,r*.1);
  }};
}
function adi(i:Extract<Inst,{k:'adi'}>,t:Theme):Painter{
 const {x,y,r}=i;
 return{
  bg(c){
   dialFace(c,x,y,r,t);
  },
  fg(c,f){
   ball(c,x,y,r*.93,f,t,!!i.outside);
   // fixed mask: bank scale, side shades and the aircraft symbol
   c.save();c.beginPath();c.arc(x,y,r,0,tau);c.arc(x,y,r*.8,0,tau,true);c.fillStyle='#0b0c0dd8';c.fill();c.restore();
   for(const d of [-60,-45,-30,-20,-10,0,10,20,30,45,60]){const a=(i.outside?Math.PI/2:-Math.PI/2)+d*Math.PI/180,big=d%30===0;
    seg(c,x+Math.cos(a)*r*.83,y+Math.sin(a)*r*.83,x+Math.cos(a)*r*(big?.96:.91),y+Math.sin(a)*r*(big?.96:.91),t.mark,big?Math.max(1.4,r*.04):Math.max(.8,r*.02));}
   c.save();c.translate(x,y);if(i.outside)c.rotate(f.roll);
   const s=r*.62,col=i.outside?'#f2eee0':'#ffb347',w=Math.max(2.4,r*.075);
   for(const k of [-1,1]){seg(c,k*s,1.2,k*s*.36,1.2,'#00000090',w);seg(c,k*s,0,k*s*.36,0,col,w);seg(c,k*s*.36,-w*.4,k*s*.36,s*.2,col,w*.8);}
   disk(c,0,0,w*.6,col);c.restore();
   if(!i.outside){c.save();c.translate(x,y);c.rotate(-f.roll);c.fillStyle='#f6f2e4';c.beginPath();c.moveTo(0,-r*.8);c.lineTo(-r*.07,-r*.66);c.lineTo(r*.07,-r*.66);c.fill();c.restore();}
   // slip ball in its curved tube
   if(r>26){c.strokeStyle='#d9d5c5';c.lineWidth=r*.11;c.beginPath();c.arc(x,y-r*1.1,r*2.0,Math.PI*.455,Math.PI*.545);c.stroke();disk(c,x,y+r*.9,r*.05,'#111');}
  }};
}
/** Painted attitude sphere, seen as a ball: pitch lines close up towards the rim and the shading falls off. */
function ball(c:Pen,x:number,y:number,r:number,f:Values,t:Theme,outside:boolean){
 c.save();c.beginPath();c.arc(x,y,r,0,tau);c.clip();c.translate(x,y);if(!outside)c.rotate(-f.roll);
 const lat=(d:number)=>{const a=clamp(f.pitch-d*Math.PI/180,-1.5,1.5)*1.15;return r*Math.sin(clamp(a,-1.57,1.57));},y0=lat(0);
 c.fillStyle=grad(c,-r,r+y0,t.sky[0],t.sky[1]);c.fillRect(-r*1.5,-r*1.5,r*3,y0+r*1.5);
 c.fillStyle=grad(c,y0,r,t.ground[0],t.ground[1]);c.fillRect(-r*1.5,y0,r*3,r*3);
 seg(c,-r*1.5,y0,r*1.5,y0,'#f7f4e8',Math.max(1.6,r*.035));
 for(const d of [-60,-40,-30,-20,-10,10,20,30,40,60]){const yy=lat(d);if(Math.abs(yy)>r*.96)continue;const h=d%20===0?.3:.18;
  seg(c,-h*r,yy,h*r,yy,'#f4f1e4',Math.max(1,r*.02));if(d%20===0&&r>24&&Math.abs(yy)<r*.62){tag(c,String(Math.abs(d)/10*10),-h*r-r*.13,yy,Math.max(5.5,r*.13),'#f4f1e4');tag(c,String(Math.abs(d)),h*r+r*.13,yy,Math.max(5.5,r*.13),'#f4f1e4');}}
 for(const d of [-5,5,-15,15]){const yy=lat(d);if(Math.abs(yy)<r*.9)seg(c,-r*.09,yy,r*.09,yy,'#f4f1e4b0',Math.max(.8,r*.015));}
 c.restore();
 const g=c.createRadialGradient(x-r*.25,y-r*.35,r*.15,x,y,r);g.addColorStop(0,'#ffffff24');g.addColorStop(.45,'#ffffff00');g.addColorStop(.8,'#00000030');g.addColorStop(1,'#000000b0');disk(c,x,y,r,g);
}
function hsi(i:Extract<Inst,{k:'hsi'}>,t:Theme):Painter{
 const {x,y,r}=i,ru=t.lang==='ru';
 return{
  bg(c){dialFace(c,x,y,r,t);},
  fg(c,f){
   const h=f.yaw===undefined?0:heading(f.yaw),col=t.mark,px=Math.max(6.2,r*.19);
   c.save();c.translate(x,y);c.save();c.rotate(-h*Math.PI/180);
   for(let d=0;d<360;d+=r<26?10:5){const a=d*Math.PI/180-Math.PI/2,b=d%10===0;seg(c,Math.cos(a)*r*(b?.8:.86),Math.sin(a)*r*(b?.8:.86),Math.cos(a)*r*.94,Math.sin(a)*r*.94,b?col:col+'a0',b?Math.max(1.2,r*.03):.9);}
   const card=ru?['С','В','Ю','З']:t.lang==='fr'?['N','E','S','O']:t.lang==='sv'?['N','O','S','V']:['N','E','S','W'];
   for(let d=0;d<360;d+=r<24?90:30){c.save();c.rotate(d*Math.PI/180);tag(c,d%90===0?card[d/90]!:String(d/10),0,-r*.64,d%90===0?px*1.1:px*.9,d===0?t.accent:col);c.restore();}
   c.restore();
   // course bar with deviation dots, then the fixed aircraft
   c.save();c.rotate(.42);seg(c,0,-r*.5,0,-r*.26,t.accent,Math.max(2,r*.05));seg(c,0,r*.26,0,r*.5,t.accent,Math.max(2,r*.05));c.fillStyle=t.accent;c.beginPath();c.moveTo(0,-r*.58);c.lineTo(-r*.08,-r*.44);c.lineTo(r*.08,-r*.44);c.fill();
   seg(c,r*.06,-r*.22,r*.06,r*.22,t.accent,Math.max(1.6,r*.04));for(const k of [-2,-1,1,2])disk(c,k*r*.13,0,Math.max(.9,r*.022),col);c.restore();
   c.fillStyle='#f4efe0';c.beginPath();c.moveTo(0,-r*.15);c.lineTo(r*.03,-r*.04);c.lineTo(r*.16,r*.05);c.lineTo(r*.03,r*.04);c.lineTo(r*.025,r*.13);c.lineTo(-r*.025,r*.13);c.lineTo(-r*.03,r*.04);c.lineTo(-r*.16,r*.05);c.lineTo(-r*.03,-r*.04);c.closePath();c.fill();
   c.fillStyle='#f6f2e4';c.beginPath();c.moveTo(0,-r*.82);c.lineTo(-r*.07,-r*.99);c.lineTo(r*.07,-r*.99);c.fill();c.restore();
  }};
}
function vsi(i:Extract<Inst,{k:'vsi'}>,t:Theme):Painter{
 const {x,y,r}=i,full=imp(t)?6000:(i.max??150),ang=(v:number)=>Math.PI+Math.sign(v)*Math.min(1,Math.sqrt(Math.abs(v)/full))*Math.PI*.88;
 return{
  bg(c){
   dialFace(c,x,y,r,t);
   const marks=imp(t)?[0,500,1000,1500,2000,3000,4000,5000,6000]:full>200?[0,10,30,60,100,150,200,300]:full<80?[0,5,10,20,30,40]:[0,5,10,20,35,50,75,100,150],named=(imp(t)?[1000,2000,4000,6000]:full>200?[30,100,200,300]:full<80?[10,20,40]:[10,50,100,150]).filter(v=>v<=full);
   for(const m of marks)if(m<=full)for(const v of m?[-m,m]:[0]){const a=ang(v),b=named.includes(m)||!m;seg(c,x+Math.cos(a)*r*(b?.79:.87),y+Math.sin(a)*r*(b?.79:.87),x+Math.cos(a)*r*.95,y+Math.sin(a)*r*.95,t.mark,b?Math.max(1.5,r*.04):1);}
   const px=Math.max(6,r*.18);tag(c,'0',x-r*.63,y,px,t.mark);
   for(const m of named){const s=imp(t)?String(m/1000):String(m);for(const k of m===full?[1]:[-1,1]){const a=ang(k*m);tag(c,s,x+Math.cos(a)*r*.62,y+Math.sin(a)*r*.62+(m===full?-r*.0:0),px,t.mark);}}
   legendOn(c,imp(t)?'1000 FT/MIN':t.lang==='ru'?'М/СЕК':t.lang==='zh'?'升降 m/s':'M/S',x+r*.08,y-r*.22,r,t,.115,.72);
  },
  fg(c,f){needle(c,x,y,ang(vsU(f,t)),r*.84,t.needle,Math.max(2.2,r*.055));hub(c,x,y,r*.11);}};
}
function turn(i:Extract<Inst,{k:'turn'}>,t:Theme):Painter{
 const {x,y,r}=i;
 return{
  bg(c){
   dialFace(c,x,y,r,t);for(const d of [-.42,0,.42]){const a=-Math.PI/2+d;seg(c,x+Math.cos(a)*r*.76,y+Math.sin(a)*r*.76,x+Math.cos(a)*r*.95,y+Math.sin(a)*r*.95,t.mark,Math.max(3,r*.1));}
   legendOn(c,word(t,'turn'),x,y-r*.14,r,t,.13,.6);
   c.strokeStyle='#e6e2d2';c.lineWidth=r*.2;c.beginPath();c.arc(x,y-r*1.1,r*1.66,Math.PI*.36,Math.PI*.64);c.stroke();
   for(const k of [-1,1])seg(c,x+k*r*.13,y+r*.44,x+k*r*.13,y+r*.68,'#111',1.4);
  },
  fg(c,f){needle(c,x,y+r*.1,-Math.PI/2+clamp(f.roll*.5,-.55,.55),r*.82,t.needle,Math.max(2.6,r*.07),.05);hub(c,x,y+r*.1,r*.1);disk(c,x,y+r*.56,r*.09,'#0c0d0d');}};
}
function mach(i:Extract<Inst,{k:'mach'}>,t:Theme):Painter{
 const {x,y,r}=i,a0=.75*Math.PI,sw=1.5*Math.PI,ang=(m:number)=>a0+sw*clamp((m-.4)/2.1,0,1);
 return{
  bg(c){dialFace(c,x,y,r,t);
   for(let k=4;k<=25;k++){const a=ang(k/10),b=k%5===0;seg(c,x+Math.cos(a)*r*(b?.8:.88),y+Math.sin(a)*r*(b?.8:.88),x+Math.cos(a)*r*.95,y+Math.sin(a)*r*.95,b?t.mark:t.mark+'a0',b?Math.max(1.4,r*.04):1);}
   numerals(c,x,y,r,[.5,1,1.5,2,2.5].map(v=>[ang(v),v.toFixed(1)] as [number,string]),t,.62,.19);
   legendOn(c,t.lang==='ru'?'ЧИСЛО М':'MACH',x,y-r*.24,r,t);},
  fg(c,f){needle(c,x,y,ang(machOf(f)),r*.84,t.needle,Math.max(2.2,r*.055));hub(c,x,y,r*.11);}};
}
function mini(i:Extract<Inst,{k:'mini'}>,t:Theme):Painter{
 const {x,y,r}=i,a0=.8*Math.PI,sw=1.4*Math.PI;
 return{
  bg(c){dialFace(c,x,y,r,t);
   c.lineCap='butt';for(const [a,b,col] of [[.0,.12,'#c8412e'],[.3,.86,'#3f9a4c'],[.9,1,'#c8412e']] as const){c.strokeStyle=col;c.lineWidth=r*.1;c.beginPath();c.arc(x,y,r*.89,a0+sw*a,a0+sw*b);c.stroke();}
   ticks(c,x,y,r,a0,sw,10,5,t);legendOn(c,i.label,x,y+r*.46,r,t,.27,1.1);},
  fg(c,f){
   const v=i.src==='thr'?clamp(engVal(f,'rpm',0)/110,0,1):i.src==='fuel'?clamp((f.av?.fuel??3600)/(f.av?.fuelCap??5000),0,1):i.src==='oil'?clamp(engVal(f,'oil',0)/100,0,1):i.src==='fix'?clamp(i.v??.5,0,1):clamp(engVal(f,'hyd',0)/4000,0,1);
   needle(c,x,y,a0+sw*v,r*.8,t.needle,Math.max(1.7,r*.08));hub(c,x,y,r*.15);
  }};
}
function rwr(i:Extract<Inst,{k:'rwr'}>,t:Theme):Painter{
 const {x,y,r}=i;
 return{bg(c){
  disk(c,x,y,r+r*.1+3,'#07090a');disk(c,x,y,r,'#020806');
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#0a1d10');g.addColorStop(1,'#020604');disk(c,x,y,r*.97,g);
  c.strokeStyle='#5fe38a55';c.lineWidth=1.2;for(const k of [.33,.66,.94]){c.beginPath();c.arc(x,y,r*k,0,tau);c.stroke();}
  for(let a=0;a<12;a++){const q=a*tau/12;seg(c,x+Math.cos(q)*r*.86,y+Math.sin(q)*r*.86,x+Math.cos(q)*r*.94,y+Math.sin(q)*r*.94,'#5fe38a77',1.2);}
  say(c,'RWR',x,y+r+r*.1+10,Math.max(7,r*.22),t.label);
 },fg(c){
  c.strokeStyle='#8cffaa';c.lineWidth=1.5;c.beginPath();c.moveTo(x,y-r*.14);c.lineTo(x,y+r*.12);c.moveTo(x-r*.12,y);c.lineTo(x+r*.12,y);c.moveTo(x-r*.06,y+r*.1);c.lineTo(x+r*.06,y+r*.1);c.stroke();
 }};
}
function clock(i:Extract<Inst,{k:'clock'}>,t:Theme):Painter{
 const {x,y,r}=i;
 return{
  bg(c){dialFace(c,x,y,r,t);ticks(c,x,y,r,-Math.PI/2,tau,60,5,t);numerals(c,x,y,r,Array.from({length:12},(_,k)=>[-Math.PI/2+tau*(k+1)/12,String(k+1)]),t,.66,.2);},
  fg(c){
   const d=new Date(),m=d.getMinutes()+d.getSeconds()/60,h=d.getHours()%12+m/60;
   needle(c,x,y,-Math.PI/2+tau*h/12,r*.46,t.mark,Math.max(2,r*.08),.1);
   needle(c,x,y,-Math.PI/2+tau*m/60,r*.74,t.mark,Math.max(1.4,r*.055),.1);
   needle(c,x,y,-Math.PI/2+tau*d.getSeconds()/60,r*.82,t.accent,.9,.2);hub(c,x,y,r*.08);
  }};
}
/** Soft-key positions shared with the 3D layer so moulded keys line up with the art. */
export function osb(i:{x:number;y:number;w:number;h:number;keys?:string}):[number,number,number,number][]{
 const out:[number,number,number,number][]=[],k=i.keys??'osb';
 if(k==='none')return out;
 const n=k==='top'?0:Math.max(3,Math.min(5,Math.floor(i.h/34)));
 const m=Math.max(3,Math.min(6,Math.floor(i.w/38)));
 if(k==='osb'||k==='side')for(let j=0;j<n;j++){const yy=i.y+i.h*(j+.5)/n;out.push([i.x-11,yy,12,16],[i.x+i.w+11,yy,12,16]);}
 if(k==='osb'||k==='top')for(let j=0;j<m;j++){const xx=i.x+i.w*(j+.5)/m;out.push([xx,i.y-10,18,10]);if(k==='osb')out.push([xx,i.y+i.h+10,18,10]);}
 return out;
}
function screenFrame(c:Pen,x:number,y:number,w:number,h:number,t:Theme,keys:[number,number,number,number][]){
 const p=keys.length?16:7;
 rect(c,x-p-2,y-p-2,w+2*p+4,h+2*p+4,'#050607',8);
 rect(c,x-p,y-p,w+2*p,h+2*p,grad(c,y-p,h+2*p,'#4a5155','#15191b'),7);
 rect(c,x-2,y-2,w+4,h+4,'#000',3);
 for(const [kx,ky,kw,kh] of keys){
  rect(c,kx-kw/2-1,ky-kh/2-1,kw+2,kh+2,'#050606',2);
  rect(c,kx-kw/2,ky-kh/2,kw,kh,grad(c,ky-kh/2,kh,'#6b7275','#2a2f31'),2);
  rect(c,kx-kw*.25,ky-1,kw*.5,2,t.mark+'88');
 }
}
function tape(c:Pen,x:number,y:number,w:number,h:number,v:number,step:number,col:string,bg:string,right:boolean){
 c.save();rect(c,x,y,w,h,bg);c.beginPath();c.rect(x,y,w,h);c.clip();
 const px=h/(step*5),mid=y+h/2,base=Math.floor(v/step)*step;
 for(let k=-4;k<=4;k++){
  const val=base+k*step,yy=mid-(val-v)*px;if(val<0)continue;
  seg(c,right?x:x+w-8,yy,right?x+8:x+w,yy,col,2);
  say(c,String(val),right?x+12:x+w-12,yy,Math.max(8,Math.min(13,w*.22)),col,right?'left':'right',false);
 }
 c.restore();
 rect(c,x+(right?2:0),mid-9,w-2,18,'#000',2);c.strokeStyle=col;c.lineWidth=1.5;c.strokeRect(x+(right?2:0),mid-9,w-2,18);
 say(c,String(Math.round(v)),x+w/2+(right?1:-1),mid,Math.max(9,Math.min(14,w*.25)),'#ffffff');
}
function page(c:Pen,p:Page,x:number,y:number,w:number,h:number,f:Values,t:Theme,mono?:string){
 const ink=mono??t.ink,cx=x+w/2,cy=y+h/2;
 c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
 rect(c,x,y,w,h,mono?'#010805':t.screen);
 const hdg=f.yaw===undefined?0:heading(f.yaw);
 if(p==='pfd'&&!mono&&t.lang==='ru'){
  // Russian-style flight page: horizon fixed, aircraft symbol banks, numeric boxes in the top corners
  attitude(c,cx,cy+h*.06,w,h,f,t,{k:h*1.2,outside:true});
  for(const [bx,v,lab,al] of [[x+6,spdU(f,t),word(t,'spd'),'left'],[x+w-6,altU(f,t),word(t,'alt'),'right']] as const){
   const bw=Math.min(78,w*.28),x0=al==='left'?bx:bx-bw;rect(c,x0,y+6,bw,30,'#000b',3);c.strokeStyle=ink;c.lineWidth=1.5;c.strokeRect(x0,y+6,bw,30);
   say(c,lab,x0+bw/2,y+14,Math.min(10,h*.06),ink+'cc');say(c,String(v),x0+bw/2,y+28,Math.min(16,h*.1),'#ffffff');
  }
  c.strokeStyle=ink;c.lineWidth=2;c.beginPath();c.arc(cx,y+h*1.55,h*.78,Math.PI*1.38,Math.PI*1.62);c.stroke();
  for(let k=-4;k<=4;k++){const a=Math.PI*1.5+(k*10-((hdg%10)+10)%10)*Math.PI/180*.55;seg(c,cx+Math.cos(a)*h*.78,y+h*1.55+Math.sin(a)*h*.78,cx+Math.cos(a)*h*.72,y+h*1.55+Math.sin(a)*h*.72,ink,1.5);}
  say(c,deg3(hdg),cx,y+h-10,Math.min(14,h*.09),'#ffffff');
 }else if(p==='pfd'||p==='tapes'){
  if(p==='pfd')attitude(c,cx,cy,w,h,f,t,{k:h*1.2,mono});
  if(p==='pfd'&&!mono&&t.lang==='zh'){
   // Chinese-style page: bank arc and a heading strip across the top
   c.strokeStyle=ink;c.lineWidth=2;c.beginPath();c.arc(cx,cy,h*.36,Math.PI*1.2,Math.PI*1.8);c.stroke();
   for(const d of [-45,-30,-20,-10,0,10,20,30,45]){const a=-Math.PI/2+d*Math.PI/180;seg(c,cx+Math.cos(a)*h*.36,cy+Math.sin(a)*h*.36,cx+Math.cos(a)*h*(d%30?.39:.42),cy+Math.sin(a)*h*(d%30?.39:.42),ink,d?1.5:3);}
   c.save();c.translate(cx,cy);c.rotate(-f.roll);c.fillStyle=ink;c.beginPath();c.moveTo(0,-h*.35);c.lineTo(-5,-h*.3);c.lineTo(5,-h*.3);c.fill();c.restore();
   rect(c,x,y,w,16,'#000a');for(let k=-6;k<=6;k++){const d=Math.round(hdg/5)*5+k*5,xx=cx+(d-hdg)*w*.009;seg(c,xx,y,xx,y+(d%10?4:7),ink,1.2);}
  }
  else if(p==='tapes'){rect(c,x,y,w,h,mono?'#010805':t.screen);say(c,word(t,'att'),cx,cy,Math.min(14,h*.09),ink+'88');}
  const tw=Math.min(56,w*.2);
  tape(c,x+3,y+h*.12,tw,h*.7,spdU(f,t),imp(t)?20:50,ink,'#0008',false);
  tape(c,x+w-tw-3,y+h*.12,tw,h*.7,altU(f,t),imp(t)?500:100,ink,'#0008',true);
  say(c,deg3(hdg),cx,y+h-12,Math.min(15,h*.09),ink);
  if(p==='tapes'){
   for(let k=-3;k<=3;k++){const d=Math.round(hdg/10)*10+k*10,xx=cx+(d-hdg)*w*.012;seg(c,xx,y+h-30,xx,y+h-24,ink,1.5);}
  }
 }else if(p==='adi'){
  attitude(c,cx,cy,w,h,f,t,{k:h*1.3,mono});
  say(c,deg3(hdg),cx,y+12,Math.min(14,h*.09),ink);
 }else if(p==='hsi'){
  const r=Math.min(w,h)*.42;rose(c,cx,cy+h*.04,r,hdg,ink,ink+'88');
  c.fillStyle=ink;c.beginPath();c.moveTo(cx,cy+h*.04-r*.18);c.lineTo(cx-r*.12,cy+h*.04+r*.12);c.lineTo(cx+r*.12,cy+h*.04+r*.12);c.fill();
  say(c,deg3(hdg)+'°',cx,y+12,Math.min(15,h*.1),'#ffffff');
 }else if(p==='eng'){
  // engine page: rpm arcs, EGT and nozzle bars per engine, fuel flow and fuel below (real avionics values)
  const n=Math.min(2,f.av?.engines??(w>150?2:1));
  for(let e=0;e<n;e++){
   const ex=x+w*(e+.5)/n,r=Math.min(w/n,h)*.24,ey=y+h*.3,a0=.8*Math.PI,sw=1.3*Math.PI;
   const rpm=engVal(f,'rpm',e),egt=engVal(f,'egt',e),noz=engVal(f,'noz',e);
   c.strokeStyle=ink+'44';c.lineWidth=r*.18;c.beginPath();c.arc(ex,ey,r,a0,a0+sw);c.stroke();
   c.strokeStyle=rpm>101?'#ffb347':ink;c.beginPath();c.arc(ex,ey,r,a0,a0+sw*clamp(rpm/110,0,1));c.stroke();
   say(c,rpm.toFixed(0),ex,ey+2,Math.max(9,r*.45),'#ffffff');say(c,word(t,'rpm'),ex,ey+r*.8,Math.max(7,r*.27),ink);
   const bh=h*.13,by=y+h*.59;
   for(const [k,v,max,lab] of [[0,egt,1100,word(t,'egt')],[1,noz,100,t.lang==='zh'?'喷口':t.lang==='ru'?'РС':'NOZ']] as const){
    const bx=ex-18+k*24;rect(c,bx,by,10,bh,ink+'22');rect(c,bx,by+bh*(1-clamp(v/max,0,1)),10,bh*clamp(v/max,0,1),k===0&&v>(f.av?.tLimit??900)?'#ff6a4a':ink);
    say(c,lab,bx+5,by+bh+8,Math.max(6,h*.045),ink,'center',false);say(c,String(Math.round(v)),bx+5,by-7,Math.max(6,h*.05),'#ffffff','center',false);
   }
  }
  const ffv=Math.round(conv('ff',f.av?.ff??0,t)/10)*10,fq=Math.round(fuelU(f.av?.fuel??0,t));
  const fs=Math.min(11,h*.07,w*.062);seg(c,x+6,y+h-2.6*fs-5,x+w-6,y+h-2.6*fs-5,ink+'55',1);
  say(c,{zh:'油耗',ru:'РАСХОД',fr:'DÉBIT',sv:'FLÖDE',en:'FF'}[t.lang],x+8,y+h-2*fs-1,fs,ink,'left',false);say(c,ffv+(imp(t)?' PPH':t.lang==='ru'?' КГ/Ч':' kg/h'),x+w-8,y+h-2*fs-1,fs,'#ffffff','right',false);
  say(c,word(t,'fuel'),x+8,y+h-.8*fs,fs,ink,'left',false);say(c,fq+(imp(t)?' LB':t.lang==='ru'?' КГ':' kg'),x+w-8,y+h-.8*fs,fs,'#ffffff','right',false);
  if(f.av?.ab)say(c,t.lang==='ru'?'ФОРСАЖ':t.lang==='zh'?'加力':'AB',x+w/2,y+10,Math.min(12,h*.08),'#ffb347');
 }else if(p==='sys'){
  c.strokeStyle=ink;c.lineWidth=1.8;const s=Math.min(w,h)*.38;
  c.beginPath();c.moveTo(cx,cy-s);c.lineTo(cx+s*.12,cy-s*.4);c.lineTo(cx+s*.9,cy+s*.1);c.lineTo(cx+s*.9,cy+s*.25);c.lineTo(cx+s*.12,cy+s*.1);
  c.lineTo(cx+s*.1,cy+s*.6);c.lineTo(cx+s*.4,cy+s*.85);c.lineTo(cx-s*.4,cy+s*.85);c.lineTo(cx-s*.1,cy+s*.6);c.lineTo(cx-s*.12,cy+s*.1);
  c.lineTo(cx-s*.9,cy+s*.25);c.lineTo(cx-s*.9,cy+s*.1);c.lineTo(cx-s*.12,cy-s*.4);c.closePath();c.stroke();
  for(const [gx,gy] of [[0,-s*.55],[-s*.3,s*.2],[s*.3,s*.2]] as const)disk(c,cx+gx,cy+gy,4,f.gear?'#6ee07a':'#384238');
  say(c,word(t,'gear')+' '+(f.gear?word(t,'dn'):word(t,'up')),x+8,y+12,Math.min(12,h*.08),ink,'left');
  say(c,word(t,'fuel')+' '+Math.round(fuelU(f.av?.fuel??0,t))+(imp(t)?' LB':' KG'),x+w-8,w<175?y+h-10:y+12,Math.min(12,h*.08),ink,'right');
 }else if(p==='chart'&&!mono){
  // heading-up moving map: shaded terrain, a river, the 10 km grid, range rings and the planned route (no contacts)
  const R=Math.hypot(w,h);
  c.save();c.translate(cx,cy+h*.18);c.rotate(-hdg*Math.PI/180);
  rect(c,-R,-R,2*R,2*R,'#3d4a2c');
  const blobs:[number,number,number,string][]=[[-.5,-.6,.55,'#6b6a3a'],[.45,-.3,.5,'#7a6a44'],[.1,.5,.45,'#2f4a2a'],[-.6,.35,.4,'#5a5d35'],[.7,.6,.35,'#8a7650'],[-.1,-1.1,.5,'#33502e'],[.9,-.9,.4,'#8d7d58']];
  for(const [bx,by,br,col] of blobs){const g=c.createRadialGradient(bx*h,by*h,0,bx*h,by*h,br*h);g.addColorStop(0,col);g.addColorStop(1,col+'00');c.fillStyle=g;c.fillRect(-R,-R,2*R,2*R);}
  c.strokeStyle='#4f86b0';c.lineWidth=Math.max(2,h*.012);c.beginPath();c.moveTo(-R,h*.3);c.bezierCurveTo(-h*.4,h*.1,-h*.1,h*.45,h*.25,h*.05);c.bezierCurveTo(h*.5,-h*.2,h*.7,-h*.1,R,-h*.4);c.stroke();
  const gs=h*.28;c.strokeStyle='#ffffff22';c.lineWidth=1;
  for(let k=-6;k<=6;k++){seg(c,k*gs,-R,k*gs,R,'#ffffff1e',1);seg(c,-R,k*gs,R,k*gs,'#ffffff1e',1);}
  c.setLineDash([6,4]);c.strokeStyle='#e8e2ff';c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.lineTo(h*.15,-h*.55);c.lineTo(-h*.2,-h*1.1);c.lineTo(h*.1,-h*1.7);c.stroke();c.setLineDash([]);
  for(const [px,py] of [[h*.15,-h*.55],[-h*.2,-h*1.1],[h*.1,-h*1.7]] as const){c.strokeStyle='#e8e2ff';c.lineWidth=2;c.strokeRect(px-4,py-4,8,8);}
  c.restore();
  const ay=cy+h*.18;c.strokeStyle='#ffffff55';c.lineWidth=1;for(const rr of [h*.3,h*.6]){c.beginPath();c.arc(cx,ay,rr,Math.PI*1.08,Math.PI*1.92);c.stroke();}
  say(c,'20',cx+h*.3*Math.cos(-1.2),ay+h*.3*Math.sin(-1.2)-4,Math.min(10,h*.06),'#ffffffaa');say(c,'40',cx+h*.6*Math.cos(-1.2),ay+h*.6*Math.sin(-1.2)-4,Math.min(10,h*.06),'#ffffffaa');
  c.fillStyle='#ffffff';c.beginPath();c.moveTo(cx,ay-9);c.lineTo(cx-7,ay+8);c.lineTo(cx,ay+4);c.lineTo(cx+7,ay+8);c.fill();
  rect(c,cx-26,y+4,52,18,'#000a',3);say(c,deg3(hdg),cx,y+13,Math.min(13,h*.08),'#ffffff');
 }else if(p==='chart'){
  c.save();c.translate(cx,cy);c.rotate(-hdg*Math.PI/180);
  for(let k=0;k<7;k++){c.strokeStyle=ink+(k%2?'33':'55');c.lineWidth=1.2;c.beginPath();
   for(let a=0;a<=tau+.01;a+=.2){const rr=(18+k*16)*(1+.18*Math.sin(a*3+k));const px=Math.cos(a)*rr+20,py=Math.sin(a)*rr-10;a?c.lineTo(px,py):c.moveTo(px,py);}c.stroke();}
  for(let k=-4;k<=4;k++){seg(c,k*30,-200,k*30,200,ink+'18',1);seg(c,-200,k*30,200,k*30,ink+'18',1);}
  c.restore();
  c.fillStyle='#ffffff';c.beginPath();c.moveTo(cx,cy-8);c.lineTo(cx-6,cy+7);c.lineTo(cx+6,cy+7);c.fill();
  say(c,deg3(hdg),cx,y+12,Math.min(13,h*.09),ink);
 }else if(p==='scope'){
  // radar scope with the set in standby: phosphor screen behind the engraved range/azimuth overlay, no returns
  const g=c.createRadialGradient(cx,cy,2,cx,cy,Math.hypot(w,h)*.55);g.addColorStop(0,'#0b1a0d');g.addColorStop(.7,'#061009');g.addColorStop(1,'#010302');
  c.fillStyle=g;c.fillRect(x,y,w,h);
  for(let k=0;k<220;k++){const px=x+(k*97%w),py=y+((k*53+k*k%37)%h);rect(c,px,py,1,1,'#3aff6a0c');}
  const lc=ink+'40';
  for(let k=1;k<4;k++)seg(c,x+6,y+h*k/4,x+w-6,y+h*k/4,lc,1);
  for(let k=-2;k<=2;k++)seg(c,cx+k*w*.2,y+5,cx+k*w*.2,y+h-5,k?lc:ink+'58',1);
  for(let k=1;k<4;k++)for(let q=-10;q<=10;q++)seg(c,cx+q*w*.04,y+h*k/4-2,cx+q*w*.04,y+h*k/4+2,lc,1);
  c.strokeStyle=ink+'30';c.lineWidth=1;c.strokeRect(x+4.5,y+4.5,w-9,h-9);
 }else if(p==='data'){
  const rows=[[word(t,'spd'),String(spdU(f,t))],[word(t,'alt'),String(altU(f,t))],[word(t,'hdg'),f.yaw===undefined?'---':deg3(hdg)],[word(t,'mach'),machOf(f).toFixed(2)],[word(t,'vs'),vsU(f,t).toFixed(0)]];
  const lh=h/(rows.length+.5);
  rows.forEach(([a,b],k)=>{const yy=y+lh*(k+.75);say(c,a,x+10,yy,Math.min(15,lh*.45),ink+'bb','left',false);say(c,b,x+w-10,yy,Math.min(20,lh*.6),'#ffffff','right');});
 }else if(p==='periscope'){
  attitude(c,cx,cy,w,h,f,{...t,sky:['#7aa6c4','#c9dbe0'],ground:['#6c7a4c','#3e472d']},{k:h*1.1,ladder:false,symbol:false});
  for(const s of [-1,1])seg(c,cx+s*w*.04,cy+h*.45,cx+s*w*.2,cy-h*.02,'#e8e6da',2);
  seg(c,cx-12,cy,cx+12,cy,ink,2);seg(c,cx,cy-12,cx,cy+12,ink,2);
  say(c,'ПЕРИСКОП',x+8,y+12,Math.min(12,h*.08),ink,'left');
 }else if(p==='tv'){ // television sight: a grey picture of what is ahead, with the aiming cross and a frame
  attitude(c,cx,cy,w,h,f,{...t,sky:['#8f9894','#b9c0ba'],ground:['#6a716b','#3f4642']},{k:h*1.6,ladder:false,symbol:false});
  const a=Math.min(w,h)*.14;for(const s of [-1,1]){seg(c,cx+s*a*.5,cy,cx+s*a*2,cy,'#f2f4ee',1.6);seg(c,cx,cy+s*a*.5,cx,cy+s*a*2,'#f2f4ee',1.6);for(const q of [-1,1]){seg(c,cx+s*w*.34,cy+q*h*.34,cx+s*w*.26,cy+q*h*.34,'#f2f4ee',1.4);seg(c,cx+s*w*.34,cy+q*h*.34,cx+s*w*.34,cy+q*h*.24,'#f2f4ee',1.4);}}
 }else if(p==='check'){
  const lines=['CANOPY ......... '+(f.gear?'SET':'OK'),'HARNESS ........ OK','TRIM ........... SET','FLAPS .......... '+(f.gear?'T/O':'UP'),word(t,'gear')+' ......... '+(f.gear?word(t,'dn'):word(t,'up'))];
  lines.forEach((s,k)=>say(c,s,x+10,y+16+k*Math.min(22,(h-20)/5),Math.min(12,h*.075),ink,'left',false));
 }
 if((p==='pfd'||p==='tapes')&&f.av&&h>90){
  // flight data the real primary flight displays carry: AoA, load factor, Mach
  const a=f.av,fs=Math.min(12,h*.075),ru=t.lang==='ru',zh=t.lang==='zh';
  const s1=(ru?'α ':zh?'迎角 ':'α ')+a.aoa.toFixed(1),s2=(ru?'n ':zh?'过载 ':'G ')+a.g.toFixed(1),s3=(ru?'М ':zh?'马赫 ':'M ')+a.mach.toFixed(2);
  const yy=ru?y+h-24:y+h*.12+h*.7+fs*1.1;
  if(!ru&&p==='pfd'&&!mono){
   // data strip under the horizon, so the figures never run over the pitch ladder
   const sh=fs*2.7,y0=y+h-sh;rect(c,x,y0,w,sh,'#020a0cd8');seg(c,x,y0,x+w,y0,ink+'66',1);
   const cell=(tx:number,k:number,lab:string,v:string,al:CanvasTextAlign,hot=false)=>say(c,lab+' '+v,tx,y0+fs*(.72+k*1.2),fs*.92,hot?'#ffb347':ink,al,false);
   const L=zh?['迎角','过载','马赫','升降']:['α','G','M','V/S'];cell(x+6,0,L[0]!,a.aoa.toFixed(1),'left');cell(x+6,1,L[1]!,a.g.toFixed(1),'left',a.g>7.5);cell(x+w-6,0,L[2]!,a.mach.toFixed(2),'right');cell(x+w-6,1,L[3]!,String(Math.round(vsU(f,t)/(imp(t)?10:1))*(imp(t)?10:1)),'right');
   say(c,deg3(hdg),cx,y0+sh*.5,fs*1.25,'#ffffff');c.drawImage(glassFinish(w,h,false),x,y);c.restore();return;
  }
  say(c,s1,x+6,yy,fs,ink,'left',false);say(c,s3,x+w-6,yy,fs,ink,'right',false);
  say(c,s2,ru?x+6:zh?x+Math.min(56,w*.2)+8:cx,ru?yy-fs*1.4:zh?y+24:y+fs+2,fs,a.g>(f.av.gMax>8?8:7.5)?'#ffb347':ink,ru||zh?'left':'center',false);
 }
 c.drawImage(glassFinish(w,h,!!mono),x,y);
 c.restore();
}
/** Screen finish baked once per size: phosphor scanlines on mono tubes, a fine
 * pixel grid on colour glass, dark corners and a glare streak. */
const finishes=new Map<string,HTMLCanvasElement>();
function glassFinish(w:number,h:number,mono:boolean){
 const key=w+'x'+h+(mono?'m':'c');let cv=finishes.get(key);if(cv)return cv;
 cv=(globalThis as any).document.createElement('canvas') as HTMLCanvasElement;cv.width=Math.ceil(w);cv.height=Math.ceil(h);
 const c=cv.getContext('2d')!;
 if(mono)for(let yy=0;yy<h;yy+=3)rect(c,0,yy,w,1,'#00000040');
 else{for(let xx=0;xx<w;xx+=3)rect(c,xx,0,1,h,'#0000001c');for(let yy=0;yy<h;yy+=3)rect(c,0,yy,w,1,'#ffffff05');}
 const vg=c.createRadialGradient(w/2,h/2,Math.min(w,h)*.35,w/2,h/2,Math.hypot(w,h)*.62);vg.addColorStop(0,'#00000000');vg.addColorStop(1,mono?'#000000a0':'#00000070');
 c.fillStyle=vg;c.fillRect(0,0,w,h);
 const g=c.createLinearGradient(0,0,w*.6,h);g.addColorStop(0,'#ffffff16');g.addColorStop(.5,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,w,h);
 finishes.set(key,cv);return cv;
}
function mfd(i:Extract<Inst,{k:'mfd'}>,t:Theme):Painter{
 const keys=osb(i);
 return{
  bg(c){screenFrame(c,i.x,i.y,i.w,i.h,t,keys);if(i.title)say(c,i.title,i.x+i.w/2,i.y+i.h+(keys.length?27:18),8,t.label);},
  // a narrow screen shows the same page drawn smaller, so its lettering keeps clear of itself
  fg(c,f){const k=i.w<100&&!i.mono?Math.max(.55,i.w/130):1;if(k===1){page(c,i.page,i.x,i.y,i.w,i.h,f,t,i.mono);return;}
   c.save();c.translate(i.x,i.y);c.scale(k,k);page(c,i.page,0,0,i.w/k,i.h/k,f,t,i.mono);c.restore();}};
}
function wide(i:Extract<Inst,{k:'wide'}>,t:Theme):Painter{
 const n=i.panes.length;
 return{
  bg(c){
   rect(c,i.x-9,i.y-9,i.w+18,i.h+18,'#040506',12);rect(c,i.x-6,i.y-6,i.w+12,i.h+12,grad(c,i.y,i.h,'#3b4247','#111518'),10);
   if(i.tabs)for(let k=0;k<n*2;k++)rect(c,i.x+i.w*(k+.5)/(n*2)-16,i.y+i.h+2,32,4,t.ink+'55',2);
   if(i.title)say(c,i.title,i.x+i.w/2,i.y+i.h+14,11,t.label);
  },
  fg(c,f){
   const gap=4,pw=(i.w-gap*(n-1))/n,top=i.tabs?16:0;
   rect(c,i.x,i.y,i.w,i.h,'#000');
   if(i.tabs){rect(c,i.x,i.y,i.w,top,'#081418');for(let k=0;k<n*3;k++)rect(c,i.x+4+k*(i.w-8)/(n*3),i.y+3,(i.w-8)/(n*3)-4,top-6,k%3===1?t.ink+'66':t.ink+'22',2);}
   for(let k=0;k<n;k++)page(c,i.panes[k],i.x+k*(pw+gap),i.y+top,pw,i.h-top,f,t);
  }};
}
function tapeInst(i:Extract<Inst,{k:'tape'}>,t:Theme):Painter{
 const lab=i.src==='spd'?word(t,'spd'):i.src==='alt'?word(t,'alt'):word(t,'pwr');
 return{
  bg(c){rect(c,i.x-5,i.y-5,i.w+10,i.h+10,'#050607',4);rect(c,i.x-3,i.y-3,i.w+6,i.h+6,t.bezel,3);say(c,lab,i.x+i.w/2,i.y+i.h+13,10,t.label);},
  fg(c,f){
   if(i.src==='thr'){const v=clamp(f.thr??.3,0,1);rect(c,i.x,i.y,i.w,i.h,'#060707');rect(c,i.x+3,i.y+i.h*(1-v),i.w-6,i.h*v,t.needle);
    for(let k=0;k<=10;k++)seg(c,i.x,i.y+i.h*k/10,i.x+(k%5?6:12),i.y+i.h*k/10,t.mark,1.5);return;}
   tape(c,i.x,i.y,i.w,i.h,i.src==='spd'?spdU(f,t):altU(f,t),i.src==='spd'?(imp(t)?20:50):(imp(t)?500:100),t.mark,t.face,i.src==='alt');
  }};
}
function lcd(i:Extract<Inst,{k:'lcd'}>,t:Theme):Painter{
 const col=i.color??t.ink,lab=word(t,i.src);
 return{
  bg(c){rect(c,i.x-4,i.y-4,i.w+8,i.h+8,'#050606',4);rect(c,i.x,i.y,i.w,i.h,'#0b1010',2);say(c,lab,i.x+4,i.y+9,Math.min(10,i.h*.25),col+'aa','left',false);},
  fg(c,f){
   const s=i.src==='spd'?String(spdU(f,t)):i.src==='alt'?String(altU(f,t)):i.src==='hdg'?(f.yaw===undefined?'---':deg3(heading(f.yaw))):i.src==='mach'?machOf(f).toFixed(2):vsU(f,t).toFixed(0);
   const n=i.src==='alt'?5:4,px=Math.min(i.h*.62,i.w/(n*.66));
   say(c,'8'.repeat(n),i.x+i.w-6,i.y+i.h*.6,px,col+'14','right');say(c,s.padStart(n,' '),i.x+i.w-6,i.y+i.h*.6,px,col,'right');
  }};
}
function textBox(i:Extract<Inst,{k:'text'}>,t:Theme):Painter{
 const col=i.color??'#8dff7a';
 return{
  bg(c){rect(c,i.x-4,i.y-4,i.w+8,i.h+8,'#050606',3);rect(c,i.x,i.y,i.w,i.h,'#030703',2);},
  fg(c,f){
   const lines=[' '+word(t,'spd')+' '+String(spdU(f,t)).padStart(4)+'  '+word(t,'hdg')+' '+(f.yaw===undefined?'---':deg3(heading(f.yaw))),
    ' '+word(t,'alt').replace(' · M','')+' '+String(altU(f,t)).padStart(5)+'  M '+machOf(f).toFixed(2),
    ' '+word(t,'gear')+' '+(f.gear?word(t,'dn'):word(t,'up'))+'   '+word(t,'pwr')+' '+Math.round(100*clamp(f.thr??.3,0,1))+'%'];
   const lh=i.h/lines.length;lines.forEach((s,k)=>say(c,s,i.x+3,i.y+lh*(k+.5),Math.min(lh*.62,i.w/26*1.6),col,'left',false));
  }};
}
function keypad(i:Extract<Inst,{k:'keypad'}>,t:Theme):Painter{
 const labs=i.labels??'123456789*0#ABCDEFGH';
 return{bg(c){
  for(let r=0;r<i.rows;r++)for(let q=0;q<i.cols;q++){const kx=i.x+q*(i.kw+4),ky=i.y+r*(i.kh+4);
   rect(c,kx-1,ky-1,i.kw+2,i.kh+2,'#040505',3);rect(c,kx,ky,i.kw,i.kh,grad(c,ky,i.kh,'#5d6467','#25292b'),3);
   say(c,labs[(r*i.cols+q)%labs.length],kx+i.kw/2,ky+i.kh/2,Math.min(i.kh*.55,12),t.mark+'dd');}
 },fg(){}};
}
function annun(i:Extract<Inst,{k:'annun'}>,t:Theme):Painter{
 return{bg(){},fg(c,f){
  for(let r=0;r<i.rows;r++)for(let q=0;q<i.cols;q++){
   const k=r*i.cols+q,kx=i.x+q*(i.cw+3),ky=i.y+r*(i.ch+3),lab=i.labels[k%i.labels.length];
   const lit=(lab===word(t,'gear')&&!!f.gear)||(lab===word(t,'hook')&&!!f.hook);
   rect(c,kx-1,ky-1,i.cw+2,i.ch+2,'#030303',2);
   if(lit){c.save();c.shadowColor='#7dff8c';c.shadowBlur=9;rect(c,kx,ky,i.cw,i.ch,'#57c86a',2);c.restore();}
   else rect(c,kx,ky,i.cw,i.ch,grad(c,ky,i.ch,k%7===3?'#4a3618':'#262a27',k%7===3?'#2a1e0d':'#151816'),2);
   rect(c,kx+2,ky+1,i.cw-4,1,'#ffffff14');
   say(c,lab,kx+i.cw/2,ky+i.ch/2,Math.min(i.ch*.5,i.cw/(lab.length*.62+.5)),lit?'#08200c':'#8d8a7c',undefined,true);
  }}};
}
function switches(i:Extract<Inst,{k:'switches'}>,t:Theme):Painter{
 return{bg(c){
  for(let k=0;k<i.n;k++){const x=i.x+k*i.dx;
   disk(c,x,i.y,8,'#070808');disk(c,x,i.y,6,grad(c,i.y-6,12,'#b3b6ae','#4c514e'));
   seg(c,x,i.y,x+(k%3===1?3:-2),i.y-15,'#d9dbd3',4);disk(c,x+(k%3===1?3:-2),i.y-15,3,'#eceee6');
   if(i.guard){c.strokeStyle=t.accent;c.lineWidth=2;c.strokeRect(x-9,i.y-22,18,30);}
  }},fg(){}};
}
function knobs(i:Extract<Inst,{k:'knobs'}>,t:Theme):Painter{
 return{bg(c){for(let k=0;k<i.n;k++){const x=i.x+k*i.dx;disk(c,x,i.y,i.r+3,'#060707');disk(c,x,i.y,i.r,grad(c,i.y-i.r,2*i.r,'#555a5c','#1b1e20'));
  seg(c,x,i.y,x+Math.cos(-2+k)*i.r*.9,i.y+Math.sin(-2+k)*i.r*.9,t.mark,2);}},fg(){}};
}
function gearLamp(i:Extract<Inst,{k:'gearLamp'}>,t:Theme):Painter{
 return{
  bg(c){rect(c,i.x-24,i.y-22,48,i.hook?66:46,'#0b0d0d',4);say(c,word(t,'gear'),i.x,i.y+16,8,t.label);if(i.hook)say(c,word(t,'hook'),i.x,i.y+38,8,t.label);},
  fg(c,f){
   for(const [dx,dy] of [[0,-12],[-11,0],[11,0]] as const)disk(c,i.x+dx,i.y+dy,5,f.gear?'#68e27a':'#26302a');
   if(i.hook)disk(c,i.x,i.y+28,5,f.hook?'#ffcf6a':'#33302a');
  }};
}
function bars(i:Extract<Inst,{k:'bars'}>,t:Theme):Painter{
 return{bg(c){rect(c,i.x-3,i.y-3,i.w+6,i.h+6,'#050606',3);say(c,word(t,'pwr'),i.x+i.w/2,i.y+i.h+10,9,t.label);},
  fg(c,f){const v=clamp(f.thr??.3,0,1),bw=(i.w-(i.n-1)*2)/i.n;
   for(let k=0;k<i.n;k++)rect(c,i.x+k*(bw+2),i.y,bw,i.h,(k+.5)/i.n<=v?(k>i.n*.85?t.accent:t.ink):t.ink+'22',1);}};
}
const LAMP:Record<string,[string,string]>={g:['#6cf07e','#1d3a22'],r:['#ff5a45','#3a1611'],y:['#ffc94a','#3a2d10'],w:['#f4f1e4','#2c2c28'],b:['#69b8ff','#14263a'],a:['#ffb347','#3a2810']};
function lamps(i:Extract<Inst,{k:'lamps'}>,t:Theme):Painter{
 return{bg(c){
  for(let k=0;k<i.n;k++){const x=i.x+k*i.dx;disk(c,x,i.y,i.r+3,'#050606');disk(c,x,i.y,i.r+1.5,'#3b4043');}
  if(i.label)say(c,i.label,i.x+(i.n-1)*i.dx/2,i.y+i.r+9,Math.max(7,i.r*.9),t.label);
 },fg(c,f){
  for(let k=0;k<i.n;k++){const ch=i.colors[k%i.colors.length]!,[on,off]=LAMP[ch]??LAMP.w!,x=i.x+k*i.dx;
   const lit=(ch==='g'&&!!f.gear)||(ch==='a'&&!!f.av?.ab);
   if(lit){c.save();c.shadowColor=on;c.shadowBlur=i.r*2;disk(c,x,i.y,i.r,on);c.restore();}else disk(c,x,i.y,i.r,off);
   disk(c,x-i.r*.3,i.y-i.r*.35,i.r*.3,'#ffffff30');}
 }};
}
function plate(i:Extract<Inst,{k:'plate'}>,t:Theme):Painter{
 return{bg(c){say(c,i.text,i.x,i.y,i.size??13,t.label,i.align??'center');},fg(){}};
}
// ---------- engine, load and AoA instruments (real values from avionics.ts) ----------
/** Engine/fuel quantity in the type's units. Fuel: kg (met) or lb (imp). */
const fuelU=(kg:number,t:Theme)=>imp(t)?kg*2.20462:kg;
const avOr=(f:Values)=>f.av;
const engVal=(f:Values,src:EngSrc,e:number):number=>{
 const a=avOr(f),k=Math.min(e,(a?.engines??1)-1);
 if(!a){const thr=clamp(f.thr??.3,0,1);return src==='rpm'?65+35*thr:src==='egt'?350+500*thr:src==='noz'?80*(1-thr):src==='ff'?500+9000*thr:src==='oil'?40:src==='hyd'?3000:0;}
 switch(src){
  case 'rpm':return a.rpm[k]??0;case 'egt':return a.egt[k]??0;case 'noz':return a.noz[k]??0;
  case 'ff':return a.ff/Math.max(1,a.engines);
  case 'oil':return a.rpm[k]!>20?20+45*clamp((a.rpm[k]!-55)/45,0,1):0;
  case 'hyd':return a.rpm[k]!>40?3000:Math.round(a.rpm[k]!*60);
  case 'fuel':return a.fuel;
 }
};
type EngSrc='rpm'|'egt'|'noz'|'ff'|'oil'|'hyd'|'fuel';
/** Scale for each engine gauge: [min,max,major step,label scale]. Units follow the theme where it matters. */
function engScale(src:EngSrc,t:Theme,f?:Values):[number,number,number]{
 switch(src){
  case 'rpm':return [0,110,10];case 'egt':return [0,1200,200];case 'noz':return [0,100,20];
  case 'ff':return imp(t)?[0,40000,10000]:[0,20000,5000];case 'oil':return imp(t)?[0,100,20]:[0,8,2];
  case 'hyd':return imp(t)?[0,4000,1000]:[0,300,50];case 'fuel':return [0,Math.ceil(fuelU(f?.av?.fuelCap??5000,t)/1000)*1000,1000];
 }
}
const engLabel:Record<EngSrc,[string,string,string]>={rpm:['RPM %','ОБ %','转速 %'],egt:['EGT °C','Т°С','排温 °C'],noz:['NOZ POS %','РС %','喷口 %'],
 ff:['FF PPH','РАСХ КГ/Ч','油耗 kg/h'],oil:['OIL PSI','МАСЛО','滑油'],hyd:['HYD PSI','ГИДР','液压'],fuel:['FUEL LBS','ТОПЛ КГ','燃油 kg']};
const engName=(src:EngSrc,t:Theme,lab?:string)=>lab??(t.lang==='ru'?engLabel[src][1]:t.lang==='zh'?engLabel[src][2]:
 (!imp(t)&&src==='ff'?'FF KG/H':!imp(t)&&src==='fuel'?'FUEL KG':engLabel[src][0]));
function conv(src:EngSrc,v:number,t:Theme){
 if(src==='ff')return imp(t)?v*2.20462:v;
 if(src==='oil')return imp(t)?v:v*.069;
 if(src==='hyd')return imp(t)?v:v*.069;
 if(src==='fuel')return fuelU(v,t);
 return v;
}
function engGauge(i:Extract<Inst,{k:'eng'}>,t:Theme):Painter{
 const {x,y,r,src}=i,a0=.7*Math.PI,sw=1.6*Math.PI;
 return{
  bg(c){
   const [lo,hi,st]=engScale(src,t),n=Math.round((hi-lo)/st);
   dialFace(c,x,y,r,t);
   const band=(a:number,b:number,col:string)=>{c.strokeStyle=col;c.lineWidth=Math.max(1.6,r*.06);c.beginPath();c.arc(x,y,r*.92,a0+sw*a,a0+sw*b);c.stroke();};
   if(src==='egt'){band(.3,.76,'#3f9a4c');band(.82,.86,'#d23a28');}if(src==='rpm'){band(.58,.91,'#3f9a4c');band(.94,.97,'#d23a28');}
   ticks(c,x,y,r,a0,sw,n*2,2,t);
   const div=src==='ff'||src==='fuel'||src==='hyd'&&imp(t)?1000:src==='egt'?100:src==='rpm'?10:1;
   numerals(c,x,y,r,Array.from({length:n+1},(_,k)=>[a0+sw*k/n,String((lo+k*st)/div)] as [number,string]),t,.63,.2);
   legendOn(c,engName(src,t,i.label)+(div>1?' ×'+div:''),x,y+r*(i.digits?-.28:.36),r,t,.14,.62);
  },
  fg(c,f){
   const [lo,hi]=engScale(src,t,f),ang=(v:number)=>a0+sw*clamp((v-lo)/(hi-lo),0,1);
   const nE=i.dual?Math.min(2,f.av?.engines??2):1;
   if(i.digits){const v=conv(src,engVal(f,src,i.e??0),t),s=src==='noz'||src==='rpm'?v.toFixed(0).padStart(3,'0'):String(Math.round(v/10)*10).padStart(4,'0');drums(c,s,x,y+r*.42,r*.24);}
   for(let e=nE-1;e>=0;e--){
    const v=conv(src,engVal(f,src,i.dual?e:(i.e??0)),t);
    needle(c,x,y,ang(v),r*(e?.66:.84),e?'#d9b36a':t.needle,Math.max(2,r*(e?.05:.06)));
   }
   hub(c,x,y,r*.11);
  }};
}
function aoaGauge(i:Extract<Inst,{k:'aoa'}>,t:Theme):Painter{
 const {x,y,r,max}=i,a0=.8*Math.PI,sw=1.4*Math.PI,toU=(deg:number)=>i.mode==='units'?deg*1.25+4:deg;
 return{
  bg(c){
   dialFace(c,x,y,r,t);const on=i.on??(i.mode==='units'?19:13);
   c.strokeStyle='#3f9a4c';c.lineWidth=Math.max(2,r*.1);c.beginPath();c.arc(x,y,r*.9,a0+sw*(on-1.5)/max,a0+sw*(on+1.5)/max);c.stroke();
   ticks(c,x,y,r,a0,sw,max/(max>30?5:2),max>30?2:5,t);
   numerals(c,x,y,r,Array.from({length:Math.floor(max/10)+1},(_,k)=>[a0+sw*k*10/max,String(k*10)] as [number,string]),t);
   legendOn(c,i.mode==='units'?(t.lang==='ru'?'α ЕД':'AOA UNITS'):(t.lang==='ru'?'α°':'AOA °'),x,y+r*.36,r,t,.14,.62);
  },
  fg(c,f){needle(c,x,y,a0+sw*clamp(toU(f.av?.aoa??0)/max,0,1),r*.84,t.needle,Math.max(2.2,r*.055));hub(c,x,y,r*.11);}};
}
function gMeter(i:Extract<Inst,{k:'gm'}>,t:Theme):Painter{
 const {x,y,r}=i,lo=i.min??-4,hi=i.max??10,a0=Math.PI*.75,sw=Math.PI*1.5,ang=(g:number)=>a0+sw*clamp((g-lo)/(hi-lo),0,1);
 return{
  bg(c){
   dialFace(c,x,y,r,t);const lim=i.limit??9;c.strokeStyle='#d23a28';c.lineWidth=Math.max(1.8,r*.07);c.beginPath();c.arc(x,y,r*.91,ang(lim),ang(hi));c.stroke();
   ticks(c,x,y,r,a0,sw,(hi-lo)*2,2,t);
   numerals(c,x,y,r,Array.from({length:Math.floor((hi-lo)/2)+1},(_,k)=>[ang(lo+2*k),String(lo+2*k)] as [number,string]),t);
   legendOn(c,t.lang==='ru'?'ПЕРЕГРУЗКА':t.lang==='zh'?'过载 G':t.lang==='fr'?'ACCÉL. G':'ACCEL G',x,y+r*.36,r,t,.14,.62);
  },
  fg(c,f){
   const a=f.av;
   if(a){needle(c,x,y,ang(a.gMax),r*.78,'#b9b4a2',Math.max(1.3,r*.03),0);needle(c,x,y,ang(a.gMin),r*.78,'#b9b4a2',Math.max(1.3,r*.03),0);}
   needle(c,x,y,ang(a?.g??1),r*.84,t.needle,Math.max(2.2,r*.06));hub(c,x,y,r*.11);
  }};
}
function uap(i:Extract<Inst,{k:'uap'}>,t:Theme):Painter{
 const {x,y,r}=i,amax=i.amax??40,gmin=-2,gmax=i.gmax??10;
 // left half: angle of attack, right half: load factor, each with its own short hand
 const aA=(d:number)=>Math.PI*.62+Math.PI*.76*clamp((d+10)/(amax+10),0,1);
 const aG=(g:number)=>Math.PI*.38-Math.PI*.76*clamp((g-gmin)/(gmax-gmin),0,1);
 return{
  bg(c){
   dialFace(c,x,y,r,t);
   c.strokeStyle='#d23a28';c.lineWidth=Math.max(2,r*.08);c.beginPath();c.arc(x,y,r*.91,aA(amax*.8),aA(amax));c.stroke();c.beginPath();c.arc(x,y,r*.91,aG(gmax),aG(gmax*.85));c.stroke();
   for(let d=-10;d<=amax;d+=5){const a=aA(d),b=d%10===0;seg(c,x+Math.cos(a)*r*(b?.8:.87),y+Math.sin(a)*r*(b?.8:.87),x+Math.cos(a)*r*.95,y+Math.sin(a)*r*.95,t.mark,b?Math.max(1.4,r*.04):1);}
   for(let g=gmin;g<=gmax;g++){const a=aG(g),b=g%2===0;seg(c,x+Math.cos(a)*r*(b?.8:.87),y+Math.sin(a)*r*(b?.8:.87),x+Math.cos(a)*r*.95,y+Math.sin(a)*r*.95,t.mark,b?Math.max(1.4,r*.04):1);}
   numerals(c,x,y,r,Array.from({length:Math.floor(amax/10)+2},(_,k)=>[aA(k*10-10),String(k*10-10)] as [number,string]),t,.64,.18);
   numerals(c,x,y,r,Array.from({length:Math.floor((gmax-gmin)/2)+1},(_,k)=>[aG(gmin+2*k),String(gmin+2*k)] as [number,string]),t,.64,.18);
   tag(c,'α',x-r*.22,y+r*.34,Math.max(6,r*.2),t.label);tag(c,'n',x+r*.22,y+r*.34,Math.max(6,r*.2),t.label);
   seg(c,x,y-r*.9,x,y-r*.3,t.mark+'50',1);seg(c,x,y+r*.5,x,y+r*.9,t.mark+'50',1);
  },
  fg(c,f){
   const a=f.av;needle(c,x-r*.06,y,aA(a?.aoa??0),r*.78,t.needle,Math.max(2,r*.055),.02);needle(c,x+r*.06,y,aG(a?.g??1),r*.78,'#ffb25a',Math.max(2,r*.055),.02);
   hub(c,x,y,r*.13);
  }};
}
function kus(i:Extract<Inst,{k:'kus'}>,t:Theme):Painter{
 const {x,y,r,max}=i,a0=-Math.PI/2+.28,sw=tau-.56,ang=(v:number)=>a0+sw*clamp(Math.pow(v/max,.62),0,1);
 return{
  bg(c){
   dialFace(c,x,y,r,t);
   const step=max>2000?100:50,big=max>2000?400:200;
   for(let v=0;v<=max;v+=step){const a=ang(v),b=v%(step*2)===0;seg(c,x+Math.cos(a)*r*(b?.8:.88),y+Math.sin(a)*r*(b?.8:.88),x+Math.cos(a)*r*.95,y+Math.sin(a)*r*.95,b?t.mark:t.mark+'a0',b?Math.max(1.4,r*.035):.9);}
   const list:number[]=[];for(let v=big;v<=max;v+=big)list.push(v);numerals(c,x,y,r,list.map(v=>[ang(v),String(v/100)] as [number,string]),t,.64,.19);
   legendOn(c,'КМ/ЧАС ×100',x,y+r*.3,r,t,.12,.66);legendOn(c,'СКОРОСТЬ',x,y-r*.28,r,t,.13,.62);
  },
  fg(c,f){
   const ias=(f.av?.ias??f.speed)*3.6,tas=(f.av?.tas??f.speed)*3.6;
   needle(c,x,y,ang(tas),r*.88,'#e9d9a2',Math.max(1.1,r*.025),.1);needle(c,x,y,ang(ias),r*.78,t.needle,Math.max(2.8,r*.075));hub(c,x,y,r*.12);
  }};
}
function fuelq(i:Extract<Inst,{k:'fuelq'}>,t:Theme):Painter{
 const {x,y,r}=i,a0=.75*Math.PI,sw=1.5*Math.PI;
 return{
  bg(c){
   dialFace(c,x,y,r,t);c.strokeStyle='#d23a28';c.lineWidth=Math.max(1.8,r*.07);c.beginPath();c.arc(x,y,r*.91,a0,a0+sw*.12);c.stroke();
   ticks(c,x,y,r,a0,sw,20,5,t);
   numerals(c,x,y,r,Array.from({length:5},(_,k)=>[a0+sw*k/4,['0','¼','½','¾','F'][k]!] as [number,string]).map(([a,s])=>[a,s==='F'&&t.lang!=='en'?'1':s] as [number,string]),t);
   legendOn(c,(t.lang==='ru'?'ТОПЛИВО КГ':t.lang==='zh'?'燃油 kg':t.lang==='fr'?'CARBURANT':t.lang==='sv'?'BRÄNSLE KG':'FUEL LBS'),x,y-r*.3,r,t,.13,.8);
  },
  fg(c,f){
   const cap=fuelU(f.av?.fuelCap??5000,t),q=fuelU(f.av?.fuel??2500,t);
   if(r>=20)drums(c,String(Math.round(q/10)*10).padStart(5,'0'),x,y+r*.52,r*.24);
   needle(c,x,y,a0+sw*clamp(q/cap,0,1),r*.82,t.needle,Math.max(2,r*.055));hub(c,x,y,r*.11);
  }};
}
/** Approach AoA indexer: slow (upper chevron), on-speed (donut), fast (lower chevron). Lights with gear down. */
function aoaIdx(i:Extract<Inst,{k:'aoaIdx'}>,t:Theme):Painter{
 const {x,y}=i,on=i.on??8.1;void t;
 return{
  bg(c){rect(c,x-15,y-32,30,64,'#060707',4);},
  fg(c,f){
   const a=f.av?.aoa??0,live=!!f.gear&&!(f.av?.ground);
   const slow=live&&a>on+1,ok=live&&Math.abs(a-on)<=1.5,fast=live&&a<on-1;
   const chev=(cy:number,up:boolean,lit:boolean,col:string)=>{c.save();c.strokeStyle=lit?col:'#2a2d2b';c.lineWidth=4;if(lit){c.shadowColor=col;c.shadowBlur=8;}
    c.beginPath();c.moveTo(x-9,cy+(up?5:-5));c.lineTo(x,cy+(up?-5:5));c.lineTo(x+9,cy+(up?5:-5));c.stroke();c.restore();};
   chev(y-18,false,slow,'#3fdc5a');
   c.save();c.strokeStyle=ok?'#ffb52e':'#2d2a24';c.lineWidth=4;if(ok){c.shadowColor='#ffb52e';c.shadowBlur=8;}c.beginPath();c.arc(x,y,7,0,tau);c.stroke();c.restore();
   chev(y+18,true,fast,'#ff4636');
  }};
}
/** Digital engine/fuel display (F/A-18 style EFD, Russian/Chinese lower system screens). */
function edp(i:Extract<Inst,{k:'edp'}>,t:Theme):Painter{
 const {x,y,w,h}=i,ink=i.color??t.ink;
 return{
  bg(c){rect(c,x-5,y-5,w+10,h+10,'#050606',5);rect(c,x,y,w,h,'#020605',3);},
  fg(c,f){
   const a=f.av,n=Math.min(2,a?.engines??2),lbl=(s:string)=>say(c,s,x+w/2,0,0,ink);void lbl;
   const rows:[string,(e:number)=>string][]= [
    [t.lang==='ru'?'ОБ %':t.lang==='zh'?'转速':'RPM',e=>engVal(f,'rpm',e).toFixed(0)],
    [t.lang==='ru'?'Т°':t.lang==='zh'?'排温':'EGT',e=>Math.round(engVal(f,'egt',e)).toString()],
    [t.lang==='ru'?'РС':t.lang==='zh'?'喷口':'NOZ',e=>engVal(f,'noz',e).toFixed(0)],
    [t.lang==='ru'?'РАСХ':t.lang==='zh'?'油耗':'FF',e=>String(Math.round(conv('ff',engVal(f,'ff',e),t)/10)*10)],
    [t.lang==='ru'?'МАСЛ':t.lang==='zh'?'滑油':'OIL',e=>conv('oil',engVal(f,'oil',e),t).toFixed(imp(t)?0:1)],
   ];
   if(h<110)rows.splice(2,1),rows.splice(3,1);
   const lh=(h-28-(h>=110?13:0))/rows.length,col=(k:number)=>x+w*(n===1?.72:k===0?.52:.84);
   say(c,i.title??(t.lang==='ru'?'ДВИГ':t.lang==='zh'?'发动机':'ENGINE'),x+4,y+10,Math.min(11,lh*.5,w*.1),ink,'left');
   for(let k=0;k<n;k++)say(c,n>1?(k?'R':'L'):'',col(k),y+10,Math.min(11,lh*.5),ink);
   rows.forEach(([lab,fn],r)=>{const yy=y+24+lh*(r+.5);say(c,lab,x+4,yy,Math.min(12,lh*.55,w*.105),ink+'cc','left',false);
    for(let k=0;k<n;k++)say(c,fn(k),col(k),yy,Math.min(15,lh*.7,w*(n>1?.118:.2)),'#ffffff');});
   const fuel=Math.round(fuelU(a?.fuel??0,t)),fs=Math.min(12,Math.max(6.5,Math.min(h*.08,w*.095)));
   if(h>=110){
    say(c,(t.lang==='ru'?'ТОПЛ ':t.lang==='zh'?'燃油 ':'FUEL ')+fuel+(imp(t)?' LB':' KG'),x+w-6,y+h-8,fs,ink,'right');
    if(a?.ab)say(c,t.lang==='ru'?'ФОРСАЖ':t.lang==='zh'?'加力':'AB',x+6,y+h-8,fs,'#ffb347','left');
   }else if(a?.ab)say(c,t.lang==='ru'?'Ф':t.lang==='zh'?'加力':'AB',x+w*.36,y+10,fs,'#ffb347');
  }};
}

function painter(i:Inst,t:Theme):Painter{
 if(isType(i))return typePainter(i,t);
 switch(i.k){
  case 'asi':return asi(i,t);case 'alt':return alt(i,t);case 'adi':return adi(i,t);case 'hsi':return hsi(i,t);
  case 'vsi':return vsi(i,t);case 'turn':return turn(i,t);case 'mach':return mach(i,t);case 'mini':return mini(i,t);
  case 'clock':return clock(i,t);case 'rwr':return rwr(i,t);case 'mfd':return mfd(i,t);case 'wide':return wide(i,t);case 'tape':return tapeInst(i,t);
  case 'lcd':return lcd(i,t);case 'text':return textBox(i,t);case 'keypad':return keypad(i,t);case 'annun':return annun(i,t);
  case 'switches':return switches(i,t);case 'knobs':return knobs(i,t);case 'gearLamp':return gearLamp(i,t);
  case 'bars':return bars(i,t);case 'plate':return plate(i,t);case 'lamps':return lamps(i,t);
  case 'eng':return engGauge(i,t);case 'aoa':return aoaGauge(i,t);case 'gm':return gMeter(i,t);case 'uap':return uap(i,t);
  case 'kus':return kus(i,t);case 'fuelq':return fuelq(i,t);case 'aoaIdx':return aoaIdx(i,t);case 'edp':return edp(i,t);
 }
}
/** Bounding box used by the layout check and the 3D layer. */
export function box(i:Inst):[number,number,number,number]{
 if(isType(i))return typeBox(i);
 switch(i.k){
  case 'asi':case 'alt':case 'adi':case 'hsi':case 'vsi':case 'turn':case 'mach':case 'mini':case 'clock':case 'rwr':
  case 'eng':case 'aoa':case 'gm':case 'uap':case 'kus':case 'fuelq':{
   const r=i.r*1.1+3;return [i.x-r,i.y-r,i.x+r,i.y+r];}
  case 'aoaIdx':return [i.x-15,i.y-32,i.x+15,i.y+32];
  case 'edp':return [i.x-5,i.y-5,i.x+i.w+5,i.y+i.h+5];
  case 'mfd':{const p=osb(i).length?16:7;return [i.x-p-2,i.y-p-2,i.x+i.w+p+2,i.y+i.h+p+2+(i.title?14:0)];}
  case 'wide':return [i.x-9,i.y-9,i.x+i.w+9,i.y+i.h+9+(i.title||i.tabs?12:0)];
  case 'tape':return [i.x-5,i.y-5,i.x+i.w+5,i.y+i.h+19];
  case 'lcd':case 'text':case 'bars':return [i.x-4,i.y-4,i.x+i.w+4,i.y+i.h+(i.k==='bars'?15:4)];
  case 'keypad':return [i.x-1,i.y-1,i.x+i.cols*(i.kw+4)-3,i.y+i.rows*(i.kh+4)-3];
  case 'annun':return [i.x-1,i.y-1,i.x+i.cols*(i.cw+3)-2,i.y+i.rows*(i.ch+3)-2];
  case 'switches':return [i.x-9,i.y-22,i.x+(i.n-1)*i.dx+9,i.y+9];
  case 'lamps':return [i.x-i.r-3,i.y-i.r-3,i.x+(i.n-1)*i.dx+i.r+3,i.y+i.r+(i.label?14:3)];
  case 'knobs':return [i.x-i.r-3,i.y-i.r-3,i.x+(i.n-1)*i.dx+i.r+3,i.y+i.r+3];
  case 'gearLamp':return [i.x-24,i.y-22,i.x+24,i.y+(i.hook?44:24)];
  case 'plate':{const w=(i.size??13)*.62*[...i.text].length*(/[\u4e00-\u9fff]/.test(i.text)?1.6:1);const h=(i.size??13)*.7;
   const a=i.align??'center',x0=a==='left'?i.x:a==='right'?i.x-w:i.x-w/2;return [x0,i.y-h,x0+w,i.y+h];}
 }
}

/** The screen of this board that shows the radar picture in flight, in face units; undefined where the type has none. */
export function radarSlot(face:Face):[number,number,number,number]|undefined{
 let best:[number,number,number,number]|undefined,rank=99;
 const order:Page[]=['scope','chart','sys','data','hsi','eng'];
 const offer=(p:Page,x:number,y:number,w:number,h:number)=>{const r=order.indexOf(p);if(r>=0&&r<rank&&Math.min(w,h)>=70){rank=r;best=[x,y,w,h];}};
 for(const i of face.inst){
  if(i.k==='mfd')offer(i.page,i.x,i.y,i.w,i.h);
  else if(i.k==='wide'){const n=i.panes.length,gap=4,pw=(i.w-gap*(n-1))/n,top=i.tabs?16:0;i.panes.forEach((p,k)=>offer(p,i.x+k*(pw+gap),i.y+top,pw,i.h-top));}
 }
 return best;
}
export type FacePainter={background:()=>HTMLCanvasElement;draw:(c:Pen,bg:HTMLCanvasElement,f:Values)=>void};
/** Static art is baked once into `make()`'s canvas; draw() repaints only the live parts. */
export function facePainter(face:Face,make:()=>HTMLCanvasElement):FacePainter{
 const t=face.theme,ps=face.inst.map(i=>painter(i,t));
 return{
  background(){
   const cv=make();cv.width=W*RES;cv.height=H*RES;const c=cv.getContext('2d')!;c.scale(RES,RES);
   rect(c,0,0,W,H,grad(c,0,H,t.panel[0],t.panel[1]));grain(c,t);
   for(const p of face.plates)platePanel(c,p,t);
   face.inst.forEach((i,k)=>{shadowUnder(c,i,t);ps[k]!.bg(c);});
   return cv;
  },
  draw(c,bg,f){c.drawImage(bg,0,0,W,H);for(const p of ps)p.fg(c,f);}
 };
}
