// F22 • miniature surface builder. Coordinates are unitless art-space positions.
// Objects are baked into three vertex-colour batches, including all fine trim.
import * as T from 'three';

export const blend = (a, b, f) => a.map((v,i) => v+(b[i]-v)*f);
const add = (a,b) => a.map((v,i)=>v+b[i]);
const difference = (a,b) => a.map((v,i)=>v-b[i]);
const scaled = (a,f) => a.map(v=>v*f);
const unit = a => scaled(a,1/Math.hypot(...a));
const cross = ([x,y,z],[u,v,w]) => [y*w-z*v,z*u-x*w,x*v-y*u];
export function shade(color,f) {
  return new T.Color(color).multiplyScalar(f).getHex();
}
const swatches = {
  coat: {roughness:.69,metalness:.23},
  glass: {roughness:.17,metalness:.54},
  glow: {roughness:.33,metalness:.16,emissive:0xffc472,emissiveIntensity:.5}
};
export class Paint {
  constructor(level) {
    this.detail=level==='near';
    this.mid=level!=='far';
    this.batches={};
  }
  face(points,color,type='coat',values=[]) {
    const out=this.batches[type]??={positions:[],colors:[]};
    const {r,g,b}=new T.Color(color);
    for(let k=2;k<points.length;k++){
      const n=cross(difference(points[k-1],points[0]),difference(points[k],points[0]));
      if(Math.hypot(...n)<1e-10) continue;
      for(const i of [0,k-1,k]){
        out.positions.push(...points[i]);
        const f=values[i]??1;
        out.colors.push(r*f,g*f,b*f);
      }
    }
  }
  // Closed horizontal cut-corner trays, described by [y,x,z,width,depth,bevel].
  tray(rows,color,cap=color) {
    const layers=rows.map(([y,x,z,w,d,c=.01])=>{
      const u=w*.5,v=d*.5,h=Math.min(c,u*.88,v*.88);
      return [[-u+h,-v],[u-h,-v],[u,-v+h],[u,v-h],[u-h,v],[-u+h,v],[-u,v-h],[-u,-v+h]]
        .map(([a,b])=>[x+a,y,z+b]);
    });
    this.face(layers[0],shade(color,.72));
    for(let i=1;i<layers.length;i++){
      const lo=layers[i-1],hi=layers[i];
      for(let j=0;j<8;j++){
        const k=(j+1)%8;
        this.face([lo[j],hi[j],hi[k],lo[k]],color,'coat',[.81,1,1,.81]);
      }
    }
    this.face(layers.at(-1).slice().reverse(),cap);
    return layers;
  }
  slab(x,y,z,w,h,d,col,c=.01,cap=col){
    return this.tray([[y,x,z,w,d,c],[y+h,x,z,w,d,c]],col,cap);
  }
  // Strip along a path, with an optional per-corner height tint.
  strip(a,b,color,type='coat',lo=.9,hi=1) {
    for(let i=1;i<a.length;i++)
      this.face([a[i-1],b[i-1],b[i],a[i]],color,type,[lo,hi,hi,lo]);
  }
  // Small prismatic edging. Each end is capped so close-ups can look along the edge.
  edge(a,b,r,col,type='coat',sides=4) {
    const axis=unit(difference(b,a));
    const u=unit(cross(axis,Math.abs(axis[1])<.93?[0,1,0]:[1,0,0]));
    const v=cross(axis,u);
    const ring=p=>Array.from({length:sides},(_,i)=>{
      const t=(i+.5)*2*Math.PI/sides;
      return add(p,add(scaled(u,r*Math.cos(t)),scaled(v,r*Math.sin(t))));
    });
    const p=ring(a),q=ring(b);
    this.face(p.slice().reverse(),col,type);
    this.face(q,col,type);
    for(let i=0;i<sides;i++){
      const j=(i+1)%sides;
      this.face([p[i],p[j],q[j],q[i]],col,type);
    }
  }
  finish(name) {
    const group=new T.Group();
    group.name=name;
    for(const [key,{positions,colors}] of Object.entries(this.batches)){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geo.computeVertexNormals();
      geo.computeBoundingBox(); geo.computeBoundingSphere();
      const mat=new T.MeshStandardMaterial({
        ...swatches[key],vertexColors:true,side:T.DoubleSide,
        shadowSide:T.DoubleSide,flatShading:true
      });
      mat.name=name+'/'+key;
      const mesh=new T.Mesh(geo,mat);
      mesh.name=mat.name; mesh.castShadow=true; mesh.receiveShadow=true;
      group.add(mesh);
    }
    return group;
  }
}

// Conform decals to both triangles of the painted facet. Folded quads are not
// necessarily planar. Clip once in UV along the same a-c diagonal as face().
export function patch(p,quad) {
  const [a,b,c,d]=quad, n=unit(cross(difference(b,a),difference(d,a)));
  const vert=(u,v,h)=>{
    if(!curved)return add(blend(blend(a,d,u),blend(b,c,u),v),scaled(n,h));
    const t=Math.min(u,v);
    return a.map((k,i)=>k*(1-Math.max(u,v))+b[i]*(v-t)+c[i]*t+d[i]*(u-t)+n[i]*h);
  };
  const curved=Math.abs(n.reduce((s,v,i)=>s+v*(c[i]-a[i]),0))>1e-7;
  function draw(poly,col,h,kind){
    const emit=uv=>{
      if(uv.length>2)p.face(uv.map(([u,v])=>vert(u,v,h)),col,kind,uv.map(v=>v[2]??1));
    };
    if(!curved)return emit(poly);
    for(const sign of [-1,1]){
      const loop=[];
      for(let i=0;i<poly.length;i++){
        const v=poly[i],w=poly[(i+1)%poly.length];
        const f=sign*(v[0]-v[1]),g=sign*(w[0]-w[1]);
        if(f>=0)loop.push(v);
        if(f*g<0)loop.push(blend(v,w,f/(f-g)));
      }
      emit(loop);
    }
  }
  function tile(x,y,w,t,col,h=.003,kind='coat',dim=.9,lit=1){
    draw([[x,y,dim],[x,y+t,lit],[x+w,y+t,lit],[x+w,y,dim]],col,h,kind);
  }
  function line(coords,col,h=.007,kind='coat'){draw(coords,col,h,kind);}
  return {tile,line};
}
export function side(p,layers,i) {
  const [lo,hi]=layers, j=(i+1)%lo.length;
  return patch(p,[lo[i],hi[i],hi[j],lo[j]]);
}
export function rail(p,a,b,height,col,step=.24){
  if(!p.detail) return;
  const count=Math.ceil(Math.hypot(...difference(a,b))/step);
  const dy=h=>[0,height*h,0];
  for(const s of [1,.47]) p.edge(add(a,dy(s)),add(b,dy(s)),s===1?.005:.0037,col);
  for(let i=0;i<=count;i++){
    const k=blend(a,b,i/count);
    p.edge(k,add(k,dy(1)),.005,col);
  }
}
export function vents(p,q,x,y,w,h,count,pal){
  q.tile(x-.006,y-.008,w+.012,h+.016,pal.rim,.004);
  q.tile(x,y,w,h,pal.shadow,.006);
  if(p.detail) for(let i=0;i<count;i++)
    q.tile(x+w*(i+.32)/count,y+.008,w*.34/count,h-.016,pal.trim,.008,'coat',.45,1.1);
}
export function glass(p,q,x,y,w,h,count,pal){
  q.tile(x,y,w,h,pal.shadow,.005);
  const num=p.detail?count:p.mid?Math.ceil(count/2):1;
  for(let i=0;i<num;i++){
    const u=x+w*i/num, v=w/num;
    q.tile(u+v*.054,y+h*.09,v*.89,h*.82,pal.glass,.009,'glass',.32,1.7);
    if(p.detail){
      q.tile(u+v*.054,y+h*.78,v*.89,h*.055,pal.shine,.012,'glass');
      q.tile(u+v*.024,y+h*.02,v*.03,h*.96,pal.rim,.013,'coat');
      q.tile(u+v*.049,y+h*.045,v*.906,h*.038,pal.trim,.012,'coat');
      if(i%3===0) q.line([[u+v*.13,y+h*.14],[u+v*.38,y+h*.73],[u+v*.54,y+h*.73],[u+v*.29,y+h*.14]],pal.shine,.011,'glass');
    }
  }
  if(p.mid)q.tile(x,y+h,w,h*.074,pal.rim,.008);
}
export function hatch(p,x,y,z,w,d,pal){
  p.slab(x,y,z,w,.014,d,pal.shadow,.04);
  if(!p.mid) return;
  p.slab(x,y+.013,z,w*.94,.018,d*.96,pal.trim,.04,pal.plate);
  if(p.detail){
    for(const a of [-1,1]){
      p.slab(x+a*w*.405,y+.031,z,.009,.006,d*.67,pal.rim);
      for(const b of [-1,1])p.slab(x+a*w*.35,y+.031,z+b*d*.36,.026,.01,.042,pal.shadow);
    }
  }
}
// Hand-lettered miniatures. Numeric lockups are for the F22 collection only.
export function badge(p,q,x,y,w,h,num,pal){
  // Draw orthogonal strokes as separate convex plates.
  if(!p.mid) return;
  const strokes={
    '0':[[0,0,.21,1],[.79,0,.21,1],[.21,0,.58,.16],[.21,.84,.58,.16]],
    '1':[[.39,0,.22,1],[.13,0,.26,.15],[.61,0,.26,.15],[.17,.77,.22,.15]],
    '2':[[0,.84,1,.16],[.79,.59,.21,.25],[0,.43,1,.16],[0,.16,.21,.27],[0,0,1,.16]],
    '3':[[0,.84,1,.16],[.79,.16,.21,.68],[.17,.43,.62,.16],[0,0,1,.16]]
  };
  for(const [i,n] of ['0',num].entries())for(const [a,b,c,d] of strokes[n]){
    const u=x+(i*.56+a*.44)*w, v=y+b*h;
    q.tile(1-u-w*c*.44,v,w*c*.44,h*d,pal.ink,.012);
  }
}

