import {ownershipPlate,sovietCabins} from './ownershipPlate';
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
import {cockpitInterior,type Detail} from './cockpitInterior';
import {hudCombiner} from './hudCombiner';
import {hasFgCockpit,loadFgCockpit,type FgCockpit} from './fgCockpit';
import {panel3d,chooseFold,foldMeshes,coaming,outlineOf,panelBody} from './galleryPanel3d';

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

const hex=(s:string)=>parseInt(s.replace('#','').slice(0,6),16);
/** Moulded detail derived from the layout so the 3D keys and rims sit on the art. */
function dress(i:Inst,block:(x:number,y:number,z:number,w:number,h:number,d:number,col:number,angle?:number)=>void,
 cap:(x:number,y:number,z:number,r:number,col:number)=>void,ringAt:(x:number,y:number,r:number,t:number,z:number,col:number)=>void,cab:Cab,
 frame:(x0:number,y0:number,w:number,h:number,lip:number,r:number,z:number,d:number,col:number)=>void){
 const coal=cab.shell,alloy=cab.alloy;
 switch(i.k){
  case 'asi':case 'alt':case 'adi':case 'hsi':case 'vsi':case 'turn':case 'mach':case 'mini':case 'clock':case 'rwr':
  case 'eng':case 'aoa':case 'gm':case 'uap':case 'kus':case 'fuelq':{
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
  case 'edp':{const [x0,y0,x1,y1]=box(i);frame(x0,y0,x1-x0,y1-y0,5,6,2,7,coal);break;}
  case 'aoaIdx':block(i.x,i.y,4,32,66,8,coal);break;
  case 'lamps':for(let k=0;k<i.n;k++)ringAt(i.x+k*i.dx,i.y,i.r+1.8,1.6,2.5,0x15191b);break;
  case 'plate':break;
 }
}

export function galleryCabin({id,seat,hinge}:GallerySeat,live:T.MeshBasicMaterial,make:()=>HTMLCanvasElement=()=>document.createElement('canvas'),detail:Detail=0){
 const spec=specOf(id);
 if(!spec)return;
 const legacy=LEGACY.has(id),classic=id==='meteorf8',cab=spec.cab,depth=cab.depth,unit=depth*.00156;
 const group=new T.Group();group.name='gallery-cabin:'+id;
 group.rotation.y=Math.PI;group.scale.setScalar(unit);
 group.position.set(0,.038-depth*.16,depth);seat.add(group);
 // Solid panel (cut sheet, dial wells, cover glasses, folded wings) where the type has a layout;
 // the old flat page stays only for the two legacy faces.
 const solid=!legacy&&spec.inst.length>0;
 const fold=solid?chooseFold(spec.inst,spec.plates):undefined;
 const outline=solid?outlineOf(spec.shape,spec.plates):undefined;
 const p3=solid?panel3d(spec.inst,live,make,fold!,{gloss:classic?0:.1,outline}):undefined;
 if(p3)group.add(p3.group);
 else{const page=new T.Mesh(new T.PlaneGeometry(W,H),live);page.position.set(0,-H/2,0);page.name='gallery-glass';group.add(page);}
 const part=new Part(),metal=new T.MeshStandardMaterial({vertexColors:true,roughness:classic?.66:.43,metalness:.3});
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
 // Glare shield: flat lip (draft), a taller shade, or a split pair of hoods.
 if(cab.hood==='tall'){block(432,-14,-10,888,32,104,cab.glare);block(432,-30,30,860,6,10,alloy);}
 else if(cab.hood==='split'){for(const s of [-1,1])block(432+s*222,-10,-12,440,22,92,cab.glare,s*-.035);block(432,-3,33,884,5,6,alloy);}
 else if(outline){
  // glare shield over the top polygon(s); a slim lip over lower side plates
  const [over,thick]=spec.shape?.coaming??[104,24],[lo,lt]=spec.shape?.lip??[0,0];
  const highest=Math.min(...outline.map(p=>Math.min(...p.map(q=>q[1]))));
  for(const poly of outline){
   const xs=poly.map(p=>p[0]),top=Math.min(...poly.map(p=>p[1])),x0=Math.min(...xs),x1=Math.max(...xs);
   const isTop=top<=highest+2,w=(x1-x0)+(isTop&&!spec.shape?12:6);
   if(isTop)part.add(metal,coaming(w,over,thick,cab.glare).translate((x0+x1)/2-432,-Math.max(0,top),0));
   else if(lo>0)part.add(metal,coaming(w,lo,lt,cab.glare).translate((x0+x1)/2-432,-top,0));
  }
 }
 else{block(432,-8,-12,888,20,88,legacy?(classic?0x393b39:0x36495c):cab.glare);block(432,-3,33,884,5,6,alloy);}
 // side posts and switch boxes beside a plain board; shaped panels get their sides from the interior's consoles
 for(const side of spec.shape?[]:[-1,1]){
  const x=432+side*439;
  block(x,150,4,23,310,34,0x242b31);
  block(x+side*31,47,3,27,130,65,coal,side*.46);
  if(cab.console!=='none')block(x+side*74,170,12,103,196,44,0x303840,side*.16);
  for(let j=0;j<4;j++){
   if(cab.console==='knobs'||legacy){
    block(x+side*(60+6*j),102+j*37,38,59,22,18,0x161d23,side*.16);
    block(x+side*(60+6*j),100+j*37,49,39,13,9,j===1?0xc88445:alloy,side*.16);
   }else if(cab.console==='switches'){
    block(x+side*(60+6*j),102+j*37,38,59,22,10,0x161d23,side*.16);
    for(let s=0;s<3;s++){const sx=x+side*(44+6*j+s*16);cap(sx,102+j*37,46,4,alloy);block(sx,96+j*37,54,3,12,3,0xd8d8cf);}
   }else if(cab.console==='levers'){
    block(x+side*(64+6*j),110+j*37,34,48,10,12,0x161d23,side*.16);
    if(j%2===0){block(x+side*(64+6*j),96+j*37,58,8,8,40,0x2a2f33);cap(x+side*(64+6*j),96+j*37,80,9,j===0?0xb88040:0x2b2b2b);}
   }
  }
  for(const y of [19,194,270])cap(x,y,22,6,alloy);
 }
 if(cab.rivets)for(let x=40;x<=824;x+=56)cap(x,-1,30,4,alloy);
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
 if(fold)foldMeshes(group,fold);
 const hidden:T.Object3D[]=[];
 if(sovietCabins.has(id)){
   // The live console sits ahead of the static one. Keep one visible plate.
   let aircraft=seat;
   while(aircraft.parent && !aircraft.userData.air)aircraft=aircraft.parent;
   if(aircraft.userData.air)aircraft.traverse(o=>{
     if(o.name==='soviet-property-plate'&&o.visible){hidden.push(o);o.visible=false;}
   });
   const plate=ownershipPlate(415);plate.position.set(0,-316,6);group.add(plate);
 }
 const edge=hinge&&seal(hinge,classic,legacy?0x8ab7c5:hex(spec.theme.ink));
 // detailed seat, consoles, tub, pedals, HUD housing and mirrors where this type has them (cockpitInteriorSpecs.ts)
 // Built before the HUD so its 'sh-hud-mount' (glass centre and size) is there for hudCombiner to find.
 const interior=cockpitInterior(id,seat,hinge,depth,.038-depth*.16,detail);
 const ctl=controlsOf(id),controls=ctl&&galleryControls(seat,ctl,depth,.038-depth*.16,make,interior?.hud);
 // Head-up display: conformal symbology on the interior's HUD glass, or above the glare shield (null for types without one).
 const shieldTopPx=cab.hood==='tall'?33:cab.hood==='split'?21:18;
 const hud=hudCombiner(id,seat,{glareTop:group.position.y+shieldTopPx*unit,panelDepth:depth-.03,make});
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
 return {
  draw(c:Pen,f:Values){if(fg){fg.update(f);return;}if(face)face.draw(c,bg,f);else paintLegacy(c,bg,classic,f);controls?.update(f);hud?.update(f,0);},
  hud,
  /** Where the radar picture goes on the board (face units); none on the converted cockpits, which draw their own. */
  get radar(){return fg||legacy?undefined:slot;},
  dispose(){
   for(const o of hidden)o.visible=true;
   gone=true;fg?.dispose();controls?.dispose();hud?.dispose();interior?.dispose();p3?.dispose();
   for(const part of [group,edge])if(part){
    part.removeFromParent();
    for(const child of part.children)if(child instanceof T.Mesh){
      child.geometry.dispose();if(child.material!==live)(Array.isArray(child.material)?child.material:[child.material]).forEach(m=>m.dispose());
    }
   }
  }
 };
}
