/** Civilian wheel art only. One instanced batch covers all ambient cars.
 * Each wheel takes its angle from the visible route position, not elapsed
 * time, so a crossing stop, a pause, or culling cannot make it freewheel. */
import * as T from 'three';
import {Pool} from './art';
import type {World} from '../../shared/world';
import {ROAD_LIFT} from '../../shared/roadmesh';

export const wheelRadius=.346;
const dirs=[-1,1];
function wheel(low:boolean){
 // Lathe about +X. The outside face includes a stepped sidewall,
 // directional wheel spokes and a recessed hub. No texture fetches.
 const sectors=low?12:16,verts:number[]=[],rgb:number[]=[];
 const color=new T.Color();
 const ring=(offset:number,radius:number)=>Array.from({length:sectors},(_,i)=>{
  const a=2*Math.PI*i/sectors;
  return [offset,Math.cos(a)*radius,Math.sin(a)*radius];
 });
 const tri=(p:number[],q:number[],r:number[],hex:number)=>{
  color.setHex(hex);
  verts.push(...p,...q,...r);
  for(let i=0;i<3;i++)rgb.push(color.r,color.g,color.b);
 };
 const a=ring(-.1,wheelRadius),b=ring(low?.099:.075,wheelRadius),
  c=low?b:ring(.103,.307),d=ring(.108,.206),e=low?d:ring(.115,.179),
  cap=low?e:ring(.109,.067);
 for(let i=0;i<sectors;i++){
  const j=(i+1)%sectors;
  const band=(inner:number[][],outer:number[][],hex:number)=>{
   tri(inner[i],inner[j],outer[j],hex);
   tri(inner[i],outer[j],outer[i],hex);
  };
  tri([-.1,0,0],a[j],a[i],0x171e24);
  band(a,b,i%2?0x252f36:0x293238);
  if(!low)band(b,c,0x333a3f);
  band(c,d,i===0?0x475052:0x20272c);
  if(!low)band(d,e,0xb5c0c6);
  const spoke=i%(sectors/4)===0;
  if(!low){
   band(e,cap,spoke?0xb4bfc6:0x394450);
   tri(cap[i],cap[j],[.115,0,0],0x848f95);
  }else tri(e[i],e[j],[.115,0,0],spoke?0xa8b5be:0x4b5963);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.computeVertexNormals();
 return g;
}

export class Rolling{
 readonly pool:Pool;
 private spin=new T.Matrix4();
 private wheel=new T.Matrix4();
 private other=new T.Matrix4().makeRotationY(Math.PI);
 private at=new T.Vector3();
 constructor(parent:T.Group,limit:number,low:boolean){
  this.pool=new Pool(parent,'street/wheels',wheel(low),4*limit);
 }
 add(w:World,body:T.Matrix4,halfWidth:number,halfLength:number,distance:number,parked:boolean,alpha:number){
  this.spin.makeRotationX(distance/wheelRadius).premultiply(body);
  const lift=parked?0:ROAD_LIFT;
  for(const side of dirs){
   this.wheel.copy(this.spin);
   if(side<0)this.wheel.multiply(this.other);
   for(const axle of dirs){
    const pos=this.at.set((halfWidth-.06)*side,wheelRadius-.025,(halfLength-.64)*axle).applyMatrix4(body);
    pos.y=w.heightAt(pos.x,pos.z)+lift+wheelRadius;
    this.pool.add(this.wheel.setPosition(pos),alpha);
   }
  }
 }
}
