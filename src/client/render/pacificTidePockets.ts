import * as T from 'three';
import type {World} from '../../shared/world';
import {Surf} from '../../shared/world';
import {RNG} from '../../shared/noise';
import {Reserve,nearLot} from '../street/grid';

// Three separated pools in one little outcrop on the fictional southwest bay.
// Local coordinates follow the shore; pool water is level, not draped over the hill.
export const TIDE_POCKETS='Pacific | southwest tide pockets';
export const TIDE_LIMIT=125;
const sites=[[-1289,-2858,5.05,1.9,.15],[-1278.5,-2864.2,2.85,1.62,-.34],[-1270,-2867.7,3.75,1.5,.23]];
export function dressTidePockets(w:World,low=false){
  if(w.def.id!=='pacific')return null;
  const rng=new RNG(62019), p:number[]=[],col:number[]=[],ix:number[]=[],reserve=new Reserve(w);
  const point=(x:number,y:number,z:number,c:number,brightness=1)=>{
    p.push(x,y,z);const v=new T.Color(c).multiplyScalar(brightness);col.push(v.r,v.g,v.b);return p.length/3-1;
  };
  const natural=(x:number,z:number)=>w.surfAt(x,z)===Surf.Sand&&!reserve.paved(x,z,10)&&!w.pierAt(x,z,8)&&!w.buildings.some(b=>nearLot(b,x,z,7));
  const count=low?12:22, disks:{start:number;end:number;y:number}[]=[];
  const quad=(a:number,b:number,c:number,d:number)=>ix.push(a,b,d,b,c,d);
  for(const [cx,cz,a,b,rot] of sites){
    const angle=-.40+rot,cs=Math.cos(angle),sn=Math.sin(angle),phase=rng.range(0,6), water=w.heightAt(cx,cz)+.54;
    const outline=Array.from({length:count},(_,j)=>{
      const t=j*2*Math.PI/count, bend=.94+.11*Math.sin(t*3+phase)+.065*Math.cos(t*5-.5*phase);
      const u=a*Math.cos(t)*bend,v=b*Math.sin(t)*bend;
      return {x:u*cs-v*sn,z:u*sn+v*cs,r:rng.range(.87,1.13),grit:rng.range(.92,1.13),lift:.17+.18*(1+Math.sin(t*2+phase))/2+.14*(1+Math.cos(t*3-phase))/2};
    });
    if(water<.3||water>2.5||outline.some(k=>!natural(cx+k.x*1.32,cz+k.z*1.32)))continue;
    const waterStart=p.length/3;const center=point(cx,water,cz,0x326169);const ribbon:number[]=[],inner:number[]=[];
    for(const k of outline){inner.push(point(cx+k.x*.75,water,cz+k.z*.75,0x447b7b,k.grit));}
    for(const k of outline){ribbon.push(point(cx+k.x*.91,water,cz+k.z*.91,0x688f88,k.grit));}
    disks.push({start:waterStart,end:p.length/3,y:water});
    for(let i=0;i<count;i++){const j=(i+1)%count;ix.push(center,inner[j],inner[i]);quad(inner[i],inner[j],ribbon[j],ribbon[i]);}
    // Sharp wet wall, irregular oxidised rim, and slope-conforming buried toe.
    const rings:number[][]=[];
    for(let k=0;k<5;k++){
      const ring:number[]=[];for(const v of outline){
        const scale=[.904,.927,1.015,1.14,1.31][k],x=cx+v.x*scale,z=cz+v.z*scale;
        const h=w.heightAt(x,z);const crest=Math.max(water+v.lift,h+.19);
        const y=k===0?water-.13:k===1?water+.045:k===2?crest:k===3?Math.max(h+.08,crest-.12*v.r):h-.13;
        const color=[0x2d4444,0x354a47,0x626858,0x777465,0x655a4d][k];
        ring.push(point(x,y,z,color,v.grit));
      }rings.push(ring);
    }
    for(let k=0;k<4;k++)for(let i=0;i<count;i++){let j=(i+1)%count;quad(rings[k][i],rings[k][j],rings[k+1][j],rings[k+1][i]);}
    // Low rock plates spilling away from each pool; one-sided groups, not a repeating shore chain.
    const amount=low?3:8;
    for(let i=0;i<amount;i++){
      const t=rng.range(.6,3.15),u=a*rng.range(1.2,1.85)*Math.cos(t),v=b*rng.range(1.4,2.2)*Math.sin(t);
      const x=cx+u*cs-v*sn,z=cz+u*sn+v*cs,rad=rng.range(.15,.65);
      if(!natural(x,z))continue;
      const top=point(x,w.heightAt(x,z)+rad*.50,z,0x777564),ring:number[]=[];
      for(let j=0;j<6;j++){const th=j*Math.PI/3,r=rad*rng.range(.76,1.08),X=x+Math.cos(th)*r,Z=z+Math.sin(th)*r*.68;ring.push(point(X,w.heightAt(X,Z)-.015,Z,0x52594e));}
      for(let j=0;j<6;j++)ix.push(top,ring[(j+1)%6],ring[j]);
    }
  }
  if(!ix.length)return null;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.02}));
  m.name=TIDE_POCKETS;m.userData.diskRows=disks;m.matrixAutoUpdate=false;m.receiveShadow=true;return m;
}
