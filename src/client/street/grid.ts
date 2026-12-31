/**
 * A street reserve is computed from the FINAL map, including roads that
 * were laid after a town was generated. This client module is not imported
 * by the Node server. Only solo rooms may replace collidable scenery.
 */
import type {Building,World,Road} from '../../shared/world';
type Segment={ax:number;az:number;dx:number;dz:number;len2:number;half:number;road:Road};
type Circle={x:number;z:number;r:number};
const cell=64;
const bucket=(x:number,z:number)=>Math.floor(x/cell)*10007+Math.floor(z/cell);
const cells=(x:number,z:number,u:number,v:number,fn:(k:number)=>void)=>{
 for(let i=Math.floor(x/cell);i<=Math.floor(u/cell);i++)for(let j=Math.floor(z/cell);j<=Math.floor(v/cell);j++)fn(i*10007+j);
};
function mark<A>(map:Map<number,A[]>,key:number,value:A){
 const bin=map.get(key);if(bin)bin.push(value);else map.set(key,[value]);
}
const none:Segment[]=[];
const pointDist=(x:number,z:number,s:Segment)=>{
 const a=x-s.ax,b=z-s.az,t=Math.max(0,Math.min(1,(s.dx*a+s.dz*b)/s.len2));
 const dx=a-t*s.dx,dz=b-t*s.dz;return dx*dx+dz*dz;
};
/** Exact capsule vs oriented lot: edge strips and four rounded corners. */
function cuts(b:Building,s:Segment,extra:number){
 const X=s.ax-b.x,Z=s.az-b.z;
 const x=X*b.cos-Z*b.sin,z=X*b.sin+Z*b.cos;
 const dx=s.dx*b.cos-s.dz*b.sin,dz=s.dx*b.sin+s.dz*b.cos;
 const hw=b.w/2,hd=b.d/2,R=s.half+extra;
 if((x>hw+R&&x+dx>hw+R)||(x< -hw-R&&x+dx< -hw-R)
  ||(z>hd+R&&z+dz>hd+R)||(z< -hd-R&&z+dz< -hd-R))return false;
 const cross=(w:number,d:number)=>{
  const a=Math.abs(dx)<1e-8,l=Math.abs(dz)<1e-8;
  if((a&&Math.abs(x)>w)||(l&&Math.abs(z)>d))return false;
  const x0=a?0:((-w-x)/dx),x1=a?1:((w-x)/dx);
  const z0=l?0:((-d-z)/dz),z1=l?1:((d-z)/dz);
  return Math.max(0,Math.min(x0,x1),Math.min(z0,z1))<=Math.min(1,Math.max(x0,x1),Math.max(z0,z1));
 };
 if(cross(hw+R,hd)||cross(hw,hd+R))return true;
 for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2){
  const u=hw*i-x,v=hd*j-z,t=Math.max(0,Math.min(1,(u*dx+v*dz)/s.len2));
  if((u-t*dx)**2+(v-t*dz)**2<=R*R)return true;
 }
 return false;
}
export const crown=(v:number,type:number)=>([6.4,4.35,3.1,2,1.85,1.65][type]||4.35)*v+.25;
export const stone=(s:number)=>s*1.4+.25;
export function nearLot(b:Building,x:number,z:number,pad:number) {
 const a=x-b.x,d=z-b.z;
 return Math.abs(a*b.cos-d*b.sin)<b.w*.5+pad&&Math.abs(a*b.sin+d*b.cos)<b.d*.5+pad;
}
export class Reserve {
 private bins=new Map<number,Segment[]>();
 private objects=new Map<number,Circle[]>();
 private lots=new Map<number,Building[]>();
 report={compact:0,relocated:0,lots:0,trees:0,rocks:0,resetTrees:0,resetRocks:0,skippedLots:[] as Building[]};
 constructor(public w:World){
  for(const road of w.roads)for(let i=1;i<road.pts.length;i++){
   const [ax,az]=road.pts[i-1],[bx,bz]=road.pts[i],dx=bx-ax,dz=bz-az;
   const q={ax,az,dx,dz,road,half:road.width*.5,len2:dx*dx+dz*dz};if(!q.len2)continue;
   const r=q.half+18;
   cells(Math.min(ax,bx)-r,Math.min(az,bz)-r,Math.max(ax,bx)+r,Math.max(az,bz)+r,k=>mark(this.bins,k,q));
  }
 }
 paved(x:number,z:number,extra=0,except?:Road) {
  const b=this.bins.get(bucket(x,z));
  if(b)for(let j=0;j<b.length;j++){
   const s=b[j];if(s.road===except)continue;
   if(pointDist(x,z,s)<(s.half+extra)**2)return true;
  }
  return false;
 }
 touches(b:Building,extra=.8){
  const r=Math.hypot(b.w,b.d)*.5+extra;
  let hit=false;
  cells(b.x-r,b.z-r,b.x+r,b.z+r,k=>{
   if(hit)return;
   for(const s of this.bins.get(k)??none)if(cuts(b,s,extra)){hit=true;break}
  });
  return hit;
 }
 structure(x:number,z:number,r:number) {
  const b=this.lots.get(bucket(x,z));
  if(b)for(let j=0;j<b.length;j++)if(nearLot(b[j],x,z,r))return true;
  return false;
 }
 obstacle(x:number,z:number,r:number) {
  const b=this.objects.get(bucket(x,z));
  if(b)for(let j=0;j<b.length;j++){
   const o=b[j];if((o.x-x)**2+(o.z-z)**2<(o.r+r)**2)return true;
  }
  return this.structure(x,z,r);
 }
 reserve(x:number,z:number,r:number){
  const obj={x,z,r},o=r+5;
  cells(x-o,z-o,x+o,z+o,k=>mark(this.objects,k,obj));
 }
 private addLot(b:Building){
  const r=Math.hypot(b.w,b.d)/2+9;
  cells(b.x-r,b.z-r,b.x+r,b.z+r,k=>mark(this.lots,k,b));
 }
 // Relocate only where the entire original plot fits. Reject steep sites,
 // aprons and piers, not just the nearest candidate point. The deterministic
 // order does not depend on the number of decorative trees or video quality.
 private resettle(b:Building){
  const w=this.w,rad=Math.hypot(b.w,b.d)*.5;
  const pitch=rad>32?9:5;
  for(let step=1;step<=Math.ceil(165/pitch);step++)for(let j=0;j<24;j++){
   const a=b.rot+j*Math.PI/12,x=b.x+Math.cos(a)*pitch*step,z=b.z-Math.sin(a)*pitch*step;
   if(this.paved(x,z,Math.min(16,Math.min(b.d,b.w)/2))||this.structure(x,z,1))continue;
   const donor={...b,x,z};
   if(this.touches(donor,1.6))continue;
   if(w.airfields.some(f=>{const dx=f.x-x,dz=f.z-z,c=Math.cos(f.heading),s=Math.sin(f.heading);
     return Math.abs(dx*s+dz*c)<f.length*.5+rad+12&&Math.abs(dx*c-dz*s)<f.width*.5+rad+18;}))continue;
   if(w.pierAt(x,z,rad)||w.laserSites.some(p=>Math.hypot(x-p.x,z-p.z)<rad+10))continue;
   if(w.spawns.some(t=>t.ground.some(p=>Math.hypot(x-p.x,z-p.z)<rad+14)))continue;
   let blocked=false;
   cells(x-rad-3,z-rad-3,x+rad+3,z+rad+3,k=>{
    if(blocked)return;
    for(const n of this.lots.get(k)??[]){
     const dx=x-n.x,dz=z-n.z;
     if(Math.abs(dx)>rad+ Math.max(n.w,n.d)||Math.abs(dz)>rad+Math.max(n.w,n.d))continue;
     const c=Math.abs(donor.cos*n.cos+donor.sin*n.sin),s=Math.abs(donor.cos*n.sin-donor.sin*n.cos);
     if(Math.abs(dx*n.cos-dz*n.sin)>(n.w+c*b.w+s*b.d)/2+2||Math.abs(dx*n.sin+dz*n.cos)>(n.d+c*b.d+s*b.w)/2+2)continue;
     if(Math.abs(dx*b.cos-dz*b.sin)>(b.w+c*n.w+s*n.d)/2+2||Math.abs(dx*b.sin+dz*b.cos)>(b.d+c*n.d+s*n.w)/2+2)continue;
     blocked=true;break;
    }
   });
   if(blocked)continue;
   let min=Infinity,max=-Infinity;
   for(const i of [-.5,0,.5])for(const j of [-.5,0,.5]){
    const X=x+b.w*i*b.cos+b.d*j*b.sin,Z=z-b.w*i*b.sin+b.d*j*b.cos,h=w.heightAt(X,Z);
    min=Math.min(min,h);max=Math.max(max,h);
   }
   if(min<1.4||max-min>Math.min(b.type==="church"?5.6:3.4,b.h*.30))continue;
   b.x=x;b.z=z;b.y=min-.28;return true;
  }
  return false;
 }
 /** The same deterministic collision pass runs on both copies of a solo
  * map. No changed geometry in an external room, including solid rocks. */
 prepare(solo:boolean){
  const w=this.w,q=this.report;
  const recon:Building[]=[];
  for(const b of w.buildings) {
   if(solo&&this.touches(b)){q.lots++;recon.push(b)}
   else this.addLot(b);
  }
  if(solo){
   for(const b of recon){
    if(this.resettle(b)){this.addLot(b);q.relocated++}
    else {
     // A last few irregular blocks cannot fit the full-size prefab. Use
     // a compact version of the same profile before leaving a plot empty.
     let ok=false;
     for(const factor of [.82,.69]){
      const c={...b,w:b.w*factor,d:b.d*factor};
      if(!this.resettle(c))continue;
      Object.assign(b,c);this.addLot(b);q.compact++;ok=true;break;
     }
     if(!ok)q.skippedLots.push(b);
    }
   }
   w.buildings=w.buildings.filter(b=>!q.skippedLots.includes(b));w.indexBuildings();
  }
  const sweep=(arr:number[],step:number)=>{
   const tree=step===6;let dst=0;
   for(let i=0;i<arr.length;i+=step){
    const x=arr[i],y=arr[i+1],z=arr[i+2],scale=arr[i+3],r=tree?crown(scale,arr[i+4]):stone(scale);
    if((tree||solo)&&(this.paved(x,z,r)||this.structure(x,z,tree?.7:r))){
     if(tree)q.trees++;else q.rocks++;continue;
    }
    for(let t=0;t<step;t++)arr[dst+t]=arr[i+t];
    if(tree||solo){
     const h=w.heightAt(x,z);
     if(Math.abs(h-y)>.01){if(tree)q.resetTrees++;else q.resetRocks++;arr[dst+1]=h}
    }
    this.reserve(x,z,tree?Math.max(.7,scale):r);dst+=step;
   }
   arr.length=dst;
  };
  sweep(w.rocks,5);sweep(w.trees,6);
  if(solo)w.indexRocks();
  return this;
 }
}
export function streetReserve(w:World,solo=false) {
 // Every regenerated scene gets a pristine lamp/parking reserve.
 return new Reserve(w).prepare(solo);
}
