// All coordinates are in local illustration units. Y is up.
import * as T from 'three';
import { nature } from './nature.mjs';

export const TAU = Math.PI * 2;
export const clamp = x => Math.min(1, Math.max(0, x));
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t*t*(3-2*t);
}
export function seed(i) {
  return () => ((i = Math.imul(1664525, i) + 1013904223 >>> 0) / 4294967296);
}
export function hash(x, z) {
  const v = Math.sin(x * 74.3 + z * 271.9) * 37294.347;
  return v - Math.floor(v);
}
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z);
  const a = smooth(0, 1, x-i), b = smooth(0, 1, z-j);
  return (1-b)*((1-a)*hash(i,j)+a*hash(i+1,j))
       + b*((1-a)*hash(i,j+1)+a*hash(i+1,j+1));
}

const colors = new Map();
export function color(hex) {
  if (hex.isColor) return hex;
  if (!colors.has(hex)) colors.set(hex, new T.Color(hex));
  return colors.get(hex);
}
export const tint = (c, k) => color(c).clone().multiplyScalar(k);
export const mix = (a,b,f) => color(a).clone().lerp(color(b), clamp(f));
const add = (a,b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
const sub = (a,b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const mul = (a,k) => [a[0]*k,a[1]*k,a[2]*k];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const unit = v => mul(v,1/Math.hypot(...v));

// Static geometry is merged by finish. No draw call per tree or window.
export class Batch {
  constructor() {
    this.p = [];
    this.c = [];
  }
  vertex(p,c) {
    this.p.push(...p);
    const v = color(c);
    this.c.push(v.r,v.g,v.b);
  }
  tri(a,b,c,u,v=u,w=u) {
    this.vertex(a,u); this.vertex(b,v); this.vertex(c,w);
  }
  quad(a,b,c,d,u,v=u,w=u,x=u) {
    this.tri(a,b,c,u,v,w);
    this.tri(a,c,d,u,w,x);
  }
  block(c,u,v,w,col) {
    const a = sub(sub(sub(c,u),v),w);
    const b = add(a,mul(u,2)), d = add(a,mul(w,2)), e = add(b,mul(w,2));
    const high = p => add(p,mul(v,2));
    const A=high(a), B=high(b), D=high(d), E=high(e);
    this.quad(a,b,e,d,col);
    this.quad(A,D,E,B,col);
    this.quad(a,A,B,b,col);
    this.quad(d,e,E,D,col);
    this.quad(a,d,D,A,col);
    this.quad(b,B,E,e,col);
  }
  box(x,y,z,w,h,d,c) {
    this.block([x,y,z],[w/2,0,0],[0,h/2,0],[0,0,d/2],c);
  }
  beam(a,b,w,c,d=w) {
    const v = mul(sub(b,a),.5);
    const u = unit(cross(v,Math.abs(unit(v)[1])>.98 ? [0,0,1] : [0,1,0]));
    this.block(mul(add(a,b),.5),mul(u,w/2),v,mul(unit(cross(u,v)),d/2),c);
  }
  // The general loft also supplies noncircular roofs and strata.
  loft(rings, colors, top, closed=true) {
    const n = rings[0].length;
    for(let j=1;j<rings.length;j++) {
      const low=rings[j-1], high=rings[j];
      for(let k=0;k<n;k++) {
        const next=(k+1)%n;
        this.quad(low[k], high[k], high[next], low[next], colors[(j-1)%colors.length]);
      }
    }
    const a=rings[0], b=rings.at(-1);
    for(let i=1;i<n-1;i++) {
      if(closed) this.tri(a[0],a[i],a[i+1],colors[0]);
      this.tri(b[0],b[i+1],b[i],top);
    }
  }
  drum(x,y,z,r,rt,h,c,n=8,top=c,offset=0) {
    const ring=(k,a)=>Array.from({length:n},(_,i)=>{
      const t=i*TAU/n+offset;
      return [x+Math.cos(t)*k,a,z+Math.sin(t)*k];
    });
    this.loft([ring(r,y),ring(rt,y+h)],[c],top);
  }
  sprig(key,x,y,z,h,angle,leaves,wood,width=1) {
    const src=nature[key], a=Math.sin(angle)*h*width, b=Math.cos(angle)*h*width;
    const pts=src.v.map(([u,v,w])=>[x+u*b-w*a,y+v*h,z+u*a+w*b]);
    for(const [name,ix] of Object.entries(src.parts)) {
      const c = /wood|dirt/.test(name) ? wood : leaves;
      const swatches=src.v.map(p=>tint(c,.59+p[1]*.54));
      for(let i=0;i<ix.length;i+=3) {
        const a=ix[i],b=ix[i+1],d=ix[i+2];
        this.tri(pts[a],pts[b],pts[d],swatches[a],swatches[b],swatches[d]);
      }
    }
  }
  mesh(name, material) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const obj = new T.Mesh(geo,material);
    obj.name = name;
    obj.receiveShadow = true;
    obj.castShadow = true;
    this.p.length = this.c.length = 0;
    return obj;
  }
}

export function finish(roughness=.83) {
  return new T.MeshStandardMaterial({vertexColors:true, side:T.DoubleSide,roughness});
}

