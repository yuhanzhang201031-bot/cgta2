/** Node 20+, no dependencies. Default is a read-only reproducibility check. */
import './tidefold.js';
import {sources,id,loadTidefold} from './assets.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {endianness} from 'node:os';
assert.equal(endianness(),'LE');
const pack=n=>{const v=Buffer.alloc(4); v.writeUInt32LE(n); return v};
const pad=(n,fill=0)=>Buffer.alloc((4-n%4)%4,fill);
const linear=hex=>[1,3,5].map(k=>{
  const x=parseInt(hex.slice(k,k+2),16)/255;
  return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
});
function bake(model) {
  const name=model.id+'_'+model.level;
  const obj={asset:{version:'2.0',generator:'F11 Tidefold / original art'},
    scene:0,scenes:[{name,nodes:[0]}],nodes:[{name,mesh:0}],
    meshes:[{name,primitives:[]}],materials:[],bufferViews:[],accessors:[],buffers:[]};
  let offset=0,vertices=0;
  const pieces=[];
  function view(arr,kind){
    const isIndex=kind==='indices', isPosition=kind==='positions';
    const b=Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength);
    const p=pad(b.length);
    const index=obj.bufferViews.push({buffer:0,byteOffset:offset,byteLength:b.length,target:isIndex?34963:34962})-1;
    pieces.push(b,p); offset+=b.length+p.length;
    const entry={bufferView:index,componentType:isIndex?(arr.BYTES_PER_ELEMENT===2?5123:5125):5126,
      type:isIndex?'SCALAR':'VEC3',count:arr.length/(isIndex?1:3)};
    if(isPosition){
      entry.min=[Infinity,Infinity,Infinity];entry.max=entry.min.map(x=>-x);
      for(let i=0;i<arr.length;i++){
        entry.min[i%3]=Math.min(entry.min[i%3],arr[i]);
        entry.max[i%3]=Math.max(entry.max[i%3],arr[i]);
      }
    }
    return obj.accessors.push(entry)-1;
  }
  for(const part of model.parts){
    const {positions:v,normals:n,indices:f}=part;
    assert(v.length===n.length && v.length%3===0 && f.length%3===0 && f.length>0);
    assert(v.every(Number.isFinite)&&n.every(Number.isFinite));
    for(let i=0;i<n.length;i+=3) assert(Math.abs(Math.hypot(n[i],n[i+1],n[i+2])-1)<1e-5);
    assert(f.every(j=>j>=0&&j<v.length/3));
    for(let i=0;i<f.length;i+=3){
      const a=f[i]*3,b=f[i+1]*3,c=f[i+2]*3;
      const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2];
      const u=v[c]-v[a],w=v[c+1]-v[a+1],q=v[c+2]-v[a+2];
      assert(Math.hypot(y*q-z*w,z*u-x*q,x*w-y*u)>1e-11,'Degenerate triangle in '+part.name);
    }
    vertices+=v.length/3;
    const [color,metallicFactor,roughnessFactor,glow]=model.materials[part.name];
    const m={name:'Tidefold_'+part.name,
      pbrMetallicRoughness:{baseColorFactor:linear(color).concat(1),metallicFactor,roughnessFactor}};
    if(glow)m.emissiveFactor=linear(glow);
    const material=obj.materials.push(m)-1;
    obj.meshes[0].primitives.push({material,attributes:{POSITION:view(v,'positions'),NORMAL:view(n,'normals')},
      indices:view(f,'indices'),mode:4});
  }
  obj.buffers.push({byteLength:offset});
  const json=Buffer.from(JSON.stringify(obj));
  const jp=pad(json.length,32);
  const glb=Buffer.concat([Buffer.from('glTF'),pack(2),pack(28+json.length+jp.length+offset),
    pack(json.length+jp.length),Buffer.from('JSON'),json,jp,pack(offset),Buffer.from('BIN\0'),...pieces]);
  assert.equal(glb.readUInt32LE(8),glb.length);
  console.log(name,{vertices,triangles:model.triangles,materials:obj.materials.length,bytes:glb.length});
  return glb;
}
const write=process.argv.includes('--write');
let prior=Infinity;
for(const [level,url] of Object.entries(sources)){
  const model=WopF11Tidefold.build(level);
  const data=bake(model);
  assert(model.triangles<prior);prior=model.triangles;
  if(write)writeFileSync(new URL(url),data);
  assert(data.equals(readFileSync(new URL(url))));
  const stub={loadAsync:async input=>{ assert.equal(input,url);return {scene:{}} }};
  assert.equal((await loadTidefold(stub,level)).name,id+'_'+level);
}
await assert.rejects(loadTidefold({},'inherited'),RangeError);
console.log('F11 reproducibility and mesh checks passed.');
