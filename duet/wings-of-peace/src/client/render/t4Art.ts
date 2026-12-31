/** T-4 museum artwork. Exterior illustration only, in game-art coordinates.
 * The static Monino study wears its ground covers; the clean practice model does not. */
import * as T from 'three';
import type {Ctx} from './models_air';
import {loftBody,pfPoint,ringPoint,sampleStation,st,type Planform} from './airkit';
import {M,Part} from './kit';
import {Brushwork,dot,type Brush} from './studioBrush';

const dull=()=>M('t4:fairing-satin',()=>new T.MeshStandardMaterial({color:0x687680,roughness:.53,metalness:.39}));
const mouth=()=>M('t4:exterior-shadow',()=>new T.MeshStandardMaterial({color:0x141d25,roughness:.87}));
const lip=()=>M('t4:brushed-edge',()=>new T.MeshStandardMaterial({color:0x9ba5a9,roughness:.43,metalness:.50}));
const cabin=()=>M('t4:cabin',()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.37,metalness:.32,side:T.FrontSide}));

// A narrow silver roof rather than the generic fighter bubble. All faces wind
// outwards: the trim hides the exposed seats outside, not the view from the seat.
function greenhouse(c:Ctx,part:Part,museum:boolean) {
 const b=new Brushwork();
 // station, half breadth at shoulder, shoulder, width of roof, height of roof
 const rows=[
  [museum?7.64:7.13,.69,.45,.43,museum?.77:.74],
  [8.31,.81,.48,.51,1.45],[8.55,.84,.49,.54,1.52],
  [9.56,.86,.56,.55,1.54],[10.36,.89,.60,.54,1.51],
  [11.17,.93,.62,.48,1.42],[12.50,.86,.67,.37,1.28],
  [13.46,.80,.68,.29,1.17]
 ];
 const sill=(j:number,s:number,t:number)=>{
   const [f,r,y,w,h]=rows[j];
   return dot(s*(r+(w-r)*t),y+(h-y)*t,c.zN-c.k*f);
 };
 const pane=(at:Brush,fore:boolean)=>{
   // Adjacent pieces share edges instead of stacking panes over a non-planar
   // surface. In particular, no base triangle can cut across a window.
   const border=(start:number,end:number,tone:number)=>{
     b.patch(at,start,start,1-start,end,tone);
     b.patch(at,start,1-end,1-start,1-start,tone);
     for(const a of [start,1-end])b.patch(at,a,end,a+end-start,1-end,tone);
   };
   border(0,.055,0x809099);
   border(.055,.096,0x293945);
   const glass=(u:number,v:number)=>at(.096+.808*u,.096+.808*v);
   for(const [v0,v1,low,high] of [[0,.42,0x122632,0x203946],[.42,.61,0x365467,0x617b8d],[.61,1,0x526b7b,0x172d40]]){
     b.patch(glass,0,v0,1,v1,low,1,1,high);
   }
   if(fore)b.patch((u,v)=>glass(u+.19*v,v).add(dot(0,0,.008)),.23,.08,.268,.95,0x7995a6);
 };
 for(const s of [-1,1]){
   // Tuck the outer sill into the fuselage and close the two front cheeks.
   const tuck=(j:number)=>sill(j,s,0).add(dot(-s*.19,-.19,0));
   const front=(u:number,v:number)=>{
     const t=s===1?u:1-u;
     const lower=dot(s*t*.49,.34,c.zN-(rows[0][0]-.43)*c.k);
     return lower.lerp(sill(0,s*t,0),v);
   };
   b.patch(front,0,0,1,1,0x54626a,1,1,0x788892);
   b.patch((u,v)=>sill(0,s*(s>0?u:1-u),v),0,0,1,1,0x535e65,1,1,0x8a999e);
   const low=front(s===1?1:0,0);
   b.tri(low,s===1?tuck(0):sill(0,s,0),s===1?sill(0,s,0):tuck(0),0x636f7a);
   for(let j=0;j<rows.length-1;j++){
     const side=(u:number,v:number)=>sill(j,s,v).lerp(sill(j+1,s,v),s===1?u:1-u);
     const roof=(u:number,v:number)=>sill(j,s*u,1).lerp(sill(j+1,s*u,1),s===1?v:1-v);
     b.patch((u,v)=>tuck(j).lerp(tuck(j+1),s===1?u:1-u).lerp(side(u,0),v),0,0,1,1,0x4c5b66,1,1,0x62727c);
     if(j===0||j===2||j===4){
       b.patch(side,0,0,1,.30,0x58656d,1,1,0x6d7e86);
       pane((u,v)=>side(u,.30+.63*v),false);
       b.patch(side,0,.93,1,1,0x74848b,1,1,0x8999a0);
     }else b.patch(side,0,0,1,1,0x58656d,1,1,0x8999a0);
     if(j===0)pane((u,v)=>roof(s>0?u:1-u,s>0?v:1-v),true);
     else b.patch(roof,0,0,1,1,0x909ea3,1,1,0x7c8c96);
     if(j===3||j===5)b.patch((u,v)=>side(u,v).add(dot(.012*s,0,0)),.068,.26,.083,.87,0x4b5960);
   }
 }
 part.add(cabin(),b.geometry());
}

// Make the cap, recessed panels and outlined star follow the *fixed* part of
// the swept fin; the rudder remains a separate moving surface.
function finPaint(c:Ctx,b:Brushwork){
 const f=c.s.fins[0],base=c.zN-f.le0*c.k,tip=c.zN-f.le1*c.k;
 const plan:Planform={rootX:0,tipX:f.h,rootLE:base,tipLE:tip,rootC:f.c0*c.k,tipC:f.c1*c.k,tc:f.tc};
 for(const s of [-1,1]){
   const pt=(u:number,v:number,pad=.012)=>{
     const q=pfPoint(plan,v,u,1);
     return dot(s*(q.y+pad),f.y+q.x,q.z);
   };
   const strip=(a:number,d:number,v:number,h:number,clr:number,n=5,m=1)=>
     b.patch((u,v)=>pt(u,v),s>0?a:d,v,s>0?d:a,h,clr,n,m);
   strip(.008,.985,.94,.996,0x9da983,10);
   strip(.03,.98,.931,.94,0x455461,10);
   strip(.031,.079,.13,.929,0x697b87,2,7);
   strip(.084,.089,.14,.929,0xb1b6b6,1,7);
   strip(.638,.652,.16,.928,0x465563,1,6);
   for(const v of [.155,.29,.765,.861])strip(.081,.637,v,v+.004,0x58656a,7);
   for(const v of [.22,.325,.697,.82])strip(.592,.637,v,v+.011,0x384751,1);
   // Inverse-map a round badge rather than squeezing the star to fit the taper.
   const centre=pt(.424,.534).z;
   const emblem=(x:number,y:number)=>{
     const v=.534+y/f.h,le=base+(tip-base)*v;
     return pt((le-centre+s*x)/((f.c0+(f.c1-f.c0)*v)*c.k),v,.026);
   };
   const star=(i:number,r:number)=>emblem(Math.sin(i*Math.PI/5)*r*(i%2?.426:1),Math.cos(i*Math.PI/5)*r*(i%2?.426:1));
   for(let j=0;j<10;j++){
     b.quad(star(j,.88),star(j,.73),star(j+1,.73),star(j+1,.88),0xe6e3ce);
     b.tri(emblem(0,0),star(j+1,.73),star(j,.73),0xc53527,0xa7271e,0xd94027);
   }
 }
}

function wingPaint(c:Ctx,b:Brushwork){
 const w=c.s.wings[0],z=(a:number)=>c.zN-a*c.k;
 const plan:Planform={rootX:w.x0,tipX:w.x1,rootLE:z(w.le0),tipLE:z(w.le1),
  rootC:w.c0*c.k,tipC:w.c1*c.k,rootY:w.y0,tipY:w.y1,tc:w.tc,tcTip:w.tcTip,
  kinks:w.kinks?.map(([t,le,ch])=>[t,z(le),ch*c.k])};
 for(const s of [-1,1]){
   const skin=(u:number,v:number,r=.012)=>{
     const pt=pfPoint(plan,u,v,1);pt.x*=s;pt.y+=r;return pt;
   };
   // Staggered satin patches break up the single unbroken triangle. Terminate
   // them before the moving panels, including in the roll preview.
   const plate=(u:number,r:number,v:number,t:number,tone:number,n:number,m:number,d=.012)=>
     b.patch((x,y)=>skin(x,y,d),s>0?u:r,v,s>0?r:u,t,tone,n,m);
   for(const [a,d,t] of [[.085,.34,0x70818b],[.34,.70,0x76848a],[.70,.976,0x6a7b87]]){
     plate(a,d,.017,.080,t,3,3);
     plate(a,d,.080,.084,0x4c5d68,3,1);
     plate(a,d,.278,.281,0x647682,4,1);
     plate(a,d,.714,.717,0x62737e,5,1);
   }
   for(const [a,d,v,t,clr] of [[.083,.222,.342,.638,0x86959b],[.225,.337,.342,.514,0x738490],
     [.344,.447,.096,.272,0x839298],[.502,.615,.545,.706,0x788592],[.701,.876,.322,.699,0x7d8a8e]]){
     plate(a,d,v,t,clr,3,4);
   }
   for(const a of [.089,.223,.34,.49,.631,.70,.881,.958])plate(a,a+.0024,.086,.802,0x5b6874,1,9,.018);
   for(const [a,d] of [[.237,.336],[.342,.626],[.636,.698],[.702,.978]])plate(a,d,.797,.815,0x66737a,3,1);
 }
}

// Four painted red dust covers are visible only in the stationary exhibition.
function redCovers(c:Ctx,b:Brushwork){
 for(const n of c.s.noz)for(const s of [-1,1]){
   const at=(j:number,r:number)=>dot(s*n.x+n.r*r*Math.sin(j*Math.PI/12),n.y+n.r*r*Math.cos(j*Math.PI/12),c.zN-c.k*n.zf-.11);
   for(let i=0;i<24;i++){
     b.quad(at(i,.642),at(i+1,.642),at(i+1,.59),at(i,.59),0xa63a30,0xe45a47);
     b.tri(at(0,0),at(i,.59),at(i+1,.59),0xff7663,0xe34940,0xe34940);
   }
 }
}

export function t4Art(c:Ctx,museum:boolean){
 const z=(f:number)=>c.zN-c.Lb*f;
 const p=new Part(.2),far=new Part(.2),lines=new Brushwork();
 // One raised belly fairing spanning the wing root. Ends are exterior caps.
 const belly=st([
  [.419,2.47,.58,.78,5.0,-.79],[.447,2.75,.63,.94,6.2,-.76],
  [.57,2.76,.63,.99,6.9,-.78],[.73,2.73,.62,1.03,6.6,-.82],
  [.865,2.58,.55,.98,5.4,-.84],[.949,2.50,.52,.87,4.6,-.89]
 ]);
 const base=loftBody(belly,c.Lb,c.zN,28,30);
 p.add(dull(),base);far.add(dull(),loftBody(belly,c.Lb,c.zN,10,12));
 const front=z(.418)+.015;
 const shade=new T.BoxGeometry(4.52,1.17,.096).translate(0,-.96,front);
 p.add(mouth(),shade);far.add(mouth(),shade.clone());
 for(const x of [-2.33,0,2.33])p.add(lip(),new T.BoxGeometry(.08,1.17,.10).translate(x,-.958,front+.04));
 for(const y of [-1.55,-.37])p.add(lip(),new T.BoxGeometry(4.72,.074,.095).translate(0,y,front+.038));
 // Curved seams follow the exact loft spacing. Reverse direction around the body
 // so that the studio light also falls on the outer face of each strip.
 const contour=(q:number,a:number,pad=.016)=>{
   const at=ringPoint(sampleStation(c.s.body,q),a);
   return dot(at.x+Math.cos(a)*pad,at.y+Math.sin(a)*pad,z(q));
 };
 for(const f of [.148,.200,.317,.399,.475,.554,.646,.765,.850,.920]) {
   for(let i=0;i<32;i++){
    const a=i*Math.PI/16,b=(i+1)*Math.PI/16;
    lines.quad(contour(f,a),contour(f+.0007,a),contour(f+.0007,b),contour(f,b),
      0x586771,0x79858b);
   }
 }
 if(museum){
   // The museum paint wraps around the conical nose except for its dark brow.
   for(let i=0;i<24;i++){
     const a=i*Math.PI/12,b=(i+1)*Math.PI/12;
     const leaf=(x:number,v:number)=>contour(x,v,.016);
     lines.patch(leaf,.001,a,.147,b,i>=4&&i<8?0x53616c:0x77976f,9,1);
   }
   redCovers(c,lines);
 }
 for(const s of [-1,1]){
   // Tinted metal lanes and inspection hatches wrap around the lower casing.
   // Use the same profile as the shell, staying off the centreline of the belly.
   const skirt=(u:number,v:number)=>{
     const f=s>0?u:1.368-u, a=s>0?v:Math.PI-v;
     const q=ringPoint(sampleStation(belly,f),a);
     return dot(q.x+.016*s,q.y,z(f));
   };
   for(const [f,r] of [[.452,.527],[.57,.655],[.661,.730],[.793,.86],[.866,.935]]){
     const a=s>0?f:1.368-r,d=s>0?r:1.368-f;
     lines.patch(skirt,a,-.352,d,-.31,0x394655,4);
     lines.patch(skirt,a,-.30,d,-.283,0x89959b,4);
     lines.patch(skirt,a,-.276,a+.00085,-.019,0x435363,1,4);
     if(f===.57||f===.793){
       lines.patch(skirt,a+.01,-.134,d-.018,-.018,0x596a75,2,3);
       lines.patch(skirt,a+.012,-.09,a+.018,-.055,0x273743);
     }
   }
   const side=(u:number,v:number)=>contour(.344+.042*(s>0?u:1-u),s>0?-.13+v*.65:Math.PI-(-.13+v*.65),.024);
   // Continuous, hand-cut outline numbers, placed aft of both foreplanes.
   for(const x of [.027,.79]){
     lines.patch(side,x,.06,x+.128,.96,0xe9c9a1,1,5);
     lines.patch((u,v)=>side(u,v).add(dot(.006*s,0,0)),x+.020,.089,x+.108,.93,0xd64829,1,5);
   }
   const shape=[[.34,.068],[.626,.068],[.685,.15],[.685,.875],[.626,.96],[.34,.96],[.28,.875],[.28,.15]];
   const zero=(i:number,r:number,f:number)=>{
     const coord=(axis:number)=>T.MathUtils.lerp(shape[i%8][axis],shape[(i+1)%8][axis],f);
     return side(.482+(coord(0)-.482)*r,.514+(coord(1)-.514)*r);
   };
   for(let i=0;i<8;i++)for(const [a,d,t] of [[1,.91,0xecd1ab],[.91,.62,0xd94a29],[.62,.54,0xe4c5a2]]){
     const n=i===2||i===6?5:1;
     for(let j=0;j<n;j++){
       const at=(v:number,l:number)=>zero(i,l,v);
       lines.quad(at(j/n,a),at((j+1)/n,a),at((j+1)/n,d),at(j/n,d),t);
     }
   }
 }
 greenhouse(c,p,museum);
 finPaint(c,lines);
 wingPaint(c,lines);
 lines.bake(p);
 const name=new T.Group();name.name='t4-belly-fairing';p.build(name,false);c.near.add(name);far.build(c.far,false);
}
