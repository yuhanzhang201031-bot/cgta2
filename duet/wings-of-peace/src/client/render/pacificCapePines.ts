import * as T from 'three';
import { RNG } from '../../shared/noise';
import { Surf, type World } from '../../shared/world';
import { nearLot, Reserve } from '../street/grid';

/** Fictional salt-pruned roadside pines. One opaque, static batch; unlike the
 * ordinary collidable trees, these isolated decorative shrubs stay off the road. */
export const CAPE_PINES='Pacific | salt-pruned cape pines';
export const CAPE_PINE_LIMIT=182;
// Distance along the existing cape track, signed across-track offset, tree size.
const plantings=[[.772,-22,1.08],[.785,-22,.62],[.821,18,.84],[.856,-22,1.02]];
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
export function dressCapePines(w:World,low=false){
 if(w.def.id!=='pacific'||!w.roads.some(r=>r.kind==='dirt'&&r.pts.some(([x,z])=>x===2000&&z===-2450)&&r.pts.some(([x,z])=>x===2600&&z===-2100)))return null;
 const r=new RNG(w.def.seed+53701),reserve=new Reserve(w),p:number[]=[],cols:number[]=[],indices:number[]=[];
 const axes: number[][]=[]; const len=Math.hypot(600,350),du=600/len,dv=350/len;
 const vertex=(v:T.Vector3,tint:number,k=1)=>{
  const i=p.length/3,c=new T.Color(tint).multiplyScalar(k);p.push(v.x,v.y,v.z);cols.push(c.r,c.g,c.b);return i;
 };
 const quad=(a:number,b:number,c:number,d:number)=>indices.push(a,b,c,a,c,d);
 const tau=2*Math.PI;
 const safe=(x:number,z:number)=>[Surf.Grass,Surf.Forest,Surf.Sand,Surf.Dirt].includes(w.surfAt(x,z))&&!reserve.paved(x,z,7)&&!w.pierAt(x,z,8)&&!w.buildings.some(b=>nearLot(b,x,z,6));
 for(let n=0;n<plantings.length;n++){
  const [t,off,s]=plantings[n],cx=2000+t*600+dv*off,cz=-2450+t*350-du*off;
  if(!safe(cx,cz)||[-1,1].some(i=>[-1,1].some(j=>!safe(cx+i*5.2*s,cz+j*4.4*s))))continue;
  const ground=w.heightAt(cx,cz),base=V(cx,ground,cz),rot=.48+n*.16,wind=V(Math.cos(rot),0,Math.sin(rot)),side=V(-wind.z,0,wind.x);
  const local=(x:number,y:number,z:number)=>base.clone().addScaledVector(wind,x*s).addScaledVector(side,z*s).add(V(0,y*s,0));
  const ringBark=low?5:7;
  function branch(points:T.Vector3[],radii:number[],dry=false){
   const rr:number[][]=[];
   for(let j=0;j<points.length;j++){
    const b=points[Math.min(j+1,points.length-1)].clone().sub(points[Math.max(0,j-1)]).normalize();
    const ex=b.clone().cross(Math.abs(b.y)>.96?side:V(0,1,0)).normalize(),ey=b.clone().cross(ex).normalize();
    rr.push(Array.from({length:ringBark},(_,i)=>{const a=i/ringBark*tau;
     const v=points[j].clone().addScaledVector(ex,radii[j]*s*Math.cos(a)).addScaledVector(ey,radii[j]*s*Math.sin(a));
     return vertex(v,dry?0xab9780:([0x665347,0x8c7662,0x715a49,0x685546,0x968573,0x705d50,0x847363][i]),.90+.08*j/Math.max(1,points.length-1));
    }));
   }
   for(let j=1;j<rr.length;j++)for(let i=0;i<ringBark;i++){const k=(i+1)%ringBark;quad(rr[j-1][i],rr[j-1][k],rr[j][k],rr[j][i]);}
   const last=rr[rr.length-1];for(let i=1;i<ringBark-1;i++)indices.push(last[0],last[i],last[i+1]);
  }
  // Low, irregular pads keep the overall crown shape; the exposed boughs
  // and empty spaces between pads remain legible from the turn in the road.
  function pad(v:T.Vector3,a:number,b:number,height:number,tint:number,sprays=false){
   const k=low?7:9,phase=r.range(0,tau),tip:number[]=[],rim:number[]=[],shoulder:number[]=[];
   const foot=vertex(v.clone().add(V(0,-height*.55*s,0)),0x30483b);
   const cap=vertex(v.clone().addScaledVector(wind,-.17*a*s).add(V(0,height*s,0)),tint,1.12);
   for(let j=0;j<k;j++){const angle=j*tau/k,rag=.85+.12*Math.sin(3*angle+phase)+.09*Math.sin(5*angle-phase);
    const u=Math.cos(angle)*a*rag*s,l=Math.sin(angle)*b*rag*s,tone=.94+.10*Math.sin(angle+phase);
    const q=(scale:number,y:number)=>v.clone().addScaledVector(wind,u*scale).addScaledVector(side,l*scale).add(V(0,y*height*s,0));
    tip.push(vertex(q(.79,-.34),0x364b3c,tone));rim.push(vertex(q(1,.03+.19*Math.cos(angle*3+phase)),0x536b50,tone));shoulder.push(vertex(q(.66,.69+.17*Math.cos(angle+phase)),tint,tone));
   }
   for(let j=0;j<k;j++){const h=(j+1)%k;indices.push(foot,tip[j],tip[h]);quad(tip[h],tip[j],rim[j],rim[h]);quad(rim[h],rim[j],shoulder[j],shoulder[h]);indices.push(shoulder[h],shoulder[j],cap);}
   // Needle sprays break up the outline into small slivers instead of
   // adding alpha cards; the low tier uses only the pad silhouette.
   if(sprays&&!low)for(let j=0;j<23;j++){
    const ang=tau*(j+r.range(-.20,.20))/23,ca=Math.cos(ang),sa=Math.sin(ang);
    const out=wind.clone().multiplyScalar(ca).addScaledVector(side,sa),across=V(-out.z,0,out.x);
    const q=v.clone().addScaledVector(wind,a*.75*ca*s).addScaledVector(side,b*.77*sa*s).add(V(0,height*(.22+.38*Math.sin(j*.43))*s,0));
    const end=q.clone().addScaledVector(out,(.32+.21*(j%3)/2)*s).add(V(0,r.range(-.10,.10)*s,0));
    const top=q.clone().lerp(end,.49).add(V(0,.07*s,0));
    const A=vertex(q,0x52694e),B=vertex(top.clone().addScaledVector(across,.072*s),tint),
      C=vertex(end,0x7d9070),D=vertex(top.clone().addScaledVector(across,-.072*s),0x66795a),
      E=vertex(top.clone().add(V(0,.04*s,0)),tint);
    // Two ridged upper faces on each side; tapered like a brush.
    indices.push(A,B,E,B,C,E,C,D,E,D,A,E);
   }
  }
  const signs=n%2?1:-1,root=local(0,-.12,0),bend=local(.35,.72,.14*signs),fork=local(1.05,1.40,.22*signs),peak=local(1.21,2.10,.26*signs);
  branch([root,bend,fork,peak],[.29,.24,.17,.085]);
  for(let i=0;i<3;i++){
   const ang=tau*(i/3+.05*n),lx=Math.cos(ang)*(1.0+.12*i),lz=Math.sin(ang)*(1.2-.12*i);
   const end=local(lx,.10,lz);end.y=w.heightAt(end.x,end.z)-.06;
   const knuckle=local(lx*.58,.18,lz*.58);knuckle.y=Math.max(knuckle.y,w.heightAt(knuckle.x,knuckle.z)+.06);
   branch([local(0,.22,0),knuckle,end],[.20,.12,.045]);
  }
  const pads=[[2.37,1.47,-.96,1.04,.61,.31],[1.39,1.88,1.21,.96,.68,.32],[3.10,2.27,.55,1.22,.73,.34],[1.83,2.80,-.31,1.03,.76,.38],[.46,2.67,-.92,.64,.53,.28]];
  pads.forEach(([x,y,z,a,b,h],i)=>{
   z*=signs;const q=local(x,y,z),from=(i<2?fork:peak);
   const mid=from.clone().lerp(q,.51).add(V(0,-.24*s,0));
   branch([from,mid,q],[i===4?.075:.13,.085,.043]);
   pad(q,a,b,h,[0x718266,0x637b67,0x7e8d69,0x7d9275,0x9ba483][i],true);
   if(!low)for(let j=0;j<2;j++){
    const u=(j-.5)*.82*a,zz=(j%2?.49:-.43)*b;
    const twig=q.clone().addScaledVector(wind,u*s).addScaledVector(side,zz*s).add(V(0,(.12+.04*j)*s,0));
    pad(twig,a*.53,b*.54,h*.58,j===1?0x92a083:0x718a69);
   }
  });
  const stub=local(-.19,2.0,.30*signs),tip=local(-.50,2.35,.64*signs);
  branch([fork,stub,tip],[.085,.055,.016],true);
  axes.push([cx,ground,cz]);
 }
 if(!axes.length)return null;
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
 const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.95}));m.name=CAPE_PINES;m.userData.roots=axes;m.matrixAutoUpdate=false;m.receiveShadow=true;return m;
}
