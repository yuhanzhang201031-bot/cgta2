import * as T from 'three';

// One non-indexed batch per surface type. Coordinates are local art units.
export const tau = Math.PI * 2;
export function seed(value) {
  let s = value >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
const palette = new Map();
export function color(hex) {
  if (typeof hex !== 'number') return hex;
  if (!palette.has(hex)) palette.set(hex, new T.Color(hex).toArray());
  return palette.get(hex);
}
export function tone(rgb, k) { return color(rgb).map(x => x * k); }
export function mix(l, r, u) { const b = color(r); return color(l).map((x,i) => x*(1-u) + b[i]*u); }

export class Batch {
  position = [];
  rgb = [];
  tri(a,b,c,r,s=r,t=r) {
    this.position.push(...a,...b,...c);
    this.rgb.push(...color(r), ...color(s), ...color(t));
  }
  quad(a,b,c,d,r,s=r,t=r,u=r) {
    this.tri(a,b,c,r,s,t);
    this.tri(a,c,d,r,t,u);
  }
  box(x,y,z,w,h,d,c) {
    const X=x+w/2, Y=y+h/2, Z=z+d/2;
    x-=w/2; y-=h/2; z-=d/2;
    const a=[x,y,z],b=[X,y,z],e=[x,Y,z],f=[X,Y,z];
    const h1=[x,y,Z],i=[X,y,Z],j=[x,Y,Z],k=[X,Y,Z];
    this.quad(h1,i,k,j,c); this.quad(b,a,e,f,c);
    this.quad(a,h1,j,e,c); this.quad(i,b,f,k,c);
    this.quad(e,j,k,f,c); this.quad(a,b,i,h1,c);
  }
  pole(a,b,r,c,R=r,n=5) {
    const v = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize();
    const u = new T.Vector3().set(...(Math.abs(v.y)>.98?[1,0,0]:[0,1,0])).cross(v).normalize();
    const w = v.clone().cross(u);
    const pt = (p,r,i) => p.map((x,j) => x + r * (u.getComponent(j)*Math.cos(i*tau/n)+w.getComponent(j)*Math.sin(i*tau/n)));
    for(let i=0;i<n;i++){
      const m=pt(a,r,i), t=pt(a,r,i+1), p=pt(b,R,i+1), q=pt(b,R,i);
      this.quad(m,t,p,q,c); this.tri(b,q,p,c); this.tri(a,t,m,c);
    }
  }
  oval(x,y,z,w,h,d,c,n=7,m=4,sway=0) {
    const rows=[];
    for(let j=0;j<=m;j++){
      const a=Math.PI*(j/m-.5), u=Math.cos(a), v=Math.sin(a);
      const line=[];
      for(let i=0;i<n;i++){
        const b=tau*(i+.33*(j%2))/n;
        line.push([x+w*Math.cos(b)*u+sway*v,y+h*v,z+d*Math.sin(b)*u]);
      }
      rows.push(line);
    }
    for(let j=0;j<m;j++){
      const r=rows[j],t=rows[j+1];
      const c1=tone(c,.55+.6*j/m),c2=tone(c,.55+.6*(j+1)/m);
      for(let i=0;i<n;i++){
        const k=(i+1)%n;
        if(j>0) this.tri(r[k],r[i],t[i],c1,c1,c2);
        if(j<m-1) this.tri(r[k],t[i],t[k],c1,c2,c2);
      }
    }
  }
  attach(parent,name,material=null,cast=true) {
    if(!this.position.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.position,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const m = new T.Mesh(g,material || new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    m.name=name;
    m.castShadow=cast;
    m.receiveShadow=true;
    parent.add(m);
    return m;
  }
}
