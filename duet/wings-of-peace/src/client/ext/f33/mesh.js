import * as T from 'three';
import { C, E } from './kenney.js';

export const TAU = Math.PI * 2;
export const circle = (x,z,a,b=a,n=32,phase=0) => Array.from({length:n}, (_,i) => {
  const t = phase + TAU * i/n;
  return [x+a*Math.cos(t),z+b*Math.sin(t)];
});

// Clockwise from above, rounded corners. Straight spans are single quads.
export function rect(x,z,w,d,r=0,steps=3) {
  if (!r) return [[x+w/2,z+d/2],[x-w/2,z+d/2],[x-w/2,z-d/2],[x+w/2,z-d/2]];
  const pts=[];
  for(let k=0;k<4;k++){
    const a=x+(k===0||k===3?1:-1)*(w*.5-r), b=z+(k<2?1:-1)*(d*.5-r);
    for(let j=0;j<=steps;j++){
      const t=(k+j/steps)*Math.PI*.5;
      pts.push([a+r*Math.cos(t),b+r*Math.sin(t)]);
    }
  }
  return pts;
}

export function random(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
}

const colors=new Map();
function tint(hex) {
  if(!colors.has(hex)) colors.set(hex,new T.Color(hex));
  return colors.get(hex);
}
const v1=new T.Vector3(), v2=new T.Vector3(), normal=new T.Vector3();
const uv0=[0,0], point=(p,y)=>[p[0],y,p[1]];
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
export class Builder {
  constructor(lod) {
    this.lod=lod;
    this.batches=new Map();
    this.bySource={C:0,E:0};
  }
  tri(mat,col,a,b,c,s=uv0,t=uv0,u=uv0,shade=1) {
    v1.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    v2.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]);
    normal.crossVectors(v1,v2);
    if(normal.lengthSq()<1e-14) return;
    normal.normalize();
    let m=this.batches.get(mat);
    if(!m) this.batches.set(mat,m={p:[],n:[],c:[],uv:[]});
    m.p.push(...a,...b,...c);
    m.uv.push(...s,...t,...u);
    const color=tint(col);
    for(const p of [a,b,c]){
      m.n.push(normal.x,normal.y,normal.z);
      const ao=shade*(.74+.26*Math.min(1,Math.max(0,p[1])/27));
      m.c.push(color.r*ao,color.g*ao,color.b*ao);
    }
  }
  panel(mat,col,a,b,c,d,u0=0,u1=0,v0=0,v1=0,shade=1) {
    const s=[u0,v0], t=[u0,v1], u=[u1,v1], v=[u1,v0];
    this.tri(mat,col,a,b,c,s,t,u,shade);
    this.tri(mat,col,a,c,d,s,u,v,shade);
  }
  loft(mat,col,base,top,lo,hi,caps=true,period=3.65,phase=0) {
    let start=phase;
    for(let j=0;j<base.length;j++){
      const k=(j+1)%base.length;
      const end=start+distance(base[j],base[k])/48;
      this.panel(mat,col,point(base[j],lo),point(top[j],hi),point(top[k],hi),point(base[k],lo),
        start,end,lo/(12*period),hi/(12*period));
      start=end;
    }
    if(caps){
      this.cap(mat,col,top,hi);
      this.cap(mat,col,base,lo,true);
    }
  }
  cap(mat,col,p,y,down=false) {
    // Convex rings only. Concave arcs are closed in corresponding pairs.
    for(let i=1;i<p.length-1;i++)
      this.tri(mat,col,point(p[0],y),point(p[i+(down?0:1)],y),point(p[i+(down?1:0)],y));
  }
  extrude(mat,col,p,y,h,caps=true) { this.loft(mat,col,p,p,y,y+h,caps); }
  box(mat,col,x,y,z,w,h,d) { this.extrude(mat,col,rect(x,z,w,d),y,h); }
  beam(mat,col,a,b,w,d=w) {
    const f=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    if(f.lengthSq()<1e-8) return;
    f.normalize();
    const right=new T.Vector3().crossVectors(f,Math.abs(f.y)>.96?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize();
    const up=new T.Vector3().crossVectors(f,right);
    const corners=p=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([s,t])=>[
      p[0]+right.x*s*w/2+up.x*t*d/2,p[1]+right.y*s*w/2+up.y*t*d/2,p[2]+right.z*s*w/2+up.z*t*d/2]);
    const p=corners(a),q=corners(b);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      this.panel(mat,col,p[i],p[j],q[j],q[i]);
    }
    this.panel(mat,col,...q);
    this.panel(mat,col,...p.reverse());
  }
  kenney(id,x,z,y,w,h,d,yaw=0,original=false) {
    const mesh=id==='C'?C:E;
    const width=id==='C'?1.28:1.295, depth=id==='C'?1.387891:1.242;
    // Keep authored reveal geometry. Compress the overscale ground plinth in the adapted version.
    const pts=mesh.p.map(([a,b,c])=>{
      const dx=a*w/(100000*width),dz=c*d/(100000*depth);
      const q=b/408000, v=original?q:q<.2?q*.55:.11+(q-.2)*.89/.8;
      return [x+dx*Math.cos(yaw)-dz*Math.sin(yaw),y+h*v,z+dx*Math.sin(yaw)+dz*Math.cos(yaw)];
    });
    const colors=original?[0x999baa,0x505569,0x484d5f,0x7298c5]:
      [0xc8c3b8,0x364957,0x354555,0x8eaeb8];
    for(let i=0;i<mesh.f.length;i+=4){
      const a=pts[mesh.f[i]],b=pts[mesh.f[i+1]],c=pts[mesh.f[i+2]],m=mesh.f[i+3];
      const side=Math.abs(a[0]-b[0])+Math.abs(b[0]-c[0])<Math.abs(a[2]-b[2])+Math.abs(b[2]-c[2]);
      const uv=p=>[p[side?2:0]/48,p[1]/43.8];
      this.tri(original?'stone':m===3?'glass':m===0?'stone':'alloy',colors[m],a,b,c,uv(a),uv(b),uv(c));
    }
    this.bySource[id]++;
  }
  finish(materials,name) {
    const g=new T.Group();
    g.name=name;
    g.userData.kenney={...this.bySource};
    for(const [key,b] of this.batches){
      const geometry=new T.BufferGeometry();
      for(const [attr,data,size] of [['position',b.p,3],['normal',b.n,3],['color',b.c,3],['uv',b.uv,2]])
        geometry.setAttribute(attr,new T.Float32BufferAttribute(data,size));
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      const mesh=new T.Mesh(geometry,materials[key]);
      mesh.castShadow=key!=='light' && key!=='paint';
      mesh.receiveShadow=key!=='light';
      mesh.name=name+'/'+key;
      g.add(mesh);
    }
    this.batches.clear();
    return g;
  }
}

