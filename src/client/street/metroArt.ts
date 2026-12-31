import * as T from 'three';
import type {Building} from '../../shared/world';

/** Fictional waterfront architecture. Silhouette cues (not building locations or
 * dimensions) from the Shanghai municipal Huangpu riverside photo guide. */
export const metroReference='https://english.shanghai.gov.cn/en-CityTour/20250527/0ed4212054564179be6a914ba23c32b1.html';
type Add=(b:Building,key:string,g:T.BufferGeometry,hex:number,jitter?:number)=>void;
type Ring=[number,number,number,number?,number?];
type Point=[number,number,number];
const loft=(b:Building,rings:Ring[],chamfer:number)=>{
 const v:number[]=[],uv:number[]=[];
 const points=([h,w,d,yaw=0,dx=0]:Ring):Point[]=>{
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const x=b.w*w*.5,z=b.d*d*.5,k=Math.min(x,z)*chamfer;
  return [[x-k,z],[-x+k,z],[-x,z-k],[-x,-z+k],[-x+k,-z],
          [x-k,-z],[x,-z+k],[x,z-k]].map(([a,d])=>[a*c+d*s+b.w*dx,h*b.h,-a*s+d*c]);
 };
 const tri=(a:Point,d:Point,c:Point,u:number,y:number,z:number)=>{
  v.push(...a,...d,...c);uv.push(u,a[1]/28.8,y,d[1]/28.8,z,c[1]/28.8);
 };
 let a=points(rings[0]);
 for(let j=1;j<rings.length;j++){
  const c=points(rings[j]);
  let u=0;
  for(let i=0;i<8;i++){
   const k=(i+1)%8,d=u+Math.hypot(a[k][0]-a[i][0],a[k][2]-a[i][2])/24;
   tri(a[i],c[k],a[k],u,d,d);tri(a[i],c[i],c[k],u,u,d);u=d;
  }
  a=c;
 }
 for(let i=1;i<7;i++)tri(a[0],a[i+1],a[i],0,0,0);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
 return g;
};
const tones=[0x7ba1b7,0xa8a8ad,0x799998,0x94a6c0,0x81919b,0xa69d8c];
export type MetroStyle='twist'|'terrace'|'blade'|'pavilion'|'frame';
export function metroStyle(b:Building):MetroStyle{
 if(b.h>194)return 'twist';
 if(b.h<43)return 'pavilion';
 return (['terrace','blade','frame'] as const)[Math.abs((Math.floor(b.x*2)^Math.floor(b.z*97)^Math.floor(b.h*83)))%3];
}
export function metroBuilding(b:Building,add:Add) {
 const {w,d,h}=b, key=metroStyle(b),tint=tones[Math.abs(Math.floor(b.z*7.912-b.x*59.313))%tones.length];
 const mat=(k:string,g:T.BufferGeometry,col:number)=>add(b,k,g,col,0);
 const box=(k:string,col:number,x:number,y:number,z:number,a:number,hh:number,c:number)=>{
  mat(k,new T.BoxGeometry(a,hh,c).translate(x,y,z),col);
 };
 const shell=(key:string,r:Ring[],col:number,k=.16)=>mat(key,loft(b,r,k),col);
 const base=h<60?.22:.1;
 shell('office',[[0,.995,.995],[base,.995,.995]],0x6d7a81);
 box('plain',0xa5a394,0,h*base,0,w,.72,d);
 // Street plaza podium: shaded glass bays under a shallow floating canopy.
 // Keep the detail inside the authored footprint allowance and reuse the
 // tower tile's existing office/metal material buckets; no separate draws.
 if(w>=22&&d>=16&&Math.hypot(b.x-450,b.z-100)<310){
  const y=Math.min(4.4,h*base-.65);
  if(y>=2.8){
   const phase=Math.abs(Math.floor(b.x*13+b.z*7))%3;
   const soffit=[0x657480,0x776b60,0x64766f][phase];
   const faces=[0x54757f,0x546e73,0x53677b];
   for(const side of [-1,1]){
    const edge=side*d*.498, crown=edge+side*.3;
    box('metal',soffit,0,y,crown,w*.73,.19,1.15);
    box('metal',0x4f5556,0,.38,edge,w*.71,.74,.17);
    const bay=w*.128;
    for(let j=-2;j<=2;j++){
     const x=j*bay;
     box('metal',faces[(j+phase+5)%3],x,(y+.76)/2,edge,bay*.91,y-.76,.20);
     box('metal',0x82908e,x+bay*.49,(y+.74)/2,crown,.16,y-.68,.19);
    }
    box('metal',0xa0a5a0,0,y-.26,edge,w*.72,.08,.32);
    // One continuous high-street frontage by Stop 08, above the existing
    // apron. The arcade rhythm changes from three shops to a wider lobby.
    // Everything stays close to the original podium; paths and colliders
    // remain the existing lot, and no new render bucket is needed.
    if(side===1 && b.x===375 && b.z===-125 && b.rot===0){
     const front=edge+.23, bay=w*.128;
     const shop=[0x825d47,0x406665,0x89724f,0x657175,0x765e4d];
     for(let j=-2;j<=2;j++){
      const x=j*bay, lobby=j===0, col=shop[j+2];
      box('metal',col,x,3.29,front,bay*.84,.65,.23);
      box('metal',0xb0a28c,x,2.96,front+.08,bay*.84,.075,.23);
      box('metal',0x384948,x,1.37,front,bay*.85,2.26,.11);
      for(const s of [-1,1]){
       box('metal',lobby?0x8ca5a7:0x65817f,x+s*bay*.191,1.51,front+.081,bay*.35,1.98,.13);
       box('metal',0x9aa29b,x+s*bay*.39,1.51,front+.14,.072,2.22,.12);
      }
      box('metal',0x698184,x,2.64,front+.11,bay*.76,.23,.12);
      box('metal',0xa8aaa0,x,2.49,front+.15,bay*.77,.063,.10);
      box('metal',0x72766e,x,.46,front+.13,bay*.83,.27,.22);
      if(lobby){
       for(const s of [-1,1])box('metal',0xb7a07c,x+s*.21,1.36,front+.21,.043,.48,.10);
      }else{
       box('metal',0xaa9171,x,2.98,front+.29,bay*.75,.073,.45);
       box('metal',col,x,2.81,front+.66,bay*.75,.075,.80);
       box('metal',0x5f6259,x,2.72,front+1.07,bay*.75,.14,.09);
      }
     }
    }
   }
  }
 }

 switch(key){
  case 'twist': {
   const body:Ring[]=Array.from({length:19},(_,i)=>{
    const t=i/18;
    return [base+t*(.955-base),.95-.20*t,.85-.35*t,-.18+t*.40,.06*t];
   });
   shell('office',body,0x99afc7,.37);
   shell('glass',[body.at(-1)!,[1,.69,.45,.22,.06]],0x7494a4,.37);
   for(const f of [.29,.54,.77])shell('metal',[[f,.92-.20*f,.85-.35*f,-.18+f*.40,.06*f],[f+.002,.92-.20*f,.85-.35*f,-.18+f*.40,.06*f]],0x9aa9af,.37);
   break;
  }
  case 'terrace':{
   const tiers=[base,.40,.65,.83,.94,1];
   for(let i=1;i<tiers.length;i++){
    const a=tiers[i-1],y=tiers[i],k=1-(i-1)*.11;
    shell('office',[[a,k*.98,k*.97],[y-.008,k*.98,k*.97]],tint,.18);
    shell('metal',[[y-.008,k,k],[y,k,k]],0xa7a69c,.18);
   }
   break;
  }
  case 'blade': {
   shell('office',[[base,.97,.95],[.61,.84,.91,.04,.015],[.92,.82,.62,.11,.035]],tint,.29);
   shell('glass',[[.92,.82,.62,.11,.035],[1,.54,.45,.12,.09]],0x7a9aaf,.32);
   for(const t of [.34,.68]){
    const f=base+(.61-base)*t, w=.97-.13*t,d=.95-.04*t;
    shell('metal',[[f,w+.012,d+.012,.04*t,.015*t],[f+.004,w+.012,d+.012,.04*t,.015*t]],0x859ca9,.29);
   }
   break;
  }
  case 'frame': {
   shell('office',[[base,.94,.9],[.87,.94,.9],[.955,.83,.79]],tint,.12);
   shell('metal',[[.955,.85,.81],[.977,.84,.8]],0xa2a8ac,.12);
   box('plain',0x5f707d,0,h*.985,0,w*.52,h*.03,d*.5);
   for(const s of [-1,1])for(const x of [-.36,0,.36]){
    box('metal',0x9da7ad,w*x,h*.515,s*d*.448,.32,h*.83,.23);
   }
   break;
  }
  default:{
   shell('apartment',[[base,.96,.96],[.86,.96,.96]],tint,.10);
   shell('plain',[[.86,.985,.985],[.89,.985,.985]],0xb4ad9b,.10);
   shell('metal',[[.89,.74,.7],[1,.7,.67]],0x727f81,.12);
   for(const s of [-1,1])for(const x of [-.32,0,.32]){
    box('metal',0xb0a48c,x*w,h*.54,s*d*.475,.34,h*.62,.24);
   }
  }
 }
}
