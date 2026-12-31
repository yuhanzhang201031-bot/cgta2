import * as T from 'three';
import { HALF, Surf, type World } from '../../shared/world';
import { RNG } from '../../shared/noise';
import { Reserve, nearLot } from '../street/grid';

type Fan = {x:number;z:number;seed:number};
/** Roadside rain-fed scrub bands, strictly presentation-only. */
export function desertScrubBands(w:World):Fan[] {
  if (w.def.id !== 'desert') return [];
  const reserve = new Reserve(w), random = new RNG(w.def.seed + 19503);
  const options:Fan[] = [];
  for (const road of w.roads) {
    if (road.deck || road.kind !== 'highway' && road.kind !== 'road') continue;
    let next = 0;
    for (let i=1;i<road.pts.length;i++) {
      const [ax,az] = road.pts[i-1], [bx,bz] = road.pts[i];
      const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
      if (!len) continue;
      while (next<len) {
        const side=random.next()<.5?-1:1;
        const offset=(road.width*.5+random.range(13,22))*side;
        const x=ax+dx*next/len-dz*offset/len,z=az+dz*next/len+dx*offset/len;
        const seed=random.int(1,1000000);
        if (suitable(w,reserve,x,z,6.5)) options.push({x,z,seed});
        next+=random.range(75,135);
      }
      next-=len;
    }
  }
  const selected:Fan[]=[];
  for(const a of options.sort((a,b)=>a.seed-b.seed)){
    if(selected.some(b=>Math.hypot(a.x-b.x,a.z-b.z)<210))continue;
    selected.push(a);
    if(selected.length===24)break;
  }
  return selected;
}

function suitable(w:World,reserve:Reserve,x:number,z:number,pad:number){
  const surface=w.surfAt(x,z);
  return Math.abs(x)<HALF-24&&Math.abs(z)<HALF-24&&w.heightAt(x,z)>3&&w.normalAt(x,z)[1]>.94
    &&(surface===Surf.Sand||surface===Surf.Dirt||surface===Surf.Grass||surface===Surf.Rock)
    &&!reserve.paved(x,z,pad)&&!w.pierAt(x,z,pad)&&!w.buildings.some(b=>nearLot(b,x,z,pad));
}

export function dressDesertScrub(w:World,low=false){
  const group=new T.Group();group.name='Desert | roadside scrub fans';
  const bands=low?[]:desertScrubBands(w);
  if(!bands.length)return group;
  const reserve=new Reserve(w);
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
  const batches=new Map<string,{p:number[];c:number[]}>();
  const tones=[0x8a8c62,0xa8aa79,0x797953,0x999d79].map(h=>new T.Color(h));
  for(const a of bands){
    const r=new RNG(a.seed), key=`${Math.floor(a.x/320)},${Math.floor(a.z/320)}`;
    const b=batches.get(key)??{p:[],c:[]};batches.set(key,b);
    const axis=r.range(0,Math.PI*2);
    for(let clump=0;clump<7;clump++){
      const along=r.range(-6,6),across=r.range(-2.6,2.6);
      const x=a.x+Math.cos(axis)*along-Math.sin(axis)*across,z=a.z+Math.sin(axis)*along+Math.cos(axis)*across;
      if(!suitable(w,reserve,x,z,3))continue;
      const y=w.heightAt(x,z)-.04,s=r.range(.5,1.12);
      for(let spray=0;spray<7;spray++){
        const t=axis+spray*(2.39996)+r.range(-.22,.22);
        const cx=Math.cos(t),cz=Math.sin(t),size=s*r.range(.58,1.10);
        const lean=size*r.range(.35,.85),height=size*r.range(.36,.69),width=size*r.range(.13,.23);
        const col=tones[r.int(0,tones.length-1)].clone().multiplyScalar(r.range(.83,1.14));
        const tip=[x+cx*lean,y+height,z+cz*lean], root=[x+cx*.08,y,z+cz*.08];
        const mid=[x+cx*lean*.53,y+height*.61,z+cz*lean*.53];
        const l=[mid[0]-cz*width,mid[1],mid[2]+cx*width], h=[mid[0]+cz*width,mid[1],mid[2]-cx*width];
        b.p.push(...root,...h,...l,...l,...h,...tip);
        for(const tone of [.67,.92,.84,.84,.92,1.12])b.c.push(col.r*tone,col.g*tone,col.b*tone);
      }
    }
  }
  for(const b of batches.values()){
    if(!b.p.length)continue;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;group.add(mesh);
  }
  return group;
}
