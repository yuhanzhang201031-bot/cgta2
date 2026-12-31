/** Paint and fixed exterior trim inspired by the USAF's 74-0158 taxi photo.
 * All coordinates belong to the game sculpture; no equipment or mechanisms. */
import * as T from 'three';
import type {Ctx} from './models_air';
import {pfPoint,ringPoint,sampleStation,wingPatch,type Planform} from './airkit';
import {M,Part} from './kit';
import {Brushwork,dot,finish,type Brush} from './studioBrush';

export const b1aReference='https://commons.wikimedia.org/wiki/File:Rockwell_B-1A_74-0158_taxiing.jpg';
export const b1aNoseEnd=.068;
export const b1aNosePaint=()=>M('museum-b1a-nose',()=>new T.MeshStandardMaterial({
  color:0x2d3037,roughness:.43,metalness:.17,
}));
export const b1aWindowFrame=()=>M('museum-b1a-window-frame',()=>new T.MeshStandardMaterial({
  color:0xdcdad0,roughness:.41,metalness:.16,
}));
const black=0x36383d, bolt=0x938c7e, paper=0xe9e7df, line=0x9c9b96, softer=0xc1bdb5;
const navy=0x263246, red=0xa23e40, caution=0xc39d46, tau=Math.PI*2;
const scalar=(a:number,b:number,t:number)=>a+(b-a)*t;
/** Keep ink triangles outward on both mirrored faces. The software
 * lighting uses their normals even for two-sided finish, so a mirrored
 * seam must not become a conspicuous black rectangle on one wing. */
function bakeInk(b:Brushwork,p:Part,out:(x:number,y:number,z:number)=>T.Vector3){
  if(!b.p.length)return;
  const a=new T.Vector3(),q=new T.Vector3(),r=new T.Vector3(),n=new T.Vector3(),d=new T.Vector3();
  for(let i=0;i<b.p.length;i+=9){
    a.fromArray(b.p,i);q.fromArray(b.p,i+3);r.fromArray(b.p,i+6);
    const outside=out((a.x+q.x+r.x)/3,(a.y+q.y+r.y)/3,(a.z+q.z+r.z)/3);
    n.subVectors(q,a).cross(d.subVectors(r,a));
    if(n.dot(outside)<0)for(const k of [0,1,2]){
      [b.p[i+3+k],b.p[i+6+k]]=[b.p[i+6+k],b.p[i+3+k]];
      [b.c[i+3+k],b.c[i+6+k]]=[b.c[i+6+k],b.c[i+3+k]];
    }
  }
  p.add(finish(),b.geometry());
}
const stencilGlyphs:Record<string,number[][]>={
  U:[[0,1,0,.16,.16,0,.84,0,1,.16,1,1]], S:[[1,1,.12,1,0,.85,0,.58,.12,.51,.88,.49,1,.36,1,.16,.88,0,0,0]],
  A:[[0,0,.47,1,.53,1,1,0],[.24,.43,.76,.43]], I:[[.5,0,.5,1],[.08,0,.92,0],[.08,1,.92,1]],
  R:[[0,0,0,1,.79,1,1,.85,1,.65,.79,.5,0,.5],[.55,.5,1,0]], F:[[0,0,0,1,1,1],[0,.52,.8,.52]],
  O:[[.15,0,0,.16,0,.84,.15,1,.85,1,1,.84,1,.16,.85,0,.15,0]],
  C:[[1,.08,.84,0,.13,0,0,.15,0,.85,.13,1,.84,1,1,.92]], E:[[1,1,0,1,0,0,1,0],[0,.52,.79,.52]],
  '4':[[.61,1,0,.31,1,.31],[.73,1,.73,0]],'0':[[.15,0,0,.16,0,.84,.15,1,.85,1,1,.84,1,.16,.85,0,.15,0]],
  '1':[[.12,.77,.53,1,.53,0],[.14,0,.96,0]],
  '5':[[1,1,.04,1,.04,.54,.85,.54,1,.39,1,.15,.85,0,.06,0]],
  '8':[[.15,.53,0,.65,0,.85,.15,1,.85,1,1,.85,1,.65,.85,.53,.15,.53,0,.38,0,.16,.15,0,.85,0,1,.16,1,.38,.85,.53]],
  '.':[[.42,0,.57,0,.57,.05]]
};
function label(b:Brushwork,at:Brush,s:string,u:number,v:number,w:number,h:number,tone:number){
  const stride=w/s.length;
  for(const [j,letter] of [...s].entries()){
    const glyph=stencilGlyphs[letter];if(!glyph)continue;
    const face:Brush=(x,y)=>at(u+stride*(j+.085+x*.73),v+h*(.09+y*.79));
    for(const path of glyph)for(let i=2;i<path.length;i+=2)b.rule(face,path[i-2],path[i-1],path[i],path[i+1],.147,tone,2);
  }
}
const ring=(b:Brushwork,at:Brush,u:number,v:number,rx:number,ry:number,tone:number,n=14)=>{
  for(let j=0;j<n;j++){
    const arc=(i:number)=>at(u+rx*Math.cos(i*tau/n),v+ry*Math.sin(i*tau/n));
    b.tri(at(u,v),arc(j),arc(j+1),tone);
  }
};
export function b1aGlazing(p:Part,pt:(u:number,a:number)=>T.Vector3,hingeY:number,hingeZ:number) {
  const trim=new Brushwork();
  // Divisions between flat-looking panes follow the existing transparent
  // shell, so nothing new blocks the first-person camera.
  for(const sh of [-1,1]){
    const at:Brush=(u,v)=>{
      const a=sh>0?v:Math.PI-v;
      const q=pt(u,a);
      return dot(q.x+sh*.012*Math.cos(v),q.y-hingeY+.012*Math.sin(v),q.z-hingeZ);
    };
    trim.edge(at,[[.10,.27],[.205,.061],[.763,.066],[.891,.348]],.030,paper,6);
    trim.edge(at,[[.19,.815],[.39,.802],[.65,.76],[.855,.659]],.028,paper,5);
    trim.edge(at,[[.375,.083],[.316,.507],[.292,.81]],.042,paper,5);
    trim.edge(at,[[.652,.080],[.64,.463],[.613,.751]],.038,paper,5);
    trim.rule(at,.221,.143,.741,.143,.010,0x6f7377,15);
    for(const f of [.25,.37,.49,.61,.73])ring(trim,at,f,.12,.008,.014,bolt,7);
  }
  bakeInk(trim,p,(x,y)=>dot(x,Math.max(.18,y+.24),0));
}
export function b1aFixedArt(c:Ctx){
  const art=new Brushwork();
  for(const side of [-1,1]){
    const paint:Brush=(f,a)=>{
      const s=sampleStation(c.s.body,f),p=ringPoint(s,side>0?a:Math.PI-a);
      return dot(p.x+side*.018*Math.cos(a),p.y+.018*Math.sin(a),c.zN-c.Lb*f);
    };
    const panel=(x:number,y:number,w:number,h:number)=> {
      art.edge(paint,[[x,y+h*.14],[x+.002,y],[x+w-.002,y],[x+w,y+h*.14],[x+w,y+h*.86],
        [x+w-.002,y+h],[x+.002,y+h],[x,y+h*.86],[x,y+h*.14]],.0023,line,3);
      art.rule(paint,x+.004,y+h*.045,x+w-.004,y+h*.045,.009,paper,3);
      for(const f of [x+.003,x+w-.003])for(const a of [y+.13*h,y+.87*h])ring(art,paint,f,a,.00065,.012,bolt,6);
    };
    // Wrap seams and access outlines around the hull rather than floating in front of it.
    for(const [f,a,b] of [[.073,-1.47,1.47],[.201,-.48,1.08],[.248,.15,1.42],[.381,-.14,1.46],
      [.591,.5,1.47],[.746,-.68,.95],[.912,-1.4,1.50]]) {
      art.rule(paint,f,a,f,b,.0011,line,16);
      art.rule(paint,f+.0015,a,f+.0015,b,.0008,paper,16);
    }
    panel(.247,.284,.130,.48);panel(.415,.265,.087,.38);panel(.540,-.78,.078,.36);
    panel(.791,.410,.079,.30);panel(.903,-.12,.043,.29);
    art.patch(paint,.184,.25,.193,.341,caution,2,2);
    art.patch(paint,.216,.395,.227,.455,caution,2,2);
    art.patch(paint,.224,-.039,.234,.02,red,2,2);
    art.patch(paint,.329,-.79,.354,-.68,black,2,2);
    // On each side the inscription reads from left to right, independently
    // of the mirrored hull. This avoids backwards stencil strokes.
    const writing:Brush=(u,v)=>paint(side===1?u:.514-u,v);
    label(art,writing,'U.S. AIR FORCE',.194,.018,.126,.315,navy);
    const fx=.797,fy=.238;
    art.patch(paint,fx-.024,fy-.057,fx+.024,fy+.057,navy,6,3);
    art.patch(paint,fx-.021,fy-.037,fx+.021,fy+.037,paper,6,3);
    art.patch(paint,fx-.021,fy-.01,fx+.021,fy+.01,red,6,1);
    ring(art,paint,fx,fy,.0108,.177,navy,24);
    art.badge(paint,fx,fy,.0093,.146,paper,5,.43);
  }
  const h=new Part(.2),l=new Part(.2),bands=new Brushwork();
  bakeInk(art,h,(x,y,z)=>dot(x,y-(sampleStation(c.s.body,(c.zN-z)/c.Lb).y??0),0));
  // A shallow fixed whisker behind each painted cheek. Art only; the
  // pre-existing controls, stores, and aerodynamic settings are untouched.
  const cheek:Planform={rootX:.50,tipX:2.35,rootLE:c.zN-c.Lb*.143,tipLE:c.zN-c.Lb*.17,
    rootC:c.k*1.88,tipC:c.k*.81,rootY:-.218,tipY:-.271,tc:.050};
  for(const side of [-1,1]){
    const hi=wingPatch(cheek,0,1,0,1,side<0,3,7),lo=wingPatch(cheek,0,1,0,1,side<0,1,4);
    h.add(c.paint,hi);l.add(c.paint,lo);
    const att:Brush=(s,u)=>{const p=pfPoint(cheek,s,u,1);return dot(p.x*side,p.y+.012,p.z);};
    bands.rule(att,.16,.48,.89,.49,.040,0x657b88,7);
    bands.rule(att,.16,.57,.89,.58,.024,softer,7);
  }
  bakeInk(bands,h,()=>dot(0,1,0));h.build(c.near,false);l.build(c.far,false);
}
export function b1aWingArt(p:Part,plan:Planform,side:number){
  const at:Brush=(s,u)=>{const q=pfPoint(plan,s,u,1);return dot(q.x*side,q.y+.011,q.z);};
  const b=new Brushwork();
  // Restrict paint to the fixed wing face; no hidden geometry on the
  // moving surfaces and no real-world operational meaning.
  for(const s of [.14,.272,.41,.59,.759,.90]){
    b.rule(at,s,.11,s,.551,.0028,line,10);
    b.rule(at,s+.0034,.16,s+.0034,.532,.0018,paper,10);
  }
  b.rule(at,.095,.064,.948,.064,.015,softer,24);
  b.rule(at,.095,.521,.915,.521,.008,line,22);
  for(const s of [.18,.448,.641,.809]){
    b.patch(at,s,.34,s+.053,.464,0xd7d4cd,4,3);
    b.edge(at,[[s,.464],[s,.34],[s+.053,.34],[s+.053,.464]],.0017,line,4);
  }
  const lamp=side>0?0x8c4143:0x42856e;
  b.patch(at,.952,.157,.999,.382,black,4,4);
  b.patch(at,.958,.177,.998,.356,lamp,4,4,side>0?0xdc7b72:0x7ebc9d);
  b.patch(at,.975,.224,.993,.277,0xecd9b0,2,2);
  bakeInk(b,p,()=>dot(0,1,0));
}
export function b1aFinArt(p:Part,plan:Planform){
  const b=new Brushwork();
  for(const side of [-1,1] as const){
    const at:Brush=(s,u)=>{const q=pfPoint(plan,s,u,side);return dot(q.x,q.y+side*.012,q.z);};
    b.patch(at,.08,.22,.535,.293,black,13,3);
    b.edge(at,[[.10,.203],[.30,.215],[.52,.215]],.009,softer,8);
    for(const s of [.27,.481,.729])b.rule(at,s,.309,s,.675,.004,line,10);
    b.rule(at,.1,.677,.88,.677,.005,line,22);
    // The stripe and maintenance seams are in span/chord space; the serial
    // is mapped in visual horizontal/vertical coordinates, not stretched
    // across the taper of the tail.
    const letter:Brush=(u,v)=>{
      const z=scalar(plan.rootLE,plan.tipLE,v);
      const chord=scalar(plan.rootC,plan.tipC,v);
      return at(v,(z-u)/chord);
    };
    const left=plan.rootLE*.55+plan.tipLE*.45-2.14;
    const serial:Brush=side>0?letter:(u,v)=>letter(2*left+1.34-u,v);
    label(b,serial,'40158',left,.492,1.34,.109,black);
  }
  bakeInk(b,p,(_x,y)=>dot(0,Math.sign(y),0));
}
