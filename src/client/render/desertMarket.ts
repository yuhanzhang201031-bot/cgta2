import * as T from 'three';
import type {Building,World} from '../../shared/world';

/** Cosmetic street-facing shop fronts on authored Desert Frontier mudhouses. */
type Segment={ax:number;az:number;bx:number;bz:number;half:number};
const roads=(w:World):Segment[]=>w.roads.flatMap(r=>r.pts.slice(1).map(([bx,bz],i)=>{
  const [ax,az]=r.pts[i];
  return {ax,az,bx,bz,half:r.width*.5};
}));
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const nearest=(x:number,z:number,lines:Segment[])=>{
  let gap=Infinity,vx=0,vz=0;
  for(const {ax,az,bx,bz,half} of lines){
    const ex=bx-ax,ez=bz-az,t=clamp(((x-ax)*ex+(z-az)*ez)/(ex*ex+ez*ez||1),0,1);
    const dx=ax+t*ex-x,dz=az+t*ez-z,d=Math.hypot(dx,dz)-half;
    if(d<gap){gap=d;vx=dx;vz=dz;}
  }
  return {gap,vx,vz};
};
export interface DesertStorefront {
  house:Building; yaw:number; halfDepth:number; base:number; offset:number; style:number;
}
const point=(b:Building,yaw:number,x:number,z:number)=>{
  const c=Math.cos(b.rot+yaw),s=Math.sin(b.rot+yaw);
  return [b.x+x*c+z*s,b.z-x*s+z*c] as const;
};
export function desertStorefronts(w:World):DesertStorefront[]{
  if(w.def.id!=='desert')return [];
  const lines=roads(w).filter(l=>Math.hypot(l.ax,l.az-250)<480||Math.hypot(l.bx,l.bz-250)<480);
  return w.buildings.filter(b=>b.type==='mudhouse'&&b.h>8&&Math.hypot(b.x,b.z-250)<220)
    .sort((a,b)=>Math.hypot(a.x,a.z-250)-Math.hypot(b.x,b.z-250))
    .flatMap((house,j)=>{
      const offset=(j%3-1)*.85;
      const faces=[0,1,2,3].flatMap(f=>{
        const yaw=f*Math.PI*.5,halfDepth=(f%2?house.w:house.d)/2;
        const [x,z]=point(house,yaw,offset,halfDepth);
        const {gap,vx,vz}=nearest(x,z,lines);
        const a=house.rot+yaw;
        if(gap<5.25||gap>28||vx*Math.sin(a)+vz*Math.cos(a)<Math.hypot(vx,vz)*.69)return [];
        const corners=[-4.2,0,4.2].flatMap(u=>[0,2.13].map(v=>point(house,yaw,offset+u,halfDepth+v)));
        if(corners.some(([x,z])=>nearest(x,z,lines).gap<2.4))return [];
        const levels=corners.map(([x,z])=>w.heightAt(x,z)-house.y);
        if(Math.max(...levels)-Math.min(...levels)>.40||Math.max(...levels)>.88)return [];
        return [{house,yaw,halfDepth,offset,base:Math.max(...levels)+.05,style:j%4,gap}];
      }).sort((a,b)=>a.gap-b.gap);
      if(!faces.length)return [];
      const {gap:_,...best}=faces[0];
      return [best];
    }).slice(0,12);
}

type Add=(g:T.BufferGeometry,tint:number)=>void;
type P=[number,number,number];
const colors=[
  [0x567672,0x9db2a2,0x426461],
  [0x9a5541,0xc59e79,0x754434],
  [0x5e7287,0xafb6ae,0x445975],
  [0xa88145,0xcebd93,0x786139],
] as const;
/** Reuses the original tile, plain material and owner tagging. No RNG or new assets. */
export function desertStorefrontArt(s:DesertStorefront,add:Add){
  const [fabric,pale,edge]=colors[s.style], {house:b,yaw,halfDepth,base,offset}=s;
  const clay=new T.Color(b.color);
  const tint=(k:number)=>clay.clone().multiplyScalar(k).getHex();
  const place=(g:T.BufferGeometry,ink:number)=>{
    g.translate(offset,base,halfDepth).rotateY(yaw);
    add(g,ink);
  };
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,ink:number,roll=0)=>{
    const g=new T.BoxGeometry(w,h,d);if(roll)g.rotateX(roll);
    place(g.translate(x,y,z),ink);
  };
  const quad=(a:P,b:P,c:P,d:P,ink:number)=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));g.computeVertexNormals();
    place(g,ink);
  };
  const panel=(x:number,y:number,z:number,w:number,h:number,ink:number,tilt=0)=>{
    const X=w*.5,Y=h*.5;
    quad([x-X,y-Y,z-tilt],[x+X,y-Y,z-tilt],[x+X,y+Y,z+tilt],[x-X,y+Y,z+tilt],ink);
  };
  // Layered hand-plaster plinth, jambs and carved timber door panels.
  for(const side of [-1,1]){
    box(side*2.7,.34,.039,2.54,.74,.11,tint(.59));
    box(side*2.7,.73,.065,2.55,.085,.13,tint(.87));
    for(let j=0;j<5;j++)panel(side*(1.53+j*.48),.12+(j%2)*.27,.096,.405,.16,tint(.73+(j%3)*.05));
    box(side*1.28,1.32,.15,.27,2.73,.26,tint(.82));
    box(side*.565,1.31,.225,1.06,2.43,.085,0x685143);
    for(let j=0;j<3;j++)panel(side*(.20+j*.32),1.34,.269,.036,2.18,j===1?0x947361:0x4f3e34);
    box(side*.20,1.20,.296,.085,.19,.065,0x958576);
    const u=side*2.75;
    box(u,1.89,.085,1.80,1.38,.16,0x4b3c32);
    box(u,1.21,.19,1.98,.16,.40,tint(.92));
    box(u,2.58,.157,1.94,.14,.315,tint(1.03));
    for(const k of [-1,1])box(u+k*.9,1.89,.173,.13,1.24,.24,tint(.79));
    for(let j=0;j<7;j++)panel(u,1.40+j*.153,.214,1.52,.092,j%3===0?fabric:edge,.030);
  }
  box(0,1.33,.088,2.31,2.70,.15,0x47352d);
  box(0,2.65,.154,2.85,.22,.30,tint(1.04));
  box(0,4.39,.085,1.91,.61,.16,tint(.51));
  for(let j=-4;j<=4;j++)panel(j*.194,4.40,.202,.072,.56,tint(.80+(j%3)*.035));
  box(0,4.05,.165,2.04,.102,.32,tint(.88));
  // Creased cloth stripes with a lightly irregular valance and shaded reverse.
  for(let j=0;j<12;j++){
    const x=-3.96+j*.66,n=x+.66,col=j%2===0?fabric:pale;
    const y=(j%2)*.012,Y=((j+1)%2)*.012;
    const spans=[[.16,3.63],[1.12,3.29],[2.08,3.17]];
    for(let i=0;i<2;i++){
      const [z,h]=spans[i],[Z,H]=spans[i+1];
      quad([x,h-y,z],[x,H-y,Z],[n,H-Y,Z],[n,h-Y,z],col);
      quad([n,h-Y-.024,z],[n,H-Y-.024,Z],[x,H-y-.024,Z],[x,h-y-.024,z],0x756e59);
    }
    const drop=.132+(j%3)*.023;
    quad([x,3.17-y,2.08],[x,3.17-drop,2.105],[n,3.17-drop,2.105],[n,3.17-Y,2.08],col);
    quad([x,3.17-drop+.034,2.106],[x,3.17-drop,2.106],[n,3.17-drop,2.106],[n,3.17-drop+.034,2.106],edge);
  }
  for(const x of [-3.86,0,3.86]){
    box(x,3.21,1.06,.103,.11,1.87,0x56453b,-.16);
    box(x,2.90,.41,.094,.102,.87,0x655047,-.63);
    box(x,2.86,.12,.15,.62,.18,0x675247);
  }
}
