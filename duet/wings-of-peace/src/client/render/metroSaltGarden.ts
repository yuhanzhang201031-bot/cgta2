// Three raised salt-garden beds on an invented public pier. The splayed kerbs,
// stones and folded blades use only vertex colours and the existing pier atlas's
// spare white texel. Built once when entering the walk; no per-frame work.
import * as T from 'three';

type P=[number,number,number];
export function buildMetroSaltGarden(low:boolean){
 const pos:number[]=[],colors:number[]=[],uv:number[]=[];
 const table=new Map<number,T.Color>();
 const face=(a:P,b:P,c:P,paint:number)=>{
  let col=table.get(paint);if(!col){col=new T.Color(paint);table.set(paint,col);}
  pos.push(...a,...b,...c);
  for(let i=0;i<3;i++){colors.push(col.r,col.g,col.b);uv.push(.5,.9375);}
 };
 const quad=(a:P,b:P,c:P,d:P,paint:number)=>{face(a,b,c,paint);face(a,c,d,paint);};
 let state=190514;
 const rnd=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const cap=(ring:P[],o:P,c:number)=>ring.forEach((a,i)=>face(o,ring[(i+1)%ring.length],a,c));
 // Belly and uneven crown avoid the spherical gravel/flat polygon look.
 const stone=(x:number,z:number,y:number,r:number,stretch:number,h:number,colors:number[])=>{
  const n=6,off=rnd()*5;
  const ring=(scale:number,yy:number,shift:number)=>Array.from({length:n},(_,i):P=>{
   const a=off+i*2*Math.PI/n,k=scale*(.87+.22*rnd());return [x+Math.cos(a)*r*k+shift,yy+(rnd()-.5)*h*.09,z+Math.sin(a)*r*k*stretch];
  });
  const foot=ring(.78,y-.021,0),shoulder=ring(1,y+h*.48,0),crown=ring(.58,y+h,-r*.08);
  for(let i=0;i<n;i++){const j=(i+1)%n;quad(foot[i],shoulder[i],shoulder[j],foot[j],colors[0]);quad(shoulder[i],crown[i],crown[j],shoulder[j],colors[(i%3)?1:0]);}
  cap(crown,[x-r*.11,y+h*1.08,z],colors[2]);
 };
 // Coarse level keeps all clump locations, cap stones and tips; only secondary
 // blades and tiny loose shell-grit fragments disappear.
 const grass=(x:number,y:number,z:number,r:number,h:number,warm:boolean,seed:number)=>{
  const body=warm?[0x86764a,0xaf9254,0xbca469,0xc6aa70]:[0x3f645c,0x587f6b,0x769079,0x547868];
  const n=low?6:11;
  for(let i=0;i<n;i++){
   const t=i*2.39996+seed,dx=Math.cos(t),dz=Math.sin(t),by=y-.018,w=.029+.018*(.5+.5*Math.sin(seed+i*1.83));
   const k=.67+.30*(.5+.5*Math.cos(i*2.72+seed)),bx=x+r*.20*dx,bz=z+r*.20*dz;
   const mx=bx+dx*r*.38+.03,mz=bz+dz*r*.38-.03;
   const l:P=[mx-dz*w,y+h*k*.62,mz+dx*w],rr:P=[mx+dz*w,y+h*k*.62,mz-dx*w],ridge:P=[mx+dx*w*.65,y+h*k*.65,mz+dz*w*.65];
   const foot:P=[bx,by,bz],tip:P=[bx+dx*r*.95+.13,y+h*k+.005,bz+dz*r*.95-.07];
   // Closed folded blade with a highlight ridge, rather than alpha billboards.
   const paint=body[i%body.length];face(foot,ridge,l,paint);face(ridge,tip,l,body[(i+1)%body.length]);face(foot,rr,ridge,paint);face(ridge,rr,tip,body[(i+2)%body.length]);
   face(foot,l,rr,body[0]);face(l,tip,rr,body[1]);
  }
 };
 const heads=(x:number,y:number,z:number,seed:number)=>{
  for(let j=0;j<3;j++){
   const dx=Math.sin(seed+j*2.2),dz=Math.cos(seed+j*2.2),bx=x+.06*dx,bz=z+.09*dz,h=.58+j*.08;
   const a:P=[bx-.016,y,bz],b:P=[bx+.016,y,bz],p:P=[bx+dx*.11-.013,y+h,bz+dz*.11],q:P=[p[0]+.026,p[1],p[2]];
   quad(a,b,q,p,0x766d47);quad(b,a,p,q,0x87764c);
   // Spindle seed heads, finished in paired bronze/ochre planes.
   const root:P=[p[0],p[1]-.013,p[2]],tip:P=[p[0]+.093,p[1]+.24,p[2]-.036];
   const ring=Array.from({length:4},(_,i):P=>[p[0]+.044+Math.cos(i*Math.PI/2)*.035,p[1]+.12,p[2]-.017+Math.sin(i*Math.PI/2)*.033]);
   ring.forEach((v,i)=>{const u=ring[(i+1)%4];face(root,v,u,i%2?0x9d784b:0xb18a54);face(v,tip,u,i%2?0xc9a46b:0xb69564);});
  }
 };
 const palette=[[0x697572,0x92958a,0xb8b6a3],[0x5b686d,0x7a8787,0xa0aaa2],[0x866e60,0xa4907d,0xc0ad92]];
 // Hull-shaped outlines are deliberate stone planters, not obstacles or decks.
 for(const [cx,cz,l,side,seed] of [[-4.08,9.15,2.76,-1,1],[4.12,1.05,3.14,1,8],[-4.09,-6.75,2.64,-1,16]]){
  const edge:[[number,number],...[number,number][]]=[[.86,-l+.48],[.87,l-.62],[.57,l-.11],[-.23,l],[-.76,l-.40],[-.88,l-1.03],[-.86,-l+.63],[-.55,-l+.12],[.19,-l],[.68,-l+.18]];
  const loop=(sc:number,y:number):P[]=>edge.map(([x,z])=>[cx+x*sc,y,cz+z*sc]);
  // The boardwalk origin is 0.09 m above the pier deck. Bury the feet
  // by 2 cm rather than leaving the detached planters hovering.
  const base=loop(.94,-.11),belly=loop(1,.32),lip=loop(1,.43),inner=loop(.905,.43),soil=loop(.905,.355);
  for(let i=0;i<edge.length;i++){
   const j=(i+1)%edge.length;
   quad(base[i],belly[i],belly[j],base[j],i%2?0x506568:0x607373);quad(belly[i],lip[i],lip[j],belly[j],0x8b8f87);
   quad(lip[i],inner[i],inner[j],lip[j],i%3?0xc1b8a3:0xb3b2a6);quad(inner[i],soil[i],soil[j],inner[j],0x6c6b5e);
  }
  cap(soil,[cx,.355,cz],0x736e5c);
  for(let j=0;j<5;j++){
   const x=cx+(.35*Math.sin(j*1.79+seed)),z=cz+(-.73+j*.35)*l;
   stone(x,z,.34,.19+(j===1?.155:0),1.0+j%3*.18,j===1?.25:.13,palette[(j+seed)%3]);
  }
  for(let j=0;j<(low?6:9);j++){
   const x=cx+side*((j%2?-.36:.39)+.052*Math.sin(j)),z=cz+(-.74+(j%6)*.286+(j>=6?.13:0))*l,sp=.21+.035*(j%3),h=.39+(j%4)*.108;
   grass(x,.355,z,sp,h,(j+seed)%3===0,seed+j);
   if(j===1||j===4)heads(x,.355,z,seed+j);
  }
  // Flats of broken pale shell and slate: angular reflections are cheaper
  // and more legible at this scale than round pebble geometry.
  const chips=low?10:33;
  for(let j=0;j<chips;j++){
   const x=cx+((j*.61803+.17)%1-.5)*1.24,z=cz+((j*.381966+seed*.0763)%1-.5)*l*1.62,r=.026+.025*((j*13)%9)/9;
   const a:P=[x-r,.356,z-r],b:P=[x+r*1.25,.357,z-r*.23],c:P=[x+r*.39,.357,z+r*1.7],d:P=[x-r*.36,.37,z+r*.2];
   face(a,d,b,[0xc0b59c,0xa7a799,0x8c958b][j%3]);face(d,c,b,[0xb5b1a3,0x929b94,0x767e75][j%3]);face(a,c,d,0x898b7e);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 return g;
}
