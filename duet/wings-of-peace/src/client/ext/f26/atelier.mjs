// F26 | Small geometry vocabulary shared only by the six static exhibits.
// Each colour is composed in linear light. Points are [across, up, forward].
import * as T from 'three';

export const TAU = Math.PI * 2;
export const mix = (a,b,t) => a + (b-a)*t;
export const at = (a,b,t) => a.map((v,k) => mix(v,b[k],t));
export const plus = (a,b) => a.map((v,k) => v+b[k]);
export const tint = (c,l) => new T.Color(c).multiplyScalar(l);
export const tone = (a,b,t) => new T.Color(a).lerp(new T.Color(b),t);
export function random(seed) {
  return () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
}
export function section(keys,t) {
  if (t<=keys[0][0]) return keys[0][1];
  for (let i=1;i<keys.length;i++) {
    const [u,a]=keys[i-1], [v,b]=keys[i];
    if(t<=v) return mix(a,b,(t-u)/(v-u));
  }
  return keys.at(-1)[1];
}
export function oval(x,y,z,w,d,n=16) {
  return Array.from({length:n},(_,i) => [x+w*.5*Math.cos(i*TAU/n),y,z+d*.5*Math.sin(i*TAU/n)]);
}
export function corners(x,y,z,w,d,cut=.15) {
  const a=w/2,b=d/2,k=Math.min(a,b)*cut;
  if(!cut) return [[x-a,y,z-b],[x+a,y,z-b],[x+a,y,z+b],[x-a,y,z+b]];
  return [[x-a+k,y,z-b],[x+a-k,y,z-b],[x+a,y,z-b+k],[x+a,y,z+b-k],
          [x+a-k,y,z+b],[x-a+k,y,z+b],[x-a,y,z+b-k],[x-a,y,z-b+k]];
}
const materials = {
  paint: [.69,.14], timber: [.9,0], trim: [.49,.49], glass: [.21,.19]
};
// Repeatable microfinish for the close view, without files, DOM or a shader patch.
function patina(key,geom,mat) {
  const wood=key==='timber', res=256, r=random(wood?406:524);
  const texels=new Uint8Array(res*res*4);
  const bands=Array.from({length:res},()=>r());
  for(let v=0;v<res;v++)for(let u=0;u<res;u++){
    const offset=(v*res+u)*4;
    const grain=r(),wav=Math.sin((v+u)*TAU/64)*.5+.5;
    let l;
    if(wood) {
      const plank=u>>4,shift=(v+(plank%4)*57)%256;
      const ray=Math.sin((u+.41*Math.sin(v*TAU/128))*TAU/8);
      l=211+grain*17+bands[u]*12+ray*7+bands[plank]*12;
      if(u%16===0)l*=.64;
      if(shift===0)l*=.69;
      if((shift===4||shift===252)&&(u%16===3||u%16===13))l*=.52;
    }else{
      const mottled=Math.sin(v*TAU/32+1.42*Math.cos(u*TAU/32));
      l=218+grain*23+bands[u]*6+wav*5+mottled*3;
      if(grain<.007)l*=.61;
      if(v%128===0)l*=.857;
      if(u%128===((v>>7)*64))l*=.827;
    }
    texels[offset]=texels[offset+1]=texels[offset+2]=Math.min(255,l);
    texels[offset+3]=255;
  }
  const map=new T.DataTexture(texels,res,res);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.anisotropy=4;
  map.needsUpdate=true;
  mat.map=map;
  mat.color.setScalar(wood?1.103:1.058);
  const a=geom.attributes.position,b=geom.attributes.normal;
  const uv=new Float32Array(a.count*2);
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
    const nx=Math.abs(b.getX(i)),ny=Math.abs(b.getY(i)),nz=Math.abs(b.getZ(i));
    if(wood||ny>Math.max(nx,nz)){uv[2*i]=x/1.312;uv[2*i+1]=z/2.58;}
    else {uv[2*i]=(nz>nx?x:z)/2.45;uv[2*i+1]=y/1.475;}
  }
  geom.setAttribute('uv',new T.BufferAttribute(uv,2));
}
export class Atelier {
  constructor(near) {
    this.near=near;
    this.batches={};
    this.palette=new Map();
    this.use('paint');
  }
  use(name='paint') {
    this.b=this.batches[name]??={pos:[],rgb:[],idx:[]};
  }
  color(c) {
    if(c.isColor) return c;
    if(!this.palette.has(c)) this.palette.set(c,new T.Color(c));
    return this.palette.get(c);
  }
  face(a,b,c,d,col,col2=col) {
    const {pos,rgb,idx}=this.b, i=pos.length/3, k=this.color(col), l=this.color(col2);
    pos.push(...a,...b,...c);
    rgb.push(k.r,k.g,k.b,k.r,k.g,k.b,l.r,l.g,l.b);
    idx.push(i,i+1,i+2);
    if(d){pos.push(...d);rgb.push(l.r,l.g,l.b);idx.push(i,i+2,i+3);}
  }
  cap(r,c,top=true) {
    for (let i=1;i<r.length-1;i++)
      this.face(r[0],r[i+(top?1:0)],r[i+(top?0:1)],null,c);
  }
  belt(a,b,c,d=c) {
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      this.face(a[j],a[i],b[i],b[j],c,d);
    }
  }
  solid(a,b,c,roof=c,shadow=.73) {
    this.belt(a,b,this.near?tint(c,shadow):c,c);
    this.cap(b,roof);
    this.cap(a,tint(c,.42),false);
  }
  block(x,y,z,w,h,d,c,cut=0,roof=c,shrink=1) {
    this.solid(corners(x,y,z,w,d,cut),corners(x,y+h,z,w*shrink,d*shrink,cut),c,roof);
  }
  drum(x,y,z,w,h,d,c,n=12,roof=c,lean=0,shrink=1) {
    this.solid(oval(x,y,z,w,d,n),oval(x,y+h,z+lean,w*shrink,d*shrink,n),c,roof);
  }
  stick(a,b,r,c,n=5,r2=r) {
    const t=new T.Vector3(...b).sub(new T.Vector3(...a));
    if(t.lengthSq()<1e-10)return;
    t.normalize();
    const u=new T.Vector3(0,1,0);
    if(Math.abs(t.y)>.85)u.set(1,0,0);
    u.cross(t).normalize();
    const v=new T.Vector3().crossVectors(u,t), p=[],q=[];
    for(let i=0;i<n;i++){
      const normal=u.clone().multiplyScalar(Math.cos(i*TAU/n)).addScaledVector(v,Math.sin(i*TAU/n));
      p.push(plus(a,normal.clone().multiplyScalar(r).toArray()));
      q.push(plus(b,normal.multiplyScalar(r2).toArray()));
    }
    this.belt(p,q,c);
    this.cap(q,c);
    this.cap(p,c,false);
  }
  line(path,r,c,n=4,loop=false) {
    for(let i=1;i<path.length;i++)this.stick(path[i-1],path[i],r,c,n);
    if(loop) this.stick(path.at(-1),path[0],r,c,n);
  }
  // Subtle sag on decorative lines, entirely baked into the mesh.
  thread(a,b,r,c,sag=.07) {
    const p=[];
    for(let j=0;j<=8;j++) {
      let v=at(a,b,j/8);v[1]-=sag*Math.sin(Math.PI*j/8);p.push(v);
    }
    this.line(p,r,c,3);
  }
  build(id) {
    const group=new T.Group();
    group.name=id+(this.near?'.near':'.far');
    for (const [key,{pos,rgb,idx}] of Object.entries(this.batches)){
      if(!idx.length)continue;
      const geom=new T.BufferGeometry();
      geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      geom.setIndex(idx);
      geom.computeVertexNormals();
      geom.computeBoundingBox();
      geom.computeBoundingSphere();
      const [roughness,metalness]=materials[key];
      const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness,metalness});
      if(this.near&&(key==='paint'||key==='timber'))patina(key,geom,mat);
      if(key==='glass'){mat.emissive.setHex(0x15343b);mat.emissiveIntensity=.34;}
      mat.name='f26.'+key;
      const mesh=new T.Mesh(geom,mat);
      mesh.name=group.name+'.'+key;
      mesh.castShadow=mesh.receiveShadow=this.near;
      group.add(mesh);
    }
    return group;
  }
}
