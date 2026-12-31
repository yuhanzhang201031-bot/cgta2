// Original visual scenery; these are not surveys or real facility plans.
import * as T from 'three';
import { Airfield, Building, Pier, Surf, World } from '../../shared/world';
export type Detail = (g:T.BufferGeometry,color:number)=>void;
type Build = (key:string,g:T.BufferGeometry,color:number)=>void;
const box=(w:number,h:number,d:number,x:number,y:number,z:number)=>new T.BoxGeometry(w,h,d).translate(x,y,z);
const rod=(a:T.Vector3,b:T.Vector3,r:number)=>{
 const g=new T.CylinderGeometry(r,r,a.distanceTo(b),5);
 g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize()));
 const p=a.clone().lerp(b,.5);return g.translate(p.x,p.y,p.z);
};

export function apronPaint(f:Airfield, world:World, add:Detail) {
 const {x,z,heading,length,width}=f,c=Math.cos(heading),s=Math.sin(heading);
 const paint=new Map<number,number[]>();
 const project=(a:number,b:number)=>[x+a*c+b*s,z-a*s+b*c] as const;
 const p=(a:number,b:number)=>{const [u,v]=project(a,b);return [u,world.heightAt(u,v)+.16,v];};
 const lane=(a:number,b:number,d:number,e:number,w:number,ink:number)=>{
   const n=Math.max(1,Math.ceil(Math.hypot(d-a,e-b)/5));
   const dx=(d-a)/n,dz=(e-b)/n,L=Math.hypot(dx,dz),u=-dz/L*w/2,v=dx/L*w/2;
   if(!L)return;
   for(let i=0;i<n;i++){
     const ax=a+i*dx,bz=b+i*dz,cx=ax+dx,ez=bz+dz;
     if(Math.min(ax,cx)-w<width/2+7)continue;
     const coords=[[ax+u,bz+v],[cx+u,ez+v],[ax-u,bz-v],[cx-u,ez-v]] as const;
     if(coords.some(([j,k])=>{const wp=project(j,k);return world.surfAt(...wp)!==Surf.Urban||world.heightAt(...wp)<1;}))continue;
     let verts=paint.get(ink);if(!verts){verts=[];paint.set(ink,verts);}
     for(const j of [0,1,2,1,3,2])verts.push(...p(...coords[j]));
   }
 };
 const warm=0xd2aa57,off=0xc3c4b5,shadow=0x74777a,ticks=Math.min(5,Math.floor(length/200));
 lane(110,-length*.22,110,length*.22,.23,warm);
 lane(128,-length*.22,128,length*.22,.22,off);
 lane(212,-length*.24,212,length*.24,.18,shadow);
 for(let i=0;i<ticks;i++){
   const t=(i-(ticks-1)/2)*74;
   lane(110,t,126,t+8,.22,warm);lane(126,t+8,200,t+8,.22,warm);
   for(const k of [-1,1]){
     lane(156,t+k*20,200,t+k*20,.23,off);
     lane(200,t+k*20,200,t+k*15,.23,off);
   }
   for(let h=0;h<5;h++)lane(207+h*1.2,t-10,202+h*1.2,t+10,.28,warm);
 }
 for(const [ink,verts] of paint){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.computeVertexNormals();
   add(g,ink);
 }
}
/** Civil quay fitting. Local Z is the deck edge; the bottom is at -.45
 * so old bollard transforms can be retained. One mesh for every instance. */
export function pierBollard():T.BufferGeometry {
 const profile=new T.Shape();
 const points=[
  [-.39,-.45],[.39,-.45],[.39,-.34],[.20,-.27],[.16,.11],
  [.49,.16],[.58,.30],[.50,.42],[-.50,.42],[-.58,.30],
  [-.49,.16],[-.16,.11],[-.20,-.27],[-.39,-.34],
 ];
 points.forEach(([z,y],i)=>i?profile.lineTo(z,y):profile.moveTo(z,y));
 profile.closePath();
 const g=new T.ExtrudeGeometry(profile,{depth:.48,bevelEnabled:true,
   bevelSize:.022,bevelThickness:.022,bevelSegments:1,curveSegments:1});
 return g.translate(0,.022,-.24).rotateY(-Math.PI/2);
}
export function pierDressing(p:Pier, serial:number, add:Detail) {
 const pos=(w:number,h:number,d:number,x:number,y:number,z:number,col:number)=>{
   add(box(w,h,d,x,y,z).rotateY(p.rot).translate(p.x,p.y,p.z),col);
 };
 for(const side of [-1,1]){
   const edge=p.w*.5;
   pos(.24,.022,p.d-.6,side*(edge-.85),.013,0,0xcdb274);
   pos(.24,.16,p.d,side*(edge-.12),-.06,0,0xb3b2a6);
   for(let k=0;k<12;k++){
     const z=(k-5.5)*p.d/12;
     pos(.46,1.12,3.30,side*(edge+.11),-.87,z,0x343d43);
     pos(.66,.41,2.75,side*(edge+.16),-1.43,z,0x272d30);
     if((k+serial)%2===0)pos(.78,.023,.62,side*(edge-1.05),.014,z,0xc9a54a);
     for(let i=0;i<3;i++)pos(.32,.37,.043,side*(edge+.078),-2.6+i*.22,z-.33+i*.12,0x706957);
   }
 }
 for(let k=0;k<9;k++){
   const z=(k-4)*p.d/9;
   pos(p.w-2.9,.021,.09,0,.013,z,0x706e66);
 }
}
export function hangarFront(b:Building, add:Build) {
 const {w,h,d}=b;const z=d*.5;
 for(const side of [-1,1]){
   const panelW=w*.74,panelH=h*.58;
   const at=(w:number,h:number,d:number,x:number,y:number,dz:number,c:number,key='metal')=>{
     const g=d<.1?new T.PlaneGeometry(w,h).rotateY(side<0?Math.PI:0).translate(x,y,side*(z+dz)):box(w,h,d,x,y,side*(z+dz));
     add(key,g,c);
   };
   at(panelW+.62,panelH+.3,.27,0,panelH/2,.11,0x343e48);
   at(panelW,panelH,.08,0,panelH/2,.28,side>0?0x6e7776:0x657277);
   for(let q=1;q<8;q++){
     at(.049,panelH,.03,panelW*(q/8-.5),panelH*.5,.34,0x9a9c90);
     at(panelW,.043,.027,0,panelH*q/8,.335,0x57616a);
   }
   at(panelW*.54,.56,.12,0,panelH*.84,.33,0x345264,'glass');
   for(let q=-3;q<=3;q++)at(.073,.58,.13,panelW*q*.069,panelH*.84,.36,0x89938f);
   at(panelW*.99,.16,.24,0,panelH+1,.21,0xe1d6ad);
   for(const s of [-1,1]){
     at(.31,1.15,.40,s*panelW*.48,.68,.36,0xc7a356);
     at(.18,.41,.19,s*panelW*.508,panelH*.73,.36,0xbd994d);
   }
 }
}
export function craneFinish(b:Building, add:Build, variant:number, fixedHangingArt=true, hangingAdd?:Build) {
 const {w,d,h}=b;const col=[0xba594a,0x687f8a,0xc29c51,0x5b7782][variant];
 const p=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
 const rb=(a:T.Vector3,b:T.Vector3,r:number,c:number)=>add('metal',rod(a,b,r),c);
 const m=(w:number,h:number,d:number,x:number,y:number,z:number,c:number)=>add('metal',box(w,h,d,x,y,z),c);
 for(const sx of [-1,1])for(const sz of [-1,1]){
   const x=sx*w*.4,z=sz*d*.35;
   m(1.12,h*.69,1.46,x,h*.345,z,col);
   m(2.1,.76,3.8,x,.4,z,0x353f48);
   rb(p(x,h*.38,z),p(x,h*.64,-z),.31,col);
 }
 const zz=variant===1?-.75:-1.48;
 for(const side of [-1,1]){
   const x=side*w*.15;
   m(.7,.68,d*Math.abs(zz-.45),x,h*.83,d*(zz+.45)*.5,col);
   rb(p(x,h*.87,d*zz),p(x,h*.985,d*.34),.22,0x414e58);
   for(let j=0;j<6;j++){
    const f=zz+(.44-zz)*j/6,fn=zz+(.44-zz)*(j+1)/6;
    rb(p(x,h*.80,d*f),p(x,h*.86,d*fn),.19,0x7c868a);
   }
 }
 m(w*.86,1.18,d*.83,0,h*.69,0,col);
 m(w*.24,h*.23,d*.13,0,h*.80,d*.30,col);
 m(w*.24,2.7,3.28,w*.24,h*.74,d*-.46,0xd1d1c6);
 add('glass',box(w*.25,.96,3.35,w*.24,h*.755,d*-.46),0x4f6776);
 if(fixedHangingArt){
  const tail=d*(zz*.68);
  const hang=hangingAdd??add;
  for(const side of [-1,1]) hang('metal',rod(p(side*.53,h*.8,tail),p(side*.53,h*.49,tail),.056),0x363c40);
  hang('metal',box(2.14,.36,4.7,0,h*.49,tail),0x595c59);
 }
}
export function containerDoors(b:Building,add:Build) {
 const {w,h,d}=b;const n=Math.max(1,Math.min(3,Math.round(h/2.6))),step=h/n;
 for(const k of [-1,1])for(let j=0;j<n;j++){
   const z=k*(d/2+.019),y=(j+.5)*step;
   const flat=(w:number,h:number,x:number,y:number,off:number,c:number)=>
    add('metal',new T.PlaneGeometry(w,h).rotateY(k<0?Math.PI:0).translate(x,y,z+k*off),c);
   flat(w*.93,.075,0,y-step*.433,0,0x424849);
   flat(w*.93,.075,0,y+step*.433,0,0xb4a98f);
   flat(.053,step*.85,0,y,0,0x4d535a);
   for(const x of [-.29,-.20,.20,.29])flat(.052,step*.79,x*w,y,.016,0xb1ab94);
   for(const x of [-.23,.23])flat(w*.145,.063,x*w,y-step*.22,.024,0xc5beb0);
 }
}
