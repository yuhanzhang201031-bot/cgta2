import {ownershipPlate,sovietCabins} from './ownershipPlate';
import {HERITAGE_BASE} from './heritageCabins';
/** Display-only scenery for the local seat. Coordinates in artwork pixels with
 * +Z towards the viewer. No input handlers, simulation or contact data.
 * Every aircraft in the gallery roster gets its own panel: Meteor F.8 and F-35A
 * keep the draft's accepted artwork (with fixes); the others are laid out in
 * galleryCabinSpecs.ts and painted by galleryCabinFaces.ts. Screens and dials
 * read only game speed, height, attitude, heading, power, gear and hook. */
import * as T from 'three';
import {Part} from './kit';
import {radarSlot,facePainter,osb,box,type Values,type Inst,W,H} from './galleryCabinFaces';
import {specOf,LEGACY,controlsOf,type Cab} from './galleryCabinSpecs';
import {galleryControls} from './galleryControls';
import {cockpitInterior,FALLBACK,type Detail} from './cockpitInterior';
import {hudCombiner} from './hudCombiner';
import {hasFgCockpit,loadFgCockpit,type FgCockpit} from './fgCockpit';
import {hasCockpitModel,loadCockpitModel,SCREEN_SLOT,type CockpitModel} from './cockpitModel';
import {panel3d,chooseFold,foldMeshes,glareShield,outlineOf,panelBody,type Crest} from './galleryPanel3d';
import {cabinCut,railOf} from './cabinCut';
import type {CabinFit} from './cockpitInterior';

type Pen=CanvasRenderingContext2D;
export type {Values};
export type GallerySeat={id:string;seat:T.Object3D;hinge?:T.Object3D};
const tau=Math.PI*2;

// ---------- draft artwork for Meteor F.8 and F-35A ----------
function fill(c:Pen,x:number,y:number,w:number,h:number,col:string,r=0){
 c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
function disk(c:Pen,x:number,y:number,r:number,col:string){
 c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
function line(c:Pen,x:number,y:number,X:number,Y:number,col:string,width=2){
 c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=col;c.lineWidth=width;c.stroke();
}
function label(c:Pen,x:number,y:number,value:string,n:number,col:string){
 c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;
 c.font='bold '+n+'px "DejaVu Sans Mono", monospace';c.fillText(value,x,y);
}
// Fix: the draft rotated by +roll, opposite to the V164 flightPanel attitude
// (which rotates the horizon by -roll). Both now use the same convention.
function horizon(c:Pen,x:number,y:number,w:number,h:number,round:boolean,f:Values){
 c.save();c.translate(x,y);c.beginPath();
 if(round)c.arc(0,0,w/2,0,tau);else c.roundRect(-w/2,-h/2,w,h,12);
 c.clip();c.save();c.rotate(-f.roll);c.translate(0,Math.max(-h*.45,Math.min(h*.45,f.pitch*h*.85)));
 const g=c.createLinearGradient(0,-h*.72,0,h*.72);
 g.addColorStop(0,round?'#163955':'#103051');g.addColorStop(.497,round?'#669cb4':'#469ec9');
 g.addColorStop(.5,round?'#bd8349':'#88694d');g.addColorStop(1,round?'#49352a':'#372c29');
 c.fillStyle=g;c.fillRect(-w*2,-w*2,w*4,w*4);
 line(c,-w,0,w,0,'#fff5ce',3);
 for(const k of [-2,-1,1,2])line(c,-10-Math.abs(k)*6,k*21,10+Math.abs(k)*6,k*21,'#fff8dcbb');
 c.restore();
 for(const s of [-1,1]){line(c,s*w*.44,0,s*w*.23,0,'#1b2324',9);line(c,s*w*.44,0,s*w*.23,0,'#ffd483',4)}
 c.restore();
}
// Fix: the unit used to sit at y+28 and the readout at y+50, on top of the
// "0" / "1200" / "16" end numerals. The unit now sits above the hub and the
// readout below the end numerals.
function scale(c:Pen,x:number,y:number,r:number,max:number,unit:string){
 const ivory='#eee7cb';
 disk(c,x,y,r+4,'#161a19');disk(c,x,y,r,'#090f13');
 for(let k=0;k<=40;k++){
  const a=(.75+k*.0375)*Math.PI,u=Math.cos(a),v=Math.sin(a),d=r-(k%5?11:20);
  line(c,x+u*d,y+v*d,x+u*(r-5),y+v*(r-5),k%5?'#a7997c':ivory,k%5?1.7:3.6);
  if(k%10===0)label(c,x+u*(r-35),y+v*(r-35),String(max*k/40/(max>2000?1000:1)),15,ivory);
 }
 label(c,x,y-29,unit,13,'#ccb98e');
}
function hand(c:Pen,x:number,y:number,r:number,v:number,max:number){
 c.save();c.translate(x,y);c.rotate(Math.PI*(.75+1.5*Math.min(1,v/max)));
 c.fillStyle='#f8edc5';c.beginPath();c.moveTo(-18,-5);c.lineTo(r-10,-1.5);c.lineTo(r-10,1.5);c.lineTo(-18,5);c.fill();
 disk(c,0,0,9,'#997453');disk(c,0,0,5,'#282626');c.restore();
 label(c,x,y+62,String(v),23,'#fff1be');
}
function background(classic:boolean,make:()=>HTMLCanvasElement) {
 const canvas=make();canvas.width=W;canvas.height=H;
 const c=canvas.getContext('2d')!;
 const g=c.createLinearGradient(0,0,0,288);
 g.addColorStop(0,classic?'#393c39':'#243542');g.addColorStop(1,classic?'#131514':'#080e16');
 c.fillStyle=g;c.fillRect(0,0,864,288);
 if(classic){
  for(let k=0;k<1000;k++)fill(c,k*113%861,(k*79+k*k)%288,1+k%6,1,k%3?'#ead5aa13':'#05050742');
  for(const x of [100,310,554,764])line(c,x,2,x,286,'#14181a',4);
  scale(c,208,119,86,1200,'KM/H');scale(c,656,119,86,16000,'M × 1000');
  for(let i=0;i<19;i++){
   const a=(1+i/18)*Math.PI;
   line(c,432+Math.cos(a)*81,119+Math.sin(a)*81,432+Math.cos(a)*91,119+Math.sin(a)*91,'#ddd1ac',i%3?1:4);
  }
  label(c,432,246,'M E T E O R    •    F.8',21,'#ddcfa6');
 }else{
  fill(c,18,14,828,227,'#040b12',19);fill(c,27,23,810,209,'#0a1c29',11);
  for(const [x,unit] of [[166,'SPEED   KM/H'],[698,'ALT   M']] as const){
    label(c,x,60,unit,20,'#79d6e2');
    for(let j=0;j<23;j++)fill(c,x-100+j*9,174,6,13,'#264556',2);
  }
  label(c,432,261,'F–35A     /     HORIZON',19,'#a7c0cb');
 }
 return canvas;
}
function paintLegacy(c:Pen,bg:HTMLCanvasElement,classic:boolean,f:Values){
 c.drawImage(bg,0,0);
 const v=Math.max(0,Math.round(f.speed*3.6)),h=Math.max(0,Math.round(f.y));
 if(classic){
  hand(c,208,119,86,v,1200);hand(c,656,119,86,h,16000);
  horizon(c,432,119,158,158,true,f);
  for(const x of [208,432,656]){
   const g=c.createLinearGradient(x-60,27,x+20,210);
   g.addColorStop(0,'#ebf5ff40');g.addColorStop(.47,'#ebf5ff04');g.addColorStop(1,'#95b8d31a');
   c.fillStyle=g;c.beginPath();c.arc(x,119,84,0,tau);c.fill();
  }
 }else{
  horizon(c,432,124,285,174,false,f);
  for(const [x,n,max] of [[166,v,1400],[698,h,16000]]){
   label(c,x,119,String(n),55,'#dcffff');
   for(let j=0;j<Math.min(23,Math.round(n/max*23));j++)fill(c,x-100+j*9,174,6,13,'#6ce3d4',2);
  }
  const g=c.createLinearGradient(0,18,0,203);g.addColorStop(0,'#e5faff1e');g.addColorStop(1,'#ceeafa00');
  c.fillStyle=g;c.beginPath();c.moveTo(33,24);c.lineTo(786,24);c.lineTo(476,99);c.lineTo(33,151);c.fill();
 }
}

// A separate moulding follows the existing canopy glass. It is parented to the
// existing frame and never creates an opening mechanism on a fixed windscreen.
function seal(hinge:T.Object3D,classic:boolean,tint:number){
 // Fix: Mesh.material may be an array; the draft read .transparent off it directly.
 const glass=hinge.children.find(o=>o instanceof T.Mesh&&!Array.isArray(o.material)&&o.material.transparent) as T.Mesh|undefined;
 const p=glass?.geometry.attributes.position;
 if(!p||p.count!==23*19)return;
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.52,metalness:.3});
 const trim=new T.Group(),part=new Part();
 const pt=(i:number,j:number)=>new T.Vector3().fromBufferAttribute(p,19*i+j);
 const run=(points:T.Vector3[],r:number,col:number)=>part.add(m,new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*2,r,6,false),col);
 for(const j of [1,17]){
  const pts=Array.from({length:17},(_,i)=>pt(i+1,j));
  run(pts,.012,classic?0x292827:0x384854);
  run(pts.map(v=>v.clone().add(new T.Vector3(0,.012,0))),.003,classic?0xbea47c:tint);
 }
 if(classic){
  const bow=Array.from({length:19},(_,j)=>pt(6,j));
  run(bow,.016,0x181d1e);
  run(bow.map(v=>v.clone().add(new T.Vector3(0,0,-.015))),.005,0x988973);
 }
 part.build(trim,false);trim.name='gallery-glass-trim';hinge.add(trim);
 return trim;
}

/** Glare shields are matt black or very dark brown-grey cloth, leather or rubber in every one of these types; the layout's
 * tint only nudges it. */
const shieldColour=(tint:number,lang:string)=>{const q=(v:number)=>Math.round(14+v*.14);return q(tint>>16&255)<<16|q(tint>>8&255)<<8|(q(tint&255)+(lang==='ru'?1:0));};
const hex=(s:string)=>parseInt(s.replace('#','').slice(0,6),16);
/** Moulded detail derived from the layout so the 3D keys and rims sit on the art. */
function dress(i:Inst,block:(x:number,y:number,z:number,w:number,h:number,d:number,col:number,angle?:number)=>void,
 cap:(x:number,y:number,z:number,r:number,col:number)=>void,ringAt:(x:number,y:number,r:number,t:number,z:number,col:number)=>void,cab:Cab,
 frame:(x0:number,y0:number,w:number,h:number,lip:number,r:number,z:number,d:number,col:number)=>void){
 const coal=cab.shell,alloy=cab.alloy;
 switch(i.k){
  case 'asi':case 'alt':case 'adi':case 'hsi':case 'vsi':case 'turn':case 'mach':case 'mini':case 'clock':case 'rwr':
  case 'eng':case 'aoa':case 'gm':case 'uap':case 'kus':case 'fuelq':case 'gau':case 'comp':{
   ringAt(i.x,i.y,i.r*1.1+2,Math.max(2,i.r*.06),5,coal);ringAt(i.x,i.y,i.r*1.06,Math.max(1.2,i.r*.03),9,alloy);
   // mounting screws at the corners of every larger dial; riveted types get heavier heads
   if(i.r>=24)for(const u of [-1,1])for(const v of [-1,1])cap(i.x+u*i.r*.95,i.y+v*i.r*.95,4,Math.max(2.4,i.r*(cab.rivets?.075:.055)),cab.rivets?alloy:0x3b4246);
   break;}
  case 'mfd':case 'wide':{
   const [x0,y0,x1,y1]=box(i),w=x1-x0,h=(i.k==='mfd'&&i.title?y1-16:i.k==='wide'&&(i.title||i.tabs)?y1-12:y1)-y0;
   frame(x0,y0,w,h,i.k==='mfd'&&osb(i).length?14:7,8,2,8,coal);
   for(const [u,v] of [[x0+6,y0+6],[x1-6,y0+6],[x0+6,y0+h-6],[x1-6,y0+h-6]] as const)cap(u,v,10,2.6,alloy);
   if(i.k==='mfd')for(const [kx,ky,kw,kh] of osb(i))block(kx,ky,8,kw-2,kh-2,6,0x30373b);
   break;}
  case 'keypad':
   for(let r=0;r<i.rows;r++)for(let q=0;q<i.cols;q++)block(i.x+q*(i.kw+4)+i.kw/2,i.y+r*(i.kh+4)+i.kh/2,4,i.kw-2,i.kh-2,6,0x343a3e);
   break;
  case 'switches':
   for(let k=0;k<i.n;k++){cap(i.x+k*i.dx,i.y,3,6,alloy);block(i.x+k*i.dx,i.y-6,12,3,3,16,0xd2d4cc,0);}
   break;
  case 'knobs':for(let k=0;k<i.n;k++){cap(i.x+k*i.dx,i.y,5,i.r,0x22272a);cap(i.x+k*i.dx,i.y,10,i.r*.7,0x3a4044);}break;
  case 'gearLamp':block(i.x+30,i.y,10,8,34,12,alloy);cap(i.x+30,i.y-18,18,7,0xdedcd2);break;
  case 'tape':case 'lcd':case 'text':case 'bars':case 'annun':{
   const [x0,y0,x1,y1]=box(i);block((x0+x1)/2,y0+1.5,4,x1-x0,3,6,coal);block((x0+x1)/2,y1-1.5,4,x1-x0,3,6,coal);break;}
  case 'mech':case 'spo':case 'fbar':case 'vtape':case 'pages':{const [x0,y0,x1,y1]=box(i);frame(x0,y0,x1-x0,y1-y0,4,5,2,6,coal);for(const [u,v] of [[x0+3,y0+3],[x1-3,y0+3],[x0+3,y1-3],[x1-3,y1-3]] as const)cap(u,v,8,1.8,alloy);break;}
  case 'slab':{block(i.x+i.w/2,i.y-.5,3,i.w+2,1.6,4,coal);block(i.x+i.w/2,i.y+i.h+.5,3,i.w+2,1.6,4,coal);break;}
  case 'stripe':case 'sub':break;
  case 'edp':{const [x0,y0,x1,y1]=box(i);frame(x0,y0,x1-x0,y1-y0,5,6,2,7,coal);break;}
  case 'aoaIdx':block(i.x,i.y,4,32,66,8,coal);break;
  case 'lamps':for(let k=0;k<i.n;k++)ringAt(i.x+k*i.dx,i.y,i.r+1.8,1.6,2.5,0x15191b);break;
  case 'plate':break;
 }
}

/** The display of a modelled cockpit before the radar picture is drawn over it: a dark tube with its standby text. */
function idleScreen(c:Pen,lang:string){
 const [x,y,w,h]=SCREEN_SLOT;c.save();c.fillStyle='#07110c';c.fillRect(x,y,w,h);c.strokeStyle='#3f8f62';c.fillStyle='#5fc98a';c.lineWidth=2;
 c.beginPath();for(const k of [.3,.6,.9]){const r=h*k;c.moveTo(x+w/2+r*Math.cos(-2.4),y+h+r*Math.sin(-2.4));c.arc(x+w/2,y+h,r,-2.4,-.74);}c.moveTo(x+w/2,y+h);c.lineTo(x+w/2,y+h*.1);c.stroke();
 c.font='22px monospace';c.textAlign='left';c.fillText(lang==='zh'?'雷达 待机':lang==='ru'?'РЛС  ГОТОВ':'RDR  STBY',x+18,y+32);c.restore();
}
/** Game entries that are the same aircraft, or a sub-version with the same front panel, as a type with its own cockpit. */
const SAME:Record<string,string>={mig15bis:'mig15',mig15uti:'mig15',mig17f:'mig17',mig19s:'mig19',su7b:'su7',su9fishpot:'su9',su15tm:'su15',mig23ml:'mig23',mig25p:'mig25',su17m4:'su17',
 f86f30:'f86',f86f40:'f86',rf86f40:'f86',f100d:'f100',f102a:'f102',f104c:'f104',f105d:'f105',f106a:'f106',a4e:'a4',a7e:'a7',f8e:'f8',b1a:'b1b',e2839late:'e2839'};
export const cabinType=(id:string)=>SAME[id]??id;
export function galleryCabin({id:entry,seat,hinge}:GallerySeat,live:T.MeshBasicMaterial,make:()=>HTMLCanvasElement=()=>document.createElement('canvas'),detail:Detail=0){
 const id=cabinType(entry),spec=specOf(id);
 if(!spec)return;
 const legacy=LEGACY.has(id),classic=id==='meteorf8',cab=spec.cab,depth=cab.depth;
 // The board spans the cockpit from wall to wall; it used to stop short, with sky showing past both ends.
 if(seat.userData.seatAs)seat.userData.cabinFit??={...FALLBACK}; // rigged exteriors give no opening: use the usual one
 const fit=seat.userData.cabinFit as CabinFit|undefined,span=fit&&!fit.other?Math.min(fit.wallL,-fit.wallR)*2:0;
 // side-by-side cabins carry one board from wall to wall, its left quarter in front of the pilot
 const both=fit?.other&&spec.shape?.crest?fit:undefined;
 const unit=both?(both.wallL-both.wallR)*.95/W:depth*.00156*(legacy||!span?1:Math.min(HERITAGE_BASE[id]?1.5:1.16,Math.max(HERITAGE_BASE[id]?.84:1,(span*.96)/(depth*.00156*(W+40)))));
 const group=new T.Group();group.name='gallery-cabin:'+id;
 group.rotation.y=Math.PI;group.scale.set(unit,unit,both?unit*.6:unit);
 group.position.set(both?(both.wallL+both.wallR)/2:0,.038-depth*.16,depth);seat.add(group);
 // Solid panel (cut sheet, dial wells, cover glasses, folded wings) where the type has a layout;
 // the old flat page stays only for the two legacy faces.
 const solid=!legacy&&spec.inst.length>0;
 const fold=solid?chooseFold(spec.inst,spec.plates):undefined;
 const outline=solid?outlineOf(spec.shape,spec.plates):undefined;
 const p3=solid?panel3d(spec.inst,live,make,fold!,{gloss:classic?0:.1,outline}):undefined;
 if(p3)group.add(p3.group);
 else{const page=new T.Mesh(new T.PlaneGeometry(W,H),live);page.position.set(0,-H/2,0);page.name='gallery-glass';group.add(page);}
 const part=new Part(),metal=new T.MeshStandardMaterial({vertexColors:true,roughness:classic?.66:.43,metalness:.3}),cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,metalness:0});
 function block(x:number,y:number,z:number,w:number,h:number,d:number,col:number,angle=0){
  part.add(metal,new T.BoxGeometry(w,h,d).rotateZ(angle).translate(x-432,-y,z),col);
 }
 function cap(x:number,y:number,z:number,r:number,col:number){
  part.add(metal,new T.CylinderGeometry(r*.88,r,7,12).rotateX(Math.PI/2).translate(x-432,-y,z),col);
 }
 function ringAt(x:number,y:number,r:number,t:number,z:number,col:number){
  part.add(metal,new T.TorusGeometry(r,t,6,Math.max(28,Math.min(64,Math.round(r*.9)))).translate(x-432,-y,z),col);
 }
 /** Rounded-corner bezel ring (outer rounded rect with the screen cut out). */
 function frame(x0:number,y0:number,w:number,h:number,lip:number,r:number,z:number,d:number,col:number){
  const rr=(sh:T.Path|T.Shape,x:number,y:number,W:number,H:number,R:number)=>{sh.moveTo(x+R,y);sh.lineTo(x+W-R,y);sh.quadraticCurveTo(x+W,y,x+W,y+R);sh.lineTo(x+W,y+H-R);
   sh.quadraticCurveTo(x+W,y+H,x+W-R,y+H);sh.lineTo(x+R,y+H);sh.quadraticCurveTo(x,y+H,x,y+H-R);sh.lineTo(x,y+R);sh.quadraticCurveTo(x,y,x+R,y);};
  const sh=new T.Shape();rr(sh,0,0,w,h,r);const hole=new T.Path();rr(hole,lip,lip,w-2*lip,h-2*lip,Math.max(1,r*.5));sh.holes.push(hole);
  const g=new T.ExtrudeGeometry(sh,{depth:d,bevelEnabled:true,bevelSize:1.2,bevelThickness:1.2,bevelSegments:1,curveSegments:3});
  part.add(metal,g.scale(1,-1,1).translate(x0-432,-y0,z),col);
 }
 const coal=cab.shell,alloy=cab.alloy;
 // panel body behind the sheet; pushed back on the solid panel so the dial wells have room
 if(outline)for(const g of panelBody(outline))part.add(metal,g,coal);
 else block(432,164,-35,900,360,66,coal);
 // Glare shield: a padded matt shield with each type's own top line (shape.crest), or one of four general ones.
 if(legacy){block(432,-8,-12,888,20,88,classic?0x232523:0x1d2226);block(432,-3,33,884,5,6,0x2b2f31);}
 else{
  const own=spec.shape?.crest,hood=cab.hood??'flat',dark=shieldColour(cab.glare,spec.theme.lang);
  const general:Record<string,{line:Crest;over:number;mid?:number;thick:number}>={
   flat:{line:[[-8,2],[120,10],[300,14],[564,14],[744,10],[872,2]],over:74,thick:20},
   tall:{line:[[-8,4],[150,20],[300,27],[564,27],[714,20],[872,4]],over:92,mid:104,thick:24},
   split:{line:[[-8,6],[180,15],[330,7],[534,7],[684,15],[872,6]],over:80,mid:62,thick:20},
  };
  if(outline&&spec.shape&&!own){
   // separate panels (F-16): a shield over the tallest one, a slim lip over the lower side panels
   const [over,thick]=spec.shape.coaming??[104,24],[lo,lt]=spec.shape.lip??[0,0],highest=Math.min(...outline.map(p=>Math.min(...p.map(q=>q[1]))));
   for(const poly of outline){const xs=poly.map(p=>p[0]),top=Math.min(...poly.map(p=>p[1])),l=Math.min(...xs)-3,r=Math.max(...xs)+3,isTop=top<=highest+2;
    if(isTop||lo>0)part.add(cloth,glareShield([[l,top],[l+30,top-4],[r-30,top-4],[r,top]],{over:isTop?over:lo,thick:isTop?thick:lt,col:dark,seam:0x3a3c3b,back:isTop?300:60,taper:isTop?.8:1,rise:isTop?22:0}));}
  }else{
   const g=own??general[hood]!,mid=g.mid??g.over;
   part.add(cloth,glareShield(g.line.map(([x,y])=>[x,-y] as [number,number]),{over:x=>g.over+(mid-g.over)*Math.exp(-(((x-432)/170)**2)),thick:g.thick,col:dark,seam:0x3a3c3b,back:300,taper:.66,rise:26}));
  }
 }
 // the board's side plates run on to the cockpit wall, each with a swivelling air outlet
 const gap=span?Math.max(0,span/2/unit-W/2):0;
 for(const side of legacy?[]:[-1,1]){
  // top of the board at its outer edge, so the plate starts below a sloping shoulder
  const top=outline?Math.max(34,...outline.flatMap(p=>p.filter(q=>Math.abs(432+side*420-q[0])<40&&q[1]<144).map(q=>q[1])))+14:0;
  // no higher than the sill rail beside it: above that there is glass
  const low=Math.max(top,(group.position.y-railOf(id,fit?.sill))/unit-26),w=Math.max(40,gap+34),x=432+side*(W/2+w/2-20),h=Math.max(20,306-low);
  block(x,low+h/2,spec.shape?-34:-16,w,h,12,spec.shape?0x1a1d1f:parseInt(spec.theme.panel[1].slice(1,7),16));if(!spec.shape)block(432+side*(W/2-1),150,-1,5,308,6,alloy);
  if(w>=56&&!spec.shape){const q=x+side*8,v=low+22;ringAt(q,v,13,3,-8,0x15181a);cap(q,v,-7,11,0x0b0c0d);block(q,v,-3,20,2.4,4,0x33393c,.5);block(q,v,-3,2.4,20,4,0x33393c,.5);}
 }
 let knee:{w:number;h:number;y:number}|undefined;
 // knee panel under the board: closes the black gap down to the pedals, with what hangs there in most types
 for(const cx of legacy?[]:both?[-215,215]:[0]){
  const bottom=outline?both?182:Math.max(...outline.flatMap(p=>p.map(q=>q[1]))):H,kc=new T.Color(spec.theme.panel[1]).getHex(),seed=[...id].reduce((a,c)=>a*31+c.charCodeAt(0)|0,7)>>>0,pick=(n:number,k:number)=>(seed>>>(k*3))%n;
  const kw=both?210:300+40*pick(4,1),kh=both?84:150+20*pick(3,2);
  part.add(metal,new T.BoxGeometry(kw,kh,10).rotateX(-.32).translate(cx,-bottom-kh/2-2,-34),kc);if(!both)knee={w:kw,h:kh,y:-bottom-kh/2-2};
  const at=(x:number,y:number)=>[x+cx,bottom+6+y*.95,-34-( y-kh/2)*.33+6] as const; // on the sloping face
  const col=0x15181a,n=3+pick(3,3);
  for(let k=0;k<n;k++){const [x,y,z]=at(432-kw/2+kw*(k+.5)/n,26);block(x,y,z,kw/n-10,34,4,col);for(let q=0;q<3;q++)pick(2,k+q)?cap(x-18+q*18,y,z+4,4.4,alloy):block(x-18+q*18,y-4,z+9,3,14,4,0xd2d4cc);}
  for(let k=0;k<2;k++){const [x,y,z]=at(432+(k?1:-1)*kw*.3,kh*.55);ringAt(x,y,17,3.4,z+3,0x24282a);cap(x,y,z+2,15,0x0b0c0d);for(let q=-1;q<2;q++)block(x,y+q*7,z+5,24,1.8,3,0x2c3133);}
  {const [x,y,z]=at(432,kh*.6);block(x,y,z,72,46,5,col);for(let r=0;r<2;r++)for(let q=0;q<4;q++)cap(x-25+q*17,y-10+r*20,z+5,4.6,0x0c0d0e);}
  for(const u of [-1,1])for(const v of [8,kh-10]){const [x,y,z]=at(432+u*(kw/2-8),v);cap(x,y,z+1,3,alloy);}
 }
 if(cab.rivets&&!spec.shape?.crest)for(let x=40;x<=824;x+=56)cap(x,-1,30,4,alloy);
 if(legacy&&classic){
  for(const x of [208,432,656]){
   for(const [r,t,z,col] of [[98,7,4,coal],[93,4,8,alloy],[89,4,12,0x363632]]){
    part.add(metal,new T.TorusGeometry(r,t,6,44).translate(x-432,-119,z),col);
   }
   for(const u of [-1,1])for(const v of [-1,1]){
    cap(x+u*84,119+v*84,6,7,alloy);block(x+u*84,119+v*84,10,9,2,2,coal,.62*u);
   }
  }
  for(const x of [51,813]){
   block(x,115,3,68,206,9,0x242722);
   for(let k=0;k<3;k++){
    cap(x,54+61*k,11,23,0x747467);cap(x,54+61*k,18,19,k===0?0x873619:coal);
    block(x,54+61*k,24,5,27,9,0xe3d6b6,.6*k-.42);
   }
  }
  block(432,-19,-18,235,16,99,0x282825);
 }else if(legacy){
  for(const side of [-1,1]){
   const x=432+side*416;
   block(x,126,4,18,215,18,0x374958);
   block(x-side*11,126,13,3,212,5,alloy);
   block(x+side*15,-1,19,76,25,43,0x48525d,side*-.34);
   for(let j=0;j<4;j++)block(432+side*(199+j*54),260,8,42,21,19,0x485966);
   block(432+side*273,-19,-6,285,15,83,0x232830,side*-.054);
  }
  block(432,236,4,848,9,13,0x2c3640);
 }else{
  for(const i of spec.inst)dress(i,block,cap,ringAt,cab,frame);
 }
 part.build(group,false);
 const hidden:T.Object3D[]=[];
 if(sovietCabins.has(id)){
   // The live console sits ahead of the static one. Keep one visible plate.
   let aircraft=seat;
   while(aircraft.parent && !aircraft.userData.air)aircraft=aircraft.parent;
   if(aircraft.userData.air)aircraft.traverse(o=>{
     if(o.name==='soviet-property-plate'&&o.visible){hidden.push(o);o.visible=false;}
   });
   if(both||!knee){const plate=ownershipPlate(both?150:415);if(both)plate.position.set(106-432,-154,14);else{plate.position.set(0,-H-132,-50);plate.rotation.x=-.32;}group.add(plate);}
   else{ // riveted to the lower edge of the knee panel, in plain sight under the dials
    const plate=ownershipPlate(knee.w-34);plate.rotation.x=-.32;
    plate.position.set(0,-(knee.h/2-19),6.5).applyAxisAngle(new T.Vector3(1,0,0),-.32).add(new T.Vector3(0,knee.y,-34));group.add(plate);
   }
 }
 if(fold)foldMeshes(group,fold); // the plate bends with the board it is riveted to
 let cut=cabinCut(seat,hinge,depth,{id,low:detail===1});
 const edge=hinge&&legacy&&seal(hinge,classic,legacy?0x8ab7c5:hex(spec.theme.ink));
 // detailed seat, consoles, tub, pedals, HUD housing and mirrors where this type has them (cockpitInteriorSpecs.ts)
 // Built before the HUD so its 'sh-hud-mount' (glass centre and size) is there for hudCombiner to find.
 const interior=cockpitInterior(id,seat,hinge,depth,.038-depth*.16,detail,cut.arch);
 const ctl=controlsOf(id),controls=ctl&&galleryControls(seat,ctl,depth,.038-depth*.16,make,interior?.hud);
 // Head-up display: conformal symbology on the interior's HUD glass, or above the glare shield (null for types without one).
 const shieldTopPx=cab.hood==='tall'?33:cab.hood==='split'?21:18;
 let hud=hudCombiner(id,seat,{glareTop:group.position.y+shieldTopPx*unit,panelDepth:depth-.03,make});
 const face=legacy?undefined:facePainter(spec,make),slot=legacy?undefined:radarSlot(spec);
 const bg=face?face.background():background(classic,make);
 // Converted open-source cockpit (fgCockpit.ts, GPL; credits in licenses/OPEN-SOURCE-MODELS.json) takes over the
 // panel, interior, grips and sight once its data and atlas have loaded; until then (or if loading fails) the
 // built-in cockpit above stays.
 let fg:FgCockpit|undefined,gone=false;
 if(hasFgCockpit(id))loadFgCockpit(id).then(c=>{
  if(gone){c.dispose();return;}
  fg=c;seat.add(c.group);group.visible=false;
  for(const o of seat.children)if(/^(cockpit-interior|gallery-controls|gallery-hud)/.test(o.name))o.visible=false;
  if(interior)interior.group.visible=false;
 }).catch(()=>{});
 // A complete modelled cockpit (cockpitModel.ts) takes over everything in the seat, canopy frame included, in the same way.
 let model:CockpitModel|undefined;const shown:T.Object3D[]=[];
 if(hasCockpitModel(id)&&live.map)loadCockpitModel(id,detail===1,live.map).then(c=>{
  if(gone){c.dispose();return;}
  model=c;group.visible=false;
  const hide=(o:T.Object3D)=>{if(o.visible){o.visible=false;shown.push(o);}};
  for(const o of seat.children)if(/^(cockpit-interior|gallery-controls|gallery-hud)/.test(o.name))hide(o);
  if(interior)hide(interior.group);
  if(c.canopy){cut.dispose();if(hinge)hide(hinge);cut=cabinCut(seat,hinge,depth,{id,tub:c.tub});
   // whatever the exterior carries inside the cockpit (its own canopy frames, glass, tub and seat) gives way to the model
   const root=seat.parent;root?.updateWorldMatrix(true,true);const into=new T.Matrix4().copy(seat.matrixWorld).invert(),b=new T.Box3(),room=new T.Box3(new T.Vector3(-.75,-1.5,-2),new T.Vector3(.75,.75,2.06)),m=new T.Matrix4();
   root?.traverse(o=>{const x=o as T.Mesh;if(!x.isMesh)return;for(let q:T.Object3D|null=x;q;q=q.parent)if(q===seat)return;
    if(!x.geometry.boundingBox)x.geometry.computeBoundingBox();if(room.containsBox(b.copy(x.geometry.boundingBox!).applyMatrix4(m.multiplyMatrices(into,x.matrixWorld))))hide(x);});
  }
  hud?.dispose();hud=undefined;
  if(interior?.hud)interior.group.traverse(o=>{if(o.name==='sh-hud-mount')o.name='';});
  seat.add(c.group);
  if(c.hud)hud=hudCombiner(id,seat,{glareTop:0,panelDepth:depth,make});
 }).catch(()=>{});
 return {
  draw(c:Pen,f:Values){
   if(model){model.update(f);if(model.screen)idleScreen(c,spec.theme.lang);hud?.update(f,0);return;}
   if(fg){fg.update(f);return;}if(face)face.draw(c,bg,f);else paintLegacy(c,bg,classic,f);controls?.update(f);hud?.update(f,0);
  },
  get hud(){return hud;},
  /** Where the radar picture goes on the board (face units); none on the converted cockpits, which draw their own. */
  get radar(){return model?model.screen?SCREEN_SLOT:undefined:fg||legacy?undefined:slot;},
  dispose(){
   for(const o of hidden)o.visible=true;
   gone=true;for(const o of shown)o.visible=true;cut.dispose();fg?.dispose();model?.dispose();controls?.dispose();hud?.dispose();interior?.dispose();p3?.dispose();
   for(const part of [group,edge])if(part){
    part.removeFromParent();
    for(const child of part.children)if(child instanceof T.Mesh){
      child.geometry.dispose();if(child.material!==live)(Array.isArray(child.material)?child.material:[child.material]).forEach(m=>m.dispose());
    }
   }
  }
 };
}
