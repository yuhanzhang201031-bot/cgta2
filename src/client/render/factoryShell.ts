// Original mill roof for the game's desert and harbour districts.
// Coordinates are local. Everything returns to the building's existing tile
// buckets, including the clerestory, so hiding a lot leaves no floating glass.
import * as T from 'three';
import type {Building} from '../../shared/world';

type Point=[number,number,number];
function surface(p:number[],uv?:number[]) {
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}

export function factoryShell(b:Building,detail:boolean,
    put:(key:string,g:T.BufferGeometry,color:number,jitter?:number)=>void) {
  const {w,h,d}=b, half=w/2, n=Math.max(2,Math.floor(d/10)), pitch=d/n;
  const rise=4, length=Math.hypot(pitch,rise);
  const steel=0x43525a, trim=0x98a2a0, glass=[0x6f939e,0x799ba0,0x8aa9ae];
  const groups=new Map<number,number[]>();
  function quad(color:number,a:Point,b:Point,c:Point,d:Point) {
    let p=groups.get(color);
    if(!p)groups.set(color,p=[]);
    p.push(...a,...b,...c,...a,...c,...d);
  }
  for(let i=0;i<n;i++){
    const z0=d*(i/n-.5),z1=d*((i+1)/n-.5);
    const a:Point=[-half,h,z0],b:Point=[half,h,z0],c:Point=[half,h+rise,z1],
          e:Point=[-half,h+rise,z1],f:Point=[-half,h,z1],g:Point=[half,h,z1];
    // Upper pitch and triangular gable ends. The vertical +Z face
    // below consists of non-overlapping strips instead of decals.
    const u=w/6,v=length/6,t=pitch/6,r=rise/6;
    put('roof',surface([...a,...e,...c,...a,...c,...b,...a,...f,...e,...b,...c,...g],
      [0,0,0,v,u,v,0,0,u,v,u,0,0,0,t,0,t,r,0,0,t,r,t,0]),0x929a9e);
    if(!detail){quad(glass[0],f,g,c,e);continue;}
    const strip=(ink:number,x0:number,x1:number,y0:number,y1:number)=>{
      quad(ink,[x0,h+y0,z1],[x1,h+y0,z1],[x1,h+y1,z1],[x0,h+y1,z1]);
    };
    strip(steel,-half,half,0,.56);
    strip(trim,-half,half,.56,.73);
    strip(steel,-half,half,3.62,rise);
    const panes=Math.max(2,Math.round(w/5.8)),bay=w/panes;
    for(let k=0;k<panes;k++){
      const x0=k*bay-half,x1=(k+1)*bay-half;
      strip(steel,k===0?x0:x0-.22,x0+.22,.73,3.62);
      strip(glass[(i+k*2)%3],x0+.22,x1-.22,.73,3.62);
      if(k===panes-1)strip(steel,x1-.22,x1,.73,3.62);
    }
    // Folded ridge flashing. Keep the original maximum building height.
    quad(trim,e,[-half,h+rise,z1+.26],[half,h+rise,z1+.26],c);
    quad(steel,[-half,h+rise-.16,z1+.26],[half,h+rise-.16,z1+.26],
      [half,h+rise,z1+.26],[-half,h+rise,z1+.26]);
    // End-wall pilasters sit directly below the roof valleys.
    for(const side of [-1,1]){
      const x=side*half,out=side*(half+.24),z=z1-.52;
      quad(trim,[out,.2,z],[out,h,z],[out,h,z+side*.46],[out,.2,z+side*.46]);
      for(const dz of [0,side*.46]){
        const [l,r]=dz===0?[out,x]:[x,out];
        quad(steel,[l,.2,z+dz],[r,.2,z+dz],[r,h,z+dz],[l,h,z+dz]);
      }
      quad(trim,[x,h,z],[x,h,z+side*.46],[out,h,z+side*.46],[out,h,z]);
    }
  }
  // Extra parts must not consume procedural colour RNG samples.
  for(const [ink,p] of groups)put('metal',surface(p),ink,0);
}
