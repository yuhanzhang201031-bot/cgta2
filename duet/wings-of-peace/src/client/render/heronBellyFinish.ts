/** Original Heron trainer belly: overlapping painted skins, a narrow rolled highlight
 * and shallow raised fastener heads. Cosmetic only. No reference-aircraft pattern.
 * Only the near mesh receives these marks; all facets are batched by existing material. */
import * as T from 'three';
import {ringPoint,sampleStation,type Station} from './airkit';
import {Part} from './kit';
type Coord=readonly[number,number];
// Subtle exposed satin finish on one replaceable sheet per side. A genuine
// physically shaded surface, not an image of a fixed specular streak.
// One shared material across all Heron instances, all tints baked into its vertices.
const satin=new T.MeshStandardMaterial({
  color:0x8a949c,roughness:.39,metalness:.56,vertexColors:true,envMapIntensity:.58
});
export function heronBellyFinish(near:Part,body:Station[],nose:number,len:number,
  paint:T.Material,joint:T.Material,edge:T.Material){
  for(const s of [-1,1]){
    const sample=(f:number,a:number)=>{
      const p=ringPoint(sampleStation(body,f),a);p.x*=s;p.z=nose-len*f;return p;
    };
    function on(f:number,a:number,h:number){
      const base=sample(f,a),n=sample(f+.0002,a).sub(sample(f-.0002,a)).cross(
        sample(f,a+.001).sub(sample(f,a-.001))).normalize().multiplyScalar(s);
      return base.addScaledVector(n,h);
    }
    const tiles=[{f:.296,w:.047,a:-.89,b:.31,tint:0xe6ebee},{f:.391,w:.046,a:-.9,b:.30,tint:0xf5f1ed}];
    for(const {f,w,a,b,tint} of tiles){
      const at=(u:number,v:number,h:number)=>{
        // Corners clip only near the ends; do not turn panel gaps into a regular square grid.
        const taper=1-.15*Math.max(0,Math.abs(v)*4-3);
        return on(f+w*u*taper,a+b*v+.056*u,h);
      };
      const geo=(p:T.Vector3[],ix:number[],m:T.Material,color?:number)=>{
        if(s<0)for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]];
        const g=new T.BufferGeometry().setFromPoints(p);g.setIndex(ix);g.computeVertexNormals();near.add(m,g,color);
      };
      // A smooth patch follows the curvature; adjacent sheet and shadow line are not coplanar.
      const us=[-1,-.5,0,.5,1],vs=[-1,-.75,-.25,.25,.75,1],p:T.Vector3[]=[],ix:number[]=[];
      for(const v of vs)for(const u of us)p.push(at(.977*u,.972*v,.024+.003*(1-u*u)));
      for(let j=0;j<vs.length-1;j++)for(let i=0;i<us.length-1;i++){
        const q=j*us.length+i;ix.push(q,q+1,q+6,q,q+6,q+5);
      }
      geo(p,ix,f>.35?satin:paint,tint);
      const path:Coord[]=[...us.map(u=>[u,-1] as const),...vs.slice(1).map(v=>[1,v] as const),...us.slice(0,-1).reverse().map(u=>[u,1] as const),...vs.slice(1,-1).reverse().map(v=>[-1,v] as const)];
      const seam:T.Vector3[]=[],si:number[]=[];
      for(const [u,v] of path)seam.push(at(u,v,.019),at(.977*u,.972*v,.025));
      for(let i=0;i<path.length;i++){
        const k=i*2,m=((i+1)%path.length)*2;si.push(k,m,m+1,k,m+1,k+1);
      }
      geo(seam,si,joint);
      // Two short catches of polished light along the lower rolled edge, not a bright outline.
      const gl:T.Vector3[]=[],gi:number[]=[];
      for(const [u0,u1] of [[-.72,-.42],[.14,.59]]){
        const k=gl.length;gl.push(at(u0,-.976,.026),at(u1,-.976,.026),at(u1,-.958,.03),at(u0,-.958,.03));
        gi.push(k,k+1,k+2,k,k+2,k+3);
      }
      geo(gl,gi,edge);
      // Each inset rim and rounded crown is shallow. Facets share outward normals within
      // a fastener while the annular recess keeps the highlight distinct at grazing views.
      const hole:T.Vector3[]=[],hi:number[]=[],cap:T.Vector3[]=[],ci:number[]=[];
      for(const [u,v] of [[-.76,-.70],[-.29,-.70],[.22,-.70],[.75,-.70],[-.80,.68],[-.28,.68],[.31,.68],[.80,.68]]){
        const h=hole.length,c=cap.length; const n=6;
        for(let j=0;j<n;j++){
          const t=2*Math.PI*j/n,du=.024*Math.cos(t),dv=.062*Math.sin(t);
          hole.push(at(u+du,v+dv,.030));
          cap.push(at(u+du*.72,v+dv*.72,.032));
        }
        cap.push(at(u+.001,v-.004,.043));hole.push(at(u,v,.031));
        for(let j=0;j<n;j++){const k=(j+1)%n;hi.push(h+j,h+k,h+n);ci.push(c+j,c+k,c+n);}
      }
      geo(hole,hi,joint);geo(cap,ci,edge);
    }
  }
}
