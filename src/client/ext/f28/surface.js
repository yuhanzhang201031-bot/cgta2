// F28 • a repeatable, canvas-free paint swatch. All coordinates are decorative.
import * as T from 'three';

function makePaint({palette, pattern, seed}, far) {
  const n = far ? 128 : 512;
  let state = seed;
  const random = () => ((state = Math.imul(1664525,state)+1013904223 >>> 0) / 4294967296);
  const colors = palette.map(c=>[0,2,4].map(i=>parseInt(c.slice(i,i+2),16)));
  const pixels = new Uint8Array(n*n*4);
  const trails = Array.from({length:22},()=>[random(),random(),random()*.055,random()]);
  const waves = Array.from({length:7},()=>random()*6.28);
  const sin = (x,k) => Math.sin(x*6.283185+waves[k]);
  for(let row=0,i=0;row<n;row++) for(let j=0;j<n;j++,i+=4) {
    const x = j/n, y = row/n;
    let u=x, v=y;
    if(pattern==='pixel') {u=Math.floor(x*36)/36;v=Math.floor(y*36)/36}
    if(pattern==='split') {u+=Math.abs(((y*6)%2)-1)*.12;v=Math.floor(y*8)/8}
    if(pattern==='rock') {u+=.06*sin(v*2,2);v+=.035*sin(u*3,1)}
    const a = .67*sin(u*3+v*2,0)+.44*sin(v*4-u*2,1)+.24*sin(u*6-v*3,2)+.35*sin(v*2,3);
    const b = .75*sin(u*2-v,4)+.5*sin(3*v+u,5)+.26*sin(4*u-6*v,6);
    let k = (a>.35 ? 1 : a<-.73 ? 2 : 0);
    if(b>.82 && a>-.52) k=3;
    if(pattern==='flake') k=b>.87 ? 1 : a>1.2 ? 2 : 0;
    if(pattern==='brush') k=b>.53&&a<.6?1:a>.85?2:b<-.94?3:0;
    if(pattern==='split' && b>.52) k=1;
    let grain= (random()-.5)*(far?4:14)+2.8*a+1.8*b;
    if(!far) {
      for(const [tx,ty,l,d] of trails) {
        const dy=y-ty;
        if(dy>0 && dy<l && Math.abs(x-tx+.09*dy)<.0019) grain-=14*d*(1-dy/l);
      }
      if(random()<.0025) grain+=random()*65;
    }
    for(let q=0;q<3;q++) pixels[i+q]=Math.max(0,Math.min(255,colors[k][q]+grain));
    pixels[i+3]=255;
  }
  const t=new T.DataTexture(pixels,n,n);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.magFilter=T.LinearFilter;
  t.minFilter=T.LinearMipmapLinearFilter;
  t.generateMipmaps=true; t.anisotropy=2; t.colorSpace=T.SRGBColorSpace;
  t.needsUpdate=true;
  return t;
}

const vector = p=>new T.Vector3(...p);
const shade = new Map();
function ink(s){
  if(!shade.has(s)) shade.set(s,new T.Color('#'+s));
  return shade.get(s);
}

// A small static triangle batch for each finish. +Y is up and +Z faces forward.
export class Studio {
  constructor(style,far) {
    this.style=style; this.far=far;
    this.layers=Array.from({length:3},()=>({position:[],normal:[],color:[],uv:[]}));
  }
  face(points,finish,dir) {
    const layer=finish[0]==='@' ? 0 : finish[0]==='*' ? 2 : 1;
    const col=ink(layer===1?finish:finish.slice(1)||'ffffff');
    const batch=this.layers[layer], origin=vector(points[0]);
    for(let i=2;i<points.length;i++){
      let b=points[i-1], c=points[i];
      const normal=vector(b).sub(origin).cross(vector(c).sub(origin));
      if(normal.lengthSq()<1e-16) continue;
      if(dir && normal.dot(vector(dir))<0){normal.negate(); [b,c]=[c,b]}
      normal.normalize();
      const nx=Math.abs(normal.x),ny=Math.abs(normal.y),nz=Math.abs(normal.z);
      for(const [x,y,z] of [points[0],b,c]){
        const f=.72+.28*Math.min(1,Math.max(0,y/1.45))-.12*Math.max(0,-normal.y);
        batch.position.push(x,y,z); batch.normal.push(...normal.toArray());
        batch.color.push(f*col.r,f*col.g,f*col.b);
        if(!layer){
          const uv=ny>nx&&ny>nz ? [z,x] : nx>nz ? [z,y] : [x,y];
          batch.uv.push(.24*uv[0]+.31,.24*uv[1]+.47);
        }
      }
    }
  }
  // Rings [height, half-span, aft, fore, clipped fore corner, clipped aft corner, lateral shift].
  loft(rings,col='@') {
    let previous;
    for(const [y,w,b,f,n=.12,a=n,x=0] of rings){
      const v=[[-w+n,f],[w-n,f],[w,f-n],[w,b+a],[w-a,b],[-w+a,b],[-w,b+a],[-w,f-n]]
        .map(([dx,z])=>[x+dx,y,z]);
      if(previous){
        for(let i=0;i<8;i++){
          const j=(i+1)%8;
          this.face([previous[i],previous[j],v[j],v[i]],col);
        }
      } else this.face(v,col,[0,-1,0]);
      previous=v;
    }
    this.face(previous,col,[0,1,0]);
  }
  box(x,y,z,w,h,l,col,angle=0) {
    const cs=Math.cos(angle), sn=Math.sin(angle);
    const v=Array.from({length:8},(_,i)=>{
      const v=(i&2?h:-h)/2, d=(i&4?l:-l)/2;
      return [x+(i&1?w:-w)/2,y+v*cs-d*sn,z+d*cs+v*sn];
    });
    for(const idx of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[2,6,7,3],[0,1,5,4]])
      this.face(idx.map(i=>v[i]),col);
  }
  // Convex profile extruded along the lateral axis, with an optional bevel at the outside.
  side(sign,inner,outer,profile,col,trim=0){
    const cy=profile.reduce((a,p)=>a+p[1],0)/profile.length;
    const cz=profile.reduce((a,p)=>a+p[0],0)/profile.length;
    let last;
    const steps=trim?[[inner,0],[outer-trim,0],[outer,trim]]:[[inner,0],[outer,0]];
    for(const [r,d] of steps){
      const verts=profile.map(([z,y])=>[sign*r,y-d*Math.sign(y-cy),z-d*Math.sign(z-cz)]);
      if(last) verts.forEach((v,i)=>{
        const j=(i+1)%verts.length;
        this.face([last[i],last[j],verts[j],v],col,[0,(v[1]+verts[j][1])/2-cy,(v[2]+verts[j][2])/2-cz]);
      });
      else this.face(verts,col,[-sign,0,0]);
      last=verts;
    }
    this.face(last,col,[sign,0,0]);
  }
  // Static discs, raised borders, cloth ties and hand-drawn strokes.
  rod(a,b,r,col,n=8,end=r){
    const start=vector(a),stop=vector(b),axis=stop.clone().sub(start).normalize();
    const u=axis.clone().cross(Math.abs(axis.y)>.96?new T.Vector3(0,0,1):new T.Vector3(0,1,0)).normalize();
    const v=axis.clone().cross(u);
    const rim=(o,s)=>Array.from({length:n},(_,i)=>{
      const t=(i+.5)*Math.PI*2/n;
      return o.clone().addScaledVector(u,s*Math.cos(t)).addScaledVector(v,s*Math.sin(t)).toArray();
    });
    const p=rim(start,r),q=rim(stop,end);
    this.face(p,col,axis.clone().negate().toArray()); this.face(q,col,axis.toArray());
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      this.face([p[i],p[j],q[j],q[i]],col);
    }
  }
  build(){
    const group=new T.Group();
    group.name='f28/'+this.style.id+'/'+(this.far?'far':'near');
    this.layers.forEach((data,i)=>{
      if(!data.position.length) return;
      const geo=new T.BufferGeometry();
      for(const [key,values] of Object.entries(data))
        if(values.length)geo.setAttribute(key,new T.Float32BufferAttribute(values,key==='uv'?2:3));
      geo.computeBoundingBox(); geo.computeBoundingSphere();
      const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:[.82,.68,.23][i],metalness:[.09,.17,.32][i]});
      if(i===0)mat.map=makePaint(this.style,this.far);
      const piece=new T.Mesh(geo,mat);
      piece.name=['enamel','trim','glaze'][i];
      piece.castShadow=piece.receiveShadow=true;
      group.add(piece);
    });
    const floor=Math.min(...group.children.map(piece=>piece.geometry.boundingBox.min.y));
    for(const piece of group.children)piece.geometry.translate(0,-floor,0);
    return group;
  }
}
