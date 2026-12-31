import * as T from 'three';
import type {World} from '../../shared/world';
import {RNG} from '../../shared/noise';

// Graphic strata in a weathered road cutting, NOT a new road or collision surface.
// Heights follow each sampled point of the existing terrain. No external textures.
export const EAST_BEDDING_LIMIT=155;
export function dressEastBedding(w:World,low=false):T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>|undefined{
  if(w.def.id!=='desert')return;
  const bridge=w.bridges.find(b=>b.x2===-905&&b.z2===-1102);
  if(!bridge)return;
  const access=w.roads.find(r=>!r.deck&&r.pts.at(-1)?.[0]===bridge.x2&&r.pts.at(-1)?.[1]===bridge.z2);
  const prev=access?.pts.at(-2);if(!access||!prev)return;
  const dx=prev[0]-bridge.x2,dz=prev[1]-bridge.z2,length=Math.hypot(dx,dz);
  if(length<.01)return;
  const fx=dx/length,fz=dz/length;
  type P=[number,number,number];
  const pt=(u:number,v:number,h:number):P=>{
    const x=bridge.x2+u*fx-v*fz,z=bridge.z2+u*fz+v*fx;
    return [x,w.heightAt(x,z)+h,z];
  };
  // Candidate volume is outside the driving surface. Re-evaluate nearby
  // roads if the generated approach changes; terrain/road data is read-only.
  const near=w.roads.flatMap(r=>r.pts.slice(1).flatMap(([bx,bz],i)=>{
    const [ax,az]=r.pts[i];const pad=88+r.width/2;
    if(bridge.x2<Math.min(ax,bx)-pad||bridge.x2>Math.max(ax,bx)+pad||
       bridge.z2<Math.min(az,bz)-pad||bridge.z2>Math.max(az,bz)+pad)return [];
    return [{ax,az,bx,bz,r:r.width/2+2}];
  }));
  const pos:number[]=[],cols:number[]=[];
  const shade=new T.Color();
  const triangle=(a:P,b:P,c:P,ink:number,gain:number)=>{
    shade.setHex(ink).multiplyScalar(gain);
    pos.push(...a,...b,...c);for(let k=0;k<3;k++)cols.push(shade.r,shade.g,shade.b);
  };
  const quad=(a:P,b:P,c:P,d:P,color:number,k:number)=>{triangle(a,b,c,color,k);triangle(a,c,d,color,k*.988);};
  // Independent bedding planes share a shallow dip, but break across joints.
  // Top is broad and buff; recessed iron-stained bands cast their own normal
  // break so the shoulder reads in grazing light rather than as painted lines.
  const strata=(u0:number,v0:number,r:number,width:number,h:number,skew:number,seed:number,n:number)=>{
    const rng=new RNG(seed);
    const shape=Array.from({length:n},(_,i)=>{
      const a=(i+rng.range(-.19,.19))*Math.PI*2/n,co=Math.cos(a),si=Math.sin(a);
      return [Math.sign(co)*Math.abs(co)**.77*rng.range(.92,1.06),Math.sign(si)*Math.abs(si)**.83*rng.range(.87,1.06),rng.range(.90,1.04)];
    });
    const levels=[
      [-.20,.99,0x795a43],[.21,1.02,0xa67c55],[.30,.94,0x825d46],
      [.41,.93,0xc3a17a],[.48,.99,0x956f53],[.77,.97,0xae8b64],
      [.83,1.02,0x9b7758],[1,.85,0xc4a780]
    ];
    const rings=levels.map(([rise,spread])=>shape.map(([su,sv,weather])=>{
      const u=su*r*spread,v=sv*width*spread+skew*su+.13*Math.sin(2*su+seed);
      return pt(u0+u,v0+v,h*(rise*weather+su*.11+sv*.045));
    }));
    for(let j=0;j<levels.length-1;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n;
      quad(rings[j][i],rings[j+1][i],rings[j+1][k],rings[j][k],
        levels[j][2],.93+.035*shape[i][0]+.025*((i+seed)%4));
    }
    const top=rings.at(-1)!,center=pt(u0-.5*r*.08,v0+.08*width,h*1.04);
    for(let i=0;i<n;i++)triangle(top[(i+1)%n],top[i],center,levels.at(-1)![2],.975+.024*shape[i][0]);
  };
  const ridges=[
    [15,14.7,5.5,2.04,.58,-.38,412],[29.4,16.4,7.5,2.75,1.00,.70,649],
    [42.3,17.9,4.05,1.73,.69,.16,944],[54.9,17.7,6.3,2.12,.81,-.62,276],
    [64.0,18.7,2.45,1.5,.44,.18,763]
  ];
  for(const [u,v,r,b,h,sk,seed] of ridges)strata(u,v,r,b,h,sk,seed,low?7:11);
  // Angular scree trails out from the foot of each outcrop; no coincident
  // rock planes and no repeated boulder mesh. Each flake has a sloping top.
  const rng=new RNG(16943);
  for(let j=0;j<ridges.length;j++){
    const [u,v,r,b]=ridges[j];
    for(let i=0;i<(low?4:11);i++){
      const x=u+r*rng.range(-1.12,1.15),z=v-b-rng.range(.35,4.0),a=rng.range(-1.1,1.1);
      const radius=rng.range(.16,.49)*(1-i/(low?10:22)),ht=rng.range(.09,.25),sx=Math.cos(a),sz=Math.sin(a);
      const corner=(l:number,k:number,e:number)=>pt(x+radius*(l*sx-k*sz),z+radius*(l*sz+k*sx),e);
      const foot=[corner(-1,-.5,-.038),corner(.68,-.64,-.04),corner(1,.32,-.035),corner(-.51,.89,-.034)];
      const top=corner(-.06,.17,ht);for(let k=0;k<4;k++)triangle(foot[(k+1)%4],foot[k],top,
        [0xa28161,0xc2a680,0xb09674,0xb39770,0xb29373][(i+2*j)%5],.91+.024*k);
    }
  }
  for(let i=0;i<pos.length;i+=3){
    const x=pos[i],z=pos[i+2];
    if(near.some(({ax,az,bx,bz,r})=>{
      const ex=bx-ax,ez=bz-az,t=Math.max(0,Math.min(1,((x-ax)*ex+(z-az)*ez)/(ex*ex+ez*ez||1)));
      return (x-ax-ex*t)**2+(z-az-ez*t)**2<r*r;
    }))return;
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
  g.computeVertexNormals();g.computeBoundingSphere();
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.96});
  const m=new T.Mesh(g,mat);m.name='East Canyon • fractured bedding';m.matrixAutoUpdate=false;m.receiveShadow=true;
  return m;
}
