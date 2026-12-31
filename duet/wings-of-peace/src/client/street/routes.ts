/**
 * Motion plans are built from the generated street polylines. Ambient
 * vehicles and people have no match entity, player id, hit box or score.
 * A route ends before a junction or obstacle; it never jumps across one.
 */
import {RNG} from '../../shared/noise';
import type {Road,World} from '../../shared/world';
import type {Reserve} from './grid';
export type Stop={x:number;z:number;y:number;heading:number;type:number};
export type Track={x:number;z:number;dx:number;dz:number;length:number;cx:number;cz:number;
 speed:number;phase:number;type:number;walk:boolean;road:Road;side:number};
export type Plans={lamps:Stop[];bays:Stop[];trails:Track[]};
const sides=[-1,1];
const straight=(r:Road)=>r.kind==='street'&&!r.deck&&r.pts.length>3;
const feet=(w:World,x:number,z:number,s:number,c:number,half:number,r:number)=>{
 const y=w.heightAt(x,z);
 return y>=1&&Math.abs(w.heightAt(x+s*half,z+c*half)-y)<r&&Math.abs(w.heightAt(x-s*half,z-c*half)-y)<r;
};
export function planStreets(grid:Reserve,solo:boolean,density:number):Plans{
 const {w}=grid,lamps:Stop[]=[],bays:Stop[]=[],trails:Track[]=[];
 const r=new RNG(w.def.seed+91);
 for(const rd of w.roads){
  if(rd.kind!=='street'&&rd.kind!=='highway')continue;
  const shift=rd.width*.5;
  for(let i=1;i<rd.pts.length-1;i+=3){
   if(r.next()>Math.max(.24,density))continue;
   const [x,z]=rd.pts[i],[nx,nz]=rd.pts[i+1];
   const len=Math.hypot(nx-x,nz-z);if(len<.01)continue;
   const dx=(nx-x)/len,dz=(nz-z)/len,side=r.chance(.5)?1:-1;
   const lx=x+dz*side*(shift+1.45),lz=z-dx*side*(shift+1.45);
   // Recheck ALL crossing roads, not only the lamp's parent street.
   if(i%6===1&&!grid.paved(lx,lz,.85)&&!grid.obstacle(lx,lz,.8)&&w.heightAt(lx,lz)>.9){
    lamps.push({x:lx,z:lz,y:w.heightAt(lx,lz)-.11,heading:Math.atan2(dx,dz)+(side>0?Math.PI/2:-Math.PI/2),type:0});
    grid.reserve(lx,lz,.35);
   }
   if(!straight(rd)||!r.chance(.41))continue;
   // A parking bay lives entirely OFF the carriageway. Include both
   // bumper corners, a walkway, wall margin and the height at each axle.
   const px=x+dz*side*(shift+4.25),pz=z-dx*side*(shift+4.25);
   if(grid.paved(px,pz,3.15)||grid.obstacle(px,pz,2.95)||!feet(w,px,pz,dx,dz,2.4,.16)
     ||!feet(w,px,pz,dz,-dx,1.1,.11))continue;
   bays.push({x:px,z:pz,y:w.heightAt(px,pz)+.025,heading:Math.atan2(dx*side,dz*side),type:r.int(0,w.def.id==='metro'?5:1)});
   grid.reserve(px,pz,2.63);
  }
 }
 if(solo){
  const rnd=new RNG(w.def.seed+904);
  for(const road of w.roads){
   if(!straight(road))continue;
   const [a,b]=road.pts[0],[u,v]=road.pts[road.pts.length-1],L=Math.hypot(u-a,v-b);
   if(L<25)continue;
   const dx=(u-a)/L,dz=(v-b)/L;
   if(road.pts.some(([x,z])=>Math.abs((x-a)*dz-(z-b)*dx)>.2))continue;
   for(const side of sides)for(const walk of [true,false]){
    const off=side*(walk?road.width*.5+1.55:road.width*.238);
    const x=a+off*dz,z=b-off*dx;
    const size=walk?.72:2.9, min=walk?13:34;
    const hop=walk?1.8:2.2,margin=walk?2.5:5;
    let start=-1,prev=0;
    for(let at=margin;at<=L-margin+hop;at+=hop){
     const X=x+dx*at,Z=z+dz*at,y=w.heightAt(X,Z);
     const good=at<=L-margin&&y>1.1&&
       !grid.paved(X,Z,size+1.2,road)&&!grid.obstacle(X,Z,size+.7)&&
       (walk?!grid.paved(X,Z,.9):grid.paved(X,Z,-1.46))&&
       (start<0||Math.abs(y-prev)<hop*.135)&&Math.abs(w.heightAt(X+dz,Z-dx)-y)<.19;
     prev=y;
     if(good){if(start<0)start=at;continue}
     if(start<0)continue;
     const end=at-hop,len=end-start;
     if(len>min){
      const f=side>0?start:end;
      trails.push({x:x+dx*f,z:z+dz*f,dx:dx*side,dz:dz*side,cx:x+dx*(start+end)*.5,
       cz:z+dz*(start+end)*.5,length:len,walk,road,side,
       speed:walk?rnd.range(1.2,1.9):rnd.range(5.25,9.1),phase:rnd.next(),type:rnd.int(0,walk||w.def.id!=='metro'?2:5)});
     }
     start=-1;
    }
   }
  }
 }
 return {lamps,bays,trails};
}
