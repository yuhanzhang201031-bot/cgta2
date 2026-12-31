import * as T from 'three';
const ascii=s=>new TextEncoder().encode(s);
function join(data){
 let n=data.reduce((s,b)=>s+b.byteLength,0),result=new Uint8Array(n),p=0;
 for(let b of data){result.set(new Uint8Array(b.buffer,b.byteOffset,b.byteLength),p);p+=b.byteLength}
 return result
}
export function pack(t,low,batches,jpg){
 const j={asset:{version:'2.0',generator:'Wings of Peace / A8',copyright:'Contains modifications of Muster, Copyright (c) 2026 Kenton Wang. MIT. See licenses/Muster-MIT.txt.'},
 scene:0,scenes:[{nodes:[0]}],nodes:[{name:t.id,children:[],extras:{type:t.type,side:t.jp?'JP':'US',span:t.W,length:t.L,lod:low?1:0,forward:'-Z'}}],meshes:[],accessors:[],bufferViews:[],buffers:[],
 materials:[{name:'Paint',pbrMetallicRoughness:{baseColorTexture:{index:0},roughnessFactor:t.metal?.43:.56,metallicFactor:t.metal?.34:.12}},
 {name:'Glazing',pbrMetallicRoughness:{baseColorFactor:[.123,.263,.354,1],roughnessFactor:.158,metallicFactor:.47}}],
 textures:[{source:0,sampler:0}],samplers:[{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}],images:[]};
 let pos=0,chunks=[],tri=0,props=[];
 function add(b,target){
   const n=b.byteLength,pad=(4-n%4)%4;
   const a=j.bufferViews.push({buffer:0,byteOffset:pos,byteLength:n,target})-1;
   chunks.push(b,new Uint8Array(pad));pos+=pad+n;return a;
 }
 function attr(x,type,c,comp,norm,extra={}){
  const bufferView=add(x,type==='SCALAR'?34963:34962);
  return j.accessors.push({bufferView,componentType:comp,count:x.length/c,type,normalized:norm,...extra})-1
 }
 j.images.push({bufferView:add(Uint8Array.from(atob(jpg.split(',')[1]),c=>c.charCodeAt(0))),mimeType:'image/jpeg'});
 for(let [name,b] of Object.entries(batches)){
  if(!b.p.length)continue;
  const p=new Float32Array(b.p);
  const box=new T.Box3().setFromArray(p);
  const attributes={POSITION:attr(p,'VEC3',3,5126,undefined,{min:box.min.toArray(),max:box.max.toArray()}),NORMAL:attr(new Float32Array(b.n),'VEC3',3,5126)};
  if(name!=='Canopy'){
   attributes.TEXCOORD_0=attr(new Uint16Array(b.uv.map(v=>Math.max(0,Math.min(65535,Math.round(v*65535/2048))))),'VEC2',2,5123,true);
   attributes.COLOR_0=attr(new Uint8Array(b.co.map(v=>Math.round(v*255))),'VEC4',4,5121,true)
  }
  if(p.length/3>65535)throw Error('16-bit index exhausted');
  const indices=attr(new Uint16Array(b.i),'SCALAR',1,5123);
  tri+=b.i.length/3;
  const mesh=j.meshes.push({name,primitives:[{attributes,indices,material:name==='Canopy'?1:0}]})-1;
  if(name.startsWith('Propeller'))props.push(name);
  j.nodes[0].children.push(j.nodes.push({name,mesh,translation:b.pivot})-1)
 }
 if(!j.meshes.find(m=>m.name==='Canopy'))j.materials.pop();
 j.buffers.push({byteLength:pos});
 let js=ascii(JSON.stringify(j)),sp=new Uint8Array((4-js.length%4)%4).fill(32),n=js.length+sp.length;
 let data=join([new Uint32Array([0x46546c67,2,28+n+pos,n,0x4e4f534a]),js,sp,new Uint32Array([pos,0x004e4942]),...chunks]);
 return data;
}
