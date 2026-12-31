import * as T from 'three';
import {HALF,Surf,type World} from '../../shared/world';
import {RNG} from '../../shared/noise';
import {Reserve,nearLot} from '../street/grid';

type Strand={x:number;z:number;angle:number;seed:number};
/** Driftwood washed up at selected natural beach reaches. Never a collider. */
export function beachStrands(w:World):Strand[]{
 if(w.def.id!=='pacific')return [];
 const r=new RNG(w.def.seed+79645), out:Strand[]=[], reserve=new Reserve(w);
 for(let z=-HALF+64;z<HALF-64;z+=26)for(let x=-HALF+64;x<HALF-64;x+=26){
  const u=x+r.range(-6,6),v=z+r.range(-6,6),h=w.heightAt(u,v);
  if(h<.88||h>3.45||w.surfAt(u,v)!==Surf.Sand||w.normalAt(u,v)[1]<.975)continue;
  if(reserve.paved(u,v,11)||w.pierAt(u,v,15)||w.buildings.some(b=>nearLot(b,u,v,9)))continue;
  if(![0,1,2,3,4,5,6,7].some(i=>w.heightAt(u+32*Math.cos(i*Math.PI/4),v+32*Math.sin(i*Math.PI/4))<-.65))continue;
  out.push({x:u,z:v,angle:r.range(0,Math.PI*2),seed:r.int(1,1000000)});
 }
 // Spread clusters along different stretches, with a fixed top-end budget.
 const selected:Strand[]=[];
 for(const s of out.sort((a,b)=>a.seed-b.seed)){
  if(selected.some(q=>Math.hypot(q.x-s.x,q.z-s.z)<115))continue;
  selected.push(s);
  if(selected.length===20)break;
 }
 return selected;
}
export function dressBeachWrack(w:World,low=false){
 const group=new T.Group();group.name='Pacific | stranded driftwood';
 if(low)return group;
 const clusters=beachStrands(w);if(!clusters.length)return group;
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,flatShading:true});
 type Batch={p:number[],c:number[],ix:number[]};
 const piles=new Map<string,Batch>();
 const palette=[0x796858,0x948574,0xa59580,0x75695e,0x5a4b3c,0x9e978a];
 for(const a of clusters){
  const key=`${Math.floor(a.x/550)},${Math.floor(a.z/550)}`;
  const b=piles.get(key)??{p:[],c:[],ix:[]};piles.set(key,b);
  const r=new RNG(a.seed);
  const stick=(x:number,z:number,rot:number,len:number,rad:number)=>{
   const dx=Math.cos(rot),dz=Math.sin(rot),off=b.p.length/3,n=6;
   const hues=palette.map(c=>new T.Color(c).multiplyScalar(r.range(.82,1.15)));
   for(let k=0;k<4;k++)for(let j=0;j<n;j++){
    const along=[-.5,-.18,.16,.5][k]*len;
    const theta=j*Math.PI/3,curve=Math.sin(k*Math.PI/3)*rad*.61;
    const rx=rad*[.86,1,.81,.35][k]*r.range(.87,1.13);
    const shift=Math.cos(theta)*rx+curve;
    const u=x+dx*along-dz*shift,v=z+dz*along+dx*shift;
    // Bury the lower rim in the real sand and conform long pieces to it.
    b.p.push(u,w.heightAt(u,v)+rx*(.48+Math.sin(theta)),v);
    const c=hues[j];b.c.push(c.r,c.g,c.b);
   }
   for(let k=0;k<3;k++)for(let j=0;j<n;j++){
    const i=off+k*n+j,next=off+k*n+(j+1)%n;
    b.ix.push(i,i+n,next,next,i+n,next+n);
   }
   for(let j=1;j<n-1;j++)b.ix.push(off,off+j,off+j+1,off+3*n,off+3*n+j+1,off+3*n+j);
  };
  stick(a.x,a.z,a.angle,r.range(3.2,5.9),r.range(.16,.31));
  for(let i=0;i<3;i++){
   const t=r.range(0,Math.PI*2),d=r.range(.8,2.9);
   stick(a.x+Math.cos(t)*d,a.z+Math.sin(t)*d,a.angle+r.range(-.63,.72),r.range(.8,2.4),r.range(.065,.11));
  }
 }
 for(const b of piles.values()){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
  g.setIndex(b.ix);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,mat);m.receiveShadow=true;m.matrixAutoUpdate=false;group.add(m);
 }
 return group;
}
