/** Client-only scenery. Two pre-dressed, static looks. No event processing,
 * new actors, map edits, or connections to physics. */
import * as T from 'three';
import {RNG, clamp} from '../../shared/noise';
import type {Building} from '../../shared/world';

export const CHIPS=25, FACES=8;
type Point=[number,number,number];

/** One irregular, chipped six-sided prism in place of the identical cubes.
 * Painted occlusion at the foot, desaturated mineral edge on the crown. */
export function plasterChunk(){
 const positions:number[]=[],colors:number[]=[];
 const foot:Point[]=[[-.5,-.5,.42],[-.37,-.5,.5],[.5,-.5,.5],[.5,-.5,-.33],[.39,-.5,-.5],[-.5,-.5,-.5]];
 const cap:Point[]=[[-.46,.5,.35],[-.29,.5,.47],[.48,.5,.45],[.45,.5,-.31],[.28,.5,-.49],[-.46,.5,-.46]];
 const center:Point=[.06,.5,-.07];
 const tri=(a:Point,b:Point,c:Point,t:number)=>{
  for(const p of [a,b,c]){
   positions.push(...p);
   const l=t*(p[1]<0?.55:1);colors.push(l,l*.986,l*.967);
  }
 };
 for(let i=0;i<6;i++){
  const j=(i+1)%6,t=[.89,1,.95,.82,.94,.87][i];
  tri(foot[i],foot[j],cap[j],t);tri(foot[i],cap[j],cap[i],t);
  tri(cap[i],cap[j],center,1.06+.05*(i%3));
  if(i>=1&&i<5)tri(foot[0],foot[j],foot[i],.65);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.computeVertexNormals();return g;
}

/** Local scenery only. Reserve headroom for an open arcade at the top
 * instead of superimposing dark quads on a solid, lit office facade. */
export function crownArt(b:Readonly<Building>,original:number){
 const office=b.type==='skyscraper'||b.type==='tower';
 const step=office?3.6:3.2;
 const rows=(!office&&b.type!=='apartment')||original<15||Math.min(b.w,b.d)<10?0
   :office&&original>80?3:original>23?2:1;
 return {rows,step,gap:step*rows};
}

export function dressLot(b:Readonly<Building>,original:number,index:number,phase:1|2) {
 const chips:{m:T.Matrix4;c:T.Color}[]=[],wear:T.Matrix4[]=[];
 let silhouette=0;
 const r=new RNG(1049+index*37),{w,d,h}=b;
 const pos=new T.Vector3(),q=new T.Quaternion(),size=new T.Vector3(),e=new T.Euler();
 const part=(x:number,y:number,z:number,u:number,v:number,k:number,turn:number,tilt:number,pitch=0)=>
  new T.Matrix4().compose(pos.set(b.x+x*b.cos+z*b.sin,b.y+y,b.z-x*b.sin+z*b.cos),
    q.setFromEuler(e.set(pitch,b.rot+turn,tilt,'YXZ')),size.set(u,v,k));
 const glass=b.type==='skyscraper'||b.type==='tower',works=b.type==='factory'||b.type==='warehouse';
 const accent=glass?0x455967:works?0x857766:b.type==='apartment'?0x737675:0x915b44;
 const tint=new T.Color(b.color).lerp(new T.Color(0x62574d),.56).multiplyScalar(.77).getHex();
 if(phase===1){
  // The model slides down intact. Its tall office crown is *narrower*
  // than its base, and the transition belt is not a wall to paint on.
  const stepped=glass&&original>80;
  const {rows,step,gap}=crownArt(b,original);
  const top=h-gap,belt=top-original*.38;
  if(rows){
   // Open-sided rooms, NOT a painted facade. Use part of the original
   // chip budget for a few chipped decks, a dark core and irregular bays.
   const u=stepped?w*.74:w,v=stepped?d*.74:d;
   const mirror=index%2?1:-1,edge=index%3?1:-1;
   const column=Math.min(.91,.041*Math.min(u,v));
   const piece=(x:number,y:number,z:number,a:number,b:number,c:number,shade:number,tilt=0)=>
    chips.push({m:part(x*u,top+y,z*v,a,b,c,0,tilt),c:new T.Color(shade)});
   for(let i=1;i<=rows;i++){
    const rim=i===rows?.88:i===1?1:.94;
    piece(.31*(1-rim)*mirror,i*step-.235,0,u*rim,.47,v*rim,i===rows?0x817e77:0xb5aba0);
   }
   // Stop uprights inside the roof, not flush with its visible surface.
   const upright=gap-.19;
   piece(-.103*mirror,upright*.5,-.04*edge,u*.29,upright,v*.29,0x403f40);
   for(const sx of [-1,1])for(const sz of [-1,1])
    piece(.338*sx,upright*.5,.339*sz,column,upright,column,sx===mirror?tint:0x988f84);
   silhouette=chips.length;
   // Offset remnants leave daylight visible through opposite rooms.
   piece(.12*mirror,step*.5-.095,-.42*edge,u*.48,step-.19,.33,accent);
   piece(-.427*mirror,gap-step*.5-.095,.19*edge,.35,step-.19,v*.39,tint);
   piece(.38*mirror,gap-step*.5-.095,-.17*edge,.32,step-.19,v*.23,0x655f58);
   piece(.137*mirror,gap-step*.5-.10,.37*edge,.28,step*1.02,.31,0x8d887e,.39*mirror);
   piece(-.17*mirror,gap-step+.39,.365*edge,u*.35,.78,.5,0xb1a390);
  }
  const sill=b.type==='chalet'?1.6:glass?4:0;
  const bottom=Math.max(.06,sill+top-original+.04);
  for(let face=0;face<4;face++){
   const turn=face*Math.PI*.5,cs=Math.cos(turn),sn=Math.sin(turn);
   const sign=r.chance(.5)?1:-1;
   for(let i=0;i<2;i++){
    const crown=stepped&&i===1;
    const lo=crown?belt+.68:bottom,hi=stepped&&!crown?belt-.68:top-.05;
    if(hi-lo<.1)continue;
    const width=(face%2?d:w)*(crown?.74:1),wall=(face%2?w:d)*(crown?.74:1)*.5;
    const x=width*(i?-.24:.13)*sign;
    const y=lo+(hi-lo)*(stepped?r.range(.43,.57):i?.69:.425);
    const u=Math.min(width*(i?.38:.56),Math.max(2.6,(hi-lo)*1.7));
    const v=Math.min((hi-lo)*(stepped?.77:i?.52:.74),u*1.74);
    const front=(dx:number,dy:number,rise:number,a:number,f:number,k:number,roll:number)=>
     part((x+dx)*cs+(wall+rise)*sn,y+dy,(wall+rise)*cs-(x+dx)*sn,a,f,k,turn,roll);
    // Keep all four corners on their own storey, including narrow sheds.
    const tilt=r.range(-1,1)*Math.min(.14,.06*v/u,.06*u/v);
    wear.push(front(0,0,.035,u,v,1,tilt));
    // Small trim islands: a dark recessed pane, then two distinct torn
    // edges catching side light. The back of each is flush in the wall.
    const a=Math.min(u*.36,3.1),f=Math.min(v*.31,2.3);
    chips.push({m:front(0,0,.03,a,f,.13,tilt),c:new T.Color(0x37373a)});
    if(!rows||!i)chips.push({m:front(-.12*a,-.42*f,.08,a*.84,.12*f,.23,tilt-.06),c:new T.Color(tint)});
    if(!rows)chips.push({m:front(.40*a,.12*f,.055,a*.09,.79*f,.19,tilt+.04),c:new T.Color(accent)});
   }
  }
 }else{
  // Static remnants stay on their own plot even on long, narrow lots.
  // Keep a trace of the previous facade: ceramics, warehouse sheet or glass.
  const stone=[0x685f54,0x928777,0x807f7d,0x504c47,0xac9c85,0x56504e,tint];
  const scatter=(x:number,z:number,u:number,v:number,k:number,col:number,turn:number,tilt:number,depth=.19)=>{
   const c=Math.abs(Math.cos(turn)),s=Math.abs(Math.sin(turn));
   const span=u*Math.abs(Math.cos(tilt))+v*Math.abs(Math.sin(tilt));
   const fit=Math.min(1,w*.92/(span*c+k*s),d*.92/(span*s+k*c));
   const mx=(w*.98-(span*c+k*s)*fit)/2,mz=(d*.98-(span*s+k*c)*fit)/2;
   chips.push({m:part(clamp(x,-mx,mx),h+depth*v*fit,clamp(z,-mz,mz),u*fit,v*fit,k*fit,turn,tilt),c:new T.Color(col)});
  };
  chips.push({m:part(0,(h-2.5)*.5,0,w,h+2.5,d,0,0),c:new T.Color(0x615c56)});
  const side=r.chance(.5)?1:-1;
  for(let i=0;i<5;i++){
   const x=(i-2)*w*.176;
   scatter(x,side*d*.385,.18*w,r.range(.67,1.88),Math.min(1.15,d*.14),i%2?tint:accent,r.range(-.06,.06),r.range(-.13,.13));
  }
  for(let i=0;i<4;i++){
   scatter(w*.385*side,(i-1.7)*d*.174,.173*d,r.range(.72,1.46),Math.min(1.09,w*.13),i%2?tint:r.pick(stone),Math.PI*.5,r.range(-.23,.18));
  }
  const branch=['house','chalet','apartment'].includes(b.type)&&index%3!==1&&Math.min(w,d)>=10;
  for(let i=0;i<(branch?7:10);i++){
   const a=i*2.4,rad=.09+.033*i;
   const z=Math.sin(a)*rad*d;
   // Mix squat fragments with broad broken sheets. On wide city blocks
   // avoid scale-free slabs that read like a deck of giant playing cards.
   const small=i%3===1||i===6;
   const u=small?Math.min(9,w)*r.range(.21,.43):w*r.range(.14,.28);
   const v=small?r.range(.79,1.61):r.range(.65,1.52);
   const k=small?Math.min(11,d)*r.range(.12,.29):d*r.range(.12,.21);
   scatter(Math.cos(a)*rad*w,branch?side*Math.abs(z):z,u,v,k,
     i%4?r.pick(stone):tint,r.range(-.65,.65),r.range(-.34,.34),.22);
  }
  // Project two short abrasion marks onto the flat mineral bed. Keep
  // them inside its bevels, without painting adjacent roads or terrain.
  for(const s of [-1,1]){
   wear.push(part(s*w*.116,h+.026,-side*d*(s<0?.168:.262),w*.41,d*.181,1,0,0,-Math.PI*.5));
  }
  if(branch){
   // A fallen fork with a light cut end and two faded leaf clusters.
   // Occupies the same 8 near-only slots as loose tiles on other plots.
   const L=Math.min(.43*w,.44*d,14.8),flip=index%2?1:-1;
   const wood=(x0:number,z0:number,x1:number,z1:number,size:number,col:number)=>{
    const x=(x0+x1)*L*.5*flip,z=((z0+z1)*L*.5-d*.185)*side;
    const yaw=Math.atan2((z0-z1)*side,(x1-x0)*flip);
    scatter(x,z,L*Math.hypot(x1-x0,z1-z0),size*L,size*L,col,yaw,0,.39);
   };
   wood(-.49,-.05,.09,0,.066,0x624433);
   wood(-.51,-.052,-.48,-.05,.067,0xc39967);
   wood(.04,0,.43,.21,.042,0x8b6748);
   wood(.05,.004,.49,-.14,.038,0x72513e);
   wood(-.23,-.03,-.07,-.24,.029,0x715546);
   wood(.20,.09,.36,.035,.021,0x5c4337);
   wood(.32,.17,.50,.19,.129,0x656845);
   wood(.38,-.118,.59,-.153,.109,0x747851);
  }else{
   // Long sheets and short shingles read differently in silhouette.
   const long=glass||works;
   for(let i=0;i<5;i++){
    scatter((i-2)*w*.153,-side*d*r.range(.24,.38),w*(long?.27:.14),r.range(.39,.82),d*(long?.066:.125),
      i%2?accent:r.pick(stone),r.range(-.71,.71),r.range(-.44,.44),.28);
   }
  }
 }
 return {chips,wear,silhouette};
}
