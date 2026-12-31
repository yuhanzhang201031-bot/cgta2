// A fictional eroded headland and two separated remnants beyond Desert Frontier.
// One static, frustum-culled mesh shares the terrain material. No World writes.
import * as T from 'three';
import { HALF } from '../../shared/world';

type Spec = [x:number,d:number,rx:number,rz:number,top:number,turn:number,phase:number];
const forms:Spec[]=[
  [-630,1480,790,370,594,-.15,.9],
  [542,1130,190,147,461,.28,2.8],
  [1134,1580,126,112,369,-.32,5.7],
];
// Talus, lower resistant bed, undercut, sandstone wall, dark caprock, bevel.
// Different outward offsets make shelves project actual silhouettes in profile.
const beds=[
  [-.49,1.62,0xa98459], [.03,1.37,0xc19a65], [.22,1.11,0xb68754],
  [.28,1.10,0x986947], [.31,1.13,0xac7650], [.34,1.065,0xca9b67],
  [.54,1.02,0xc49864], [.63,.995,0xa57952], [.645,1.028,0x976849],
  [.67,1.018,0xc18b5c], [.705,.995,0xb88c61], [.875,.965,0xbb9065],
  [.895,.987,0x996b4b], [.92,.974,0xb68a5e], [1,.88,0xceaa78],
] as const;
const sym=(v:number,power:number)=>Math.sign(v)*Math.abs(v)**power;
const sat=(v:number)=>Math.max(0,Math.min(1,v));
const ramp=(a:number,b:number,v:number)=>{const t=sat((v-a)/(b-a));return t*t*(3-2*t);};

export function desertMesa(mapId:string,low=false):T.BufferGeometry | undefined {
  if(mapId!=='desert')return;
  const p:number[]=[],c:number[]=[],uv:number[]=[],ix:number[]=[];
  const tint=new T.Color();
  for(const [x,d,rx,rz,top,turn,q] of forms){
    const n=(rx>400?96:48)/(low?3:1), from=p.length/3, cs=Math.cos(turn),sn=Math.sin(turn);
    const base=130, mass=top-base;
    for(const [e,w,color] of beds){
      for(let j=0;j<n;j++){
        const a=j/n*Math.PI*2,co=Math.cos(a),si=Math.sin(a);
        // A broad structural spur interrupted by a few incised, downward-
        // widening gullies. The cap follows the same silhouette as the foot.
        const channels=Math.pow(Math.max(0,Math.cos(a*9+1.24*Math.sin(3*a+q)+q+.22*e)),4);
        const ravine=Math.pow(Math.max(0,Math.cos(3*a+1.1*Math.sin(2*a+q)+q)),5);
        // Erosion cuts back deeply at the ends and along two intermittent
        // joints; the largest formation is a long tilted massif, not a drum.
        const endCut=rx>400?(ramp(.43,.83,co)*.22+ramp(.64,.91,-co)*.34):
          (.10+.10*Math.cos(a+q));
        const crest=1-endCut-.11*ravine-.035*channels;
        const ledgeBreak=.065*Math.cos(a*4+q)*ramp(.3,.56,e)*
          (1-ramp(.68,.94,e));
        const broad=1+.092*Math.sin(3*a+q)+.05*Math.cos(5*a-q)+.026*Math.cos(11*a+.5*q);
        const w0=w*(broad+ledgeBreak-.105*channels-.092*ravine-
          .15*endCut*ramp(.16,.90,e));
        const lx=rx*sym(co,.78)*w0,lz=rz*sym(si,.77)*w0;
        // Large-scale bedding tilt and sag persist across all vertical layers.
        const wave=24*co+12*Math.sin(3*a+q)+5*Math.sin(6*a-q);
        const px=x+lx*cs-lz*sn,py=base+mass*e*(1+(crest-1)*ramp(.08,.86,e))+wave*(.55+.45*e),pz=HALF+d+lx*sn+lz*cs;
        p.push(px,py,pz);uv.push(px/22,(pz+.63*py)/22);
        tint.setHex(color).multiplyScalar(.97+.061*Math.cos(5*a-q)-.15*channels-.13*ravine);
        c.push(tint.r,tint.g,tint.b);
      }
    }
    for(let k=0;k<beds.length-1;k++)for(let j=0;j<n;j++){
      const a=from+k*n+j,b=from+k*n+(j+1)%n;
      ix.push(a,a+n,b,b,a+n,b+n);
    }
    // Interior ring bevels the cap rather than leaving a flat triangle fan.
    const last=from+(beds.length-1)*n, inner=p.length/3;
    for(let j=0;j<n;j++){
      const k=(last+j)*3,px=x+(p[k]-x)*.64,pz=HALF+d+(p[k+2]-HALF-d)*.64;
      const py=top+2+.85*(p[k+1]-top);p.push(px,py,pz);uv.push(px/22,(pz+.63*py)/22);
      tint.setHex(0xcaa778).multiplyScalar(.97+.035*Math.sin(j*2*Math.PI/n*3+q));
      c.push(tint.r,tint.g,tint.b);
    }
    const center=p.length/3;p.push(x,top+7,HALF+d);uv.push(x/22,(HALF+d+.63*(top+7))/22);
    tint.setHex(0xd2ae7e);c.push(tint.r,tint.g,tint.b);
    for(let j=0;j<n;j++){
      const a=last+j,b=last+(j+1)%n,h=inner+j,i=inner+(j+1)%n;
      ix.push(a,h,b,b,h,i,h,center,i);
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(ix); g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();g.computeBoundingSphere();return g;
}
