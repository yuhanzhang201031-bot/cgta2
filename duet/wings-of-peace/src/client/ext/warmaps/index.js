// A7 — 1 world unit = 1 km. +Y up, -Z north. No globals, lights, or DOM created.
import * as T from 'three';
import { populate } from './places.js';
import { buildSurface } from './surface.js';

export const maps = Object.freeze({
  nibuchu: {name:'尼布楚', seed:701, sea:['#113957','#1d6076','#68b8b1'], sky:0xc4d8df, sun:0xffedce,
    views: { city:[[-9,.64,17.75],[.45,8.1,32]], coast:[[.5,.55,17],[12,10,36]], region:[[-4,0,7],[9,43,62]] } },
  biancheng: {name:'边城', seed:702, sea:['#164556','#297482','#8fc5ad'], sky:0xf3d8b6, sun:0xffe5be,
    views: { city:[[6,1.04,-10],[15.2,8.7,4.2]], coast:[[-30,.55,52.6],[-39,8.5,66]], region:[[1,0,-4],[-19,52,50]] } },
  weimingwan: {name:'微明湾', seed:703, sea:['#0a395a','#067a93','#46d6c1'], sky:0xbde3ed, sun:0xfff1d5,
    views: { city:[[-21,.91,4.55],[-11.3,7.3,17.4]], coast:[[-12,.8,4],[-5,6.2,21]], region:[[-8,0,5],[23,43,49]] } }
});

function openKit(buffer) {
  // This specific GLB contains only dense, uncompressed, tightly packed attributes.
  // It can also be opened with GLTFLoader or a glTF 2.0 editor.
  const view=new DataView(buffer), size=view.getUint32(12,true), base=28+size;
  if(view.getUint32(0,true)!==0x46546c67) throw Error('A7 模型库格式有误');
  const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,size)));
  function attribute(i) {
    const a=gltf.accessors[i], v=gltf.bufferViews[a.bufferView];
    const ArrayType=({5121:Uint8Array,5123:Uint16Array,5126:Float32Array})[a.componentType];
    const stride=({SCALAR:1,VEC3:3,VEC4:4})[a.type];
    return new T.BufferAttribute(new ArrayType(buffer,base+(v.byteOffset||0),a.count*stride),stride,!!a.normalized);
  }
  const kit={};
  for(const mesh of gltf.meshes) {
    const p=mesh.primitives[0], a=p.attributes, g=new T.BufferGeometry();
    g.setAttribute('position',attribute(a.POSITION));
    g.setAttribute('normal',attribute(a.NORMAL));
    g.setAttribute('color',attribute(a.COLOR_0));
    g.setIndex(attribute(p.indices));
    g.computeBoundingBox();
    kit[mesh.name]=g;
  }
  return kit;
}

export async function loadWarMap(id, options={}) {
  if(!Object.hasOwn(maps,id))throw RangeError('未知地图 '+id);
  const info=maps[id], root=new T.Group();
  root.name='A7 / '+info.name;
  const step=options.quality==='low'?2:1;
  async function get(file) {
    if(options.readAsset)return options.readAsset(file);
    const dir=new URL(options.assetBase || './assets/',import.meta.url);
    const response=await fetch(new URL(file,dir),{signal:options.signal});
    if(!response.ok) throw Error(file+' · HTTP '+response.status);
    return response;
  }
  const [raw, layout, glb, blob, detail]=await Promise.all([
    get(id+'.r16').then(r=>r.arrayBuffer()),get(id+'.json').then(r=>r.json()),
    get('regions.glb').then(r=>r.arrayBuffer()),get(id+'.webp').then(r=>r.blob()),get('grain.webp').then(r=>r.blob())
  ]);
  const heights=new Int16Array(raw);
  if(heights.length!==513*513) throw Error('A7 高度数据长度有误');
  const kit=openKit(glb), bitmap=await createImageBitmap(blob,{colorSpaceConversion:'none'});
  const texture=new T.Texture(bitmap);
  const grain=new T.Texture(await createImageBitmap(detail,{colorSpaceConversion:'none'}));
  grain.wrapS=grain.wrapT=T.RepeatWrapping; grain.needsUpdate=true;
  texture.colorSpace=T.SRGBColorSpace; texture.flipY=false; texture.anisotropy=4; texture.needsUpdate=true;
  // Piecewise planar interpolation matches the two mesh triangles exactly.
  function elevation(x,z) {
    if(Math.abs(x)>100 || Math.abs(z)>100)return NaN;
    const u=(x+100)*2.56/step,v=(z+100)*2.56/step;
    const j=Math.min(512/step-1,Math.floor(u)), k=Math.min(512/step-1,Math.floor(v));
    const s=u-j,t=v-k, a=(k*513+j)*step, c=a+513*step;
    const q=heights[a], r=heights[a+step], b=heights[c], d=heights[c+step];
    return (s+t<=1 ? q+(r-q)*s+(b-q)*t : d+(b-d)*(1-s)+(r-d)*(1-t))/4096;
  }
  const time=buildSurface(root,info,texture,heights,step,grain);
  const scenery=populate(root,info,kit,layout,elevation,step);
  let freed=false;
  function dispose(){
    if(freed)return;
    freed=true;
    root.removeFromParent();
    const all=new Set([...Object.values(kit),texture,grain]);
    root.traverse(o=>{if(o.geometry)all.add(o.geometry);if(o.material)all.add(o.material);if(o.isInstancedMesh)all.add(o)});
    for(const v of all)v.dispose();
    bitmap.close();
    grain.image.close();
    root.clear();
  }
  return {id,info,root,elevation,layout,sizeKm:200,seaLevel:0,dispose,
    update(seconds,camera) {
      time.value=seconds;
      if(camera)scenery.update(camera);
    }};
}
