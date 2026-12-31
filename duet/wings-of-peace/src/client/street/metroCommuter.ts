/** Original close-street portrait: a fictional commuter in a blue work cap.
 * Vertex colour only; all surfaces bake into the existing walking body's batch.
 * Front is +Z; positions are local metres, shared foot/arm rig stays untouched. */
import * as T from 'three';
import type {Parts} from './art';
type P = [number,number,number];
type Ring = [number,number,number,number,number]; // height, half width, z-centre, rear/front depth
export function metroCommuter(p:Parts, skin:number){
 const shell=(rings:Ring[],tones:number[],n=10,soft=false)=>{
  const loop=([y,w,zc,b,f]:Ring):P[]=>Array.from({length:n},(_,i)=>{
   const a=(i+.5)*Math.PI*2/n, c=Math.cos(a);
   return [Math.sin(a)*w,y,zc+c*(c>=0?f:b)];
  });
  const add=(vs:P[],color:number)=>{
   const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(vs.flat(),3));
   g.computeVertexNormals();
   if(soft){
    const ns=g.attributes.normal;
    for(let k=0;k<vs.length;k++){
     const [x,y,z]=vs[k],j=rings.findIndex(r=>Math.abs(r[0]-y)<1e-7);
     if(j<0)continue;
     const row=rings[j],prev=rings[Math.max(0,j-1)],next=rings[Math.min(rings.length-1,j+1)];
     const rz=(z>=row[2]?row[4]:row[3]),dx=x/row[1],dz=(z-row[2])/rz;
     const dy=-((next[1]-prev[1])*dx*dx+((dz>=0?next[4]-prev[4]:next[3]-prev[3])+(next[2]-prev[2])*dz)*dz*dz)/Math.max(.001,next[0]-prev[0]);
     const normal=new T.Vector3(dx,dy,dz).normalize();ns.setXYZ(k,normal.x,normal.y,normal.z);
    }
   }
   p.add(g,color);
  };
  let prev=loop(rings[0]);
  for(let j=1;j<rings.length;j++){
   const next=loop(rings[j]),v:P[]=[];
   for(let i=0;i<n;i++){const k=(i+1)%n;v.push(prev[i],prev[k],next[k],prev[i],next[k],next[i]);}
   add(v,tones[j-1]);prev=next;
  }
  const v:P[]=[];for(let i=1;i<n-1;i++)v.push(prev[0],prev[i],prev[i+1]);
  add(v,tones[tones.length-1]);
 };
 // Planar front-facing textile, brow and facial details with explicit winding.
 const panel=(v:P[],t:number)=>{
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(v.flat(),3));
  const a=new T.Vector3(...v[0]),b=new T.Vector3(...v[1]),c=new T.Vector3(...v[2]);
  const front=b.sub(a).cross(c.sub(a)).z>=0;
  const ix:number[]=[];for(let k=1;k<v.length-1;k++)ix.push(0,front?k:k+1,front?k+1:k);
  g.setIndex(ix);g.computeVertexNormals();p.add(g,t);
 };
 const jacket=0x377774,thread=0x90ada0,cap=0x3c596b;
 // Jaw narrows into a neck. Cheeks broaden at the eyes then taper into the cap.
 shell([[1.443,.057,.018,.058,.067],[1.465,.080,.018,.074,.087],
  [1.505,.097,.016,.090,.103],[1.555,.111,.011,.105,.108],
  [1.609,.109,.010,.105,.105],[1.642,.097,.005,.097,.099]], [skin,skin,skin,skin,skin],12,true);
 for(const s of [-1,1]){
  p.add(new T.SphereGeometry(1,6,4).scale(.018,.034,.020).translate(s*.106,1.531,.006),skin);
  // Follow the curvature of the face instead of clipping a flat detail through its centre.
  const onFace=(x:number,y:number,extra:number):P=>[s*x,y,.011+.108*Math.sqrt(Math.max(0,1-(x/.111)**2))+extra];
  panel([onFace(.021,1.555,.004),onFace(.045,1.560,.004),onFace(.072,1.557,.004),
   onFace(.061,1.547,.004),onFace(.038,1.547,.004)],0xe3c1a0);
  panel([onFace(.038,1.558,.006),onFace(.054,1.558,.006),onFace(.052,1.549,.006),
   onFace(.042,1.548,.006)],0x453c37);
  panel([onFace(.021,1.555,.007),onFace(.045,1.561,.007),onFace(.072,1.557,.007),
   onFace(.052,1.557,.007),onFace(.036,1.557,.007)],0x685246);
  panel([onFace(.022,1.574,.004),onFace(.050,1.579,.004),onFace(.076,1.574,.004),
   onFace(.057,1.573,.004),onFace(.027,1.568,.004)],0x70584a);
  panel([[s*.021,1.355,.146],[s*.107,1.370,.094],[s*.115,1.308,.122],[s*.048,1.290,.149]],jacket);
  // Slanted pockets sit clear of the existing backpack straps.
  panel([[s*.047,1.098,.152],[s*.133,1.113,.122],[s*.128,1.047,.129],[s*.053,1.030,.152]],jacket);
  panel([[s*.047,1.098,.153],[s*.133,1.113,.123],[s*.133,1.102,.124],[s*.051,1.088,.154]],thread);
 }
 panel([[-.017,1.515,.117],[.002,1.553,.120],[.013,1.514,.141]],0xbb906e);
 panel([[.013,1.514,.141],[.002,1.553,.120],[.023,1.511,.114]],0xca9d7b);
 panel([[-.020,1.485,.108],[.002,1.483,.113],[.024,1.485,.107],[.006,1.479,.113]],0x956e59);
 // The cap has a tapered crown, a dark sweatband and a curved, thin visor.
 shell([[1.587,.116,-.002,.106,.119],[1.604,.122,-.002,.112,.126],
 [1.627,.124,-.004,.115,.130],[1.661,.115,-.014,.108,.126],[1.687,.073,-.018,.082,.081],
 [1.690,.022,-.018,.024,.025]], [0x273e50,cap,cap,0x516e7f,cap],12);
 // Bill with its own underside, profiled edges and asymmetric light across the bent surface.
 const brim=(y:number,front:boolean):P[]=>[-1,-.62,0,.62,1].map(s=>[
  s*(front?.119:.110),y+(1-s*s)*.008+(front?-.010:0),
  front?.192-.051*s*s:.087-.025*s*s]);
 const ra=brim(1.603,false),rb=brim(1.603,true),ba=brim(1.594,false),bb=brim(1.594,true);
 const quad=(a:P,b:P,c:P,d:P,t:number)=>{
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([a,b,c,a,c,d].flat(),3));
  g.computeVertexNormals();p.add(g,t);
 };
 for(let j=0;j<4;j++){
  quad(ra[j],rb[j],rb[j+1],ra[j+1],cap);quad(ba[j],ba[j+1],bb[j+1],bb[j],0x2b3c48);
  quad(rb[j],bb[j],bb[j+1],rb[j+1],0x637781);
 }
 quad(ra[0],ba[0],bb[0],rb[0],cap);quad(rb[4],bb[4],ba[4],ra[4],cap);
}
