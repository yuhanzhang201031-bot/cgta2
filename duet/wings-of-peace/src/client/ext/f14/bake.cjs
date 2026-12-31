// Run with Node 18+ inside this folder. No packages, network or game code.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const art = require('./shells.js');
function pack(id,tier){
  const name='f14-'+id+'-'+tier;
  const primitives=[],parts=[],root={
    asset:{version:'2.0',generator:'Wings of Peace / F14 static art'},
    scene:0,scenes:[{nodes:[0]}],nodes:[{name,mesh:0}],meshes:[{name,primitives}],
    materials:[],accessors:[],bufferViews:[],buffers:[{byteLength:0}]
  };
  const int=x=>{let b=Buffer.alloc(4);b.writeUInt32LE(x);return b};
  const padded=(b,c=0)=>Buffer.concat([b,Buffer.alloc((4-b.length%4)%4,c)]);
  let offset=0;
  function attr(data,size,type,componentType,position=false) {
    const buf=Buffer.from(data.buffer,data.byteOffset,data.byteLength),length=buf.length;
    const index=root.bufferViews.length, target=size===1?34963:34962;
    const a={bufferView:index,componentType,count:data.length/size,type};
    if(componentType===5121)a.normalized=true;
    if(position) {
      a.min=[Infinity,Infinity,Infinity];a.max=a.min.map(()=>-Infinity);
      data.forEach((v,i)=>{let j=i%size;a.min[j]=Math.min(a.min[j],v);a.max[j]=Math.max(a.max[j],v)});
    }
    root.bufferViews.push({buffer:0,byteOffset:offset,byteLength:length,target});
    const out=padded(buf);parts.push(out);offset+=out.length;
    return root.accessors.push(a)-1;
  }
  for(const b of art.build(id,tier)){
    const material=root.materials.push({name:b.name,pbrMetallicRoughness:{
      metallicFactor:b.metal,roughnessFactor:b.rough}})-1;
    // RGBA for four-byte alignment, vertex colour already converted to linear.
    const rgba=new Uint8Array(b.col.length/3*4).fill(255);
    b.col.forEach((v,i)=>rgba[4*Math.floor(i/3)+i%3]=v);
    const attributes={POSITION:attr(b.pos,3,'VEC3',5126,true),NORMAL:attr(b.nor,3,'VEC3',5126),
      COLOR_0:attr(rgba,4,'VEC4',5121)};
    const indices=attr(b.idx,1,'SCALAR',b.idx.BYTES_PER_ELEMENT===2?5123:5125);
    primitives.push({attributes,indices,material});
  }
  root.buffers[0].byteLength=offset;
  const json=padded(Buffer.from(JSON.stringify(root)),32);
  const glb=Buffer.concat([Buffer.from('glTF'),int(2),int(28+json.length+offset),int(json.length),
    Buffer.from('JSON'),json,int(offset),Buffer.from('BIN\0'),...parts]);
  fs.writeFileSync(path.join(__dirname,name+'.glb'),glb);
  console.log(name,glb.length,'bytes',primitives.reduce((n,p)=>n+root.accessors[p.indices].count/3,0),'triangles');
}
for(const id of art.ids)for(const tier of ['near','far'])pack(id,tier);
