import * as T from 'three';
import {ROAD_LIFT} from '../../shared/roadmesh';
import type {Graphics} from '../settings';
import type {World} from '../../shared/world';
import {Pool,smallCar,walker,carWidths,carLengths} from './art';
import {Rolling} from './rolling';
import {Stride} from './stride';
import type {RailCrossing} from './rail';
import type {Plans,Track,Stop} from './routes';
type Spot={x:number;z:number;r:number};
type Mute=Spot&{start:number;end:number};
type Pick={d:number;x:number;z:number;stop?:Stop;trail?:Track};
export type Actor=Spot&{kind:'walker'|'parked'|'car';y:number;alpha:number;u:number};
const sq=(v:number)=>v*v;
const tier=(fx:Graphics['effects'])=>fx==='low'?0:fx==='medium'?1:2;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
export class Traffic {
 rail?:RailCrossing;
 readonly limits:{cars:number;people:number;parked:number;range:number};
 readonly pools:Pool[]=[];
 readonly present:Actor[]=[];
 private catalogue=new Map<number,Pick[]>();
 private shortlist:Pick[]=[];
 private last={x:1e7,z:1e7};
 private quiet:Mute[]=[];
 private clock=0;
 private cars:Pool[]=[];private people:Pool[]=[];private stride:Stride;
 private shades:Pool;private rolling:Rolling;
 private v=new T.Vector3();private size=new T.Vector3();private e=new T.Euler();
 private q=new T.Quaternion();private matrix=new T.Matrix4();
 private p=new T.Vector3();
 constructor(private w:World,public routes:Plans,gfx:Graphics,parent:T.Group){
  const lv=tier(gfx.effects);
  this.limits={cars:[8,14,20][lv],people:[10,16,28][lv],parked:[7,13,19][lv],range:[320,460,640][lv]};
  const {cars,people,parked}=this.limits;
  for(let i=0;i<(w.def?.id==='metro'?carWidths.length:3);i++)this.cars.push(new Pool(parent,'street/cars-'+i,smallCar(i,lv>0,w.def?.id==='metro'),cars+parked));
  for(let i=0;i<3;i++){
   this.people.push(new Pool(parent,'street/walkers-'+i,walker(i,lv>0&&w.def?.id==='metro'),people));
  }
  this.rolling=new Rolling(parent,cars+parked,lv===0);
  this.stride=new Stride(parent,people);
  this.shades=new Pool(parent,'street/contact',new T.CircleGeometry(1,12).rotateX(-Math.PI/2),cars+people+parked,true);
  this.pools.push(...this.cars,this.rolling.pool,...this.people,this.stride.limbs,this.stride.shoes,this.shades);
  const add=(it:Pick)=>{
   const k=Math.floor(it.x/160)*10007+Math.floor(it.z/160);
   const list=this.catalogue.get(k);if(list)list.push(it);else this.catalogue.set(k,[it]);
  };
  for(const trail of routes.trails)add({x:trail.cx,z:trail.cz,d:0,trail});
  for(const stop of routes.bays)add({x:stop.x,z:stop.z,d:0,stop});
 }
 /** A site transition can exclude scenery, never the other way round. */
 clearSpace(x:number,z:number,r:number,permanent=false){
  const old=this.quiet.find(p=>sq(p.x-x)+sq(p.z-z)<4&&p.r>=r);
  if(old){old.end=permanent?Infinity:Math.max(old.end,this.clock+4);return;}
  if(!permanent&&this.quiet.length>=28)return;
  this.quiet.push({x,z,r,start:this.clock,end:permanent?Infinity:this.clock+4});
 }
 reset(){this.rail?.reset();this.clock=0;this.quiet.length=0;this.present.length=0;this.last.x=1e7;}
 private nearby(cam:T.Vector3){
  const {x,z}=cam,R=this.limits.range+48;
  if(sq(x-this.last.x)+sq(z-this.last.z)<sq(14))return;
  this.last.x=x;this.last.z=z;const picks=this.shortlist;picks.length=0;
  for(let gx=Math.floor((x-R)/160);gx<=Math.floor((x+R)/160);gx++)
   for(let gz=Math.floor((z-R)/160);gz<=Math.floor((z+R)/160);gz++){
    const bin=this.catalogue.get(gx*10007+gz);if(!bin)continue;
    for(const p of bin){
     p.d=sq(x-p.x)+sq(z-p.z);
     if(p.d<sq(R*(p.trail?.walk?.74:1)))picks.push(p);
    }
   }
  picks.sort((p,q)=>p.d-q.d);
 }
 update(dt:number,cam:T.Vector3,vehicles:Spot[],frustum?:T.Frustum) {
  this.rail?.update(dt,cam,vehicles,frustum);
  this.clock+=dt;const t=this.clock,lim=this.limits;
  const out=this.present;out.length=0;
  for(const m of this.pools)m.node.count=0;
  for(let i=this.quiet.length-1;i>=0;i--)if(this.quiet[i].end<=t)this.quiet.splice(i,1);
  if(cam.y>lim.range+260){this.pools.forEach(m=>m.update());return}
  this.nearby(cam);
  let seenCar=0,seenPed=0,seenPark=0;
  for(const pick of this.shortlist){
   const s=pick.stop,r=pick.trail;
   if(seenCar>=lim.cars&&seenPed>=lim.people&&seenPark>=lim.parked)break;
   const walk=!!r?.walk;
   if(s?seenPark>=lim.parked:walk?seenPed>=lim.people:seenCar>=lim.cars)continue;
   let x:number,z:number,y:number,dir:number,a=1,u=0,variant=0;
   if(r){
    const progress=this.rail?.progress(r);
    u=progress??(r.phase+t*r.speed/r.length)%1;
    a=clamp(Math.min(u,1-u)*r.length/(walk?2.8:progress===undefined?8:3.1));
    if(!a)continue;
    x=r.x+r.dx*r.length*u;z=r.z+r.dz*r.length*u;
    y=this.w.heightAt(x,z)+(walk?.025:ROAD_LIFT+.025);
    dir=Math.atan2(r.dx,r.dz);variant=r.type;
   }else if(s){x=s.x;y=s.y;z=s.z;dir=s.heading;variant=s.type;}
   else continue;
   const distance=sq(cam.x-x)+sq(cam.y-y)+sq(cam.z-z),limit=lim.range*(walk?.71:1);
   if(distance>=sq(limit))continue;
   if(frustum&&!frustum.containsPoint(this.p.set(x,y+1,z)))continue;
   const rad=walk?.55:carLengths[variant]+.4;
   a=Math.min(a,clamp((limit-Math.sqrt(distance))/36));
   for(let i=0;i<this.quiet.length;i++){
    const h=this.quiet[i];if(sq(x-h.x)+sq(z-h.z)<sq(h.r+rad))a=Math.min(a,clamp(1-(t-h.start)*6));
   }
   if(a<=.005)continue;
   // These are empty-space fades, not actors or collisions. Crowds leave
   // well before a vehicle or a scene transition reaches their position.
   for(let i=0;i<vehicles.length;i++){
    const v=vehicles[i],d2=sq(x-v.x)+sq(z-v.z),min=(walk?19:10)+v.r;
    if(d2<(min+9)**2)a=Math.min(a,clamp((Math.sqrt(d2)-min)/9));
   }
   for(let i=0;i<out.length;i++){
    const o=out[i],min=o.r+rad+.45;
    if(sq(x-o.x)+sq(z-o.z)<sq(min)){a=0;break}
   }
   if(a<=.005)continue;
   const v=this.v.set(x,y,z),q=this.q,size=this.size,mat=this.matrix;
   if(walk){
    this.stride.add(this.w,this.people[variant],r!,x,y,z,dir,u,a);
    seenPed++;
    // Follow the pavement with the contact shadow as well as the shoes.
    const dx=r!.dx,dz=r!.dz;
    const slope=-Math.atan2(this.w.heightAt(x+dx*.31,z+dz*.31)-this.w.heightAt(x-dx*.31,z-dz*.31),.62);
    const bank=Math.atan2(this.w.heightAt(x+dz*.31,z-dx*.31)-this.w.heightAt(x-dz*.31,z+dx*.31),.62);
    q.setFromEuler(this.e.set(slope,dir,bank,'YXZ'));
    size.set(.37,1,.32);
   }else{
    const dx=Math.sin(dir),dz=Math.cos(dir),h=(d:number,b:number)=>this.w.heightAt(x+dx*d+dz*b,z+dz*d-dx*b);
    const pitch=-Math.atan2(h(1.4,0)-h(-1.4,0),2.8),roll=Math.atan2(h(0,.87)-h(0,-.87),1.74);
    q.setFromEuler(this.e.set(pitch,dir,roll,'YXZ'));
    this.cars[variant].add(mat.compose(v,q,size.setScalar(1)),a);
    this.rolling.add(this.w,mat,carWidths[variant],carLengths[variant],r?u*r.length:0,!!s,a);
    if(s)seenPark++;else seenCar++;
    size.set(1.31,1,carLengths[variant]+.34);
   }
   this.shades.add(mat.compose(this.p.copy(v).setY(y+.028),q,size),a);
   out.push({x,y,z,r:rad,kind:s?'parked':walk?'walker':'car',u,alpha:a});
  }
  for(const batch of this.pools)batch.update();
 }
}
