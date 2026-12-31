/** Twin-ended electric shuttle, authored in local +Z. Parts are merged
 * once. Only the two cab placements, coach and small lamps move each frame. */
import * as T from 'three';
import {Parts} from './art';
import {detailCoach} from '../ext/e14-ground-vehicles/detail';

const steel=0x566773, black=0x202c34, enamel=0xeee5cb, teal=0x14766e, gold=0xeeb34f;
export const pitch=14.6, halfTrain=pitch*1.5;

export function coach(cab:boolean,low:boolean,finish=true){
 const p=new Parts();
 const front=cab?7.15:7.06;
 p.body([
  [.65,1.25,-6.98,front-.13],[.94,1.45,-7,front],
  [1.79,1.5,-7.05,front],[1.92,1.5,-7.05,front],
  [2.07,1.5,-7.05,front-.03],[3.04,1.46,-7.02,front-(cab?.31:.06)],
  [3.33,1.37,-6.96,front-(cab?.42:.13)],[3.48,1.13,-6.83,front-(cab?.64:.25)]
 ],[steel,teal,gold,enamel,enamel,enamel,0xa4b0ae]);
 p.box(0,.55,0,1.9,.52,6.78,black);
 p.box(0,1.97,-7.11,1.72,2.38,.38,black);
 if(!cab)p.box(0,1.97,7.11,1.72,2.38,.38,black);
 for(const a of [-1,1]){
  p.box(0,.53,a*4.86,2.14,.47,3.25,black);
  for(const s of [-1,1]){
   p.box(1.087*s,.534,4.86*a,.135,.17,2.38,steel);
   for(const b of [-1,1]){
    const z=a*4.86+b;
    p.add(new T.CylinderGeometry(.364,.364,.24,low?8:12).rotateZ(Math.PI/2).translate(.867*s,.364,z),black);
    p.add(new T.CylinderGeometry(.196,.196,.06,8).rotateZ(Math.PI/2).translate(1.053*s,.364,z),steel);
   }
  }
  p.box(0,3.578,a*3,1.71,.205,2.43,steel);
  if(!low)for(let n=-3;n<=3;n++)p.box(0,3.69,a*3+n*.283,1.51,.043,.086,0x344451);
 }
 for(const s of [-1,1]){
  const window=(z:number,w:number,n:number)=>{
   p.box(s*1.472,2.546,z,.056,.953,w,black);
   p.box(s*1.503,2.546,z,.022,.823,w-.113,n%4===0?0xe4be82:0x466376);
   if(!low)p.box(s*1.52,2.846,z,.019,.06,w-.145,n%4===0?0xffe7b1:0x7394a8);
  };
  for(let i=-2;i<=2;i++)window(i*1.39,1.23,i);
  window(-6.027,1.17,0);
  window(6.027,cab?.95:1.17,1);
  for(const d of [-4.45,4.45]){
   p.box(s*1.5,1.992,d,.057,2.227,1.639,black);
   for(const leaf of [-1,1]){
    const z=d+leaf*.382;
    p.box(s*1.538,2.021,z,.05,2.102,.727,0x9bb2b3);
    p.box(s*1.57,2.541,z,.028,.842,.518,0x2a4656);
    if(!low)p.box(s*1.574,1.167,z,.025,.10,.692,teal);
   }
   p.box(s*1.46,.796,d,.244,.097,1.843,steel);
  }
  p.box(s*1.5,1.281,-2.75,.035,.241,1.2,enamel);
  p.box(s*1.5,1.281,-1.954,.036,.243,.18,gold);
  if(!low)for(let i=0;i<6;i++)p.box(s*1.5,1.365,1.33+i*.23,.036,.29,.109,0x215351);
 }
 if(cab){
  p.add(new T.BoxGeometry(2.614,1.096,.081).rotateX(-.285).translate(0,2.575,7.008),black);
  for(const s of [-1,1]){
   p.add(new T.BoxGeometry(1.179,.881,.057).rotateX(-.285).translate(.64*s,2.55,7.09),0x3d5d6e);
   p.box(s*.934,1.431,7.147,.653,.305,.125,black);
   p.box(s*.985,1.468,7.219,.427,.145,.047,0xffe8a3);
   p.box(s*.702,1.45,7.222,.085,.144,.044,0xc43c32);
   p.box(s*1.16,.909,7.097,.363,.161,.121,gold);
   if(!low)p.add(new T.BoxGeometry(.033,.551,.038).rotateZ(.476*s).rotateX(-.285).translate(.626*s,2.404,7.18),black);
  }
  p.box(0,1.44,7.172,.59,.178,.08,enamel);
  p.box(0,.728,7.111,.541,.286,.313,black);
  p.box(0,3.184,6.846,.998,.173,.098,black);
  p.box(0,3.196,6.903,.778,.077,.021,0xffc466);
 }
 const base=p.done();
 return low||!finish?base:detailCoach(base,cab);
}

// Pavement-only artwork for the two existing approaches, kept in the
// same draw as the crossing; this never affects traffic or collision.
const strokeLetters=[
 [[0,0,0,1],[0,0,1,0],[1,0,1,.48],[0,.48,1,.48],[.32,.48,1,1]], // R
 [[0,1,.5,0],[.5,0,1,1],[.24,.55,.76,.55]], // A
 [[.5,0,.5,1]], // I
 [[0,0,0,1],[0,1,1,1]], // L
] as const;
const stencilInk=0xe8d8a7,stencilBack=0x3f4949;
function approachPaint(p:Parts,side:number){
 const x=-4.284*side;
 const flat=(w:number,h:number)=>new T.PlaneGeometry(w,h).rotateX(-Math.PI/2);
 const tile=(px:number,pz:number,w:number,d:number,ink:number,y:number)=>{
  p.add(flat(w,d).translate(x+px*side,y,pz*side),ink);
 };
 // Both stencils face drivers approaching the tracks.
 tile(0,11.16,3.34,5.15,stencilBack,-.020);
 for(const k of [-1,1])p.add(flat(.21,1.72).rotateY(k*.66).translate(x,-.017,9.51*side),stencilInk);
 for(let i=0;i<strokeLetters.length;i++)for(const [a,b,c,d] of strokeLetters[i]){
  const cx=(i-1.5)*.723,ax=cx+(a-.5)*.49,bz=11.1+b*1.88;
  const dx=(c-a)*.49,dz=(d-b)*1.88;
  p.add(flat(.152,Math.hypot(dx,dz)+.106).rotateY(Math.atan2(dx,dz))
    .translate(x+(ax+dx/2)*side,-.017,(bz+dz/2)*side),stencilInk);
 }
}

/** Sleek flat inserts over the road, individual ties either side.
 * The local floor is the running surface of the rails, not the asphalt. */
export function railBed(low:boolean){
 const p=new Parts();
 p.box(0,-.064,0,22.72,.074,3.643,0x626b6e);
 for(const side of [-1,1]){
  p.box(49.6*side,-.205,0,76.42,.216,3.55,0x6c7069);
  p.box(0,-.065,side*.867,175,.115,.14,steel);
  p.add(new T.PlaneGeometry(175,.117).rotateX(-Math.PI/2).translate(0,0,side*.867),0xbcc2bd);
  for(let j=12;j<87;j+=low?1.54:1.06)p.box(j*side,-.091,0,.221,.102,2.81,0x574e43);
  p.box(86.49*side,.402,0,.563,1.075,2.224,steel);
  p.box(86.49*side,.963,0,.722,.158,2.464,gold);
  for(const d of [-1,1]){
   const x=9.554*d,z=3.307*side;
   p.box(x,1.274,z,.164,2.881,.164,steel);
   p.box(x,.337,z,.425,.835,.437,black);
   p.box(x,2.604,z,1.054,.555,.249,black);
   for(const k of [-1,1]){
    p.add(new T.BoxGeometry(1.211,.125,.113).rotateZ(k*.649).translate(x,3.223,z),enamel);
    p.add(new T.CylinderGeometry(.177,.177,.133,10).rotateX(Math.PI/2).translate(x+.254*k,2.604,z+.153*side),0x4e3331);
   }
   p.box(x,2.946,z+.125*side,1.107,.074,.468,steel);
  }
  p.add(new T.PlaneGeometry(8.224,.371).rotateX(-Math.PI/2).translate(4.515*side,-.0155,-4.578*side),enamel);
  if(!low)for(let k=0;k<12;k++){
   p.add(new T.BoxGeometry(.177,.042,.957).rotateY(.57).translate(k*1.375-7.61,-.041,2.34*side),gold);
  }
 }
 for(const side of [-1,1])approachPaint(p,side);
 return p.done();
}
export function lamps(){
 const p=new Parts();
 for(const side of [-1,1])for(const d of [-1,1]){
  p.add(new T.CylinderGeometry(.147,.147,.052,12).rotateX(Math.PI/2).translate(d*9.554,2.604,side*3.55),0xff4631);
 }
 return p.done();
}
