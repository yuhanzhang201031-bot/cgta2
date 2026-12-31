// External scenic glazing for the fictional Heron. Opaque reflection over the
// existing solid shell: no change to internal view, glass sorting or controls.
import * as T from 'three';
import {Part} from './kit';
import {sampleStation,ringPoint,type Station} from './airkit';
const glass=new T.MeshStandardMaterial({name:'Heron observation glass',color:0xffffff,vertexColors:true,roughness:.22,metalness:.32,envMapIntensity:.7});
export function heronObserverGlass(near:Part,body:Station[],nose:number,length:number,seal:T.Material,trim:T.Material){
 const panes=[
  // fore and aft station at the bottom and top, followed by lower and upper arc
  [.102,.151,.119,.158,.34,.99],[.154,.213,.161,.220,.34,1.01],[.216,.250,.223,.251,.38,.89],
 ] as const;
 for(const side of [-1,1]){
  const sample=(f:number,a:number)=>{const p=ringPoint(sampleStation(body,f),a);p.x*=side;p.z=nose-f*length;return p;};
  for(const [bl,br,tl,tr,low,high] of panes){
   const point=(u:number,v:number,offset:number)=>{
    const k=(u+1)/2,j=(v+1)/2;
    // Clip all four corners slightly in plan, shaped to flow into the forward cap.
    const rimK=.05*Math.max(0,(Math.abs(v)-.75)/.25);const c=rimK+(1-2*rimK)*k;
    const f=T.MathUtils.lerp(T.MathUtils.lerp(bl,br,c),T.MathUtils.lerp(tl,tr,c),j),a=T.MathUtils.lerp(low,high,j);
    const n=sample(f+.0002,a).sub(sample(f-.0002,a)).cross(sample(f,a+.001).sub(sample(f,a-.001))).normalize().multiplyScalar(side);
    return sample(f,a).addScaledVector(n,offset);
   };
   const send=(pos:T.Vector3[],idx:number[],m:T.Material,cols?:number[])=>{
    if(side<0)for(let j=0;j<idx.length;j+=3)[idx[j+1],idx[j+2]]=[idx[j+2],idx[j+1]];
    const g=new T.BufferGeometry().setFromPoints(pos);g.setIndex(idx);g.computeVertexNormals();
    if(cols)g.setAttribute('color',new T.Float32BufferAttribute(cols,3));near.add(m,g);
   };
   const us=[-1,-.5,0,.5,1],vs=[-1,-.75,-.36,.07,.43,.75,1],pos:T.Vector3[]=[],idx:number[]=[],cols:number[]=[];
   for(const v of vs)for(const u of us){
    pos.push(point(.958*u,.915*v,.047+.007*(1-u*u)*(1-v*v)));
    // Dark ground and pale sky are reflected across the same painted horizon,
    // rather than restarting a white specular streak on each adjacent panel.
    const y=(v+1)/2,blend=T.MathUtils.smoothstep(y,.16,.86);
    const c=new T.Color(0x173640).lerp(new T.Color(0x8cb4be),blend);
    c.multiplyScalar(.91+.065*(1-u*u));cols.push(c.r,c.g,c.b);
   }
   for(let j=0;j<vs.length-1;j++)for(let i=0;i<us.length-1;i++){const q=j*us.length+i;idx.push(q,q+1,q+1+us.length,q,q+1+us.length,q+us.length);}
   send(pos,idx,glass,cols);
   const border=[...us.map(u=>[u,-1]),...vs.slice(1).map(v=>[1,v]),...us.slice(0,-1).reverse().map(u=>[u,1]),...vs.slice(1,-1).reverse().map(v=>[-1,v])];
   const p:T.Vector3[]=[],ii:number[]=[];for(const [u,v] of border)p.push(point(u,v,.037),point(.958*u,.915*v,.047));
   for(let i=0;i<border.length;i++){const k=2*i,l=2*((i+1)%border.length);ii.push(k,l,l+1,k,l+1,k+1);}send(p,ii,seal);
   // Sill is narrow and broken at the mullions, no luminous full pane outline.
   const sill:T.Vector3[]=[],si:number[]=[];for(const u of us)sill.push(point(u*.94,-1.05,.034),point(u*.94,-1,.040));
   for(let i=0;i<us.length-1;i++){const k=i*2;si.push(k,k+2,k+3,k,k+3,k+1);}send(sill,si,trim);
  }
 }
}
