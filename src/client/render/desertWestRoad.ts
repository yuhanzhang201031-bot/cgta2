import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {segParam,type World} from '../../shared/world';
import {RNG} from '../../shared/noise';

export const WEST_CANYON_NAME = 'West Canyon Road';
type P=[number,number,number];
const glyph:Record<string,string[]>=Object.fromEntries(Object.entries({
  W:'10001/10001/10001/10101/10101/11011/10001',E:'11111/10000/10000/11110/10000/10000/11111',
  S:'01111/10000/10000/01110/00001/00001/11110',T:'11111/00100/00100/00100/00100/00100/00100',
  C:'01111/10000/10000/10000/10000/10000/01111',A:'01110/10001/10001/11111/10001/10001/10001',
  N:'10001/11001/10101/10101/10011/10001/10001',Y:'10001/10001/01010/00100/00100/00100/00100',
  O:'01110/10001/10001/10001/10001/10001/01110',R:'11110/10001/10001/11110/10100/10010/10001',
  D:'11110/10001/10001/10001/10001/10001/11110',
}).map(([k,v])=>[k,v.split('/')]));
const slab=(w:number,h:number,d:number)=>new T.BoxGeometry(w,h,d);

/** Cosmetic gravel drainage apron and timber sign on the existing approach.
 * No extra roadway, cutout, collision, dynamic effect, or external texture. */
export function dressDesertWestRoad(w:World,low=false):T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>|undefined {
  if(w.def.id!=='desert')return;
  const bridge=w.bridges.find(b=>Math.round(b.x1)===-1320&&Math.round(b.z1)===-986);
  const road=w.roads.find(r=>!r.deck&&r.pts[0][0]===bridge?.x1&&r.pts[0][1]===bridge?.z1);
  if(!road||!bridge||road.pts.length<2)return;
  const [[bx,bz],[ex,ez]]=road.pts;
  const length=Math.hypot(ex-bx,ez-bz),fx=(ex-bx)/length,fz=(ez-bz)/length,angle=Math.atan2(fx,fz);
  const p=(u:number,v:number,h=0):P=>{
    const x=bx+u*fx-v*fz,z=bz+u*fz+v*fx;
    return [x,w.heightAt(x,z)+h,z];
  };
  const parts:T.BufferGeometry[]=[],color=new T.Color();
  const part=(source:T.BufferGeometry,hex:number)=>{
    const g=source.index?source.toNonIndexed():source;
    if(g!==source)source.dispose();
    color.setHex(hex);g.deleteAttribute('uv');
    const c=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<c.length;i+=3){c[i]=color.r;c[i+1]=color.g;c[i+2]=color.b;}
    g.setAttribute('color',new T.BufferAttribute(c,3));parts.push(g);
  };
  // Reacquire the original route and reject the entire decoration if it
  // approaches any route, bridge deck or structure after a future map edit.
  const safe=(x:number,z:number)=>w.roads.every(r=>r.pts.slice(1).every(([qx,qz],i)=>{
    const [px,pz]=r.pts[i],pr=segParam(x,z,px,pz,qx,qz);
    const d=pr.t<0?Math.hypot(x-px,z-pz):pr.t>1?Math.hypot(x-qx,z-qz):pr.d;
    return d>=r.width*.5+2.5;
  }))&&w.buildings.every(b=>Math.hypot(x-b.x,z-b.z)>Math.hypot(b.w,b.d)/2+1);

  // Dry fan outside the bridge deck: the shallow invert follows the actual
  // verge, with staggered flat fieldstones that do not form a blocking lip.
  const rng=new RNG(8432),stone=[0xa98358,0xb89668,0xba9b73,0x9c7851,0xc4a578],base=[0x80684e,0x91775c,0x896e52,0x9b8262,0x94795c,0xba9c76];
  const vStart=11.8;
  const runs=low?9:14;
  for(let i=0;i<runs;i++){
    const av=i/runs,bv=(i+1)/runs;
    const band=(t:number,l:number)=>p(12+4*t+3*t*t+l*(1+t*t*.72),vStart+t*18.4,.10);
    const pts=band(av,-1.9).concat(band(bv,-1.9),band(bv,1.9),band(av,-1.9),band(bv,1.9),band(av,1.9));
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals();
    // Reject reversed strip winding in the contour-following local frame.
    if(g.attributes.normal.getY(0)<0){const a=g.attributes.position.array.slice();for(let j=0;j<a.length;j+=9)for(let k=0;k<3;k++){
      g.attributes.position.array[j+3+k]=a[j+6+k];g.attributes.position.array[j+6+k]=a[j+3+k];
    }g.computeVertexNormals();}
    part(g,base[Math.min(base.length-1,Math.floor((i/runs)*base.length))]);
  }

  const bedrock=(u:number,v:number,wid:number,len:number,hh:number)=>{
    const q=p(u,v,hh*.30),g=new T.IcosahedronGeometry(1,0).scale(wid,hh,len);
    g.rotateY(rng.range(-.6,.6)).translate(...q);part(g,stone[Math.floor(rng.next()*stone.length)]);
  };
  const n=low?13:21;
  for(let i=0;i<n;i++){
    const t=(i+.28)/n;
    for(const side of [-1,1])bedrock(12+4*t+3*t*t+side*(1.9+1.35*t*t)+rng.range(-.28,.28),
      vStart+18.4*t+rng.range(-.36,.36),rng.range(.40,.84),rng.range(.48,1.13),rng.range(.11,.31));
  }
  for(let i=0;i<(low?8:23);i++){
    const t=rng.range(.63,1.10);bedrock(12+4*t+3*t*t+rng.range(-1.4,1.4),
      vStart+18.4*t,rng.range(.22,.54),rng.range(.19,.56),rng.range(.08,.19));
  }

  const marker=p(35,13.1);
  const onSign=(g:T.BufferGeometry,x:number,y:number,z:number,ink:number)=>
    part(g.translate(x,y,z).rotateY(angle).translate(...marker),ink);
  const signBox=(x:number,y:number,z:number,a:number,b:number,c:number,ink:number)=>
    onSign(slab(a,b,c),x,y,z,ink);
  for(const side of [-1,1]){
    signBox(side*1.01,1.19,0,.17,2.65,.19,0x6c5035);
    signBox(side*1.01,2.505,0,.20,.10,.23,0x9b794c);
    signBox(side*1.01,.13,0,.40,.32,.38,0xa89374);
  }
  signBox(0,1.92,.17,2.90,1.16,.14,0x3e5f59);
  signBox(0,2.48,.20,2.99,.08,.20,0x74614a);
  signBox(0,1.36,.20,2.99,.08,.20,0x74614a);
  // Encode the visible lettering as joined quads in the same draw as the sign.
  const line=(s:string,y:number,h:number) => {
    const k=h/7,span=(s.length*6-1)*k,px:number[]=[];
    for(let j=0;j<s.length;j++)for(let r=0;r<7;r++){
      const g=glyph[s[j]]?.[r];if(!g)continue;
      for(let t=0;t<5;t++)if(g[t]==='1'){
        let e=t+1;while(g[e]==='1')e++;
        const x=-span*.5+(j*6+t)*k,xx=x+(e-t)*k,yy=y+h-r*k,z=.242;
        px.push(x,yy-k,z,xx,yy-k,z,xx,yy,z,x,yy-k,z,xx,yy,z,x,yy,z);t=e-1;
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(px,3));g.computeVertexNormals();
    onSign(g,0,0,0,0xf1dca1);
  };
  line('WEST CANYON',1.89,.292);line('ROAD',1.57,.253);
  for(const side of [-1,1]){
    signBox(side*1.23,2.22,.244,.067,.067,.015,0xb3a276);
    signBox(side*1.23,1.59,.244,.067,.067,.015,0xb3a276);
  }
  // Sit the low line of split stone nearby, outside the visible shoulder.
  for(let j=0;j<6;j++)bedrock(35+(j-2.5)*1.07,15.5,rng.range(.4,.6),rng.range(.39,.56),rng.range(.10,.26));

  const g=mergeGeometries(parts);
  parts.forEach(x=>x.dispose());if(!g)return;
  const pos=g.attributes.position;
  for(let i=0;i<pos.count;i++)if(!safe(pos.getX(i),pos.getZ(i))){g.dispose();return;}
  g.computeBoundingSphere();
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.95});
  const result=new T.Mesh(g,m);result.name=WEST_CANYON_NAME;result.receiveShadow=true;result.matrixAutoUpdate=false;
  return result;
}
