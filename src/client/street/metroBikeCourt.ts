import * as T from 'three';
import type {World} from '../../shared/world';
import type {Reserve} from './grid';
import {parkPath,type ParkLot} from './pocketParks';

type Point=[number,number,number];
type IslandFoot={x:number;z:number;r:number};
type SeatFoot={x:number;z:number};
export type CycleCourt={x:number;y:number;z:number;a:number;b:number;style:number};
const approaches=[[0,1],[-1,0],[0,-1],[1,0]] as const;
const paint=[0x477b78,0x9a5845,0x50819b] as const;

/** Decorative bike parking, off both street and existing paths. No collisions
 * or real-world map remapping. Check terrain/obstacles on the full paved pad. */
export function cycleCourtSite(w:World,grid:Reserve,park:ParkLot,islands:readonly IslandFoot[],seat?:SeatFoot):CycleCourt|undefined{
 if(w.def.id!=='metro'||(park.a+park.b)%2)return;
 for(const offset of [11,13,17])for(let i=0;i<4;i++){
  const [a,b]=approaches[(i+park.style+park.a+16)%4];
  const x=park.x+56*a+offset*b,z=park.z+56*b-offset*a;
  if((seat&&Math.hypot(x-seat.x,z-seat.z)<6.1)||islands.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+6))continue;
  let lo=Infinity,hi=-Infinity,clear=true;
  for(const u of [-3.6,-1.8,0,1.8,3.6])for(const v of [-2,-1,0,1,2]){
   const px=x+u*b+v*a,pz=z-u*a+v*b,h=w.heightAt(px,pz);
   if(h<2||grid.paved(px,pz,3.4)||grid.obstacle(px,pz,.75)||parkPath(px-park.x,pz-park.z,park.style)<1.2)clear=false;
   lo=Math.min(lo,h);hi=Math.max(hi,h);
  }
  if(clear&&hi-lo<.36)return {x,y:w.heightAt(x,z),z,a,b,style:park.style};
 }
}

/** Separate authored colors but no new materials/draw batches. The existing
 * garden shader reads the UV badge only in medium/high; it adds near fade. */
export function cycleCourtArt(w:World,s:CycleCourt){
 const parts:T.BufferGeometry[]=[],{x,y,z,a,b,style}=s, color=paint[style],yaw=Math.atan2(a,b);
 const foot=(u:number,v:number)=>w.heightAt(x+u*b+v*a,z-u*a+v*b)-y;
 const add=(g:T.BufferGeometry,hex:number)=>{
  const uv=g.attributes.uv,p=g.attributes.position,c=new T.Color(hex),rgb=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){rgb[3*i]=c.r;rgb[3*i+1]=c.g;rgb[3*i+2]=c.b;uv.setX(i,1);}
  g.setAttribute('color',new T.BufferAttribute(rgb,3));
  parts.push(g.rotateY(yaw).translate(x,y,z));
 };
 const box=(u:number,h:number,v:number,W:number,H:number,D:number,hex:number,noBase=false)=>{
  const g=new T.BoxGeometry(W,H,D).translate(u,h,v);
  // Mounting feet almost touch the pad; their hidden underside need not draw.
  if(noBase){const faces=Array.from(g.index!.array);faces.splice(18,6);g.setIndex(faces);}
  add(g,hex);
 };
 const bar=(p:Point,q:Point,r:number,col:number)=>{
  const n=new T.Vector3(...p),m=new T.Vector3(...q),d=m.clone().sub(n);
  const g=new T.CylinderGeometry(r,r,d.length(),3,1,true);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));
  add(g.translate(...n.add(m).multiplyScalar(.5).toArray()),col);
 };
 const tile=(u:number,v:number,U:number,V:number,hex:number,lift=.04)=>{
  const p=[u,foot(u,v)+lift,v,U,foot(U,v)+lift,v,U,foot(U,V)+lift,V,u,foot(u,V)+lift,V];
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(p,3))
   .setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2)).setIndex([0,3,2,0,2,1]);
  g.computeVertexNormals();add(g,hex);
 };
 // Scored stone modules follow each grade break; painted stall and edge
 // markings are only a few millimetres above the tiles rather than slabs.
 for(let j=0;j<4;j++)for(let i=0;i<8;i++){
  const u=-3.52+i*.88,v=-1.92+j*.96;
  if(i===0)tile(u,v,u+.88*8,v+.96,0x707772);   // one grout strip per row under the eight stones
  tile(u+.012,v+.012,u+.868,v+.948,[0x989b8f,0xa19f91,0x92978f,0x9c9d92][(i+2*j+style)%4],.045);
 }
 for(let i=0;i<8;i++){
  const u=-3.52+i*.88;
  tile(u,1.41,u+.88,1.61,color,.053);
 }
 const chrome=0x95a4a0,rack=0x546762;
 for(const u of [-2.39,-.80,.80,2.39]){
  const v=.05,h=foot(u,v)+.048;
  const p=(Y:number,Z:number)=>new T.Vector3(u,h+Y,v+Z);
  const arc=new T.CatmullRomCurve3([p(-.045,-.39),p(.64,-.39),p(.83,-.22),p(.83,.22),p(.64,.39),p(-.045,.39)]);
  add(new T.TubeGeometry(arc,5,.037,3,false),chrome);
  for(const z of [-.39,.39])box(u,foot(u,v+z)+.066,v+z,.151,.038,.14,rack,true);
  tile(u-.44,-1.27,u+.44,-1.19,0xbec1b2,.053);
 }
 // Two distinct city bicycles. Open tubular frames, tread rings and spokes
 // leave visible gaps at pedestrian height; the nearer bike is step-through.
 for(const [j,u] of [-1.08,2.11].entries()){
  const lo=foot(u,-.65),hi=foot(u,.65),ink=j?color:0xba9e59;
  const tilt=Math.atan2(hi-lo,1.30);
  const level=(lo+hi)*.5+.055;
  const place=(p:Point):Point=>[p[0]+u,level+p[1]*Math.cos(tilt)+p[2]*Math.sin(tilt),p[2]*Math.cos(tilt)-p[1]*Math.sin(tilt)];
  const metal=(p:Point,q:Point,r:number,c:number)=>bar(place(p),place(q),r,c);
  for(const v of [-.65,.65]){
   const [X,Y,Z]=place([0,.32,v]);
   add(new T.TorusGeometry(.291,.032,3,9).rotateY(Math.PI*.5).translate(X,Y,Z),0x2b3635);
   add(new T.RingGeometry(.243,.269,8).rotateY(Math.PI*.5).translate(X,Y,Z),chrome);
   for(let k=0;k<5;k++){
    const q=Math.PI*k/5;

    const C=Math.cos(q),S=Math.sin(q),p=place([0,.32+.25*C,v+.25*S]),e=place([0,.32-.25*C,v-.25*S]);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([
      p[0],p[1]-S*.006,p[2]+C*.006,e[0],e[1]-S*.006,e[2]+C*.006,
      e[0],e[1]+S*.006,e[2]-C*.006,p[0],p[1]+S*.006,p[2]-C*.006],3));
    g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);
    g.computeVertexNormals();add(g,0x78817d);
   }
   metal([-.062,.32,v],[.062,.32,v],.027,chrome);
  }
  const tail:Point=[0,.32,-.65], crank:Point=[0,.31,-.05],head:Point=[0,.75,.44],seat:Point=[0,.78,-.29];
  for(const [p,q] of [[tail,crank],[tail,seat],[seat,crank],[crank,head],[j===0?[0,.50,-.17] as Point:seat,head]])metal(p,q,.019,ink);
  for(const k of [-1,1]){
   metal([k*.04,.32,.65],[k*.023,.71,.44],.013,chrome);
   metal([0,.31,-.05],[k*.12,.27+k*.063,-.05+k*.052],.011,chrome);
  }
  metal(head,[0,.91,.36],.013,chrome);metal([-.20,.91,.36],[.20,.91,.36],.014,0x53625e);
  metal(seat,[0,.89,-.32],.012,chrome);
  const [X,Y,Z]=place([0,.89,-.33]);box(X,Y,Z,.17,.043,.22,0x363f3d);
  // Reflectors read from either approach without transparent geometry.
  const [dx,dy,dz]=place([0,.58,-.82]);box(dx,dy,dz,.072,.045,.025,0xc45140);
  const [ex,ey,ez]=place([0,.66,.52]);box(ex,ey,ez,.079,.059,.046,0xd5d5b1);
 }
 const px=-3.07,pz=-1.24,base=foot(px,pz)+.03;
 box(px,base+.69,pz,.058,1.40,.071,rack);
 box(px,base+1.28,pz,.54,.44,.062,0xc2c5b8);
 box(px,base+1.28,pz+.032,.511,.408,.009,color);
 // Small bike symbol, with wheels remaining separate from the frame.
 for(const u of [px-.140,px+.140])add(new T.RingGeometry(.049,.063,9).translate(u,base+1.23,pz+.046),0xe4e9da);
 for(const [p,q] of [[[-.14,0],[-.053,.12]],[[-.14,0],[-.01,.018]],[[-.053,.12],[.094,.10]],[[-.01,.018],[.094,.10]],[[.094,.10],[.14,0]],[[.08,.142],[.135,.145]]]){
  // The symbol is paint, not raised pipe: a rectangular stroke on the panel.
  const dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy),u=-dy*.007/len,v=dx*.007/len;
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([
   px+p[0]+u,base+1.23+p[1]+v,pz+.046,px+q[0]+u,base+1.23+q[1]+v,pz+.046,
   px+q[0]-u,base+1.23+q[1]-v,pz+.046,px+p[0]-u,base+1.23+p[1]-v,pz+.046],3))
   .setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2)).setIndex([0,1,2,0,2,3]);
  g.computeVertexNormals();add(g,0xe4e9da);
 }
 return parts;
}
