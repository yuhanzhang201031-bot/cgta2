import * as T from 'three';
import type {World} from '../../shared/world';

// Four pockets of fictional desert rosettes in the previously bare front strip.
// Folded, grey-green leaves; a few pale flowers and older copper seed capsules.
// Art only: no colliders, no overlay, no particles/textures or per-frame updates.
export const ROSETTE_LIMIT=65;
type P=[number,number,number];
export function dressRoadRosettes(w:World,low=false){
  if(w.def.id!=='desert')return;
  const bridge=w.bridges.find(b=>b.x2===-905&&b.z2===-1102);
  const approach=bridge&&w.roads.find(r=>!r.deck&&r.pts.at(-1)?.[0]===bridge.x2&&r.pts.at(-1)?.[1]===bridge.z2);
  const from=approach?.pts.at(-2);if(!bridge||!from)return;
  const dx=from[0]-bridge.x2,dz=from[1]-bridge.z2,L=Math.hypot(dx,dz);if(L<.01)return;
  const fx=dx/L,fz=dz/L;
  const groups=[
    [10.7,10.9,1.10,.32,1],[12.0,10.0,.56,2.8,0],[8.6,11.7,.68,1.8,0],
    [19.1,11.4,.85,.2,2],[20.4,10.9,.49,1.5,0],
    [37.4,10.45,1.05,1.18,2],[38.9,11.3,.77,1.87,0],[36.0,10.82,.58,1.12,0],
    [48.6,10.7,1.13,.72,1],[50.2,10.9,.55,.4,0],[46.8,11.9,.74,3.1,0]
  ];
  const pos:number[]=[],col:number[]=[],ink=new T.Color();
  const tri=(a:P,b:P,c:P,rgb:number,lum=1)=>{pos.push(...a,...b,...c);ink.setHex(rgb).multiplyScalar(lum);for(let j=0;j<3;j++)col.push(ink.r,ink.g,ink.b);};
  const sides=(a:P,b:P,c:P,d:P,color:number)=>{tri(a,b,c,color);tri(a,c,d,color);};
  for(const [u,v,size,phase,stem] of groups){
    const X=bridge.x2+u*fx-v*fz,Z=bridge.z2+u*fz+v*fx,Y=w.heightAt(X,Z)-.035;
    // Keep the full canopy away from all roads, even if the map generator changes.
    if(w.roads.some(r=>r.pts.some(([bx,bz],i)=>{
      if(!i)return false;const [ax,az]=r.pts[i-1],ex=bx-ax,ez=bz-az;
      const t=Math.max(0,Math.min(1,((X-ax)*ex+(Z-az)*ez)/(ex*ex+ez*ez||1)));
      return Math.hypot(X-ax-t*ex,Z-az-t*ez)<r.width/2+2.35+size;
    })))continue;
    const p=(x:number,h:number,z:number):P=>[X+size*x,Y+size*h,Z+size*z];
    for(let i=0;i<(low?8:14);i++){
      const a=phase+i*2.399963,co=Math.cos(a),si=Math.sin(a);
      const inner=(i%3)/2,length=.58-.14*inner+.07*Math.sin(phase+i*17),height=.30+.37*inner;
      const leaf=(r:number,h:number,w=0)=>p(co*r-si*w,h,si*r+co*w);
      const foot=leaf(.018,.01),l=leaf(length*.52,height*.72,.093),mid=leaf(length*.50,height*.92),r=leaf(length*.51,height*.72,-.093),tip=leaf(length,height);
      const colors=[0x789086,0x8ca295,0x9fab8b,0x9e9877];
      const tint=colors[(i+Math.round(phase*2))%4];
      tri(foot,l,mid,tint,.83);tri(l,tip,mid,tint,.89);tri(foot,mid,r,tint,1.08);tri(mid,tip,r,tint,1.13);
    }
    if(!stem)continue;
    const sway=(h:number)=>.085*h*h;
    const at=(h:number,x=0,z=0)=>p(Math.cos(phase)*sway(h)+x,h,Math.sin(phase)*sway(h)+z);
    const neck=(h:number,rad:number)=>Array.from({length:5},(_,j)=>at(h,rad*Math.cos(j*1.256637),rad*Math.sin(j*1.256637)));
    const stalk=[neck(.13,.038),neck(.85,.030),neck(1.45,.012)];
    for(let k=0;k<2;k++)for(let j=0;j<5;j++)sides(stalk[k][j],stalk[k+1][j],stalk[k+1][(j+1)%5],stalk[k][(j+1)%5],stem===1?0x92906a:0x9e8260);
    for(let i=0;i<(low?5:9);i++){
      const t=i/(low?5:9),h=.82+.62*t,a=phase+i*2.4,co=Math.cos(a),si=Math.sin(a),ext=.22*(1-.70*t);
      const tip=at(h+.095,co*ext,si*ext),base=at(h),left=at(h-.016,si*.014,-co*.014);
      tri(base,left,tip,0xa69374);
      const flower=stem===1,wide=(flower?.084:.043)*(1-.36*t);
      const bell=(r:number,y:number,j:number):P=>[tip[0]+size*r*Math.cos(a+j*2*Math.PI/5),tip[1]+size*y,tip[2]+size*r*Math.sin(a+j*2*Math.PI/5)];
      const throat=bell(0,-.08,0);
      for(let j=0;j<5;j++){
        const A=bell(wide*.48,-.047,j),B=bell(wide*.48,-.047,j+1);
        if(flower){
          const edge=bell(wide,-.145,j+.5);
          tri(tip,A,B,0xe0d9b3);tri(A,edge,B,j%2?0xffe7b4:0xf5eece);tri(throat,B,edge,0xb6a36d);
        }else{
          const end=bell(0,-.165,0);tri(tip,A,B,0xb7885e);tri(A,end,B,j%2?0x936a4f:0xc6a07a);
        }
      }
    }
  }
  if(!pos.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide}));
  m.name='East Canyon • rosettes and seed stalks';m.receiveShadow=true;m.matrixAutoUpdate=false;
  return m;
}
