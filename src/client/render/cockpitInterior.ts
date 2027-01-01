/** Detailed cockpit interior for the local first-person seat: ejection seat, side
 * consoles with their control panels, tub walls and sills, floor, rudder pedals,
 * head-up display housing, rear-view mirrors and, on two-seaters, the rear cockpit.
 * Built only for the player's own aircraft while the cockpit view is open (the
 * same lifetime as galleryCabin), so other aircraft and the exterior cost nothing.
 * Two levels of detail: 0 (full) and 1 (phones / low graphics: fewer segments,
 * no legends, fasteners or harness hardware). Everything is merged into one
 * vertex-coloured mesh plus one glass and one mirror mesh, so the whole interior
 * is three draw calls.
 *
 * Seat-node frame: +Z forward, +Y up, +X the pilot's left, eye ~0.038 m above. */
import * as T from 'three';
import {Part} from './kit';
import {interiorOf,type Interior,type Module,type Hud,type Mirror,type Palette} from './cockpitInteriorSpecs';
import {HUDS} from './hudSymbology';
import {HERITAGE_BASE} from './heritageCabins';
import {specOf} from './galleryCabinSpecs';

/** Where the airframe's cockpit opening is, relative to the seat node (set by canopyAndCockpit). */
export type CabinFit={wallL:number;wallR:number;sill:number;floor:number;zFront:number;zRear:number;rear?:[number,number,number];
 /** side-by-side types (Su-34, T-4): the other crew seat, to the pilot's right */
 other?:[number,number,number]};
export type HudPose={x:number;y:number;z:number;rotX:number;w:number;h:number};
export type Detail=0|1;
export const FALLBACK:CabinFit={wallL:.4,wallR:-.4,sill:-.3,floor:-.85,zFront:1,zRear:-1};

/** Tiny deterministic random source so every build of a type looks the same. */
function rng(seed:string){let h=2166136261;for(const ch of seed)h=Math.imul(h^ch.charCodeAt(0),16777619);
 return ()=>{h=Math.imul(h^h>>>15,2246822507);h=Math.imul(h^h>>>13,3266489909);return ((h^=h>>>16)>>>0)/4294967296;};}

const NUT=0x8c9095,BAT=0xcfd1cc,KNOB=0x18191a,SKIRT=0x111213,RED=0xb3261e,YEL=0xe2b21f,BLK=0x121212,STEEL=0x7a7f83,LCD=0x3f8a4a;

/** Vertex-coloured mesh kit with a current placement matrix. */
class Kit{
 part=new Part();frame=new T.Matrix4();
 constructor(readonly m:T.Material,readonly d:Detail){}
 put(g:T.BufferGeometry,col:number){g.applyMatrix4(this.frame);this.part.add(this.m,g,col);}
 box(w:number,h:number,d:number,x:number,y:number,z:number,col:number,rx=0,ry=0,rz=0){
  this.put(new T.BoxGeometry(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),col);}
 /** Upright cylinder standing on y (base at y). */
 cyl(r0:number,r1:number,h:number,x:number,y:number,z:number,col:number,seg=12,rx=0,rz=0){
  this.put(new T.CylinderGeometry(r1,r0,h,this.d?Math.max(5,seg>>1):seg).translate(0,h/2,0).rotateX(rx).rotateZ(rz).translate(x,y,z),col);}
 /** Rounded block (extruded rounded rectangle, w x h in XY, depth d along Z). */
 pad(w:number,h:number,d:number,r:number,col:number,mx:T.Matrix4){
  const s=new T.Shape(),a=w/2,b=h/2;r=Math.min(r,a*.9,b*.9);
  s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);
  s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
  const bv=Math.min(r*.6,d*.35);
  const g=new T.ExtrudeGeometry(s,{depth:Math.max(.001,d-2*bv),bevelEnabled:this.d===0,bevelSize:bv,bevelThickness:bv,bevelSegments:2,curveSegments:this.d?2:4});
  g.translate(0,0,-(d-2*bv)/2);this.put(g.applyMatrix4(mx),col);}
 /** Side profile given as [z,y] points, extruded across the cockpit (x) with rounded edges. */
 prof(pts:[number,number][],w:number,col:number,x=0,bevel=.004){
  const s=new T.Shape(pts.map(([z,y])=>new T.Vector2(-z,y))),b=this.d?0:bevel;
  this.put(new T.ExtrudeGeometry(s,{depth:w-2*b,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:4}).translate(0,0,-(w-2*b)/2).rotateY(Math.PI/2).translate(x,0,0),col);}
 tube(pts:T.Vector3[],r:number,col:number,seg=16){
  this.put(new T.TubeGeometry(new T.CatmullRomCurve3(pts),this.d?Math.max(4,seg>>1):seg,r,this.d?4:6,false),col);}
}

// ---------------------------------------------------------------- ejection seats
/** Seat placement: the back cushion's front face passes through a point behind the
 * head, and the seat reference point sits 0.78 m under the eye. */
function seatGeometry(k:Kit,s:Interior,p:Palette,ox:number,oy:number,oz:number,low:boolean,floor:number){
 const r=s.recline,yS=-.78,zS=-.23+.72*Math.tan(r);
 const back=new T.Matrix4().makeBasis(new T.Vector3(1,0,0),new T.Vector3(0,Math.cos(r),-Math.sin(r)),new T.Vector3(0,Math.sin(r),Math.cos(r))).setPosition(ox,oy+yS,oz+zS);
 const pa=6*Math.PI/180;
 const pan=new T.Matrix4().makeBasis(new T.Vector3(1,0,0),new T.Vector3(0,Math.cos(pa),-Math.sin(pa)),new T.Vector3(0,Math.sin(pa),Math.cos(pa))).setPosition(ox,oy+yS,oz+zS);
 const sHead=.73/Math.cos(r),top=sHead+.17;
 const at=(m:T.Matrix4,x:number,y:number,z:number)=>new T.Matrix4().makeTranslation(x,y,z).premultiply(m);
 const old=k.frame;
 // cushions
 k.pad(.39,.42,.075,.03,p.cushion,at(pan,0,-.035,.23).multiply(new T.Matrix4().makeRotationX(-Math.PI/2)));
 k.pad(.38,sHead-.16,.07,.03,p.cushion,at(back,0,.06+(sHead-.16)/2,-.035));
 k.pad(.25,.15,.06,.035,p.cushion,at(back,0,sHead,-.005));
 k.frame=pan;
 // seat bucket sides, survival kit under the pan, leg guards
 const sideH=Math.min(.15,yS-floor+.04);
 for(const u of [-1,1]){
  k.box(.028,sideH,.47,u*.218,.045-sideH/2,.22,p.seatFrame);k.box(.02,.05,.1,u*.21,-.03,.44,p.seatFrame);
  // raised side bolsters of the pan cushion
  k.pad(.045,.4,.04,.015,p.cushion,new T.Matrix4().makeRotationX(-Math.PI/2).setPosition(u*.18,.012,.23));
 }
 // survival kit fills the space from the pan down to the cockpit floor
 const kit=yS-floor-.09;if(kit>.01)k.box(.36,kit,.4,0,-.075-kit/2,.21,0x55594c);k.box(.37,.012,.41,0,-.075,.21,p.seatFrame);
 if(s.seat==='aces2'){
  // ACES II: yellow-and-black ejection handles on both sides of the seat front
  for(const u of [-1,1]){
   const pts=[new T.Vector3(u*.205,.0,.31),new T.Vector3(u*.235,.045,.33),new T.Vector3(u*.235,.06,.39),new T.Vector3(u*.205,.02,.41)];
   k.tube(pts,.009,YEL,14);
   if(!low)for(let i=0;i<3;i++)k.box(.021,.006,.012,u*.235,.052,.345+i*.018,BLK);
  }
  // emergency manual chute handle on the left side, seat adjust switch on the right
  k.box(.03,.02,.06,.24,-.02,.12,0x3d4136);k.box(.012,.035,.012,.255,-.01,.12,YEL);
  k.box(.022,.018,.03,-.235,.0,.08,BLK);
 }
 if(s.seat==='mk14'||s.seat==='mk7'||s.seat==='mk16'||s.seat==='mk10'){
  // Martin-Baker style: one yellow-and-black firing handle on the front of the seat bucket,
  // between the pilot's knees, and the leg-restraint line snubbers either side
  const pts=[new T.Vector3(-.045,-.02,.455),new T.Vector3(-.04,.035,.48),new T.Vector3(.04,.035,.48),new T.Vector3(.045,-.02,.455)];
  k.tube(pts,.009,YEL,14);if(!low)for(let i=0;i<3;i++)k.box(.012,.009,.02,-.025+i*.025,.038,.48,BLK);
  for(const u of [-1,1])k.box(.03,.035,.03,u*.15,-.03,.46,0x3b3f3a);
  k.box(.3,.03,.03,0,-.035,.465,p.seatFrame);
 }
 if(s.seat==='k36'){
  // K-36D: a pair of yellow-and-black ejection handles on the front of the seat pan,
  // leg-restraint garters and the hard pan edge
  for(const u of [-1,1]){
   const pts=[new T.Vector3(u*.11,.0,.44),new T.Vector3(u*.12,.05,.46),new T.Vector3(u*.175,.06,.46),new T.Vector3(u*.19,.015,.44)];
   k.tube(pts,.01,YEL,14);
   if(!low)for(let i=0;i<3;i++)k.box(.012,.008,.024,u*(.13+i*.022),.058,.46,BLK);
   k.box(.05,.012,.03,u*.1,-.01,.47,0x3b3f3a);
  }
  k.box(.3,.03,.03,0,-.01,.47,p.seatFrame);
 }
 k.frame=back;
 // guide rails, catapult tube and back structure behind the cushion
 for(const u of [-1,1]){k.box(.03,top,.07,u*.2,top/2,-.09,p.seatFrame);k.box(.045,top*.9,.03,u*.13,top*.46,-.15,0x3a3c3d);}
 k.box(.11,top*.85,.06,0,top*.44,-.15,0x2f3132);
 // head box (parachute container) with its drogue lid
 k.pad(.37,.3,.21,.04,p.seatFrame,new T.Matrix4().makeTranslation(0,top-.15,-.13));
 k.pad(.31,.07,.18,.03,0x3b3e3f,new T.Matrix4().makeTranslation(0,top-.01,-.135));
 if(s.seat==='aces2'){
  // the two pitot booms on the upper corners of the ACES II head box
  for(const u of [-1,1]){k.cyl(.007,.005,.12,u*.19,top-.06,-.06,STEEL,8,Math.PI/2.4);k.cyl(.012,.012,.03,u*.19,top-.07,-.07,0x333536,8);}
  // inertia reel and shoulder harness emerging from the head box
  k.box(.12,.04,.05,0,sHead-.12,-.06,0x303233);
 }
 if(s.seat==='mk14'){
  // NACES head box: two canopy breakers on top and the drogue-gun housing
  for(const u of [-1,1])k.cyl(.012,.003,.09,u*.085,top+.03,-.1,STEEL,8,-.25);
  k.box(.08,.05,.06,0,top-.06,-.26,0x2a2c2c);
 }
 if(s.seat==='mk7'){
  // Mk 7: the face-curtain handle loop over the head box, canopy breakers either side
  k.tube([new T.Vector3(-.09,top+.015,-.04),new T.Vector3(-.08,top+.05,.0),new T.Vector3(.08,top+.05,.0),new T.Vector3(.09,top+.015,-.04)],.011,YEL,16);
  if(!low)for(let i=0;i<4;i++)k.box(.02,.024,.024,-.06+i*.04,top+.05,.0,BLK);
  for(const u of [-1,1])k.cyl(.01,.003,.07,u*.15,top+.02,-.12,STEEL,8,-.2);
 }
 if(s.seat==='mk10'){
  // Mk 10: tall drogue container with canopy breakers and the top firing handle loop at the front
  k.pad(.3,.1,.16,.03,p.seatFrame,new T.Matrix4().makeTranslation(0,top+.04,-.14));
  for(const u of [-1,1])k.cyl(.011,.003,.08,u*.12,top+.08,-.11,STEEL,8,-.25);
  k.tube([new T.Vector3(-.075,top+.0,-.03),new T.Vector3(-.065,top+.035,.01),new T.Vector3(.065,top+.035,.01),new T.Vector3(.075,top+.0,-.03)],.01,YEL,14);
  if(!low)for(let i=0;i<3;i++)k.box(.02,.022,.022,-.04+i*.04,top+.035,.01,BLK);
 }
 if(s.seat==='mk16'){
  // Mk 16 / US16E: slim head box, wide shoulder side panels
  for(const u of [-1,1])k.pad(.03,.34,.18,.012,p.seatFrame,new T.Matrix4().setPosition(u*.215,sHead-.18,-.05));
 }
 if(s.seat==='k36'){
  // the wide K-36 head box: side head shields ("ears"), arm-restraint panels along the back,
  // and the two telescopic stabiliser booms stowed on top
  for(const u of [-1,1]){
   k.pad(.035,.22,.16,.015,p.seatFrame,new T.Matrix4().makeRotationY(u*.18).setPosition(u*.2,sHead+.02,-.04));
   k.box(.02,sHead*.55,.09,u*.215,sHead*.38,-.02,0x3a3f3c);
   k.cyl(.013,.011,.26,u*.1,top-.04,-.2,STEEL,8,-Math.PI/2.2);
  }
  k.box(.14,.035,.1,0,top+.012,-.16,0x2a2c2c);
 }
 // shoulder straps and lap belt lying on the empty seat
 const strap=0x40442f;
 for(const u of [-1,1]){
  k.box(.045,sHead-.18,.006,u*.075,(sHead-.18)/2+.04,.004,strap);
  if(!low){k.box(.05,.035,.012,u*.075,.1,.01,STEEL);}
 }
 k.frame=pan;
 for(const u of [-1,1]){k.box(.05,.006,.22,u*.13,.003,.2,strap,0,u*.5);if(!low)k.box(.055,.012,.04,u*.08,.008,.29,STEEL);}
 k.frame=old;
}

// ---------------------------------------------------------------- console panels
function legend(k:Kit,x:number,z:number,w:number){if(k.d===0)k.box(w,.0006,.0028,x,.0003,z,0xe4e2d6);}
function toggle(k:Kit,x:number,z:number,lean:number){k.cyl(.0055,.0055,.004,x,0,z,NUT,6);k.cyl(.0022,.0016,.017,x,.003,z,BAT,6,lean);}
function knob(k:Kit,x:number,z:number,r:number){
 k.cyl(r*1.3,r*1.3,.003,x,0,z,SKIRT,14);k.cyl(r,r*.92,.017,x,.002,z,KNOB,14);
 k.box(.0015,.0012,r*1.1,x,.0195,z+r*.25,0xdedbcf);}
function button(k:Kit,x:number,z:number,w:number,col=0x2a2c2d){k.box(w,.006,w,x,.003,z,col);k.box(w*.7,.0008,w*.25,x,.0064,z,0xbab8ae);}
function guarded(k:Kit,x:number,z:number){toggle(k,x,z,.3);k.box(.016,.012,.028,x,.011,z-.004,RED,-.25);}
function screen(k:Kit,x:number,z:number,w:number,d:number){k.box(w+.006,.005,d+.006,x,.0025,z,0x0b0c0c);k.box(w,.0012,d,x,.0055,z,LCD);}

/** Panel content in the module's own frame: x across, z along, y up from the plate. */
function dressModule(k:Kit,mod:Module,w:number,len:number,rand:()=>number){
 const hw=w/2-.014,hl=len/2-.012,cols=(n:number)=>Array.from({length:n},(_,i)=>-hw+(i+.5)*(2*hw/n));
 const rowsFor=(pitch:number)=>Math.max(1,Math.floor((2*hl)/pitch));
 const rowZ=(n:number)=>Array.from({length:n},(_,i)=>-hl+(i+.5)*(2*hl/n));
 switch(mod.kind){
  case 'switch':{for(const z of rowZ(rowsFor(.032)))for(const x of cols(Math.max(2,Math.floor(w/.032)))){if(rand()<.82)toggle(k,x,z,rand()<.5?-.35:.35);legend(k,x,z-.011,.014);}break;}
  case 'guard':{const zs=rowZ(rowsFor(.04));zs.forEach((z,i)=>cols(Math.max(2,Math.floor(w/.04))).forEach((x,j)=>{if((i+j)%2===0)guarded(k,x,z);else toggle(k,x,z,.35);legend(k,x,z-.014,.016);}));break;}
  case 'knob':{const n=Math.max(2,Math.floor(w/.045));const zs=rowZ(rowsFor(.05));zs.forEach((z,i)=>cols(n).forEach((x,j)=>{if((i+j)%3===2)toggle(k,x,z,.35);else knob(k,x,z,.0085+rand()*.004);legend(k,x,z-.016,.018);}));break;}
  case 'lights':{for(const z of rowZ(rowsFor(.032)))for(const x of cols(Math.max(3,Math.floor(w/.03))))knob(k,x,z,.006);break;}
  case 'mixed':{const zs=rowZ(rowsFor(.036));zs.forEach((z,i)=>cols(Math.max(3,Math.floor(w/.034))).forEach((x,j)=>{if(i%2===0)knob(k,x,z,.0075);else toggle(k,x,z,-.35);}));break;}
  case 'radio':{
   screen(k,0,hl-.016,w*.45,.016);
   const zs=rowZ(Math.max(1,rowsFor(.035)-1)).map(z=>z-.012);
   zs.forEach((z,i)=>cols(4).forEach((x,j)=>{if(i===0||j%2===0)knob(k,x,z,i===0?.011:.0075);else toggle(k,x,z,.35);}));break;}
  case 'keypad':{for(const z of rowZ(Math.min(4,rowsFor(.018))))for(const x of cols(Math.min(4,Math.floor(w/.022))))button(k,x,z,.014);break;}
  case 'oxy':{
   // oxygen regulator: flow blinker, pressure gauge and the three levers
   k.cyl(.02,.02,.004,-w*.2,0,hl*.25,0x0e0f0f,16);k.cyl(.017,.017,.0012,-w*.2,.004,hl*.25,0xe8e5d8,16);k.cyl(.015,.015,.0016,-w*.2,.0045,hl*.25,0x101112,16);
   k.cyl(.012,.012,.004,w*.18,0,hl*.3,0x0e0f0f,12);k.box(.012,.0015,.012,w*.18,.004,hl*.3,0xf0f0f0);
   for(const [i,col] of [[0,0x2b2d2e],[1,0x2b2d2e],[2,RED]] as const)k.box(.012,.014,.03,-hw+.02+i*.028,.008,-hl*.45,col,.2);
   break;}
  case 'fuel':{knob(k,-w*.18,hl*.2,.016);guarded(k,w*.18,hl*.3);toggle(k,w*.06,-hl*.45,.35);toggle(k,w*.28,-hl*.45,-.35);legend(k,-w*.18,-hl*.4,.03);break;}
  case 'trim':{
   // roll and pitch trim wheels, trim disconnect switch
   k.put(new T.CylinderGeometry(.018,.018,.008,k.d?8:16).rotateZ(Math.PI/2).translate(-w*.15,.006,hl*.2),0x202223);
   k.put(new T.CylinderGeometry(.018,.018,.008,k.d?8:16).rotateX(Math.PI/2).rotateY(Math.PI/2).translate(w*.15,.006,hl*.2),0x202223);
   toggle(k,0,-hl*.5,.35);break;}
  case 'display':{screen(k,0,hl*.25,w*.55,len*.32);for(const x of cols(3))button(k,x,-hl*.55,.012);break;}
  case 'throttle':{
   // throttle quadrant slot: the lever itself is drawn by galleryControls
   k.box(.018,.006,len*.84,-.03,.003,0,0x0d0d0d);for(const u of [-1,1])k.box(.006,.008,len*.86,-.03+u*.013,.004,0,0x3a3d3f);
   for(let i=0;i<5;i++)k.box(.012,.0008,.0025,-.052,.0004,-len*.38+i*len*.19,0xe4e2d6);
   if(w>.12)for(const z of [-len*.3,len*.3])toggle(k,hw-.012,z,.35);break;}
  case 'stick':case 'blank':{k.box(w*.4,.0008,.02,0,.0004,0,0x2e3132);break;}
 }
}

function consoleSide(k:Kit,s:Interior,fit:CabinFit,side:1|-1,z0:number,z1:number,mods:Module[],seed:string,plain:boolean,innerAt?:number){
 const p=s.palette,wall=side>0?fit.wallL:fit.wallR,outer=Math.abs(wall)-.008;
 let inner=innerAt??Math.max(s.consoleIn,Math.abs(wall)-.24);if(outer-inner<.11)inner=outer-.11;
 const w=outer-inner,cx=side*(inner+outer)/2,top=s.consoleY,tilt=side*.1;
 // body from the floor to the panel tops, with a dark edge strip facing the pilot
 const h=top-.012-fit.floor;
 k.box(w,h,z1-z0,cx,fit.floor+h/2,(z0+z1)/2,p.console);
 k.box(.006,.022,z1-z0,side*(inner-.002),top-.03,(z0+z1)/2,0x2b2e30);
 // forward end rises into the instrument panel's side wing
 k.box(w,.05,.04,cx,top+.005,z1-.02,p.console,0,0,tilt);
 const rand=rng(seed);let z=z1-.04;
 const old=k.frame;
 const anchor:Partial<Record<Module['kind'],number>>={throttle:s.throttleZ??.12,stick:.2};
 for(const mod of mods){
  // the throttle quadrant and side-stick pad sit under the levers that galleryControls draws
  const at=anchor[mod.kind];
  if(at!==undefined&&z-mod.len/2>at+.005){
   const gap=z-(at+mod.len/2),gz=z-gap/2;
   k.frame=new T.Matrix4().makeRotationZ(tilt).setPosition(cx,top-.012+.004,gz).premultiply(old);
   k.box(w-.006,.008,gap-.004,0,0,0,p.plate);z-=gap;
  }
  if(z-mod.len<z0+.01)break;
  const mz=z-mod.len/2;
  k.frame=new T.Matrix4().makeRotationZ(tilt).setPosition(cx,top-.012+.004,mz).premultiply(old);
  k.box(w-.006,.008,mod.len-.004,0,0,0,p.plate);
  k.frame=new T.Matrix4().makeRotationZ(tilt).setPosition(cx,top-.012+.008,mz).premultiply(old);
  if(k.d===0)for(const u of [-1,1])for(const v of [-1,1])k.cyl(.0035,.0035,.0012,u*(w/2-.008),0,v*(mod.len/2-.008),0x4a4d4f,6);
  if(!plain)dressModule(k,mod,w-.006,mod.len-.004,rand);
  z-=mod.len;
 }
 k.frame=old;
}

// ---------------------------------------------------------------- tub, pedals, HUD, mirrors
function tub(k:Kit,s:Interior,fit:CabinFit,zFrontPanel:number,wells:number[]=[0]){
 const p=s.palette,z0=fit.zRear,z1=fit.zFront,L=z1-z0,mid=(z0+z1)/2,span=fit.wallL-fit.wallR,cx=(fit.wallL+fit.wallR)/2;
 k.box(span,.012,L,cx,fit.floor-.006,mid,p.floor);
 if(k.d===0)for(let z=z0+.08;z<z1-.05;z+=.06)k.box(span*.5,.002,.012,cx,fit.floor+.001,z,0x2f3233);
 for(const side of [1,-1] as const){
  const x=side>0?fit.wallL:fit.wallR,hw=fit.sill-fit.floor;
  k.box(.012,hw,L,x-side*.006,fit.floor+hw/2,mid,p.tub);
  // frames and stringers on the wall above the consoles
  if(k.d===0)for(let z=z0+.05;z<z1;z+=.11)k.box(.012,fit.sill-s.consoleY,.016,x-side*.014,(fit.sill+s.consoleY)/2,z,0x4e5355);
  k.box(.006,.012,L,x-side*.016,s.consoleY+.07,mid,0x4e5355);
  // padded canopy sill rail
  k.box(.05,.034,L*.92,x-side*.022,fit.sill-.014,mid,p.sill);
 }
 // rear bulkhead behind the seat(s)
 k.box(span,fit.sill-fit.floor+.12,.016,cx,(fit.sill+fit.floor+.12)/2,z0+.008,p.tub);
 // a tub that stops level with the panel is carried on to a bulkhead behind it, or one sees the ground past the rudder pedals
 if(z1<zFrontPanel+.16){const e=zFrontPanel+.42,n=e-z1,zm=(e+z1)/2,hw=fit.sill-fit.floor;
  k.box(span,hw,.016,cx,fit.floor+hw/2,e,p.tub);k.box(span,.012,n,cx,fit.floor-.006,zm,p.floor);for(const x of [fit.wallL,fit.wallR])k.box(.012,hw,n,x,fit.floor+hw/2,zm,p.tub);}
 // front foot well below the instrument panel: knee panel, side walls and rudder pedals
 const zk=zFrontPanel+.05,top=-.3,bot=fit.floor+.27;
 for(const wx of wells){
 const ww=Math.min(.33,fit.wallL-.015-wx,wx-fit.wallR-.015);
 k.box(2*ww,top-bot,.03,wx,(top+bot)/2,zk,0x2a2d2f);
 for(const u of [-1,1]){k.box(.02,top-fit.floor,.3,wx+u*ww,(top+fit.floor)/2,zk+.12,p.tub);}
 k.box(2*ww,.012,.32,wx,fit.floor+.005,zk+.14,p.floor);
 const zp=zk+.13;
 for(const u of [-1,1]){
  const x=wx+u*.13;
  k.box(.016,.18,.016,x,fit.floor+.11,zp+.03,STEEL,-.25);
  k.box(.085,.15,.018,x,fit.floor+.13,zp-.02,0x2f3233,-.45);
  if(k.d===0)for(let i=0;i<4;i++)k.box(.07,.004,.004,x,fit.floor+.08+i*.03,zp-.03-i*.014,0x18191a,-.45);
 }
 }
}

/** Side-by-side types: the second crew seat to the pilot's right, its panel, the shared centre
 * pedestal between the seats and its own outboard console. */
function sideSeat(k:Kit,s:Interior,fit:CabinFit,z0:number,z1:number,depth:number,panelTop:number){
 if(!fit.other)return;
 const [ox,oy,oz]=fit.other;
 seatGeometry(k,s,s.palette,ox,oy,oz,true,fit.floor-oy);
 const mid=-ox/2;
 // centre pedestal: from the pilot's right hip to the other seat's left hip
 consoleSide(k,s,{...fit,wallR:-(Math.abs(ox)-s.consoleIn+.008)},-1,z0,z1,s.right,s.id+'C',false,s.consoleIn);
 void mid;
 // the other seat's outboard console and instrument panel
 consoleSide(k,{...s,consoleIn:Math.abs(ox)+s.consoleIn},fit,-1,z0,z1,s.left.filter(m=>m.kind!=='throttle'),s.id+'O',true);
 // static copy of the other pilot's yoke or stick (the live one is the player's, drawn by galleryControls)
 if(s.otherControl==='yoke'){
  k.box(.06,.42,.06,ox,fit.floor+.21,.4,0x2f3436,.12);
  k.tube([new T.Vector3(ox-.17,-.22,.33),new T.Vector3(ox-.15,-.3,.35),new T.Vector3(ox-.05,-.34,.36),new T.Vector3(ox+.05,-.34,.36),new T.Vector3(ox+.15,-.3,.35),new T.Vector3(ox+.17,-.22,.33)],.016,0x3a3f42,20);
  k.box(.08,.06,.05,ox,-.33,.37,0x2a2e30);
  for(const u of [-1,1])k.box(.03,.06,.03,ox+u*.17,-.2,.33,0x1c1e20);
 }else if(s.otherControl==='stick'){
  k.box(.1,.01,.1,ox,fit.floor+.005,.34,0x2b2f32);
  k.cyl(.04,.012,.1,ox,fit.floor+.01,.34,0x111213,12);
  k.cyl(.011,.009,.3,ox,fit.floor+.08,.34,0x7d8387,10,-.12);
  k.cyl(.02,.018,.11,ox,fit.floor+.37,.31,0x1a1b1c,12,-.2);
 }
 if(specOf(s.id)?.shape?.crest)return; // the board itself runs across to the other seat
 const n=Math.max(1,s.rear?.screens??2),w=.6,pitch=w/n;
 k.box(w+.04,.26,.08,ox,panelTop-.13,depth+.04,s.palette.plate);
 k.box(w+.06,.03,.2,ox,panelTop+.01,depth+.08,0x2a2d2f);
 for(let i=0;i<n;i++){const x=ox-w/2+pitch*(i+.5);k.box(pitch*.84,.13,.01,x,panelTop-.11,depth-.002,0x0b0c0c);k.box(pitch*.68,.1,.002,x,panelTop-.11,depth-.008,0x2d5a3a);}
}

/** Types whose cockpits really carry an angle-of-attack indexer beside the sight or head-up display. */
const INDEXER=new Set(['f16a','f16b','f16c','f16d','fa18e','f14d','f4e','f5e','f20','f111','a4','a6','a7','f8','av8b','su33','j15']);
/** The Soviet and early Western optical sights have their own shapes; everything else is a head-up display. */
const SIGHT:Record<string,'asp'|'asp17'|'usgun'>={mig15:'asp',mig17:'asp',mig19:'asp',mig21:'asp',su7:'asp',su9:'asp',su15:'asp',mig23:'asp17',mig25:'asp17',mig27:'asp17',su17:'asp17',su25:'asp17',yak38:'asp17',
 f86:'usgun',f100:'usgun',f101:'usgun',f102:'usgun',f104:'usgun',f105:'usgun',f106:'usgun',f8:'usgun',a4:'usgun',f4e:'usgun',f5e:'usgun',f111:'usgun',a6:'usgun',meteorf8:'usgun',mirage3c:'usgun'};
const INK=0x17191a,EDGE=0x2b2e30,GRIPS=0x0c0d0d;

function hudUnit(k:Kit,h:Hud,depth:number,glare:number,id=''):HudPose{
 const [bw,bh,bd]=h.base,zb=depth+.005,z0=zb-bd/2,z1=zb+bd/2;
 const kind=SIGHT[id]??SIGHT[HERITAGE_BASE[id]??''];
 const y=glare+h.lift,z=depth-.025,a=-h.tilt;
 const cw=h.w/2+.004,ch=h.h/2+.004;
 const local=(px:number,py:number,pz=0)=>new T.Vector3(px,py*Math.cos(a)-pz*Math.sin(a),py*Math.sin(a)+pz*Math.cos(a)).add(new T.Vector3(0,y,z));
 /** thin flat bar between two points of the glass plane, d deep along the line of sight */
 const bar=(p:T.Vector3,q:T.Vector3,w:number,d:number,col:number)=>{
  const dir=q.clone().sub(p),len=dir.length(),m=new T.Matrix4().lookAt(p,q,new T.Vector3(0,0,1));
  k.put(new T.BoxGeometry(w,d,len).applyMatrix4(m.setPosition(p.clone().add(q).multiplyScalar(.5))),col);
 };
 if(kind){
  const low=k.d===1,sg=low?12:28;
  // mounting bracket and sight head: cast body with a round collimator lens looking up at the reflector
  k.prof([[z0+.01,glare-.012],[z0,glare+bh*.35],[z0+.008,glare+bh*.78],[z0+.03,glare+bh],[z1-.02,glare+bh*.92],[z1,glare+bh*.3],[z1,glare-.012]],bw*(kind==='asp17'?1:.72),0x1d2021,0,.006);
  k.put(new T.CylinderGeometry(bw*.27,bw*.3,.022,sg).translate(0,glare+bh+.008,zb-.008),0x101212);
  k.put(new T.TorusGeometry(bw*.265,.0035,6,sg).rotateX(Math.PI/2).translate(0,glare+bh+.02,zb-.008),0x3c4143);
  k.put(new T.CylinderGeometry(bw*.245,bw*.245,.002,sg).translate(0,glare+bh+.0185,zb-.008),0x24424a);
  // gyro motor housings across the body (ASP family) or the film magazine box (US sights)
  if(kind==='usgun'){
   k.prof([[z0+.004,glare+.004],[z0-.006,glare+bh*.5],[z0+.004,glare+bh*.8],[z0+.02,glare+bh*.8],[z0+.02,glare+.004]],bw*.5,0x26292a,0,.003);
   for(const u of [-1,1])k.put(new T.CylinderGeometry(.012,.012,.016,sg).rotateZ(Math.PI/2).translate(u*(bw*.36+.006),glare+bh*.45,zb),0x0d0e0e);
  }else{
   for(const u of [-1,1]){
    k.put(new T.CylinderGeometry(bh*.3,bh*.3,bw*.2,sg).rotateZ(Math.PI/2).translate(u*(bw*.36+bw*.08),glare+bh*.42,zb-.004),0x1a1d1e);
    k.put(new T.CylinderGeometry(bh*.24,bh*.24,.004,sg).rotateZ(Math.PI/2).translate(u*(bw*.46+bw*.085),glare+bh*.42,zb-.004),0x454a4c);
    k.put(new T.CylinderGeometry(bh*.33,bh*.33,.005,sg).rotateZ(Math.PI/2).translate(u*(bw*.37),glare+bh*.42,zb-.004),0x3a3f40);
   }
   // range drum with its white scale on the pilot's side, focus and brightness knobs
   if(!low)for(let i=0;i<7;i++)k.box(.0012,.0045,.0008,-.016+i*.0053,glare+bh*.62,z0-.0005,0xe8e4d6);
   k.box(.044,.011,.002,0,glare+bh*.45,z0+.0005,0x0b0c0c);
   for(const u of [-1,1])k.put(new T.CylinderGeometry(.0065,.0075,.009,low?8:14).rotateX(Math.PI/2).translate(u*.021,glare+bh*.24,z0-.002),0x2f3335);
  }
  // padded crash roll facing the pilot
  k.put(new T.CapsuleGeometry(.0095,bw*.56,low?2:4,low?6:12).rotateZ(Math.PI/2).translate(0,glare+bh*.9,z0+.004),0x0e0f0f);
  // reflector glass in a light alloy clip frame
  const arm=.0055;
  for(const u of [-1,1]){bar(new T.Vector3(u*cw*.92,glare+bh*.72,zb-.012),local(u*cw,-ch*.7),arm,.012,0x1b1e1f);bar(local(u*cw,-ch*.72),local(u*cw,ch),arm,.006,0x2e3233);}
  bar(local(-cw,-ch),local(cw,-ch),.004,.006,0x2e3233);
  if(kind!=='asp')bar(local(-cw,ch),local(cw,ch),.0035,.005,0x2e3233);
 }else{
  // ---- head-up display: optics housing sunk into the glare shield, big exit lens, slim combiner frame
  const low2=k.d===1,fl=bw*.5,lens=Math.min(bw*.42,bd*.46);
  k.prof([[z0+.012,glare-.02],[z0,glare+bh*.42],[z0+.006,glare+bh*.86],[z0+.02,glare+bh],[z1-.012,glare+bh*.86],[z1+.02,glare+bh*.2],[z1+.02,glare-.02]],bw,INK,0,.006);
  for(const u of [-1,1]){ // shoulder fairings blend the housing into the shield
   k.prof([[z0+.02,glare-.02],[z0+.01,glare+bh*.3],[z0+.03,glare+bh*.55],[z1,glare+bh*.4],[z1+.01,glare-.02]],bw*.16,0x131516,u*(fl+bw*.07),.005);
  }
  // control face: recessed plate with its screws, mode knobs and a row of small keys; round camera window on the right
  {const fy=glare+bh*.5,fz=z0-.0035,w=bw*.78,hh=Math.min(.05,bh*.52);
   k.box(w,hh,.003,0,fy,fz+.001,0x222628);k.box(w*.985,hh*.94,.003,0,fy,fz,0x101213);
   const hh0=[...id].reduce((a,c)=>(a*33+c.charCodeAt(0))>>>0,5),nk=3+hh0%4,flip=hh0>>3&1?-1:1;
   if(!low2){for(const u of [-1,1])for(const v of [-1,1])k.put(new T.CylinderGeometry(.0026,.0026,.003,8).rotateX(Math.PI/2).translate(u*w*.465,fy+v*hh*.36,fz-.001),0x6b7072);
    for(const u of hh0>>4&1?[-.34,-.22]:[-.33])k.put(new T.CylinderGeometry(.0068,.008,.011,16).rotateX(Math.PI/2).translate(flip*u*w,fy,fz-.006),0x2c3032);
    for(let q=0;q<nk;q++){const kx=flip*(.07+(q-(nk-1)/2)*.075)*w;k.box(.0105,.0085,.005,kx,fy+hh*.13,fz-.002,0x3a3f41);k.box(.0085,.0014,.001,kx,fy-hh*.1,fz-.002,0x9a9c90);}
    k.put(new T.CylinderGeometry(.0085,.0095,.006,18).rotateX(Math.PI/2).translate(flip*w*.37,fy,fz-.003),0x1b1e1f);k.put(new T.CylinderGeometry(.006,.006,.001,18).rotateX(Math.PI/2).translate(flip*w*.37,fy,fz-.0065),0x1d3440);}}
  // exit lens in its recessed bezel, tilted towards the combiner
  const lm=new T.Matrix4().makeRotationX(.1).setPosition(0,glare+bh*.965,zb-.004),sg=k.d?14:36;
  k.put(new T.CylinderGeometry(lens*1.12,lens*1.16,.008,sg).scale(Math.min(1.35,bw*.44/lens),1,1).applyMatrix4(lm),0x090a0a);
  k.put(new T.CylinderGeometry(lens,lens,.002,sg).scale(Math.min(1.35,bw*.44/lens),1,1).translate(0,.0045,0).applyMatrix4(lm),0x17352c);
  // side arms: flat plates that widen into the housing
  for(const u of [-1,1]){
   const foot=new T.Vector3(u*Math.min(cw,fl*.98),glare+bh*.55,zb-.006),lo=local(u*cw,-ch*.94);
   bar(foot,lo,.005,.026,EDGE);bar(lo,local(u*cw,h.frame==='arch'?ch*.72:ch),.0042,h.frame==='box'?.014:.009,EDGE);
   if(!k.d){k.cyl(.003,.003,.002,u*(cw+.0025),glare+bh*.7,zb-.01,0x5b6062,8,0,Math.PI/2);}
  }
  if(h.frame==='arch'){
   const top=[...Array(13)].map((_,i)=>{const t=-1+i/6;return local(t*cw,ch*.72+ch*.3*Math.sqrt(Math.max(0,1-t*t*t*t)));});
   k.tube(top,.0021,EDGE,24);
  }else bar(local(-cw,ch),local(cw,ch),.0036,.007,EDGE);
  bar(local(-cw,-ch),local(cw,-ch),.003,.007,EDGE);
  // rubber bumper on the housing's top edge
  k.put(new T.CapsuleGeometry(.006,bw*.82,2,k.d?6:10).rotateZ(Math.PI/2).translate(0,glare+bh*.95,z0+.012),GRIPS);
 }
 if(INDEXER.has(id))for(const u of id.startsWith('f16')||id==='f5e'?[1,-1]:[1]){
  // angle-of-attack indexer: chevron, ring, chevron in a small hooded box (unlit; the live one is on the panel face)
  const ix=u*(bw/2+.034),iz=zb-.035;k.box(.02,.044,.02,ix,glare+.024,iz,0x141617);k.box(.023,.004,.03,ix,glare+.048,iz-.004,0x0c0d0d);
  for(let i=0;i<3;i++)k.box(.011,.0075,.0015,ix,glare+.037-i*.0125,iz-.0105,[0x1f4527,0x4d3a17,0x4a1c17][i]!);
 }
 return {x:0,y,z,rotX:a,w:h.w,h:h.h};
}

function rearCockpit(k:Kit,s:Interior,fit:CabinFit,low:boolean){
 if(!s.rear||!fit.rear)return;
 const [rx,ry,rz]=fit.rear;
 seatGeometry(k,s,s.palette,rx,ry,rz,true,fit.floor-ry);
 // rear instrument panel and coaming facing the back seat
 const zp=rz+.52,top=ry-.03;
 k.box(.62,.3,.08,rx,top-.15,zp+.04,s.palette.plate);
 k.box(.64,.035,.2,rx,top+.01,zp+.08,0x2a2d2f);
 if(s.rear.panel==='wso'||s.rear.screens){
  const n=Math.max(1,s.rear.screens),pitch=.56/n;
  for(let i=0;i<n;i++){const x=rx-.28+pitch*(i+.5);k.box(pitch*.86,.13,.01,x,top-.12,zp-.002,0x0b0c0c);k.box(pitch*.7,.1,.002,x,top-.12,zp-.008,0x2d5a3a);}
 }else{
  for(let i=0;i<5;i++)k.put(new T.CylinderGeometry(.038,.038,.01,k.d?10:18).rotateX(Math.PI/2).translate(rx-.22+i*.11,top-.12,zp-.004),0x101112);
 }
 const sub:CabinFit={...fit,zFront:zp,zRear:rz-.45,floor:fit.floor+(ry)};
 for(const side of [1,-1] as const)consoleSide(k,{...s,consoleY:ry+s.consoleY},sub,side,rz-.42,rz+.4,(side>0?s.left:s.right).filter(m=>m.kind!=='stick'&&m.kind!=='throttle'),s.id+'rear'+side,low);
}

function mirrorAt(k:Kit,glass:T.BufferGeometry[],mr:Mirror,mx:T.Matrix4){
 const o=new T.Matrix4().compose(new T.Vector3(mr.x,mr.y,mr.z),new T.Quaternion().setFromEuler(new T.Euler(mr.pitch,Math.PI+mr.yaw,0,'YXZ')),new T.Vector3(1,1,1)).premultiply(mx);
 const old=k.frame;k.frame=o;
 // local +Z faces the pilot: frame and bracket behind the glass
 k.box(mr.w+.01,mr.h+.01,.008,0,0,-.0045,0x202223);k.box(.02,.006,.014,0,mr.h/2+.006,-.01,0x202223);
 k.frame=old;
 glass.push(new T.PlaneGeometry(mr.w,mr.h).translate(0,0,.0005).applyMatrix4(o));
}

export type InteriorBuild={group:T.Group;hud?:HudPose;triangles:number;dispose():void};

/**
 * Build the interior on the local seat. depth and panelTop are galleryCabin's panel
 * placement; hinge is the canopy's opening part (mirrors fixed to the canopy follow it).
 * Hides the generic tub meshes while the detailed interior is shown.
 */
export function cockpitInterior(id:string,seat:T.Object3D,hinge:T.Object3D|undefined,depth:number,panelTop:number,detail:Detail=0,arch?:T.Vector3[]):InteriorBuild|undefined{
 const s=interiorOf(id);if(!s)return;
 const fit:CabinFit={...FALLBACK,...(seat.userData.cabinFit as CabinFit|undefined)};
 const low=detail===1;
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.18});
 const k=new Kit(mat,detail);
 tub(k,s,fit,depth,fit.other?[0,fit.other[0]]:[0]);
 seatGeometry(k,s,s.palette,0,0,0,low,fit.floor);
 const z0=Math.max(fit.zRear+.06,-.62),z1=Math.min(depth-.06,.44);
 consoleSide(k,s,fit,1,z0,z1,s.left,s.id+'L',false);
 if(fit.other)sideSeat(k,s,fit,z0,z1,depth,panelTop);
 else consoleSide(k,s,fit,-1,z0,z1,s.right,s.id+'R',false);
 const glare=panelTop+.014;
 const hud=HUDS[id]!==null&&s.hud&&hudUnit(k,s.hud,depth,glare,id);
 if(s.bowHandle&&!arch)k.tube([new T.Vector3(-.06,.2,.4),new T.Vector3(-.05,.17,.38),new T.Vector3(.05,.17,.38),new T.Vector3(.06,.2,.4)],.008,0x2b2d2e,10);
 rearCockpit(k,s,fit,true);
 const group=new T.Group();group.name='cockpit-interior:'+id;seat.add(group);
 k.part.build(group,false);
 // combiner glass and mirrors are separate materials (transparent / reflective)
 const owned:T.Material[]=[mat];const geos:T.BufferGeometry[]=[];
 if(s.hud&&hud){
  const gm=new T.MeshBasicMaterial({color:0x9fd7b8,transparent:true,opacity:.14,depthWrite:false,side:T.DoubleSide,fog:false});owned.push(gm);
  for(let i=0;i<s.hud.panes;i++){
   const g=new T.PlaneGeometry(s.hud.w,s.hud.h).rotateY(Math.PI).rotateX(hud.rotX).translate(0,hud.y,hud.z+i*.028);
   const pane=new T.Mesh(g,gm);pane.name='cockpit-hud-glass';pane.renderOrder=1;group.add(pane);
  }
 }
 if(s.hud&&hud){
  // shared mount for the instruments task's HUD symbology: origin at the glass centre, +Z towards the pilot
  const mount=new T.Object3D();mount.name='sh-hud-mount';mount.position.set(hud.x,hud.y,hud.z);
  mount.rotation.set(hud.rotX,Math.PI,0);mount.userData.w=s.hud.w;mount.userData.h=s.hud.h;group.add(mount);
 }
 const glassGeos:T.BufferGeometry[]=[];const canopyGlass:T.BufferGeometry[]=[];
 const mk=new Kit(mat,detail),ck=new Kit(mat,detail);
 let toHinge:T.Matrix4|undefined;
 if(hinge){seat.updateWorldMatrix(true,false);hinge.updateWorldMatrix(true,false);toHinge=new T.Matrix4().copy(hinge.matrixWorld).invert().multiply(seat.matrixWorld);}
 // canopy mirrors sit on brackets just inside the transparency: move each along its sight line onto the glass
 const glassParts:T.Object3D[]=[];const both=new T.MeshBasicMaterial({side:T.DoubleSide});
 const fixedParts:T.Object3D[]=[],eyeW=seat.localToWorld(new T.Vector3(0,.038,0)),sph=new T.Sphere();
 const proxy=(o:T.Mesh)=>{const t=new T.Mesh(o.geometry,both);t.matrixWorld.copy(o.matrixWorld);t.matrixAutoUpdate=false;return t;};
 hinge?.traverse(o=>{if(o instanceof T.Mesh&&!Array.isArray(o.material)&&o.material.transparent)glassParts.push(proxy(o));});
 // fixed mirrors go on the windscreen frame or glass: any airframe surface near the eye except the generic cabin
 seat.parent?.traverse(o=>{
  if(!(o instanceof T.Mesh)||o.userData.genericCabin||!o.visible||!o.geometry.attributes.position)return;
  for(let p:T.Object3D|null=o;p;p=p.parent)if(p===hinge||p===seat||p.userData.role==='lodfar'||p.name.startsWith('cockpit-interior'))return;
  if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
  sph.copy(o.geometry.boundingSphere!).applyMatrix4(o.matrixWorld);if(sph.distanceToPoint(eyeW)<1.2)fixedParts.push(proxy(o));
 });
 const eye=new T.Vector3(0,.038,0);
 // borrowed interiors (rigJets.ts AS) have no canopy frame to hang them on
 for(const mr0 of seat.userData.seatAs?[]:s.mirrors){
  let mr=mr0;
  if(arch){
   // on the windscreen arch itself: centre mirror under its crown, side mirrors on its shoulders
   const middle=Math.abs(mr.x)<.03,mr1=mr;let clear=false;
   for(const a of middle?[Math.PI/2]:[.68,.56,.44,.34]){
    const want=mr1.x>=0?a:Math.PI-a;let at=arch[0]!,d=9;
    for(const p of arch){const q=Math.abs(Math.atan2(p.y-.02,p.x)-want);if(q<d){d=q;at=p;}}
    const c=eye.clone().sub(at);c.z=0;c.normalize();
    mr={...mr1,canopy:false,x:at.x+c.x*(.026+mr1.h/2*Math.abs(c.y)+mr1.w/2*Math.abs(c.x)*.6),y:at.y+c.y*(.026+mr1.h/2),z:at.z-.03};
    // side mirrors slide down the frame until they no longer cover the sight glass
    if(middle||!hud||!s.hud||(Math.abs(mr.x)-mr.w/2)/mr.z>(s.hud.w/2+.012)/hud.z||(mr.y-mr.h/2-.038)/mr.z>(hud.y+s.hud.h/2-.038)/hud.z){clear=true;break;}
   }
   if(!clear)continue;
   if(hud&&s.hud&&Math.abs(mr.x)<.06&&(mr.y-mr.h/2-.038)/mr.z<(hud.y+s.hud.h/2-.038)/hud.z)continue; // it would cover the sight
   mirrorAt(mk,glassGeos,mr,new T.Matrix4());continue;
  }
  const targets=mr.canopy?glassParts:fixedParts;
  if(targets.length){
   const dir=new T.Vector3(mr.x,mr.y,mr.z).sub(eye).normalize();
   const o=seat.localToWorld(eye.clone()),d=seat.localToWorld(eye.clone().add(dir)).sub(o).normalize();
   const hit=new T.Raycaster(o,d,.05,2).intersectObjects(targets,false)[0];
   if(hit&&hit.distance>.25){const at=seat.worldToLocal(hit.point.clone()).sub(dir.clone().multiplyScalar(.035));mr={...mr,x:at.x,y:at.y,z:at.z};}
  }
  if(mr.canopy&&toHinge)mirrorAt(ck,canopyGlass,mr,toHinge);else mirrorAt(mk,glassGeos,mr,new T.Matrix4());
 }
 both.dispose();
 mk.part.build(group,false);
 const mirMat=new T.MeshStandardMaterial({color:0xb7c3cc,roughness:.06,metalness:1});owned.push(mirMat);
 const extra:T.Object3D[]=[];
 const addGlass=(list:T.BufferGeometry[],parent:T.Object3D)=>{
  if(!list.length)return;
  const merged=list.length===1?list[0]!:mergeAll(list);
  const mesh=new T.Mesh(merged,mirMat);mesh.name='cockpit-mirror';parent.add(mesh);if(parent!==group)extra.push(mesh);
 };
 addGlass(glassGeos,group);
 if(hinge&&canopyGlass.length){const cg=new T.Group();cg.name='cockpit-interior-canopy:'+id;ck.part.build(cg,false);hinge.add(cg);extra.push(cg);addGlass(canopyGlass,cg);}
 // hide the generic tub, seat and pilot built with the exterior while this one is shown
 const hidden:T.Object3D[]=[];
 seat.parent?.traverse(o=>{if(o.userData.genericCabin&&o.visible){o.visible=false;hidden.push(o);}});
 let triangles=0;
 const count=(o:T.Object3D)=>o.traverse(c=>{if(c instanceof T.Mesh){const g=c.geometry as T.BufferGeometry;triangles+=(g.index?g.index.count:g.attributes.position!.count)/3;}});
 count(group);extra.forEach(count);
 void geos;
 return {group,hud:hud||undefined,triangles,
  dispose(){
   for(const o of hidden)o.visible=true;
   for(const root of [group,...extra]){
    root.removeFromParent();
    root.traverse(c=>{if(c instanceof T.Mesh)c.geometry.dispose();});
   }
   for(const m of owned)m.dispose();
  }};
}

function mergeAll(list:T.BufferGeometry[]){
 const n=list.reduce((a,g)=>a+(g.index?g.index.count:g.attributes.position!.count),0);
 const pos=new Float32Array(n*3),nor=new Float32Array(n*3);let o=0;
 for(const g0 of list){const g=g0.index?g0.toNonIndexed():g0;g.computeVertexNormals();
  pos.set(g.attributes.position!.array as Float32Array,o*3);nor.set(g.attributes.normal!.array as Float32Array,o*3);o+=g.attributes.position!.count;}
 const out=new T.BufferGeometry();out.setAttribute('position',new T.BufferAttribute(pos,3));out.setAttribute('normal',new T.BufferAttribute(nor,3));return out;
}
