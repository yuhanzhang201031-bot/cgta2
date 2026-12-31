/** Display-only geometry storage. No network or simulation dependency. */
import * as T from 'three';

/**
 * A ship is built synchronously. While it is being assembled, record a small
 * geometry for the middle distance beside each rigid part. Temporary geometries
 * are no longer referenced after the final flattened meshes are created.
 */
let scratch:WeakMap<T.BufferGeometry,T.BufferGeometry|null>|null=null;
export const inShipBuild=()=>!!scratch;
export const rememberMid=(detail:T.BufferGeometry,mid:T.BufferGeometry|null)=>scratch?.set(detail,mid);
export const middleOf=(g:T.BufferGeometry)=>scratch?.has(g)?scratch.get(g)!:g;
export function marineBuild<R>(build:()=>R):R {
  const saved=scratch;scratch=new WeakMap();
  try{return build();}finally{scratch=saved;}
}
// Preserve every long rail / thin upright. Reject only small whole objects,
// never individual triangles from a larger part.
export function keepMid(g:T.BufferGeometry) {
  const p=g.attributes.position.array;
  let xl=p[0],xh=p[0],yl=p[1],yh=p[1],zl=p[2],zh=p[2];
  for(let k=3;k<p.length;k+=3){
    const x=p[k],y=p[k+1],z=p[k+2];
    if(x<xl)xl=x;else if(x>xh)xh=x;
    if(y<yl)yl=y;else if(y>yh)yh=y;
    if(z<zl)zl=z;else if(z>zh)zh=z;
    if(xh-xl>1.79||yh-yl>1.79||zh-zl>1.79)return true;
  }
  return (xh-xl)*(yh-yl)+(yh-yl)*(zh-zl)+(zh-zl)*(xh-xl)>2.66;
}
const paints=new Map<string,T.MeshStandardMaterial>();
const lookup=new WeakMap<T.Material,T.Material>();
/**
 * Bake small colour variations into vertices. Only opaque, uniform, plain
 * metalwork may share a bucket. The factory skin, dynamic overlays, glass,
 * non-front faces, emitters and textures keep their dedicated materials.
 */
export function pigment(mat:T.Material,weathered:boolean):T.Material {
  const cached=lookup.get(mat);if(cached)return cached;
  let out:T.Material=mat;
  if(mat instanceof T.MeshStandardMaterial&&!(mat instanceof T.MeshPhysicalMaterial)&&
     !mat.map&&!mat.transparent&&!mat.vertexColors&&!mat.alphaMap&&!mat.normalMap&&
     !mat.userData.skinSlot&&!mat.emissive.getHex()&&mat.side===T.FrontSide&&
     !mat.polygonOffset&&mat.onBeforeCompile===T.Material.prototype.onBeforeCompile){
    const alloy=mat.metalness>.61;
    const key=(weathered?'w':'p')+(alloy?'s':'m');
    if(!paints.has(key)){
      const surface=new T.MeshStandardMaterial({vertexColors:true,roughness:alloy?.42:.67,metalness:alloy?.74:.20,envMapIntensity:alloy?.87:.72});
      surface.userData.shipTint=true;surface.userData.shipWear=weathered;paints.set(key,surface);
    }
    out=paints.get(key)!;
  }
  lookup.set(mat,out);return out;
}
export function shipTint(g:T.BufferGeometry,m:T.Material) {
  const c=(m as T.MeshStandardMaterial).color,n=g.attributes.position.count;
  const a=new Float32Array(n*3);
  for(let k=0;k<a.length;k+=3){a[k]=c.r;a[k+1]=c.g;a[k+2]=c.b;}
  g.setAttribute('color',new T.BufferAttribute(a,3));
}

/**
 * Fast path for procedural Parts: indexed and non-indexed plain float arrays may
 * enter together. Write the final typed buffers once. No intermediate nonindexed
 * triangles, no boxed list of indices, and no welding across edge or UV seams.
 */
export function joinMarine(list:T.BufferGeometry[]):T.BufferGeometry {
  let count=0,nIdx=0;
  const out=new T.BufferGeometry(),layout=Object.entries(list[0].attributes);
  for(const g of list){count+=g.attributes.position.count;nIdx+=g.index?.count??g.attributes.position.count;}
  const ids=count<65535?new Uint16Array(nIdx):new Uint32Array(nIdx);
  let j=0,ofs=0;
  for(const g of list){
    const n=g.attributes.position.count,idx=g.index?.array;
    if(idx)for(let i=0;i<idx.length;i++)ids[j++]=ofs+idx[i];
    else for(let i=0;i<n;i++)ids[j++]=ofs+i;
    ofs+=n;
  }
  out.setIndex(new T.BufferAttribute(ids,1));
  for(const [key,attr] of layout){
    const data=new Float32Array(count*attr.itemSize);
    let offset=0;
    for(const g of list){
      const values=g.attributes[key].array;
      data.set(values,offset);offset+=values.length;
    }
    out.setAttribute(key,new T.BufferAttribute(data,attr.itemSize));
  }
  return out;
}
const packed=new WeakSet<T.BufferGeometry>();
/** Keep position, UV and weathering coordinates untouched. Normals and
 * in-range tints use normalized 16-bit vertex inputs. */
export function compactShipGeometry(g:T.BufferGeometry) {
  if(packed.has(g))return;
  packed.add(g);
  const normals=g.attributes.normal?.array;
  if(normals instanceof Float32Array){
    const dst=new Int16Array(normals.length);
    for(let i=0;i<dst.length;i++)dst[i]=Math.round(Math.max(-1,Math.min(1,normals[i]))*32767);
    g.setAttribute('normal',new T.BufferAttribute(dst,3,true));
  }
  const colors=g.attributes.color?.array;
  if(colors instanceof Float32Array){
    const dst=new Uint16Array(colors.length);
    for(let i=0;i<dst.length;i++){
      if(!(colors[i]>=0&&colors[i]<=1))return;
      dst[i]=Math.round(colors[i]*65535);
    }
    g.setAttribute('color',new T.BufferAttribute(dst,g.attributes.color.itemSize,true));
  }
}

export function compactShip(root:T.Group,isWorn:(m:T.Material)=>boolean) {
  // shipFar has already merged the middle meshes. Keep height precisely
  // where a shader or alternate livery can read it. A shared buffer must
  // satisfy every material that references it, not just its first owner.
  const retain=new Set<T.BufferGeometry>();
  root.traverse(o=>{
    const m=o as T.Mesh;
    if(!m.isMesh)return;
    const materials=Array.isArray(m.material)?m.material:[m.material];
    if(materials.some(a=>a.userData.skinSlot||a.userData.weather||isWorn(a)||
        a.onBeforeCompile!==T.Material.prototype.onBeforeCompile||
        (a as T.ShaderMaterial).isShaderMaterial))retain.add(m.geometry);
  });
  root.traverse(o=>{
    const m=o as T.Mesh;
    if(!m.isMesh||Array.isArray(m.material))return;
    const mat=m.material as T.MeshStandardMaterial;
    const g=m.geometry;
    if(!retain.has(g))g.deleteAttribute('aH');
    if(!mat.map&&!mat.userData.skinSlot&&!mat.alphaMap&&!mat.normalMap&&!mat.emissiveMap&&!mat.roughnessMap&&!mat.metalnessMap&&
       !mat.aoMap&&!mat.lightMap&&!mat.bumpMap&&!mat.displacementMap&&!mat.envMap&&
       !(m.material as T.ShaderMaterial).isShaderMaterial)g.deleteAttribute('uv');
    compactShipGeometry(g);
  });
}

