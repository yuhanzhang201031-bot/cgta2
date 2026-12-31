/** Decorative aft cabin panels for Heron, an original unarmed four-prop civil trainer.
 * All coordinates are artwork parameters for this existing shell. No moving parts,
 * flight control, particle system, collision shape or aircraft specification is touched. */
import * as T from 'three';
import {ringPoint,sampleStation,type Station} from './airkit';
import {Part} from './kit';

type UV=readonly[number,number];
const cut:UV[]=[[-.77,-1],[.68,-1],[1,-.61],[1,.55],[.66,1],[-.7,1],[-1,.62],[-1,-.65]];
/** A beveled, lapped side shell. Ring surface triangles follow the changing
 * cross-section instead of bridging it with a single flat quad. */
export function heronAftPanels(
  near:Part,far:Part,body:Station[],nose:number,length:number,
  paint:T.Material,joint:T.Material,edge:T.Material,
){
  for(const side of [-1,1]){
    const surface=(f:number,ang:number)=>{
      const p=ringPoint(sampleStation(body,f),ang);p.x*=side;p.z=nose-length*f;return p;
    };
    const point=(f:number,a:number,h:number)=>{
      const p=surface(f,a);
      // Offset away from the curved skin, not from the centreline.
      const normal=surface(f+.0002,a).sub(surface(f-.0002,a)).cross(
        surface(f,a+.0008).sub(surface(f,a-.0008))).normalize().multiplyScalar(side);
      return p.addScaledVector(normal,h);
    };
    // Centerline of the painted hatch slopes gently with the rising tail cone.
    const hatch=(f:number,a:number,df:number,da:number,depth:number,low=false,handle=false)=>{
      const bucket=low?far:near,uv:UV[]=[];
      for(let i=0;i<cut.length;i++){
        const p=cut[i],q=cut[(i+1)%cut.length],n=low?1:Math.ceil(Math.max(Math.abs(p[0]-q[0]),Math.abs(p[1]-q[1]))/(handle?.9:.59));
        for(let j=0;j<n;j++)uv.push([p[0]+(q[0]-p[0])*j/n,p[1]+(q[1]-p[1])*j/n]);
      }
      const at=(u:number,v:number,h:number)=>point(f+df*u,a+da*v+(handle?0:.06)*u,h);
      // A slightly proud edge and a recessed centre catch daylight on the
      // opposite facets. The opposing pair casts real side/rear silhouettes.
      const bands:readonly (readonly [number,number,T.Material])[]=low?
        [[1,0,paint],[.83,.78,paint],[.28,1,paint]]:
        handle?[[1,.65,joint],[.66,1,edge],[.32,1,edge]]:
        [[1,.027,joint],[.95,.38,joint],[.906,.48,paint],[.878,.51,edge],[.842,.35,joint],[.79,.72,paint],[.50,1,paint],[.22,1.06,paint]];
      const base=handle?.11:.022;
      const rings=bands.map(([s,h])=>uv.map(([u,v])=>at(u*s,v*s,base+depth*h)));
      const geo=(vertices:T.Vector3[],ix:number[],mat:T.Material)=>{
        if(side<0)for(let j=0;j<ix.length;j+=3)[ix[j+1],ix[j+2]]=[ix[j+2],ix[j+1]];
        const g=new T.BufferGeometry().setFromPoints(vertices);g.setIndex(ix);g.computeVertexNormals();bucket.add(mat,g);
      };
      for(let i=0;i<rings.length-1;i++){
        const N=uv.length,ix:number[]=[];
        for(let j=0;j<N;j++){const k=(j+1)%N;ix.push(j,k,N+k,j,N+k,N+j);}
        geo([...rings[i],...rings[i+1]],ix,bands[i+1][2]);
      }
      const N=uv.length,ix:number[]=[],r=rings.length-1;
      for(let j=0;j<N;j++)ix.push(j,(j+1)%N,N);
      geo([...rings[r],at(0,0,base+depth*bands[r][1])],ix,bands[r][2]);
    };
    // Long lower fairing and paired aft hatch: visibly different scales;
    // the far representation keeps the silhouette but omits lips and catches.
    hatch(.720,-.24,.047,.56,.118);
    hatch(.830,-.38,.052,.49,.145);
    hatch(.720,-.24,.047,.56,.118,true);
    hatch(.830,-.38,.052,.49,.145,true);
    hatch(.712,-.47,.007,.033,.063,false,true);
    hatch(.819,-.57,.007,.034,.087,false,true);
  }
}
