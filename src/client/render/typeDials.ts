/** Dials that exist on one family of aircraft only: each is given its own scale, sweep, lettering and colour bands in the
 * layout instead of sharing one generic face. Values come from the game's own flight data (avionics.ts); gauges the game
 * has no quantity for (oxygen, volts) rest at their normal reading and are noted `fix`. */
import {dialFace,hub,needle,numerals,tag,legendOn,drums,rect,disk,seg,grad,clamp,heading,SANS,type Pen,type Theme,type Values,type Painter,type Inst} from './galleryCabinFaces';

export type Read='ias'|'iasKt'|'tas'|'mach'|'alt'|'altFt'|'km'|'ralt'|'raltFt'|'vs'|'fpm'|'rpm'|'egt'|'noz'|'ff'|'pph'|'oil'|'psi'|'oilT'|'hyd'|'hydPsi'|'fuel'|'fuelLb'|'cabin'|'aoa'|'g'|'sweep'|'fix';
export type Gauge={k:'gau';x:number;y:number;r:number;v:Read;min:number;max:number;/** numbered step */ step:number;/** small ticks per step */ sub?:number;/** numerals are value / div */ div?:number;
 /** first tick angle and sweep, degrees clockwise from 12 o'clock */ from?:number;sweep?:number;label:string;unit?:string;/** colour bands [from,to,colour] */ zones?:[number,number,string][];
 e?:number;fix?:number;/** counter in a window: digits */ count?:number;/** scale packed towards the top end (<1) or the bottom (>1) */ pow?:number;/** rate-of-climb style: zero at 9 o'clock, climb upwards, packed away from zero */ rate?:boolean;/** second hand: another reading on the same scale */ two?:Read;col?:string;nums?:number;/** one of several equal tanks: part of the reading this gauge shows */ share?:number};
export type TypeInst=Gauge
 |{k:'vtape';x:number;y:number;w:number;h:number;v:Read;step:number;span:number;label:string;zones?:[number,number,string][]}
 |{k:'comp';x:number;y:number;r:number;label:string;/** radio compass: thin needle to the beacon north of the field */ radio?:boolean}
 |{k:'mech';x:number;y:number;w:number;h:number}
 |{k:'spo';x:number;y:number;w:number;h:number}
 |{k:'fbar';x:number;y:number;w:number;h:number;label:string}
 |{k:'slab';x:number;y:number;w:number;h:number;text:string;col?:string;lit?:'gear'|'ab'|'brk'|'always'}
 /** separate sub-panel on shock mounts under a group of dials */
 |{k:'sub';x:number;y:number;w:number;h:number}
 |{k:'stripe';x:number;y:number;w:number;h:number;col:string}
 |{k:'pages';x:number;y:number;w:number;h:number;kind:'ded'|'icaws'|'comm'|'stby'|'fuel';col?:string};

export function read(f:Values,v:Read,e=0,fix=0):number{
 const a=f.av,n=Math.min(e,(a?.engines??1)-1),rpm=a?.rpm[n]??60+40*(f.thr??.5),vs=a?.vs??f.speed*Math.sin(f.pitch),ias=a?.ias??f.speed;
 switch(v){
  case 'ias':return ias*3.6;case 'iasKt':return ias*1.94384;case 'tas':return (a?.tas??f.speed)*3.6;case 'mach':return a?.mach??f.speed/340;
  case 'alt':return f.y;case 'altFt':return f.y*3.28084;case 'km':return f.y/1000;case 'ralt':return a?.agl??f.y;case 'raltFt':return (a?.agl??f.y)*3.28084;case 'vs':return vs;case 'fpm':return vs*196.85;
  case 'rpm':return rpm;case 'egt':return a?.egt[n]??500;case 'noz':return a?.noz[n]??40;case 'ff':return (a?.ff??2000)/Math.max(1,a?.engines??1);case 'pph':return (a?.ff??2000)*2.20462/Math.max(1,a?.engines??1);
  case 'oil':return rpm>20?1.4+2.6*clamp((rpm-50)/50,0,1):0;case 'psi':return rpm>20?20+35*clamp((rpm-50)/50,0,1):0;case 'oilT':return rpm>20?40+55*clamp((rpm-50)/50,0,1):15;
  case 'hyd':return rpm>40?210:rpm*5;case 'hydPsi':return rpm>40?3000:rpm*70;
  case 'fuel':return a?.fuel??1000;case 'fuelLb':return (a?.fuel??1000)*2.20462;
  case 'cabin':return f.y<2000?f.y/1000:2+Math.max(0,f.y/1000-2)*.42;
  case 'aoa':return a?.aoa??0;case 'g':return a?.g??1;case 'sweep':return 20+48*clamp(((a?.mach??f.speed/340)-.7)/.3,0,1);case 'fix':return fix;
 }
}
const D=Math.PI/180,UP=-Math.PI/2;
function gauge(i:Gauge,t:Theme):Painter{
 const {x,y,r}=i,a0=UP+(i.from??-135)*D,sw=(i.sweep??270)*D,p=i.pow??1,ang=(v:number)=>{if(i.rate){const q=clamp(v/i.max,-1,1);return Math.PI+Math.sign(q)*Math.pow(Math.abs(q),.62)*165*D;}return a0+sw*Math.pow(clamp((v-i.min)/(i.max-i.min),0,1),p);};
 return{
  bg(c){
   dialFace(c,x,y,r,t);
   for(const [a,b,col] of i.zones??[]){c.strokeStyle=col;c.lineWidth=Math.max(1.8,r*.07);c.beginPath();c.arc(x,y,r*.915,ang(a),ang(b));c.stroke();}
   const sub=i.sub??2,n=Math.round((i.max-i.min)/i.step),small=r>=17;
   for(let k=0;k<=n*sub;k++){const big=k%sub===0;if(!big&&!small)continue;const a=ang(i.min+k*i.step/sub),mid=!big&&sub%2===0&&k%(sub/2)===0,d=r*(big?.79:mid?.84:.885);
    seg(c,x+Math.cos(a)*d,y+Math.sin(a)*d,x+Math.cos(a)*r*.95,y+Math.sin(a)*r*.95,big?t.mark:t.mark+'b8',big?Math.max(1.4,r*.042):Math.max(.8,r*.02));}
   const list=Array.from({length:n+1},(_,k)=>{const v=(i.min+k*i.step)/(i.div??1);return [ang(i.min+k*i.step),String(Math.abs(i.rate?Math.round(v*100)/100:0)||Math.round(v*100)/100)] as [number,string];});
   numerals(c,x,y,r,Math.abs(sw)>=359*D?list.slice(0,-1):list,t,.62,i.nums??.2);
   // lettering goes where this scale leaves room: into the gap at the bottom, or above and below the hub on a full circle
   const full=i.rate||Math.abs(i.sweep??270)>285;
   if(i.rate){legendOn(c,i.label,x+r*.1,y-r*.24,r,t,.14,.6);if(i.unit)legendOn(c,i.unit,x+r*.1,y+r*.26,r,t,.115,.6);}
   else if(full||i.count){legendOn(c,i.label,x,y-r*.27,r,t,.14,.62);if(i.unit)legendOn(c,i.unit,x,y+r*(i.count?.18:.27),r,t,.115,.56);}
   else{legendOn(c,i.label,x,y+r*.34,r,t,.14,.62);if(i.unit)legendOn(c,i.unit,x,y+r*.74,r,t,.12,.66);}
  },
  fg(c,f){
   if(i.count)drums(c,String(Math.max(0,Math.round(read(f,i.v,i.e,i.fix)))).padStart(i.count,'0').slice(-i.count),x,y+r*.42,r*.25);
   if(i.two)needle(c,x,y,ang(read(f,i.two,i.e,i.fix)),r*.86,'#d8c58c',Math.max(1.1,r*.028),.12);
   needle(c,x,y,ang(read(f,i.v,i.e,i.fix)*(i.share??1)),r*.8,i.col??t.needle,Math.max(2,r*.062));hub(c,x,y,r*.11);
  }};
}
/** Vertical moving tape behind a window with a fixed index line: F-16 angle of attack and vertical velocity. */
function vtape(i:Extract<TypeInst,{k:'vtape'}>,t:Theme):Painter{
 const {x,y,w,h}=i;
 return{
  bg(c){rect(c,x-5,y-5,w+10,h+21,'#08090a',4);rect(c,x-4,y-4,w+8,h+19,grad(c,y,h,'#303436','#15181a'),3.5);tag(c,i.label,x+w/2,y+h+8,7.4,t.label);},
  fg(c,f){
   if(w>h*2){ // strip read from left to right under a fixed line
    const v=read(f,i.v),q=w/i.span;c.save();c.beginPath();c.rect(x,y,w,h);c.clip();rect(c,x,y,w,h,'#0b0c0d');
    const b=Math.floor((v-i.span/2)/i.step)*i.step;
    for(let s=b;s<=v+i.span/2+i.step;s+=i.step/5){const xx=x+w/2+(s-v)*q,big=Math.abs(s/i.step-Math.round(s/i.step))<.02;seg(c,xx,y+h*(big?.6:.76),xx,y+h,t.mark,big?1.6:1);if(big)tag(c,String(Math.max(0,Math.round(s))),xx,y+h*.34,Math.min(10,h*.42),t.mark);}
    c.restore();seg(c,x+w/2,y-2,x+w/2,y+h+2,'#f2683c',1.6);return;
   }
   const v=read(f,i.v),pp=h/i.span;c.save();c.beginPath();c.rect(x,y,w,h);c.clip();rect(c,x,y,w,h,'#0b0c0d');
   for(const [a,b,col] of i.zones??[]){const ya=y+h/2-(b-v)*pp,yb=y+h/2-(a-v)*pp;rect(c,x,ya,w*.2,yb-ya,col);}
   const b0=Math.floor((v-i.span/2)/i.step)*i.step;
   for(let s=b0;s<=v+i.span/2+i.step;s+=i.step/5){const yy=y+h/2-(s-v)*pp,big=Math.abs(s/i.step-Math.round(s/i.step))<.02;seg(c,x+w*(big?.5:.72),yy,x+w,yy,t.mark,big?1.6:1);if(big)tag(c,i.step<1?Math.max(0,s).toFixed(1):i.step===500?(s/1000).toFixed(1):String(Math.abs(Math.round(Math.abs(s)>=1000?s/1000:s))),x+w*.34,yy+.5,Math.min(11,w*.42),t.mark);}
   const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,'#000000c8');g.addColorStop(.3,'#00000000');g.addColorStop(.7,'#00000000');g.addColorStop(1,'#000000c8');rect(c,x,y,w,h,g);
   c.restore();seg(c,x-2,y+h/2,x+w+2,y+h/2,'#f2683c',1.6);
  }};
}
/** Gyro or radio compass: fixed card in tens of degrees and a long aircraft-shaped hand. */
function comp(i:Extract<TypeInst,{k:'comp'}>,t:Theme):Painter{
 const {x,y,r}=i;
 return{
  bg(c){dialFace(c,x,y,r,t);for(let d=0;d<360;d+=5){const a=UP+d*D,b=d%30===0,m=d%10===0;seg(c,x+Math.cos(a)*r*(b?.79:m?.84:.89),y+Math.sin(a)*r*(b?.79:m?.84:.89),x+Math.cos(a)*r*.95,y+Math.sin(a)*r*.95,b?t.mark:t.mark+'b8',b?Math.max(1.4,r*.04):.9);}
   numerals(c,x,y,r,Array.from({length:12},(_,k)=>[UP+k*30*D,String(k*3)] as [number,string]),t,.64,.19);legendOn(c,i.label,x,y+r*.34,r,t,.13,.72);},
  fg(c,f){
   const h=heading(f.yaw??0),a=UP+(i.radio?(360-h)%360:h)*D;
   if(i.radio){needle(c,x,y,a,r*.84,'#f2c64a',Math.max(1.6,r*.045),.55);hub(c,x,y,r*.1);return;}
   // aircraft outline riding on the hand
   c.save();c.translate(x,y);c.rotate(a-UP);c.strokeStyle=t.needle;c.fillStyle=t.needle;c.lineWidth=Math.max(1.4,r*.045);c.beginPath();c.moveTo(0,-r*.84);c.lineTo(0,r*.5);c.moveTo(-r*.3,r*.02);c.lineTo(r*.3,r*.02);c.moveTo(-r*.13,r*.4);c.lineTo(r*.13,r*.4);c.stroke();
   c.beginPath();c.moveTo(0,-r*.9);c.lineTo(-r*.07,-r*.68);c.lineTo(r*.07,-r*.68);c.fill();c.restore();hub(c,x,y,r*.08);
  }};
}
/** Undercarriage, flap and air-brake indicator: aircraft outline with lamps. */
function mech(i:Extract<TypeInst,{k:'mech'}>,t:Theme):Painter{
 const {x,y,w,h}=i,ru=t.lang==='ru',cx=x+w/2,cy=y+h*.42,s=Math.min(w*.46,h*.37);
 return{
  bg(c){
   rect(c,x-4,y-4,w+8,h+8,'#060707',5);rect(c,x-3,y-3,w+6,h+6,grad(c,y,h,'#2b2f31','#121415'),4.5);rect(c,x,y,w,h,'#0b0d0e',3);
   c.strokeStyle=t.mark;c.lineWidth=1.3;c.beginPath();
   for(const m of [1,-1]){c.moveTo(cx,cy-s);c.lineTo(cx+m*s*.12,cy-s*.5);c.lineTo(cx+m*s*.95,cy+s*.3);c.lineTo(cx+m*s*.95,cy+s*.44);c.lineTo(cx+m*s*.2,cy+s*.36);c.lineTo(cx+m*s*.4,cy+s*.86);c.lineTo(cx,cy+s*.74);}c.stroke();
   void ru;tag(c,t.words?.gear??{ru:'ШАССИ',zh:'起落架',fr:'TRAIN',sv:'STÄLL',en:'GEAR'}[t.lang],cx,y+h-6,Math.min(8,h*.12),t.label);
  },
  fg(c,f){
   const gear=!!f.gear,lamp=(u:number,v:number,on:boolean,col:string)=>{const q=Math.max(2.6,s*.1);if(on){c.save();c.shadowColor=col;c.shadowBlur=7;disk(c,cx+u*s,cy+v*s,q,col);c.restore();}else disk(c,cx+u*s,cy+v*s,q,'#1b211d');};
   for(const [u,v] of [[0,-.5],[-.42,.16],[.42,.16]] as const)lamp(u,v,gear,'#5fe57a');
   for(const u of [-.68,.68])lamp(u,.36,gear,'#8fd6ff');lamp(0,.3,!!f.av?.brk,'#ffb347');
  }};
}
/** Radar-warning repeater of the SPO family: bearing lamps round an aircraft outline. It stays dark: the game gives it no data. */
function spo(i:Extract<TypeInst,{k:'spo'}>,t:Theme):Painter{
 const {x,y,w,h}=i,cx=x+w/2,cy=y+h*.5,s=Math.min(w,h)*.36;
 return{bg(c){
  rect(c,x-4,y-4,w+8,h+8,'#050606',5);rect(c,x-3,y-3,w+6,h+6,grad(c,y,h,'#2c3032','#101213'),4.5);rect(c,x,y,w,h,'#090b0b',3);
  c.strokeStyle=t.mark+'c0';c.lineWidth=1.2;c.beginPath();for(const m of [1,-1]){c.moveTo(cx,cy-s*.62);c.lineTo(cx+m*s*.1,cy-s*.2);c.lineTo(cx+m*s*.5,cy+s*.26);c.lineTo(cx+m*s*.12,cy+s*.24);c.lineTo(cx+m*s*.24,cy+s*.52);c.lineTo(cx,cy+s*.46);}c.stroke();
  for(const d of [10,30,50,90,130,-10,-30,-50,-90,-130]){const a=UP+d*D;disk(c,cx+Math.cos(a)*s*1.12,cy+Math.sin(a)*s*1.02,3.1,'#000');disk(c,cx+Math.cos(a)*s*1.12,cy+Math.sin(a)*s*1.02,2.2,'#4a3c16');}
  const L=t.lang==='ru'?['П','З','Х','Н','F','С']:['P','3','X','H','F','S'];L.forEach((q,k)=>{const qx=x+w*(k+.5)/6;rect(c,qx-4,y+h-12,8,8,'#1d2420',1.5);tag(c,q,qx,y+h-7.6,6,'#7d8a7c');});
  for(let k=0;k<15;k++){const a=UP+(-70+k*10)*D;disk(c,cx+Math.cos(a)*s*.84,cy+Math.sin(a)*s*.78,1.1,'#3a2a12');}
 },fg(){}};
}
/** Strip-type fuel gauge: two moving columns with a counter, as on the Flanker family. */
function fbar(i:Extract<TypeInst,{k:'fbar'}>,t:Theme):Painter{
 const {x,y,w,h}=i;
 return{
  bg(c){rect(c,x-4,y-4,w+8,h+8,'#050606',4);rect(c,x-3,y-3,w+6,h+6,grad(c,y,h,'#2e3234','#121415'),3.5);rect(c,x,y,w,h,'#0b0c0d',2);tag(c,i.label,x+w/2,y+8,Math.min(8.5,w*.18),t.label);},
  fg(c,f){
   const cap=f.av?.fuelCap??9400,q=f.av?.fuel??4700,y0=y+17,hh=h-38,n=5;
   for(let k=0;k<=n*2;k++){const yy=y0+hh*(1-k/(n*2));seg(c,x+w*.42,yy,x+w*(k%2?.5:.58),yy,t.mark,k%2?.9:1.5);if(k%2===0)tag(c,cap>=5000?String(Math.round(cap*k/(n*2)/1000)):(cap*k/(n*2)/1000).toFixed(1),x+w*.75,yy,Math.min(8.5,w*.2),t.mark);}
   for(const [u,v,col] of [[.12,clamp(q/cap,0,1),'#f4f1e2'],[.27,clamp(q/cap*1.8,0,1),'#ffb25a']] as const){rect(c,x+w*u,y0,w*.11,hh,'#1a1d1e');rect(c,x+w*u,y0+hh*(1-v),w*.11,hh*v,col);}
   drums(c,String(Math.round(q/10)*10).padStart(4,'0'),x+w/2,y+h-10,11);
  }};
}
/** Engraved legend plate or lamp with a lettered cap. */
function slab(i:Extract<TypeInst,{k:'slab'}>,t:Theme):Painter{
 const {x,y,w,h}=i,col=i.col??'#ffb347';
 const draw=(c:Pen,on:boolean)=>{rect(c,x,y,w,h,'#050606',2);if(on){c.save();c.shadowColor=col;c.shadowBlur=8;rect(c,x+1,y+1,w-2,h-2,col,1.5);c.restore();}else rect(c,x+1,y+1,w-2,h-2,grad(c,y,h,'#26292a','#141617'),1.5);
  const L=i.text.split('\n'),p0=Math.min(8.6,(h-3)/L.length*.74);c.font='600 '+p0+'px '+SANS;const px=p0*Math.min(1,(w-5)/Math.max(...L.map(s=>c.measureText(s).width)));L.forEach((s,k)=>tag(c,s,x+w/2,y+h*(k+.5)/L.length+.4,px,on?'#141008':'#a9a593'));if(!on)rect(c,x+2,y+1.6,w-4,1.4,col+'70');};
 return{bg(c){draw(c,i.lit==='always');},fg(c,f){if(i.lit==='gear'&&f.gear||i.lit==='ab'&&f.av?.ab||i.lit==='brk'&&f.av?.brk)draw(c,true);}};
}
/** Small lettered displays with their own formats. */
function pages(i:Extract<TypeInst,{k:'pages'}>,t:Theme):Painter{
 const {x,y,w,h}=i,ink=i.col??t.ink;
 return{
  bg(c){rect(c,x-6,y-6,w+12,h+12,'#050606',5);rect(c,x-5,y-5,w+10,h+10,grad(c,y,h,'#33383a','#131617'),4.5);rect(c,x-1,y-1,w+2,h+2,'#000',2);},
  fg(c,f){
   const a=f.av,hdg=heading(f.yaw??0),p3=(v:number)=>String(Math.round(v)%360).padStart(3,'0'),kt=Math.round(read(f,'iasKt')),ft=Math.round(f.y*3.28084);
   const now=new Date(),hms=[now.getHours(),now.getMinutes(),now.getSeconds()].map(v=>String(v).padStart(2,'0')).join(':');
   rect(c,x,y,w,h,'#020504');const row=(k:number,n:number,l:string,r='',cl=ink)=>{const yy=y+h*(k+.5)/n,px=Math.min(h/n*.78,w/17);c.font='600 '+px+'px "DejaVu Sans Mono", ui-monospace, Consolas, "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", monospace';c.textBaseline='middle';c.fillStyle=cl;c.textAlign='left';c.fillText(l,x+4,yy+.5);c.textAlign='right';c.fillText(r,x+w-4,yy);};
   if(i.kind==='ded'){row(0,5,' UHF  305.00','STPT  1');row(1,5,'');row(2,5,' VHF  127.00',hms);row(3,5,' HDG  '+p3(hdg),'M '+(a?.mach??0).toFixed(2));row(4,5,' M1 3 C','T 75X');}
   else if(i.kind==='icaws'){const g=!!f.gear,lines:[string,string,string?][]=[['FUEL',String(Math.round(read(f,'fuelLb')/100)*100)],...((a?.engines??2)>1?[['L ENG',Math.round(read(f,'rpm',0))+'%'],['R ENG',Math.round(read(f,'rpm',1))+'%']]:[['RPM',Math.round(read(f,'rpm'))+'%'],['EGT',Math.round(read(f,'egt'))+'°C']]) as [string,string][],[g?'GEAR DOWN':'GEAR UP','',g?'#7dff9a':undefined],[a?.brk?'SPD BRK':a?.ab?'A/B':'','','#ffc14a']];lines.forEach(([l,r,q],k)=>row(k,5,l,r,q??ink));}
   else if(i.kind==='comm'){
    const w0={en:['COM 1','COM 2','NAV','IFF','TIME'],ru:['РАДИО 1','РАДИО 2','РСБН','СРО','ВРЕМЯ'],zh:['电台 1','电台 2','塔康','识别','时间'],fr:['RADIO 1','RADIO 2','TACAN','IFF','HEURE'],sv:['RADIO 1','RADIO 2','NAV','IK','TID']}[t.lang];
    const L:[string,string][]=[[w0[0]!,'305.000'],[w0[1]!,'127.000'],[w0[2]!,t.lang==='ru'?'К 21':'75X'],[w0[3]!,'3/C'],[w0[4]!,hms]];const use=h<40?[L[0]!,L[2]!,L[4]!]:L;use.forEach(([l,r],k)=>row(k,use.length,l,r));}
   else if(i.kind==='fuel'){const m=t.units==='met',w0={en:['FUEL','FF','G'],ru:['ТОПЛИВО','РАСХОД','n'],zh:['燃油','油耗','过载'],fr:['CARBU','DÉBIT','G'],sv:['BRÄNSLE','FLÖDE','G']}[t.lang],kg=t.lang==='ru'?' КГ':' kg';
    row(0,3,w0[0]!,Math.round(read(f,m?'fuel':'fuelLb')/10)*10+(m?kg:' LB'));row(1,3,w0[1]!,Math.round(read(f,m?'ff':'pph')/10)*10+(m?kg+(t.lang==='ru'?'/Ч':'/h'):' PPH'));row(2,3,w0[2]!,(a?.g??1).toFixed(1));}
   else{
    // standby flight group: horizon with speed and height windows
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(x+w/2,y+h/2);c.rotate(-f.roll);const off=clamp(f.pitch*h*1.3,-h,h);rect(c,-w,-w*2+off,2*w,2*w,t.sky[0]);rect(c,-w,off,2*w,2*w,t.ground[0]);seg(c,-w,off,w,off,'#fff',1.6);
    for(const d of [-20,-10,10,20]){const yy=off-d*D*h*1.3;seg(c,-w*.08,yy,w*.08,yy,'#fff',1);}c.restore();
    const cx=x+w/2,cy=y+h/2;seg(c,cx-w*.13,cy,cx-w*.04,cy,'#ffd24a',2.4);seg(c,cx+w*.04,cy,cx+w*.13,cy,'#ffd24a',2.4);rect(c,cx-1.5,cy-1.5,3,3,'#ffd24a');
    const bw=Math.min(40,w*.27),bh=Math.min(15,h*.3);for(const [bx,v] of [[x+2,t.units==='met'?Math.round(read(f,'ias')):kt],[x+w-bw-2,t.units==='met'?Math.round(f.y):ft]] as const){rect(c,bx,cy-bh/2,bw,bh,'#000000c8',2);tag(c,String(v),bx+bw/2,cy+.6,bh*.8,'#fff');}
   }
  }};
}
export function typePainter(i:TypeInst,t:Theme):Painter{
 switch(i.k){
  case 'gau':return gauge(i,t);case 'vtape':return vtape(i,t);case 'comp':return comp(i,t);case 'mech':return mech(i,t);case 'spo':return spo(i,t);case 'fbar':return fbar(i,t);
  case 'slab':return slab(i,t);case 'pages':return pages(i,t);
  case 'sub':return{bg(c){
    rect(c,i.x-2,i.y-1,i.w+6,i.h+6,'#00000066',9);rect(c,i.x-1,i.y-1,i.w+2,i.h+2,'#9aa1a055',8);rect(c,i.x,i.y,i.w,i.h,grad(c,i.y,i.h,'#1d2122','#0e1011'),7);
    for(const [u,v] of [[0,0],[1,0],[0,1],[1,1],[.5,0],[.5,1]] as const){const sx=i.x+7+u*(i.w-14),sy=i.y+7+v*(i.h-14);disk(c,sx,sy,4.2,'#3a4042');disk(c,sx,sy,2.6,'#8b9294');seg(c,sx-2,sy-1,sx+2,sy+1,'#23282a',1);}
   },fg(){}};
  case 'stripe':return{bg(c){rect(c,i.x,i.y,i.w,i.h,i.col);for(let k=0;k<26;k++)rect(c,i.x+(k*7)%i.w,i.y+(k*53)%i.h,1.5,2+k%4,'#00000024');},fg(){}};
 }
}
export function typeBox(i:TypeInst):[number,number,number,number]{
 switch(i.k){
  case 'gau':case 'comp':{const r=i.r*1.1+3;return [i.x-r,i.y-r,i.x+r,i.y+r];}
  case 'vtape':return [i.x-5,i.y-5,i.x+i.w+5,i.y+i.h+16];
  case 'pages':return [i.x-6,i.y-6,i.x+i.w+6,i.y+i.h+6];
  case 'slab':case 'stripe':case 'sub':return [i.x,i.y,i.x+i.w,i.y+i.h];
  default:return [i.x-4,i.y-4,i.x+i.w+4,i.y+i.h+4];
 }
}
export const isType=(i:Inst):i is TypeInst=>['gau','vtape','comp','mech','spo','fbar','slab','stripe','sub','pages'].includes(i.k);
