/** Display-only control stick, throttle and (on some types) a fictional laser
 * aiming effect for the local gallery seat. Seat space, metres; the game puts the
 * eye 0.038 m above the seat node, looking +Z, so the pilot's right is -X.
 * Nothing here reads input devices or game rules: the grips follow game power and
 * an estimate from the attitude change between frames. The laser and its
 * reticle are original game art driven only by game attitude, speed and height;
 * there is no target, range, lock or weapon state. */
import * as T from 'three';
import {Part} from './kit';
import type {Values} from './galleryCabinFaces';
import type {HudPose} from './cockpitInterior';

export type Stick='center'|'russian'|'spade'|'side'|'yoke';
export type Throttle='single'|'twin'|'pedestal2'|'pedestal4';
export type Laser={color:string;hud:boolean};
export type ControlSpec={stick:Stick;throttle:Throttle;grip:number;laser?:Laser};
type Pen=CanvasRenderingContext2D;
const tau=Math.PI*2;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const v2=(x:number,y:number)=>new T.Vector2(x,y);

/** Small mesh kit: every piece is vertex-coloured into one Part per moving group. */
class Kit{
 part=new Part();
 constructor(readonly m:T.Material){}
 add(g:T.BufferGeometry,col:number){this.part.add(this.m,g,col);return g;}
 box(w:number,h:number,d:number,x:number,y:number,z:number,col:number,rx=0,ry=0,rz=0){
  return this.add(new T.BoxGeometry(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),col);}
 /** Box with bevelled edges: an extruded rounded rectangle. */
 slab(w:number,h:number,d:number,r:number,x:number,y:number,z:number,col:number,rx=0){
  const s=new T.Shape(),hw=w/2-r,hh=h/2-r;
  s.moveTo(-hw,-h/2);s.lineTo(hw,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-hh);s.lineTo(w/2,hh);s.quadraticCurveTo(w/2,h/2,hw,h/2);
  s.lineTo(-hw,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,hh);s.lineTo(-w/2,-hh);s.quadraticCurveTo(-w/2,-h/2,-hw,-h/2);
  const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:Math.min(r,d)*.4,bevelThickness:Math.min(r,d)*.4,bevelSegments:2,curveSegments:4});
  return this.add(g.translate(0,0,-d/2).rotateX(rx).translate(x,y,z),col);}
 cyl(r0:number,r1:number,h:number,x:number,y:number,z:number,col:number,seg=16,rx=0,rz=0){
  return this.add(new T.CylinderGeometry(r1,r0,h,seg).translate(0,h/2,0).rotateX(rx).rotateZ(rz).translate(x,y,z),col);}
 lathe(profile:[number,number][],x:number,y:number,z:number,col:number,seg=24,rx=0,rz=0,sx=1){
  return this.add(new T.LatheGeometry(profile.map(([r,h])=>v2(r,h)),seg).scale(sx,1,1).rotateX(rx).rotateZ(rz).translate(x,y,z),col);}
 tube(pts:[number,number,number][],r:number,col:number,seg=40,radial=10){
  return this.add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),seg,r,radial,false),col);}
 ball(r:number,x:number,y:number,z:number,col:number){return this.add(new T.SphereGeometry(r,14,10).translate(x,y,z),col);}
 bolt(x:number,y:number,z:number,col:number,up=true){
  return this.add(new T.CylinderGeometry(.0045,.005,.003,8).rotateX(up?0:Math.PI/2).translate(x,y,z),col);}
}

const BLACK=0x1a1b1c,RUBBER=0x111213,STEEL=0x7d8387,DARK=0x2b2f32;
/** Hands-on grip with contoured profile, trigger, hat and thumb buttons. */
function modernGrip(k:Kit,col:number,russian:boolean){
 const prof:[number,number][]=russian
  ?[[0,0],[.017,0],[.021,.02],[.024,.05],[.022,.08],[.025,.105],[.023,.125],[.016,.14],[0,.145]]
  :[[0,0],[.015,0],[.019,.015],[.021,.04],[.019,.07],[.022,.095],[.02,.115],[.012,.128],[0,.13]];
 k.lathe(prof,0,0,0,col,28,0,0,1.18);
 // finger ridges
 for(let i=0;i<3;i++)k.add(new T.TorusGeometry(russian?.0225:.0195,.0022,6,24,Math.PI).rotateX(Math.PI/2).rotateY(Math.PI/2).scale(1.18,1,1).translate(0,.035+i*.017,0),col===BLACK?0x232526:col+0x070707);
 const top=russian?.145:.13;
 // trigger and guard
 k.box(.009,.022,.006,0,.085,.03,STEEL,-.35);
 k.tube([[0,.07,.022],[0,.065,.042],[0,.1,.046],[0,.108,.024]],.0025,DARK,16,6);
 // hat switch, pinky lever, thumb buttons
 k.cyl(.007,.006,.006,0,top-.004,-.006,DARK,10);k.ball(.0045,0,top+.004,-.006,0x9aa0a4);
 k.box(.006,.004,.016,0,.03,.026,DARK,.3);
 k.cyl(.0045,.0045,.006,.012,top-.018,-.013,russian?0xb22a22:0x454a4d,10,0,-1.1);
 k.cyl(.004,.004,.005,-.013,top-.02,-.006,0x454a4d,10,0,1.1);
 if(russian){ // brake lever along the front, typical of the old Soviet grips
  k.tube([[0,.125,.012],[0,.13,.04],[0,.09,.05],[0,.04,.042]],.0035,STEEL,20,8);
  k.box(.01,.005,.01,0,top-.01,.01,0xb22a22);
 }
}
type Built={base:Kit;move:Kit;grip?:Kit};
function floorPlate(k:Kit,w:number){
 k.slab(w,w,.01,.012,0,0,0,DARK,-Math.PI/2);
 for(const u of [-1,1])for(const v of [-1,1])k.bolt(u*(w/2-.012),.006,v*(w/2-.012),STEEL);
}
function centreStick(m:T.Material,c:ControlSpec):Built{
 const base=new Kit(m),move=new Kit(m),grip=new Kit(m);
 floorPlate(base,.12);
 const boot:[number,number][]=[[0,0],[.05,0]];for(let i=1;i<=7;i++)boot.push([.05-i*.0045+(i%2?.004:0),i*.012]);boot.push([.012,.092],[0,.092]);
 move.lathe(boot,0,.005,0,RUBBER,24);
 move.cyl(.011,.009,.26,0,.08,0,STEEL,14);
 move.cyl(.013,.013,.012,0,.32,0,DARK,14);
 modernGrip(grip,c.grip,c.stick==='russian');
 return {base,move,grip};
}
function spade(m:T.Material):Built{
 const base=new Kit(m),move=new Kit(m);
 floorPlate(base,.12);
 move.lathe([[0,0],[.045,0],[.03,.04],[.016,.09],[0,.09]],0,.005,0,0x3a2d22,20);
 move.cyl(.012,.01,.32,0,.06,0,0x23211f,14);
 // spade (loop) handle with leather-wrapped sides, brake lever and a thumb button
 move.add(new T.TorusGeometry(.05,.011,10,36).translate(0,.43,0),0x2b2724);
 for(const s of [-1,1])move.cyl(.0135,.0135,.05,s*.05,.405,0,0x5a3d25,14);
 move.tube([[-.04,.4,.015],[-.02,.37,.03],[.02,.37,.03],[.04,.4,.015]],.004,STEEL,20,8);
 move.cyl(.007,.006,.008,0,.482,0,0x8c2a1c,10);
 return {base,move};
}
function sideStick(m:T.Material,c:ControlSpec):Built{
 // console pad and armrest stay put; a short grip leans inboard on a rubber collar
 const base=new Kit(m),move=new Kit(m),grip=new Kit(m);
 base.slab(.13,.2,.03,.015,0,0,.02,0x2a2f33,-Math.PI/2);
 base.slab(.1,.16,.035,.03,0,.03,-.11,0x3b3330,-Math.PI/2);
 for(const u of [-1,1])for(const w of [-.07,.08])base.bolt(u*.055,.016,w+.02,STEEL);
 base.lathe([[0,0],[.03,0],[.026,.012],[0,.014]],0,.015,.05,RUBBER,24);
 move.cyl(.012,.012,.02,0,0,0,STEEL,14);
 modernGrip(grip,c.grip,false);
 return {base,move,grip};
}
function yoke(m:T.Material,c:ControlSpec):Built{
 // floor column with shroud; the ram's-horn wheel turns, the column slides fore and aft
 const base=new Kit(m),move=new Kit(m),grip=new Kit(m);
 floorPlate(base,.16);
 base.lathe([[0,0],[.06,0],[.05,.05],[.035,.12],[.03,.2],[0,.2]],0,.006,0,0x3c4246,24);
 move.cyl(.022,.02,.42,0,.2,0,0x575d61,18);
 move.cyl(.02,.02,.09,0,.6,-.02,DARK,16,Math.PI/2);
 grip.slab(.1,.07,.04,.012,0,0,0,c.grip,0);
 for(const s of [-1,1]){
  grip.tube([[s*.045,0,0],[s*.1,.005,0],[s*.145,.035,0],[s*.16,.09,-.005],[s*.15,.125,-.01]],.0145,c.grip,40,12);
  grip.cyl(.007,.007,.008,s*.15,.135,-.012,0x9a2a20,10);
  grip.cyl(.005,.005,.006,s*.07,.025,-.02,0x8a9094,10,Math.PI/2);
 }
 grip.cyl(.012,.012,.006,0,0,-.022,0xcfc6a8,16,Math.PI/2);
 return {base,move,grip};
}
function throttleQuadrant(k:Kit,c:ControlSpec,n:number,pedestal:boolean){
 const len=pedestal?.26:.22,wid=pedestal?.05+n*.03:.07+n*.025;
 k.slab(wid,len,.035,.01,0,0,0,0x2d3236,-Math.PI/2);
 for(let i=0;i<n;i++){
  const x=(i-(n-1)/2)*(pedestal?.03:.028);
  k.box(.008,.004,len*.8,x,.019,0,0x0b0c0d);
  for(let t=0;t<=8;t++)k.box(.006,.002,.0015,x+.012,.0185,-len*.35+t*len*.7/8,0xbfc4be);
 }
 for(const u of [-1,1])for(const w of [-1,1])k.bolt(u*(wid/2-.008),.019,w*(len/2-.012),STEEL);
 const levers:Kit[]=[];
 for(let i=0;i<n;i++){
  const x=(i-(n-1)/2)*(pedestal?.03:.028),l=new Kit(k.m);
  l.box(.01,pedestal?.13:.1,.012,x,(pedestal?.065:.05),0,STEEL);
  if(pedestal){
   l.lathe([[0,0],[.013,.002],[.016,.014],[.013,.026],[0,.03]],x,pedestal?.125:.1,0,i%2?0x2a2a2a:0x1d1e1f,16,Math.PI/2);
  }else if(i===0){
   // fighter throttle head: bevelled block with a slew button, speed brake and mic switches
   l.slab(.045,.085,.05,.012,x-.008,.12,0,c.grip,0);
   l.cyl(.006,.005,.006,x-.008,.155,-.028,0x9aa0a4,10,-Math.PI/2);
   l.box(.012,.006,.006,x-.03,.13,0,DARK);l.box(.008,.008,.006,x+.014,.11,-.025,0x4a4f52);
   l.cyl(.004,.004,.008,x-.03,.105,-.02,0xb22a22,10,0,Math.PI/2);
  }else l.slab(.03,.07,.04,.01,x+.006,.11,0,c.grip,0);
  levers.push(l);
 }
 return levers;
}

/** Fictional head-up glass: flight path marker, pitch ladder, speed/height
 * boxes and an original laser reticle. No target, range or weapon symbols. */
function paintHud(c:Pen,f:Values,col:string,lsr:string,t:number,on:boolean){
 const S=256;c.clearRect(0,0,S,S);
 c.strokeStyle=col;c.fillStyle=col;c.lineWidth=2;c.font='bold 15px "DejaVu Sans Mono", monospace';c.textAlign='center';c.textBaseline='middle';
 const kmh=Math.max(0,Math.round(f.speed*3.6)),m=Math.max(0,Math.round(f.y));
 c.save();c.beginPath();c.rect(30,24,196,200);c.clip();c.translate(128,128);c.rotate(-f.roll);
 const k=260,off=clamp(f.pitch*k,-300,300);
 for(const d of [-20,-10,0,10,20]){
  const y=off-d*Math.PI/180*k;c.setLineDash(d<0?[6,5]:[]);
  if(d===0){c.beginPath();c.moveTo(-120,y);c.lineTo(-22,y);c.moveTo(22,y);c.lineTo(120,y);c.stroke();}
  else{c.beginPath();c.moveTo(-50,y+(d>0?6:-6));c.lineTo(-50,y);c.lineTo(-18,y);c.moveTo(18,y);c.lineTo(50,y);c.lineTo(50,y+(d>0?6:-6));c.stroke();
   c.fillText(String(Math.abs(d)),-64,y);c.fillText(String(Math.abs(d)),64,y);}
 }
 c.setLineDash([]);c.restore();
 // flight path marker
 c.beginPath();c.arc(128,128,7,0,tau);c.stroke();
 for(const [a,b,x,y] of [[-20,0,-7,0],[7,0,20,0],[0,-7,0,-14]] as const){c.beginPath();c.moveTo(128+a,128+b);c.lineTo(128+x,128+y);c.stroke();}
 // speed and height boxes
 c.strokeRect(14,116,52,24);c.fillText(String(kmh),40,128);c.strokeRect(190,116,58,24);c.fillText(String(m),219,128);
 if(on){
  // laser reticle: diamond with a slowly pulsing ring, marked LSR
  const p=.5+.5*Math.sin(t*4);c.strokeStyle=lsr;c.fillStyle=lsr;
  c.beginPath();c.moveTo(128,96);c.lineTo(146,114);c.lineTo(128,132);c.lineTo(110,114);c.closePath();c.globalAlpha=.9;c.stroke();
  c.globalAlpha=.35+.5*p;c.beginPath();c.arc(128,114,26+6*p,0,tau);c.stroke();c.globalAlpha=1;
  c.font='bold 13px "DejaVu Sans Mono", monospace';c.fillText('LSR',128,200);
 }
}

export type Controls={group:T.Group;update(f:Values):void;dispose():void};
/** Builds the control grips (and laser if the type has one) under the seat node. */
export function galleryControls(seat:T.Object3D,c:ControlSpec,panelDepth:number,panelTop:number,make:()=>HTMLCanvasElement,hudAt?:HudPose):Controls{
 const group=new T.Group();group.name='gallery-controls';seat.add(group);
 const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.35});
 const owned:T.Material[]=[metal];
 const pivot=(x:number,y:number,z:number)=>{const p=new T.Group();p.position.set(x,y,z);group.add(p);return p;};
 // --- stick: static base, a pitch pivot, a roll pivot, then the grip ---
 const where:Record<Stick,[number,number,number]>={center:[0,-.8,.34],russian:[0,-.8,.34],spade:[0,-.8,.34],side:[-.27,-.47,.2],yoke:[0,-.8,.38]};
 const built=c.stick==='side'?sideStick(metal,c):c.stick==='yoke'?yoke(metal,c):c.stick==='spade'?spade(metal):centreStick(metal,c);
 const base=pivot(...where[c.stick]);built.base.part.build(base,false);
 const stickPivot=new T.Group(),rollPivot=new T.Group();base.add(stickPivot);stickPivot.add(rollPivot);
 if(c.stick==='side')stickPivot.position.set(0,.02,.05);
 built.move.part.build(rollPivot,false);
 const stickTravel=c.stick==='side'?.09:c.stick==='yoke'?.06:.18;let yokeWheel:T.Group|undefined;
 if(built.grip){
  const gg=new T.Group();rollPivot.add(gg);
  if(c.stick==='side'){gg.position.set(0,.018,0);gg.rotation.set(-.2,0,-.18);}
  else if(c.stick==='yoke'){gg.position.set(0,.6,-.07);yokeWheel=gg;}
  else{gg.position.set(0,.326,0);gg.rotation.x=-.14;}
  built.grip.part.build(gg,false);
 }
 // --- throttle: left console, or centre pedestal (pilot's right) for yoke types ---
 const n=c.throttle==='twin'?2:c.throttle==='pedestal2'?2:c.throttle==='pedestal4'?4:1,ped=c.throttle.startsWith('pedestal');
 const q=new Kit(metal),levers=throttleQuadrant(q,c,n,ped);
 const qg=pivot(ped?-.24:.27,ped?-.42:-.46,ped?.3:.12);q.part.build(qg,false);
 const leverGroups=levers.map(l=>{const g=new T.Group();qg.add(g);l.part.build(g,false);return g;});
 // --- laser beam and head-up glass ---
 let hud:{tex:T.CanvasTexture;pen:Pen}|undefined;let beam:T.Mesh|undefined;let spot:T.Sprite|undefined;let spotTex:T.Texture|undefined;let tick=0;
 if(c.laser){
  if(c.laser.hud){
   const cv=make();cv.width=256;cv.height=256;const pen=cv.getContext('2d')!;
   const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
   const mat=new T.MeshBasicMaterial({map:tex,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,fog:false,side:T.DoubleSide});
   owned.push(mat);
   const glassMat=new T.MeshBasicMaterial({color:0x6f8f80,transparent:true,opacity:.12,depthWrite:false,side:T.DoubleSide});owned.push(glassMat);
   if(hudAt){
    // the detailed interior already built the real HUD housing and glass: only the symbols go on it
    const sym=new T.Mesh(new T.PlaneGeometry(hudAt.w*.92,hudAt.h*.92),mat);sym.position.set(hudAt.x,hudAt.y,hudAt.z-.0015);
    sym.rotation.set(hudAt.rotX,Math.PI,0);sym.name='gallery-hud';sym.renderOrder=2;group.add(sym);
   }else{
   // sits on the glare shield: a bevelled housing, two struts and a top rail around the glass
   const hg=pivot(0,panelTop+.03,panelDepth+.01);
   const h=new Kit(metal);
   h.slab(.12,.026,.06,.008,0,0,0,0x202426,0);h.box(.1,.004,.05,0,.014,-.004,0x0d1a14);
   for(const s of [-1,1]){h.box(.007,.125,.009,s*.064,.068,-.012,0x2b3034,-.22);h.bolt(s*.064,.02,-.03,STEEL,false);}
   h.box(.135,.006,.01,0,.128,-.04,0x2b3034,-.22);h.part.build(hg,false);
   const glass=new T.Mesh(new T.PlaneGeometry(.13,.11),glassMat);glass.position.set(0,.072,-.024);glass.rotation.set(-.22,Math.PI,0);glass.name='gallery-hud-glass';hg.add(glass);
   const sym=new T.Mesh(new T.PlaneGeometry(.12,.12),mat);sym.position.set(0,.072,-.0245);sym.rotation.set(-.22,Math.PI,0);sym.name='gallery-hud';sym.renderOrder=2;hg.add(sym);
   }
   hud={tex,pen};
  }
  const col=new T.Color(c.laser.color);
  const bm=new T.MeshBasicMaterial({color:col,transparent:true,opacity:.55,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,fog:false});owned.push(bm);
  // a cone so the beam keeps a visible width far ahead; it runs along the boresight
  const len=1600,g=new T.CylinderGeometry(.9,.004,len,10,1,true).translate(0,len/2,0).rotateX(Math.PI/2+.012);
  beam=new T.Mesh(g,bm);beam.position.set(0,panelTop-.06,panelDepth+.7);beam.name='gallery-laser';beam.renderOrder=3;group.add(beam);
  // glowing spot at the far end of the beam
  const sc=make();sc.width=sc.height=64;const sp=sc.getContext('2d')!,rg=sp.createRadialGradient(32,32,0,32,32,32);
  rg.addColorStop(0,'#ffffff');rg.addColorStop(.25,c.laser.color);rg.addColorStop(1,'#00000000');sp.fillStyle=rg;sp.fillRect(0,0,64,64);
  const st=new T.CanvasTexture(sc);const sm=new T.SpriteMaterial({map:st,blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false,toneMapped:false});owned.push(sm);
  spot=new T.Sprite(sm);spot.name='gallery-laser-spot';spot.scale.setScalar(18);
  spot.position.set(0,beam.position.y-len*Math.sin(.012),beam.position.z+len*Math.cos(.012));group.add(spot);spotTex=st;
 }
 let last:Values|undefined,sx=0,sy=0;
 return{group,
  update(f){
   // Stick follows the attitude change between frames (about 20 Hz): an estimate, not input.
   if(last){
    let dr=f.roll-last.roll;dr=Math.atan2(Math.sin(dr),Math.cos(dr));const dp=f.pitch-last.pitch;
    sx+=(clamp(dr*20/1.5,-1,1)-sx)*.3;sy+=(clamp(dp*20/.6,-1,1)-sy)*.3;
   }
   last={...f};
   if(c.stick==='yoke'){stickPivot.position.z=-sy*stickTravel;if(yokeWheel)yokeWheel.rotation.z=-sx*.9;}
   else{stickPivot.rotation.x=-sy*stickTravel;rollPivot.rotation.z=sx*stickTravel;}
   const thr=clamp(f.thr??0,0,1);
   leverGroups.forEach((g,i)=>{g.rotation.x=(thr-.45)*.9+(i%2?.02:0);});
   tick+=.05;
   if(beam)beam.visible=f.laser!==false;
   if(spot){spot.visible=f.laser!==false;spot.scale.setScalar(16+5*Math.sin(tick*4));}
   if(hud){paintHud(hud.pen,f,'#7dffa0',c.laser!.color,tick,f.laser!==false);hud.tex.needsUpdate=true;}
  },
  dispose(){
   group.removeFromParent();
   group.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
   for(const m of owned)m.dispose();hud?.tex.dispose();spotTex?.dispose();
  }};
}
