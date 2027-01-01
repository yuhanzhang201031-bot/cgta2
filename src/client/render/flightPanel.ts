/** The only live instrument surface belongs to the local cockpit. No network,
 * target, contact, range or weapon state is used. Styles are fictional UI art.
 */
import * as T from 'three';
import type {GallerySeat} from './galleryCabin';
import type {SoloCourseFace} from './soloCourseCard';
import type {Avionics} from './avionics';

// The real-type cockpit is loaded on demand (cockpitModules.ts), started in the background as soon as a
// panel exists. Until it is there the plain panel shows, then the next frame switches to the cockpit.
type CockpitModules=typeof import('./cockpitModules');
let cockpitMods:CockpitModules|undefined,cockpitLoad:Promise<CockpitModules>|undefined;
/** Start (or join) loading the real-type cockpit; resolves when galleryCabin is ready to build. */
export function loadCockpit():Promise<CockpitModules>{
  return cockpitLoad??=import('./cockpitModules').then(m=>cockpitMods=m,e=>{cockpitLoad=undefined;throw e;});
}

type Pen = CanvasRenderingContext2D;
type Flight = Readonly<{ speed: number; y: number; yaw: number; pitch: number; roll: number; thr: number; gear: boolean; hook?: boolean; caught?: boolean;
  vx?: number; vy?: number; vz?: number; q?: T.Quaternion; mach?: number; ab?: boolean; brk?: boolean; onGround?: boolean; sink?: number; aoa?: number;
  /** fuel on board as a share of full tanks, when the practice simulates fuel (otherwise the gauges keep their reference load) */ fuelFrac?: number }>;
type Style = Readonly<{ ink: string; analog?:boolean; deck?:boolean; trainer?:boolean; kestrelCabin?:boolean; heronCabin?:boolean; mantaCabin?:boolean; scan: 'fan' | 'orbit' | 'pair' | 'raster' | 'tide'; name: string }>;
const aqua: Style = { ink:'#69eedf', scan:'fan', name:'ARC' };
const ice: Style = { ink:'#7fd9ff', scan:'raster', name:'ICE' };
const jade: Style = { ink:'#8cf69a', scan:'pair', name:'DUO' };
const amber: Style = { ink:'#ffcb74', scan:'orbit', name:'SOL' };
const pearl: Style = { ink:'#c3b7ff', scan:'tide', name:'WAVE' };
const tomcat: Style = {ink:'#ffd192',scan:'tide',name:'FLIGHT',analog:true};
const carrier:Style={ink:'#a4e6ff',scan:'tide',name:'DECK',deck:true};
const styles: Record<string, Style> = {
  t4:{...aqua,name:'T-4 SIM',trainer:true},
  manta:{...aqua,name:'MANTA R-2',mantaCabin:true},
  heron:{...jade,name:'HERON CABIN',heronCabin:true},
  meteorf8:{...tomcat,ink:'#f4da9c',name:'F.8'},
  mirage3c:{...tomcat,ink:'#b8e3ce',name:'III C'},
  f22:aqua, f35a:ice, f15ex:jade, f16c:amber, fa18e:carrier, f14d:tomcat, j35:carrier, ternjet:carrier, kestrel:{...amber,kestrelCabin:true},
  typhoon:pearl, rafale:ice, gripen:aqua, m2000:amber, su57:ice, su35:amber,
  mig31:jade, j20:jade, j16:aqua, j10c:ice, su34:pearl, f4e:amber,
};
export function panelStyle(vid: string, _skin?: string): Style {
  return styles[vid] ?? aqua;
}

// North = up on the game map (-Z). World yaw zero faces the bottom (+Z).
export const mapHeading = (yaw: number) => ((180 - yaw * 180 / Math.PI) % 360 + 360) % 360;
const degrees = (n: number) => String(Math.round(n + 360) % 360).padStart(3,'0');
const tau = Math.PI*2;
const W = 864, H = 288;

function line(c: Pen, ax: number, ay: number, bx: number, by: number) {
  c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
}
function text(c: Pen, value: string, x: number, y: number, px: number, color: string, align: CanvasTextAlign = 'center') {
  c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle';
  c.font = 'bold ' + px + 'px ui-monospace, Consolas, "DejaVu Sans Mono", monospace';
  c.fillText(value, x, y);
}
function band(c: Pen, a: string, b: string, y: number, h: number) {
  const g = c.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0, a); g.addColorStop(1, b); return g;
}
function beveled(c: Pen, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x+r,y); c.lineTo(x+w-r,y); c.lineTo(x+w,y+r);
  c.lineTo(x+w,y+h-r); c.lineTo(x+w-r,y+h); c.lineTo(x+r,y+h); c.lineTo(x,y+h-r);
  c.lineTo(x,y+r); c.closePath();
}
function dial(c: Pen, x: number, y: number, r: number) {
  c.beginPath(); c.arc(x,y,r,0,tau);
}

/** Decorative animation. The small map draws this underneath its original
 * symbols; the instrument version never even receives the map or any contacts. */
export function paintSweep(c: Pen, shape: Style, time: number, map = false) {
  const {ink, scan} = shape, orbit = scan === 'orbit', rectangular = scan === 'raster';
  c.save();
  if (map) c.globalAlpha = .38;
  if (rectangular) { c.beginPath(); c.rect(-88,-70,176,140); }
  else if (orbit) dial(c,0,0,78);
  else {
    if (!map) c.translate(0,55);
    c.beginPath(); c.moveTo(0,0);
    c.arc(0,0,map?95:119,-2.36,-.78); c.closePath();
  }
  c.fillStyle = ink+'0e'; c.fill();
  c.strokeStyle = ink+'c0'; c.lineWidth = 2; c.stroke(); c.clip();
  c.strokeStyle = ink+'58'; c.lineWidth = 1.6;
  if (rectangular) {
    for (let i=-3; i<=3; ++i) {
      line(c, i*22, -70, i*22, 70);
      line(c, -88, i*18, 88, i*18);
    }
    const x = Math.sin(time*1.8)*86;
    const tail = x - Math.cos(time*1.8)*52 - .01;
    const g = c.createLinearGradient(tail,0,x,0);
    g.addColorStop(0,ink+'00'); g.addColorStop(1,ink+'88');
    c.fillStyle = g; c.fillRect(tail,-70,x-tail,140);
    c.strokeStyle = ink; c.lineWidth = 3; line(c,x,-70,x,70);
  } else {
    const R = orbit ? 78 : map ? 95 : 119;
    for (let n=1;n<4;n++) { dial(c,0,0,R*n/4); c.stroke(); }
    for (let i=0;i<12;i++) line(c,0,0,R*Math.cos(i*tau/12),R*Math.sin(i*tau/12));
    if (scan === 'tide') {
      const v = (time*.62)%1;
      for (let i=0;i<3;i++) {
        const k = (v+i/3)%1;
        c.lineWidth = 5-2*k; c.strokeStyle = ink;
        c.globalAlpha = (map ? .45 : 1)*(1-k*.85);
        dial(c,0,0,R*k); c.stroke();
      }
    } else {
      const a = orbit ? time*1.9 : Math.sin(time*1.75)*.76 - Math.PI/2;
      const direction = orbit ? 1 : Math.cos(time*1.75);
      const beam = (a: number, dir: number) => {
        for (let j=6; j>0; j--) {
          c.beginPath(); c.moveTo(0,0); c.arc(0,0,R,a-j*.063*dir,a,dir<0); c.closePath();
          c.fillStyle = ink+'19'; c.fill();
        }
        c.strokeStyle = ink; c.lineWidth = 3; line(c,0,0,R*Math.cos(a),R*Math.sin(a));
      };
      beam(a,direction);
      if (scan==='pair') beam(-Math.PI-a,-direction);
    }
  }
  c.restore();
}

// Etched alloy, recessed glass, screw heads and soft keys are rendered once
// per theme, not regenerated every frame.
function trainerBezel(c: Pen) {
  // A fictional trainer-only fascia: mottled enamel over alloy, two inset
  // bezels, lower tally lights and a single raised attitude display.
  c.fillStyle = band(c,'#536666','#202d30',0,H); c.fillRect(0,0,W,H);
  for(let i=0;i<720;i++){
    c.fillStyle=i%3?'#f1eac014':'#08120d3f';
    c.fillRect(i*53%W,(i*73+i*i%61)%H,i%5+1,1);
  }
  beveled(c,5,6,W-10,H-15,13);c.lineWidth=4;c.strokeStyle='#102022';c.stroke();
  for(const x of [14,850])for(const y of [18,116,223,267]){
    dial(c,x,y,7);c.fillStyle=band(c,'#909a90','#303c3b',y-7,14);c.fill();
    c.strokeStyle='#171d19';c.lineWidth=2.5;line(c,x-3,y+3,x+3,y-3);
  }
  for(const x of [134,730]){
    dial(c,x,117,98);c.fillStyle=band(c,'#76847d','#253232',15,200);c.fill();
    c.strokeStyle='#111d1d';c.lineWidth=3;c.stroke();
    dial(c,x,117,89);c.fillStyle=band(c,'#152020','#060c0d',28,178);c.fill();
    c.strokeStyle='#52665e';c.lineWidth=1.5;c.stroke();
    c.beginPath();c.arc(x,117,93,-2.91,-.39);c.lineWidth=2;
    c.strokeStyle='#aab5a59a';c.stroke();
    for(let i=0;i<=20;i++){
      const a=(.75+1.5*i/20)*Math.PI, k=i%5===0;
      c.strokeStyle=k?'#e1dec2':'#8d9d8f';c.lineWidth=k?3:1.8;
      const dx=Math.cos(a),dy=Math.sin(a),r=k?67:73;
      line(c,x+dx*r,117+dy*r,x+dx*80,117+dy*80);
    }
  }
  beveled(c,264,14,336,217,16);
  c.fillStyle=band(c,'#a0aa9e','#324342',14,217);c.fill();
  c.lineWidth=5;c.strokeStyle='#152021';c.stroke();
  beveled(c,271,23,322,201,12);
  c.fillStyle=band(c,'#192a2b','#081417',23,201);c.fill();
  c.lineWidth=2;c.strokeStyle='#738578';c.stroke();
  for(const x of [278,586])for(const y of [31,215]){
    dial(c,x,y,4);c.fillStyle='#b1b5a1';c.fill();
    c.lineWidth=1;c.strokeStyle='#2f3831';line(c,x-3,y+2,x+3,y-2);
  }
  const rail=(x:number,w:number)=>{
    beveled(c,x,238,w,36,5);c.fillStyle='#111d20';c.fill();
    c.lineWidth=1.5;c.strokeStyle='#7a8b79';c.stroke();
  };
  rail(44,180);rail(273,318);rail(640,180);
  text(c,'KM/H',134,174,19,'#d8d6b8');
  text(c,'ALT · M',730,174,19,'#d8d6b8');
  text(c,'T-4  /  SIM',134,256,15,'#d8d6b8');
  text(c,'GEAR',685,256,14,'#d3d7c3');
}

// Art for the fictional Kestrel practice jet. Cloth, satin metal and the glass
// cutouts are baked once; only the local training readouts repaint at 20 Hz.
function kestrelBack(c:Pen,transport=false) {
  const face=(x:number,y:number,w:number,h:number,r:number,hi:string,lo:string)=>{
    beveled(c,x,y,w,h,r);c.fillStyle=band(c,hi,lo,y,h);c.fill();
  };
  c.fillStyle=band(c,transport?'#3c5660':'#384643',transport?'#17282e':'#172121',0,H);c.fillRect(0,0,W,H);
  for(let y=1;y<H;y+=3)for(let x=(y%2)*3;x<W;x+=7){
    c.fillStyle=((x*13+y*7)%9<4)?'#e0ede910':'#070d0b29';c.fillRect(x,y,3,1);
  }
  for(const [x,w] of [[12,214],[239,386],[638,214]]){
    face(x,13,w,257,12,'#0c1112','#52635e');
    face(x+2,15,w-4,249,10,'#a1aaa3','#29332f');
    face(x+5,18,w-10,240,9,'#47534e','#26332e');
    face(x+10,24,w-20,219,7,'#151e1c','#5d6a62');
    face(x+13,27,w-26,212,5,'#293d3b','#13201e');
    for(const sx of [x+14,x+w-14]){
      dial(c,sx,251,5);c.fillStyle='#a4aaa0';c.fill();
      c.strokeStyle='#2c3832';c.lineWidth=2;line(c,sx-2,253,sx+2,249);
    }
  }
  for(const [x,label] of [[119,'PACE'],[745,'HEIGHT']] as const){
    for(const [r,hi,lo] of [[77,'#101614','#788078'],[73,'#a6aea1','#293530'],[69,'#18241e','#55655b'],[65,'#1c2b29','#0c1716']] as const){
      dial(c,x,139,r);c.fillStyle=band(c,hi,lo,139-r,2*r);c.fill();
    }
    for(let i=0;i<=24;i++){
      const a=(.75+i/24*1.5)*Math.PI,d=i%3?58:53;
      c.strokeStyle=i>=21?'#d49378':'#b8c2af';c.lineWidth=i%3?1:2;
      line(c,x+Math.cos(a)*d,139+Math.sin(a)*d,x+Math.cos(a)*62,139+Math.sin(a)*62);
    }
    text(c,label,x,44,21,'#dfdcca');text(c,x<400?'KM/H':'M',x,190,13,'#a2b2a5');
  }
  text(c,transport?'HERON  /  T·4':'KESTREL  /  T·1',277,44,18,'#e4dcc9','left');
  for(const [x,t] of [[119,'01    /    MOTION'],[432,'02    /    FLIGHT STUDIO'],[745,'03    /    HEIGHT']] as const)text(c,t,x,252,12,'#d9daca');
  // Static highlights are off the readouts; they stay anchored when the jet rolls.
  c.strokeStyle='#c1edda46';c.lineWidth=1;line(c,255,61,607,61);line(c,26,31,212,31);
}
function paintKestrel(c:Pen,f:Flight){
  const clamp01=(n:number)=>Math.max(0,Math.min(1,n));
  text(c,'HDG '+degrees(mapHeading(f.yaw))+'°',586,44,19,'#daeddb','right');
  for(const [x,d,v] of [[119,clamp01(Math.asinh(Math.max(0,f.speed)/120)/2.7),Math.round(f.speed*3.6)],[745,clamp01(Math.asinh(Math.max(0,f.y)/1200)/3),Math.round(f.y)]]){
    const a=(.75+1.5*d)*Math.PI,dx=Math.cos(a),dy=Math.sin(a);
    c.strokeStyle='#ffbc70';c.lineWidth=4;line(c,x-dx*9,139-dy*9,x+dx*48,139+dy*48);
    dial(c,x,139,5);c.fillStyle='#e4dfb8';c.fill();
    c.fillStyle='#0b1513';c.fillRect(x-51,154,102,28);text(c,String(v),x,168,26,'#e3f4d9');
  }
  c.save();beveled(c,267,70,330,103,5);c.clip();c.fillStyle='#132523';c.fillRect(267,70,330,103);
  c.translate(432,121);c.rotate(-f.roll);const offset=Math.sin(f.pitch)*35;
  c.fillStyle=band(c,'#244b56','#68888a',offset-100,100);c.fillRect(-220,offset-215,440,215);
  c.fillStyle=band(c,'#766150','#362e29',offset,100);c.fillRect(-220,offset,440,215);
  c.lineWidth=2;c.strokeStyle='#eee5c9';line(c,-208,offset,208,offset);
  for(const y of [-42,-21,21,42])line(c,-11,offset+y,11,offset+y);
  c.restore();c.strokeStyle='#ffd39c';c.lineWidth=4;
  line(c,377,121,408,121);line(c,408,121,415,126);line(c,449,126,456,121);line(c,456,121,487,121);
  const thr=clamp01(f.thr);
  for(let i=0;i<10;i++){c.fillStyle=i<Math.round(thr*10)?'#ffbb75':'#354a42';c.fillRect(283+i*12,208,8,7);}
  text(c,'PWR '+Math.round(thr*100)+'%',282,193,17,'#ebedda','left');
  text(c,f.gear?'GEAR  DOWN':'GEAR  UP',578,199,20,f.gear?'#cce6b9':'#a8b4af','right');
}


// An original civilian survey cockpit. The right cassette shows existing
// local game power and landing-gear state, not a scope or a sensor.
// Relief, screws and engraved registration lines are cached; no new meshes.
function mantaBack(c:Pen){
  const plate=(x:number,y:number,w:number,h:number,r:number,top:string,bottom:string)=>{
    beveled(c,x,y,w,h,r);c.fillStyle=band(c,top,bottom,y,h);c.fill();
  };
  c.fillStyle=band(c,'#53636a','#253238',0,H);c.fillRect(0,0,W,H);
  for(let y=2;y<H;y+=4){
    const offset=(17*y)%31;c.fillStyle=y%3?'#c4d8d10c':'#101b2028';
    for(let x=offset;x<W;x+=67)c.fillRect(x,y,11+(x+y)%41,1);
  }
  plate(12,12,840,262,13,'#afbab6','#172328');
  plate(15,15,834,256,11,'#465359','#29383d');
  for(const [x,w] of [[33,223],[267,329],[607,224]]){
    plate(x,47,w,197,9,'#152228','#93a09e');
    plate(x+2,49,w-4,191,7,'#101a1c','#1a2729');
  }
  for(const x of [24,840])for(const y of [26,258]){
    dial(c,x,y,5);c.fillStyle='#a1aca7';c.fill();c.lineWidth=2;
    c.strokeStyle='#344345';line(c,x-2,y+2,x+2,y-2);
  }
  // Separate anti-glare cassettes sit slightly below the stamped face.
  // Two seams, captive fasteners and a pressed top lip give them depth.
  for(const [x,w] of [[33,223],[267,329],[607,224]]){
    c.lineWidth=1;c.strokeStyle='#bdc7b77d';
    line(c,x+9,45,x+w-9,45);c.strokeStyle='#091115';line(c,x+7,245,x+w-8,245);
  }
  for(const x of [261,601]){
    c.strokeStyle='#15252a';c.lineWidth=2;line(c,x,43,x,245);
    for(const y of [59,232]){
      dial(c,x,y,3.2);c.fillStyle='#87948d';c.fill();
      c.lineWidth=1;c.strokeStyle='#344446';line(c,x-1.6,y+1.6,x+1.6,y-1.6);
    }
  }
  for(let i=0;i<9;i++){
    const x=292+i*12;c.fillStyle='#19282d';c.fillRect(x,26,8,3);
    c.fillStyle='#71807e';c.fillRect(x,29,8,1);
  }
  text(c,'MANTA   /   R-2',42,31,21,'#f3dfb5','left');
  text(c,'SURVEY   INSTRUMENTS',822,31,17,'#c3d0cc','right');
  text(c,'SPEED',49,75,17,'#c5cebf','left');text(c,'KM/H',238,75,15,'#d7cba9','right');
  text(c,'HEIGHT',49,161,17,'#c5cebf','left');text(c,'M',238,161,15,'#d7cba9','right');
  c.strokeStyle='#667472';c.lineWidth=1;line(c,48,143,239,143);
  text(c,'PWR',624,75,19,'#c5cebf','left');
  text(c,'GEAR',624,174,19,'#c5cebf','left');
  c.strokeStyle='#667472';line(c,624,143,815,143);
  text(c,'01  /  READOUT',47,256,13,'#b7c6c3','left');text(c,'02  /  ATTITUDE',432,256,13,'#b7c6c3');
  text(c,'03  /  STATUS',816,256,13,'#b7c6c3','right');
}
function paintManta(c:Pen,f:Flight){
  const read=(n:number,x:number,y:number)=>text(c,String(Math.max(0,Math.round(n))),x,y,46,'#ffdf9f','right');
  read(f.speed*3.6,239,113);read(f.y,239,204);
  c.save();beveled(c,275,55,312,136,5);c.clip();c.translate(431,122);c.rotate(-f.roll);
  const dy=Math.sin(f.pitch)*38;
  c.fillStyle=band(c,'#244d62','#5c8390',dy-90,90);c.fillRect(-230,dy-240,460,240);
  c.fillStyle=band(c,'#806750','#483e39',dy,90);c.fillRect(-230,dy,460,240);
  c.strokeStyle='#edf0dd';c.lineWidth=3;line(c,-222,dy,222,dy);
  for(const k of [-2,-1,1,2]){c.lineWidth=2;line(c,-(k%2?13:21),dy+k*23,k%2?13:21,dy+k*23);}
  c.restore();c.strokeStyle='#2a2623';c.lineWidth=7;line(c,380,122,411,122);line(c,451,122,482,122);
  c.strokeStyle='#ffe0a3';c.lineWidth=3;line(c,380,122,411,122);line(c,451,122,482,122);
  dial(c,431,122,5);c.stroke();
  text(c,'HDG',282,217,18,'#c5cebf','left');
  text(c,degrees(mapHeading(f.yaw))+'°',579,216,31,'#e1eae0','right');
  const thr=Math.max(0,Math.min(1,f.thr));
  text(c,Math.round(thr*100)+'%',813,77,30,'#ffdf9f','right');
  for(let i=0;i<12;i++){c.fillStyle=(i+.5)/12<=thr?'#87c6b5':'#354747';c.fillRect(625+i*16,111,12,11);}
  text(c,f.gear?'DOWN':'UP',814,207,36,'#dcebdd','right');
}

function bezel(s: Style) {
  const b = document.createElement('canvas'); b.width=W; b.height=H;
  const c = b.getContext('2d')!;
  if(s.mantaCabin){mantaBack(c);return b;}
  if(s.kestrelCabin||s.heronCabin){kestrelBack(c,!!s.heronCabin);return b;}
  if(s.trainer){trainerBezel(c);return b;}
  c.fillStyle = band(c,'#11171b','#333a41',0,H); c.fillRect(0,0,W,H);
  for (let i=0;i<3500;i++) {
    c.fillStyle = i%3 ? '#dbe7ee09' : '#00000021';
    c.fillRect(i*137%W, (i*7+(i*i%31))%H, 1+i%8, 1);
  }
  for (const [x,w] of [[8,240],[256,352],[616,240]]) {
    beveled(c,x,7,w,270,15);
    c.lineWidth=4; c.strokeStyle='#080b0d'; c.stroke(); c.fillStyle=band(c,'#555f68','#181d21',7,260); c.fill();
    beveled(c,x+3,12,w-6,260,12); c.fillStyle=band(c,'#283036','#0e1114',12,260); c.fill();
    for(const sx of [x+14,x+w-14]) {
      for(const sy of [22,258]) {
        dial(c,sx,sy,7); c.fillStyle=band(c,'#909ca0','#363f45',sy-7,14); c.fill();
        c.strokeStyle='#161a1b'; c.lineWidth=3; line(c,sx-4,sy-3,sx+4,sy+3);
      }
      for (let n=0;n<5;n++) {
        const y=41+n*42;
        c.fillStyle='#080b0d';c.fillRect(sx-9,y,18,32);
        c.fillStyle=band(c,'#57636b','#20272b',y,25);c.fillRect(sx-7,y+2,14,25);
        c.fillStyle='#b6c3c9';c.fillRect(sx-4,y+12,8,2);
      }
    }
    beveled(c,x+26,19,w-52,224,7);
    c.strokeStyle='#050609';c.lineWidth=6;c.stroke();
    c.fillStyle=band(c,'#112229','#021013',20,215);c.fill();
    c.strokeStyle=s.ink+'80';c.lineWidth=1.5;c.stroke();
    for (let y=26;y<239;y+=4) { c.fillStyle='#d9ffff07';c.fillRect(x+29,y,w-58,1); }
    for(let i=0;i<6;i++) {
      const xx=x+w/2-81+i*28;
      c.fillStyle='#0a0c0d';c.fillRect(xx,249,23,17);
      c.fillStyle=band(c,'#45535b','#23292d',250,11); c.fillRect(xx+1,250,21,12);
      c.fillStyle=i===3?s.ink:'#8b969c'; c.fillRect(xx+7,255,9,2);
    }
  }
  text(c,'KM/H',50,43,20,s.ink,'left');
  c.strokeStyle=s.ink+'66'; c.lineWidth=2; line(c,50,106,202,106);
  text(c,'ALT · M',50,125,20,s.ink,'left');
  text(c,s.name,660,43,20,s.ink,'left');
  text(c,'SIM',813,43,17,'#91aaa8','right');
  return b;
}

function attitude(c: Pen, f: Flight, ink: string) {
  c.save(); c.translate(432,121);
  c.beginPath();c.rect(-146,-62,292,132);c.clip();
  c.rotate(-f.roll);
  const y = Math.sin(f.pitch)*72;
  c.fillStyle=band(c,'#134066','#448caa',y-130,130);c.fillRect(-210,y-250,420,250);
  c.fillStyle=band(c,'#966140','#442e24',y,122);c.fillRect(-210,y,420,250);
  c.strokeStyle='#e0ffff';c.lineWidth=3;line(c,-210,y,210,y);
  c.lineWidth=2;
  for(const i of [-4,-3,-2,-1,1,2,3,4]) {
    const d=i%2===0?44:22;
    line(c,-d,y+i*19,d,y+i*19);
  }
  c.restore();
  c.lineWidth=5;c.strokeStyle='#ffd36c';
  line(c,374,121,407,121);line(c,407,121,407,130);line(c,457,121,490,121);line(c,457,121,457,130);
  c.fillStyle='#ffd36c'; c.fillRect(428,117,8,8);
  const hdg=mapHeading(f.yaw);
  for(let i=-5;i<=5;i++){
    const h=Math.round(hdg/5)*5+i*5;
    const x=432+(h-hdg)*4.9;
    if(Math.abs(x-432)<49) continue;
    c.strokeStyle=ink;c.lineWidth=2;line(c,x,46,x,54);
    if(h%15===0)text(c,degrees(h),x,35,16,ink);
  }
  text(c,degrees(hdg)+'°',432,40,33,'#effff9');
}

// Fictional backup instruments. These are game readouts, not replicas of aircraft systems.
function standbyDial(c:Pen,x:number,y:number,r:number,name:string,value:number,ink:string) {
  const pct=Math.max(0,Math.min(1,value));
  dial(c,x,y,r+2);c.lineWidth=3;c.strokeStyle='#6d7475';c.stroke();
  c.fillStyle=band(c,'#252c30','#0a0d13',y-r,r*2);c.fill();
  for(let i=0;i<=12;i++){
    const t=(.76+i*.122)*Math.PI,sx=Math.cos(t),sy=Math.sin(t);
    c.lineWidth=i%3===0?2:1;c.strokeStyle=i%3===0?'#c8ccbc':'#656763';
    const a=r-(i%3===0?11:8);line(c,x+a*sx,y+a*sy,x+(r-4)*sx,y+(r-4)*sy);
  }
  const a=(.76+1.46*pct)*Math.PI;
  c.strokeStyle=ink;c.lineWidth=2.7;line(c,x,y,x+Math.cos(a)*(r-7),y+Math.sin(a)*(r-7));
  dial(c,x,y,3.3);c.fillStyle='#d9d4bc';c.fill();
  text(c,name,x,y+15,10,'#d5d1ba');
}

function paintTrainer(c: Pen,f: Flight) {
  // The numbers are existing game-only speed and altitude readouts; the
  // needle sweeps and colour bands are intentionally stylised, not calibrated.
  const dialReadout=(x:number,label:number,fill:number)=>{
    const a=(.75+1.5*Math.max(0,Math.min(1,fill)))*Math.PI;
    const dx=Math.cos(a),dy=Math.sin(a);
    c.strokeStyle='#ffcd87';c.lineWidth=4;
    line(c,x-dx*13,117-dy*13,x+dx*65,117+dy*65);
    dial(c,x,117,7);c.fillStyle='#d8bc85';c.fill();
    beveled(c,x-61,126,122,35,5);c.fillStyle='#091313';c.fill();
    c.lineWidth=1;c.strokeStyle='#687765';c.stroke();
    text(c,String(Math.round(label)),x,145,33,'#eef8df');
  };
  dialReadout(134,f.speed*3.6,Math.asinh(Math.max(0,f.speed)/110)/2.7);
  dialReadout(730,f.y,Math.asinh(Math.max(0,f.y)/1200)/3);
  attitude(c,f,'#c8dbac');
  const thr=Math.max(0,Math.min(1,f.thr));
  text(c,'PWR '+Math.round(100*thr)+'%',287,256,15,'#d8d6b8','left');
  for(let i=0;i<13;i++){
    c.fillStyle=i<thr*13?'#c1d8a7':'#354743';
    c.fillRect(397+i*13,251,9,10);
  }
  dial(c,726,256,7.5);c.fillStyle=f.gear?'#c2d89d':'#47503f';c.fill();
  text(c,f.gear?'DOWN':'UP',774,256,15,f.gear?'#e4edc9':'#b8c7ac');
}

// The practice chart shares one bezel, but never replaces a live instrument.
function kestrelCourse(c:Pen,f:Flight,time:number,course:SoloCourseFace){
  c.save();c.fillStyle='#132421';c.fillRect(652,29,185,207);
  text(c,'HEIGHT  /  COURSE',744,44,15,'#dedfc7');
  const x=690,y=128,r=34,level=Math.max(0,Math.min(1,Math.asinh(Math.max(0,f.y)/1200)/3));
  dial(c,x,y,r+3);c.fillStyle='#66766b';c.fill();dial(c,x,y,r);c.fillStyle='#172822';c.fill();
  for(let i=0;i<=12;i++){const a=(.75+i/8)*Math.PI;c.strokeStyle='#aabab0';c.lineWidth=i%3?1:2;
    line(c,x+Math.cos(a)*(r-6),y+Math.sin(a)*(r-6),x+Math.cos(a)*(r-2),y+Math.sin(a)*(r-2));}
  const a=(.75+1.5*level)*Math.PI;c.strokeStyle='#ffbc70';c.lineWidth=3;line(c,x,y,x+23*Math.cos(a),y+23*Math.sin(a));
  dial(c,x,y,3);c.fillStyle='#e7ddb8';c.fill();text(c,'ALT',x,176,12,'#b6c3af');
  c.save();c.translate(732,60);c.scale(.60,.71);c.translate(-650,-30);course(c,time);c.restore();
  text(c,'ALT '+Math.round(f.y)+' m',744,216,22,'#e3f4d9');c.restore();
}
function paint(c: Pen, bg: HTMLCanvasElement, style: Style, f: Flight, time: number, course?:SoloCourseFace) {
  c.drawImage(bg,0,0);
  if(style.mantaCabin){paintManta(c,f);return;}
  // the Heron shares the Kestrel's cabin panel, so it shows its solo course card in the same place
  if(style.kestrelCabin||style.heronCabin){paintKestrel(c,f);if(course)kestrelCourse(c,f,time,course);return;}
  if(style.trainer){paintTrainer(c,f);return;}
  const {ink} = style;
  text(c,String(Math.round(f.speed*3.6)),205,76,51,'#d8fff1','right');
  text(c,String(Math.round(f.y)),205,163,49,'#d8fff1','right');
  attitude(c,f,ink);
  if(style.analog){
    standbyDial(c,695,120,42,'SPD',f.speed/285,ink);
    standbyDial(c,779,120,39,'ALT',f.y/4300,ink);
    standbyDial(c,695,200,29,'PWR',f.thr,ink);
    const tags=[['GEAR',f.gear],['HOOK',!!f.hook],['TRIM',Math.abs(f.pitch)>.13]] as const;
    for(const [i,[tag,on]] of tags.entries()){
      const y=168+i*18;c.fillStyle=on?i===0?'#dab67d':'#a5b58c':'#313838';c.fillRect(748,y-4,7,7);
      text(c,tag,762,y,13,on?'#ccc9a9':'#7d8b87','left');
    }
  }else if(style.deck){
    c.strokeStyle='#345763'; c.lineWidth=2;
    for(const y of [63,108,153,198])line(c,650,y,816,y);
    const switches=[['GEAR',f.gear?'DOWN':'UP'],['HOOK',f.hook?'DOWN':'UP'],['DECK',f.caught?'CAUGHT':'—']];
    for(const [i,[label,value]] of switches.entries()){
      const y=86+i*45;
      text(c,label,650,y,15,ink,'left');text(c,value,814,y,21,'#d9f9ff','right');
    }
    text(c,'LOCAL PRACTICE',736,218,12,'#759aa7');
  }else if(course){course(c,time);} else { c.save();c.translate(736,143);paintSweep(c,style,time);c.restore(); }
  const thr = Math.max(0,Math.min(f.thr,1));
  for (let i=0;i<13;i++) {
    c.fillStyle=i<thr*13?ink:'#23383b';c.fillRect(52+i*12,207,9,13);
  }
  text(c,'PWR '+Math.round(thr*100)+'%',297,216,23,ink,'left');
  text(c,f.gear?'GEAR DN':'GEAR UP',564,216,23,f.gear?'#ffce7a':ink,'right');
}

function surface(canvas: HTMLCanvasElement) {
  const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map,toneMapped:false, fog:false});
}
export const PANEL_ID = 'sh-cabin-screen';
export function idleInstruments() {
  const b=bezel(aqua);
  const c=b.getContext('2d')!;
  // Dormant display artwork for exterior views. No faux contacts or flight data.
  text(c,'—',130,75,39,aqua.ink);
  text(c,'—',130,165,39,aqua.ink);
  text(c,'STANDBY',432,130,27,aqua.ink);
  c.save(); c.translate(736,143); paintSweep(c,aqua,.55); c.restore();
  const m=surface(b); m.name=PANEL_ID; return m;
}

/** Reuse one canvas and one material across respawns. Never modify the
 * shared exterior material, which other aircraft and the hangar also use. */
/** Same as galleryCabinFaces RES (that file loads later). */
const SHARP=2;
export type RadarPainter=(c:Pen,x:number,y:number,w:number,h:number)=>void;
export class FlightPanel {
  private gallery?:ReturnType<CockpitModules['galleryCabin']>;
  /** Derived flight data (G, AoA, engines); updated every frame, drawn at 20 Hz. */
  private avionicsUnit?:Avionics;
  get avionics():Avionics|undefined{return this.avionicsUnit??=cockpitMods&&new cockpitMods.Avionics();}
  /** Set when the cockpit modules arrive while a plain panel stands in for the cockpit. */
  private waitingCockpit=false;
  private fuelDriven=false;
  constructor(){
    // start fetching the cockpit early so it is normally there before the first cockpit view
    if(typeof window!=='undefined')setTimeout(()=>{loadCockpit().catch(()=>{});},0);
  }
  /** Visual-only laser effect on the types that have one; a UI toggle can flip this. */
  laser=true;
  /** Detailed cockpit interior level: 0 full, 1 for phones and the low graphics preset (set by the owner from settings). */
  interiorDetail:0|1=0;
  /** World height under the aircraft's wheels (ground, deck or sea), set by the owner each frame: the radio altimeters read from it. */
  groundY=0;
  private installed?: { visible:boolean; root:T.Object3D; mesh:T.Mesh; old:T.Material | T.Material[] };
  private live?: T.MeshBasicMaterial;
  private background?: HTMLCanvasElement;
  private style?: Style;
  private last=-Infinity;
  /** True while the board has a screen for the radar picture. */
  get hasRadar(){return !!this.gallery?.radar;}
  /** True while the real-type cockpit shows a head-up display combiner in 3D. */
  get hasHud(){return !!this.gallery?.hud;}
  hide() {
    this.waitingCockpit=false;
    if(this.installed){
      this.installed.mesh.material=this.installed.old;
      this.installed.mesh.visible=this.installed.visible;
    }
    this.gallery?.dispose();this.gallery=undefined;
    this.installed=undefined;
  }
  show(root: T.Object3D, style: Style, f: Flight, time: number, quiet = false, course?:SoloCourseFace, seat?:GallerySeat, radar?:RadarPainter) {
    if(root !== this.installed?.root) {
      this.hide();
      const mesh=root.getObjectByName(PANEL_ID);
      if(!(mesh instanceof T.Mesh)) return;
      if(!this.live) {
        const canvas=document.createElement('canvas');canvas.width=W*SHARP;canvas.height=H*SHARP;
        this.live=surface(canvas);
        this.live.map!.generateMipmaps=false;this.live.map!.minFilter=T.LinearFilter;
      }
      this.installed={root,mesh,old:mesh.material,visible:mesh.visible};
      if(seat&&!cockpitMods){
        this.waitingCockpit=true;
        loadCockpit().then(()=>{if(this.waitingCockpit&&this.installed?.root===root){this.waitingCockpit=false;this.hide();}},()=>{this.waitingCockpit=false;});
      }
      this.gallery=seat&&cockpitMods?.galleryCabin(seat,this.live,undefined,this.interiorDetail);
      if(this.gallery)mesh.visible=false;
      else mesh.material=this.live;
      this.last=-Infinity;
    }
    if(!this.gallery&&style !== this.style) {
      this.style=style;this.background=bezel(style);this.last=-Infinity;
    }
    const avio=this.gallery?this.avionics:undefined;
    if(seat)avio?.select(seat.id);
    if(avio)avio.out.agl=f.onGround?0:Math.max(0,f.y-this.groundY);
    const av=avio?.update(f,time);
    if(av&&f.fuelFrac!==undefined&&Number.isFinite(f.fuelFrac)){av.fuel=av.fuelCap*Math.max(0,Math.min(1,f.fuelFrac));this.fuelDriven=true;}
    else if(av&&this.fuelDriven){av.fuel=av.fuelCap*.5;this.fuelDriven=false;} // back to avionics' reference half load
    if(time>=this.last && time-this.last<1/20) return;
    this.last=time;
    const map=this.live!.map!;
    const pen=(map.image as HTMLCanvasElement).getContext('2d')!;
    pen.setTransform(SHARP,0,0,SHARP,0,0);
    if(this.gallery){
      this.gallery.draw(pen,{speed:f.speed,y:f.y,pitch:f.pitch,roll:f.roll,yaw:f.yaw,thr:f.thr,gear:f.gear,hook:f.hook,laser:this.laser,av});
      const slot=this.gallery?.radar;
      if(slot&&radar){pen.save();radar(pen,...slot);pen.restore();}
    }else{
      paint(pen,this.background!,style,f,quiet ? .52 : time,course);
    }
    map.needsUpdate=true;
  }
  dispose() {
    this.hide();this.live?.map?.dispose();this.live?.dispose();this.live=undefined;
    this.background=undefined;this.style=undefined;
  }
}
