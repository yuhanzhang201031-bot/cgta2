import * as THREE from 'three';

export type Plan = [number, number][];
export type Point = [number, number, number];
export type Tier = 'near' | 'far';
export const surfaces = ['concrete', 'stone', 'paving', 'alloy', 'pane', 'lamp'] as const;
export type Finish = typeof surfaces[number];
export const black = 0x273236, shadow = 0x182629;
export const rng = (n: number) => {
  const v = Math.sin(n * 132.784 + 17.47) * 13279.73;
  return v - Math.floor(v);
};

// The first edge faces the entrance. Plans run clockwise in the XZ drawing.
export function cut(w: number, d: number, c = 0, x = 0, z = 0): Plan {
  const l = x - w / 2, r = x + w / 2, f = z + d / 2, b = z - d / 2;
  return c ? [[l+c,f],[r-c,f],[r,f-c],[r,b+c],[r-c,b],[l+c,b],[l,b+c],[l,f-c]]
    : [[l,f],[r,f],[r,b],[l,b]];
}
export function oval(w: number, d: number, n: number, x = 0, z = 0, turn = 0): Plan {
  return Array.from({ length:n }, (_, i) => {
    const a = (i - .5) * Math.PI * 2 / n + turn;
    return [x + w * .5 * Math.sin(a), z + d * .5 * Math.cos(a)];
  });
}
export function rotate(plan: Plan, a: number): Plan {
  return plan.map(([x,z]) => [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)]);
}

class Batch {
  position: number[] = [];
  normal: number[] = [];
  uv: number[] = [];
  color: number[] = [];
  index: number[] = [];
  // Glass stores a stable seed per facade edge, plus the podium / office mask.
  glass: number[] = [];
  geometry() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(this.position,3));
    geo.setAttribute('normal',new THREE.Float32BufferAttribute(this.normal,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(this.color,3));
    if (this.glass.length) geo.setAttribute('g4Bay',new THREE.Float32BufferAttribute(this.glass,2));
    geo.setIndex(this.index);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
}

export class Fabric {
  private batches = new Map<Finish, Batch>();
  private tint = new THREE.Color();
  constructor(readonly level: Tier) {}
  get close() { return this.level === 'near'; }
  build() {
    return Array.from(this.batches, ([finish,batch]) => ({finish, geometry:batch.geometry()}));
  }
  private batch(f: Finish) {
    if (!this.batches.has(f)) this.batches.set(f,new Batch());
    return this.batches.get(f)!;
  }
  quad(f: Finish, color: number, a: Point, b: Point, c: Point, d: Point, uvWidth?:number, uvHeight?:number, seed=0, lobby=0) {
    const batch=this.batch(f), k=batch.position.length/3;
    const x=b[0]-a[0], y=b[1]-a[1], z=b[2]-a[2], u=d[0]-a[0], v=d[1]-a[1], w=d[2]-a[2];
    const nx=y*w-z*v, ny=z*u-x*w, nz=x*v-y*u, len=Math.hypot(nx,ny,nz);
    if (len < 1e-7) return;
    const pitch=f==='stone'?3.65:f==='paving'?5.4:f==='alloy'?2.75:4.6;
    const tw=uvWidth??Math.hypot(x,y,z)/pitch, th=uvHeight??Math.hypot(u,v,w)/pitch;
    this.tint.setHex(color);
    for (const p of [a,b,c,d]) {
      batch.position.push(...p);
      batch.normal.push(nx/len,ny/len,nz/len);
      batch.color.push(this.tint.r,this.tint.g,this.tint.b);
      if(f==='pane') batch.glass.push(seed,lobby);
    }
    batch.uv.push(0,0,tw,0,tw,th,0,th);
    batch.index.push(k,k+1,k+2,k,k+2,k+3);
  }
  cap(plan: Plan,y: number,f: Finish,color:number,down=false) {
    const batch=this.batch(f), k=batch.position.length/3;
    const points=plan.map(([x,z])=>new THREE.Vector2(x,z));
    this.tint.setHex(color);
    for (const [x,z] of plan) {
      batch.position.push(x,y,z);
      batch.normal.push(0,down?-1:1,0);
      batch.uv.push(x/5,-z/5);
      batch.color.push(this.tint.r,this.tint.g,this.tint.b);
    }
    for (const [a,b,c] of THREE.ShapeUtils.triangulateShape(points,[])) {
      batch.index.push(k+a,k+(down?b:c),k+(down?c:b));
    }
  }
  edges(plan:Plan, visit:(edge:Front, index:number)=>void) {
    plan.forEach(([x,z],i)=>{
      const [x1,z1]=plan[(i+1)%plan.length];
      const len=Math.hypot(x1-x,z1-z);
      if(len>.001)visit(new Front(this,x,z,(x1-x)/len,(z1-z)/len,len),i);
    });
  }
  mass(plan:Plan,base:number,h:number,f:Finish,col:number) {
    this.edges(plan,e=>e.panel(0,e.length,base,base+h,0,f,col));
    this.cap(plan,base+h,f,col);
    this.cap(plan,base,f,col,true);
  }
  box(x:number,z:number,w:number,d:number,base:number,h:number,f:Finish,col:number) {
    new Front(this,x-w/2,z+d/2,1,0,w).rail(0,w,base,base+h,-d,0,f,col,true);
  }
  // Directional members use an orthonormal local frame along the facade.
}
export class Front {
  constructor(private mesh:Fabric, readonly x:number, readonly z:number, readonly dx:number, readonly dz:number, readonly length:number) {}
  p(s:number,y:number,offset:number):Point {
    return [this.x+this.dx*s-this.dz*offset,y,this.z+this.dz*s+this.dx*offset];
  }
  panel(a:number,b:number,y:number,top:number,o:number,f:Finish,col:number,cols?:number,rows?:number,seed=0,lobby=0) {
    this.mesh.quad(f,col,this.p(a,y,o),this.p(b,y,o),this.p(b,top,o),this.p(a,top,o),cols,rows,seed,lobby);
  }
  rail(a:number,b:number,y:number,t:number,back:number,out:number,f:Finish,col:number,closed=false) {
    const l=this.p(a,y,out),r=this.p(b,y,out),u=this.p(b,t,out),v=this.p(a,t,out);
    const lb=this.p(a,y,back),rb=this.p(b,y,back),ub=this.p(b,t,back),vb=this.p(a,t,back);
    this.mesh.quad(f,col,l,r,u,v);
    this.mesh.quad(f,col,r,rb,ub,u);
    this.mesh.quad(f,col,lb,l,v,vb);
    this.mesh.quad(f,col,v,u,ub,vb);
    this.mesh.quad(f,col,lb,rb,r,l);
    if(closed) this.mesh.quad(f,col,rb,lb,vb,ub);
  }
  brace(a:number,b:number,y:number,t:number,width:number,back:number,out:number,col:number,front:Finish='alloy') {
    const ds=b-a, dh=t-y, factor=width*.5/Math.hypot(ds,dh), h=dh*factor, v=ds*factor;
    const corners=[[a-h,y+v],[a+h,y-v],[b+h,t-v],[b-h,t+v]];
    const face=corners.map(([s,z])=>this.p(s,z,out)), rear=corners.map(([s,z])=>this.p(s,z,back));
    this.mesh.quad(front,col,face[0],face[1],face[2],face[3]);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      this.mesh.quad('alloy',col,face[i],rear[i],rear[j],face[j]);
    }
  }
}
