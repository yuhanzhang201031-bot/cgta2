/** Optional ES-module interface, deliberately unregistered. No renderer or engine import. */
import './fleet.js';
import './glb.js';
export const {catalogue, build}=globalThis[Symbol.for('wings-of-peace.art.f29')];
export const glb=globalThis[Symbol.for('wings-of-peace.art.f29.glb')];

// Group by material properties using linear vertex colours. The caller provides THREE.
export function createShell(THREE,id,lod='near'){
  const art=build(id,lod);
  const root=new THREE.Group();
  root.name=id+'_'+lod;
  const bins=new Map();
  for(const part of art.groups){
    // Keep emissive paints in separate bins for accurate emission.
    const key=part.style[2]?part.hex:part.style.join('/');
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push(part);
  }
  for(const [key,parts] of bins){
    const [roughness,metalness,emissiveIntensity]=parts[0].style;
    const n=parts.reduce((s,g)=>s+g.positions.length,0);
    const pos=new Float32Array(n),nor=new Float32Array(n),rgb=new Float32Array(n);
    let k=0;
    for(const g of parts){
      pos.set(g.positions,k);nor.set(g.normals,k);
      const col=new THREE.Color('#'+g.hex);
      for(let j=0;j<g.positions.length;j+=3)col.toArray(rgb,k+j);
      k+=g.positions.length;
    }
    const geo=new THREE.BufferGeometry();
    for(const [name,data] of [['position',pos],['normal',nor],['color',rgb]])
      geo.setAttribute(name,new THREE.BufferAttribute(data,3));
    const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness,metalness,
      emissive:emissiveIntensity?'#'+parts[0].hex:0,emissiveIntensity});
    const mesh=new THREE.Mesh(geo,mat);
    mesh.name=root.name+'_'+key;mesh.castShadow=true;mesh.receiveShadow=true;
    root.add(mesh);
  }
  return root;
}
// Only for a shell owned by the caller, detached from any external scene.
export function disposeShell(root){
  for(const child of root.children){child.geometry.dispose();child.material.dispose();}
  root.clear();
}

