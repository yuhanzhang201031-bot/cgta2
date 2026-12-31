// F24 · geometry for the three display shells. Coordinates are dimensionless.
// +Z points to the bow, Y is up. Surface bands are authored in linear light.
import * as T from 'three';

const palette = new Map();
const shade = (hex, gain) => {
  if (!palette.has(hex)) palette.set(hex, new T.Color(hex));
  const c = palette.get(hex);
  return [c.r*gain,c.g*gain,c.b*gain];
};
const sub = (a,b) => a.map((v,i)=>v-b[i]);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit = a => { const l = Math.hypot(...a); return a.map(v=>v/l); };
export const mix = (a,b,t) => a+(b-a)*t;
const mid = pts => [0,1,2].map(i=>pts.reduce((s,p)=>s+p[i],0)/pts.length);
export const V = (x,y,z)=>[x,y,z];
export const Y = [0,1,0];
const down = [0,-1,0];
export const trim = 0xc9d5d6, deep = 0x233643, glint = 0x386478, soot = 0x394954;
export const cream = 0xe9e6cf, rust = 0xc05842, ochre = 0xf3b447;

export function makeShop(far) {
  const bins = Array.from({length:3},()=>({p:[],c:[],i:[]}));
  // Each planar face keeps its own normals. An outward hint fixes winding.
  function face(pts,hex,hint=Y,booth=0,gain=1) {
    let bin=bins[far ? 0 : booth], base=bin.p.length/3;
    const dir=cross(sub(pts[1],pts[0]),sub(pts[2],pts[0]));
    const flip=dot(dir,hint)<0;
    for (let k=0;k<pts.length;k++) {
      bin.p.push(...pts[k]);
      bin.c.push(...shade(hex,typeof gain==='number'?gain:gain[k]));
    }
    for (let k=1;k<pts.length-1;k++) {
      if(flip) bin.i.push(base,base+k+1,base+k);
      else bin.i.push(base,base+k,base+k+1);
    }
  }
  // Connect two ordered loops. Caps are supplied separately for concave decks.
  function connect(a,b,hex,booth=0,f0=.83,f1=1) {
    const ctr=mid([...a,...b]);
    for(let i=0;i<a.length;i++) {
      const j=(i+1)%a.length, pts=[a[i],a[j],b[j],b[i]];
      const paint=Array.isArray(hex)?hex[i%hex.length]:hex;
      face(pts,paint,sub(mid(pts),ctr),booth,[f0,f0,f1,f1]);
    }
  }
  // Chamfered horizontal profile. Layer entries are [y,width,length,dx,dz].
  function bevel(x,z,[y,w,l,dx=0,dz=0],cut=.13) {
    x+=dx; z+=dz;
    let a=w*.5,b=l*.5,r=Math.min(w,l)*cut;
    const corners=r===0 ? [[-a,-b],[a,-b],[a,b],[-a,b]] :
      [[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]];
    return corners.map(([i,j])=>V(x+i,y,z+j));
  }
  function loft(x,z,layers,paints,cut=.13,cap=null,booth=0) {
    const loops=layers.map(row=>bevel(x,z,row,cut));
    face(loops[0],paints[0],down,booth,.62);
    for(let i=0;i<loops.length-1;i++)
      connect(loops[i],loops[i+1],paints[i%paints.length],booth);
    face(loops.at(-1),cap??paints.at(-1),Y,booth);
    return loops;
  }
  function block(x,y,z,w,h,l,c,cut=0,top=null,booth=0) {
    return loft(x,z,[[y,w,l],[y+h,w,l]],[c],cut,top,booth);
  }
  function post(x,y,z,r,h,c,r2=r,n=8,shift=0) {
    const ring=(py,pr,pz)=>Array.from({length:n},(_,i)=>{
      const a=i*2*Math.PI/n;return [x+pr*Math.cos(a),py,pz+pr*Math.sin(a)];
    });
    const a=ring(y,r,z),b=ring(y+h,r2,z+shift);
    connect(a,b,c); face(a,c,down); face(b,c);
  }
  function rod(a,b,r,c,n=5) {
    const d=unit(sub(b,a)), u=unit(cross(d,Math.abs(d[1])<.85?Y:[1,0,0])), v=cross(d,u);
    const loop=p=>Array.from({length:n},(_,i)=>p.map((f,j)=>{
      const t=i*2*Math.PI/n;
      return f+r*(u[j]*Math.cos(t)+v[j]*Math.sin(t));
    }));
    const p=loop(a),q=loop(b);
    connect(p,q,c); face(p,c,d.map(f=>-f)); face(q,c,d);
  }
  function stroke(a,b,w,c,booth=2) {
    const [dx,,dz]=sub(b,a), f=.5*w/Math.hypot(dx,dz);
    const edge=(p,s)=>[p[0]+s*dz*f,p[1],p[2]-s*dx*f];
    face([edge(a,1),edge(a,-1),edge(b,-1),edge(b,1)],c,Y,booth);
  }
  function arc(x,y,z,r,w,c,start=0,end=Math.PI*2,n=36) {
    const p=(i,k)=>{ const t=mix(start,end,i/n);return [x+(r+k)*Math.sin(t),y,z+(r+k)*Math.cos(t)]; };
    for(let i=0;i<n;i++)face([p(i,0),p(i+1,0),p(i+1,-w),p(i,-w)],c,Y,2);
  }
  function rail(chain,h=.13,c=trim,step=.38) {
    if(far)return;
    const up=(p,k=1)=>[p[0],p[1]+h*k,p[2]];
    for(let i=1;i<chain.length;i++){
      const a=chain[i-1],b=chain[i],n=Math.ceil(Math.hypot(...sub(b,a))/step);
      rod(up(a),up(b),.012,c,4);rod(up(a,.5),up(b,.5),.007,c,4);
      for(let j=0;j<n;j++){
        let p=a.map((f,k)=>mix(f,b[k],j/n));
        rod(p,up(p),.011,c,4);
      }
    }
    rod(chain.at(-1),up(chain.at(-1)),.011,c,4);
  }
  function finish(name) {
    const group=new T.Group();group.name=name;
    const surfaces=['hull','glazing','paint'];
    bins.forEach(({p,c,i},k)=>{
      if(!i.length)return;
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
      geo.setIndex(i);geo.computeVertexNormals();geo.computeBoundingSphere();
      const mat=new T.MeshStandardMaterial({
        vertexColors:true,roughness:[.76,.23,.86][k],metalness:[.13,.27,.04][k],
        polygonOffset:k===2,polygonOffsetFactor:-1,polygonOffsetUnits:-1
      });
      const mesh=new T.Mesh(geo,mat);
      mat.name=surfaces[k];mesh.name=name+'/'+mat.name;
      mesh.castShadow=k!==2;mesh.receiveShadow=true;group.add(mesh);
    });
    return group;
  }
  return {face,connect,loft,block,post,rod,stroke,arc,rail,finish,far};
}

// Original stencil strokes. These graphics use no font file or texture.
const round=[[.16,0],[.84,0],[1,.16],[1,1.84],[.84,2],[.16,2],[0,1.84],[0,.16],[.16,0]];
const marks={
 '0':[round],
 '1':[[[.06,1.55],[.55,2],[.55,0]],[[.11,0],[.99,0]]],
 '2':[[[0,1.65],[0,1.84],[.16,2],[.84,2],[1,1.84],[1,1.24],[0,.32],[0,0],[1,0]]],
 '3':[[[0,2],[.84,2],[1,1.83],[1,1.17],[.84,1],[.33,1]],[[.84,1],[1,.83],[1,.17],[.84,0],[0,0]]],
 '6':[[[.9,2],[.26,2],[0,1.57],[0,.16],[.16,0],[.84,0],[1,.16],[1,.84],[.84,1],[0,1]]],
 '8':[round,[[0,1],[1,1]]],
 R:[[[0,0],[0,2],[.84,2],[1,1.84],[1,1.17],[.84,1],[0,1]],[[.32,1],[1,0]]],
 D:[[[0,0],[0,2],[.61,2],[1,1.61],[1,.39],[.61,0],[0,0]]],
 Q:[round,[[.55,.45],[1.15,-.15]]]
};
export function stencil(shop,str,p,normal,h,color=cream,map=null) {
  const axis=normal[0]?[0,0,-normal[0]]:[-1,0,0], vertical=normal[0]?Y:[0,0,1];
  const span=(str.length-1)*1.52+1;
  const point=(x,y)=>{
    const local=p.map((f,j)=>f+h*.5*(axis[j]*(x-span*.5)+vertical[j]*(y-1)));
    return map?map(local):local;
  };
  for(let k=0;k<str.length;k++)for(const path of marks[str[k]]){
    for(let i=1;i<path.length;i++) {
      const [a,b]=path[i-1],[c,d]=path[i],t=k*1.52,dx=c-a,dy=d-b,f=.091/Math.hypot(dx,dy);
      const start=(u,v)=>point(t+a+u*dy*f-v*dx*f,b-u*dx*f-v*dy*f);
      const end=(u,v)=>point(t+c+u*dy*f+v*dx*f,d-u*dx*f+v*dy*f);
      shop.face([start(1,.52),start(-1,.52),end(-1,.52),end(1,.52)],color,normal,2);
    }
  }
}
