/**
 * Opt-in Three.js material factory. Pass the project's Three namespace.
 * No game import, prototype edits, automatic mesh traversal, ID registration
 * or dependency on the sample geometry. Own only the returned resources.
 */
import './art.js';
const {list,find,artwork,finishes}=globalThis.F40;
export {list,find,artwork,finishes};

export function createFinish(T,{id,family,lod='near'}){
  const design=find(id);
  if(!Object.hasOwn(finishes,family)||!['near','far'].includes(lod))
    throw new RangeError('Expected air, ship or ground and near or far');
  const cache=new Map(),bound=new Map();
  let closed=false;
  function material(panel='side'){
    if(closed)throw new Error('F40 finish was released');
    if(!cache.has(panel)){
      const map=new T.CanvasTexture(artwork(id,family,lod,panel));
      map.name=[id,family,lod,panel].join('/');
      map.flipY=false; // UV origin is the top left throughout F40.
      map.colorSpace=T.SRGBColorSpace;
      map.anisotropy=lod==='near'?4:1;
      const {roughness,metalness}=finishes[family];
      const paint=new T.MeshStandardMaterial({map,roughness,metalness,side:T.DoubleSide});
      paint.name=map.name;
      paint.userData.f40={id,family,lod,panel};
      cache.set(panel,paint)
    }
    return cache.get(panel)
  }
  /**
   * Only bind a separately selected exterior mesh. project returns normalized
   * [u,v] in the local rest pose. A pre-unwrapped mesh needs no project.
   * Restore before assigning the same mesh to a second kit.
   */
  function bind(mesh,panel='side',project){
    if(!mesh?.isMesh||!mesh.geometry?.attributes?.position||!mesh.material||
       Array.isArray(mesh.material)||mesh.material.userData?.f40||bound.has(mesh))
      throw new TypeError('Select a single unbound exterior mesh');
    const previous=mesh.material,source=mesh.geometry,paint=material(panel);
    let geometry=source;
    if(project){
      const p=source.attributes.position,uv=new Float32Array(p.count*2);
      for(let i=0;i<p.count;i++){
        const [u,v]=project(p.getX(i),p.getY(i),p.getZ(i),i);
        if(!Number.isFinite(u)||!Number.isFinite(v))throw new RangeError('Invalid paint coordinates');
        uv[2*i]=u;uv[2*i+1]=v
      }
      geometry=source.clone();geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
    }else if(!source.attributes.uv)throw new TypeError('Missing UV or projection callback');
    mesh.geometry=geometry;mesh.material=paint;
    function restore(){
      if(bound.get(mesh)!==restore)return;
      bound.delete(mesh);
      if(mesh.material===paint)mesh.material=previous;
      if(geometry!==source){
        if(mesh.geometry===geometry)mesh.geometry=source;
        geometry.dispose()
      }
    }
    bound.set(mesh,restore);return restore
  }
  function dispose(){
    if(closed)return;
    for(const undo of [...bound.values()])undo();
    for(const paint of cache.values()){paint.map.dispose();paint.dispose()}
    cache.clear();closed=true
  }
  return Object.freeze({design,family,lod,material,bind,dispose})
}
