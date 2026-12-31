/* Portable copy of the selected F25 artwork. Standard glTF 2.0 binary,
 * one indexed mesh and its opaque PNG paint, no scripts or remote resources.
 */
(function(root){
  'use strict';
  function encode(name,mesh,png){
    const views=[],accessors=[],data=[];
    let offset=0;
    function insert(bytes,target){
      const array=new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength);
      const i=views.push({buffer:0,byteOffset:offset,byteLength:array.length,target})-1;
      data.push(array);
      offset+=Math.ceil(array.length/4)*4;return i;
    }
    function attr(a,n,indices=false,bounds=false){
      const acc={bufferView:insert(a,indices?34963:34962),componentType:indices?5123:5126,
        count:a.length/n,type:n===1?'SCALAR':'VEC'+n};
      if(bounds){
        acc.min=Array(n).fill(Infinity);acc.max=Array(n).fill(-Infinity);
        a.forEach((x,j)=>{acc.min[j%n]=Math.min(acc.min[j%n],x);acc.max[j%n]=Math.max(acc.max[j%n],x)});
      }
      return accessors.push(acc)-1;
    }
    const linear=mesh.color.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    const attributes={POSITION:attr(mesh.position,3,false,true),NORMAL:attr(mesh.normal,3),
        TEXCOORD_0:attr(mesh.uv,2),COLOR_0:attr(linear,3)};
    const primitive={attributes,indices:attr(mesh.index,1,true),material:0};
    const image={bufferView:insert(png),mimeType:'image/png'};
    const doc={asset:{version:'2.0',generator:'F25 Art'},scene:0,scenes:[{nodes:[0]}],
      nodes:[{name,mesh:0,rotation:[0,-Math.SQRT1_2,0,Math.SQRT1_2]}],meshes:[{name,primitives:[primitive]}],
      materials:[{name:'Enamel',pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:.24,roughnessFactor:.44}}],
      textures:[{source:0}],images:[image],accessors,bufferViews:views,buffers:[{byteLength:offset}]};
    const json=new TextEncoder().encode(JSON.stringify(doc)),len=Math.ceil(json.length/4)*4;
    const out=new Uint8Array(28+len+offset),dv=new DataView(out.buffer);
    [0x46546c67,2,out.length,len,0x4e4f534a].forEach((x,i)=>dv.setUint32(i*4,x,true));
    out.fill(32,20,20+len);out.set(json,20);
    dv.setUint32(20+len,offset,true);dv.setUint32(24+len,0x004e4942,true);
    data.forEach((a,i)=>out.set(a,28+len+views[i].byteOffset));return out;
  }
  function save(name,mesh,canvas){
    canvas.toBlob(async blob=>{
      const data=encode(name,mesh,new Uint8Array(await blob.arrayBuffer()));
      const a=document.createElement('a');a.download=name+'.glb';
      a.href=URL.createObjectURL(new Blob([data],{type:'model/gltf-binary'}));a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    },'image/png');
  }
  if(typeof module==='object'&&module.exports) module.exports={encode};
  else root.F25GLB=Object.freeze({save,encode});
})(globalThis);
