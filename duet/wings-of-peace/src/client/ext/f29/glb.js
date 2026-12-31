/* Standalone binary glTF export. One primitive per paint, no external resources. */
(() => {
 'use strict';
 const key=Symbol.for('wings-of-peace.art.f29.glb');
 if(globalThis[key])return;
 function glb(model) {
   const name=model.id+'_'+model.lod;
   const scene={
     asset:{version:'2.0',generator:'F29 · Cloud Shelter'},scene:0,
     scenes:[{nodes:[0]}],nodes:[{name,mesh:0}],meshes:[{name,primitives:[]}],
     materials:[],accessors:[],bufferViews:[],buffers:[{byteLength:0}]
   };
   let bytes=0;
   const chunks=[];
   function attribute(data,position) {
     const i=scene.bufferViews.length;
     scene.bufferViews.push({buffer:0,byteOffset:bytes,byteLength:data.byteLength,target:34962});
     bytes+=data.byteLength;chunks.push(data);
     const acc={bufferView:i,componentType:5126,count:data.length/3,type:'VEC3'};
     if(position) {
       acc.min=[Infinity,Infinity,Infinity];acc.max=[-Infinity,-Infinity,-Infinity];
       for(let j=0;j<data.length;j++){
         const k=j%3;acc.min[k]=Math.min(acc.min[k],data[j]);acc.max[k]=Math.max(acc.max[k],data[j]);
       }
     }
     scene.accessors.push(acc);
     return i;
   }
   model.groups.forEach(({hex,style:[roughnessFactor,metallicFactor,luminous],positions,normals},material)=>{
     const rgb=hex.match(/../g).map(h=>{
       const s=parseInt(h,16)/255;
       return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;
     });
     scene.materials.push({name:'F29-'+hex,pbrMetallicRoughness:{baseColorFactor:[...rgb,1],roughnessFactor,metallicFactor},
       emissiveFactor:rgb.map(x=>x*luminous)});
     scene.meshes[0].primitives.push({attributes:{POSITION:attribute(positions,true),NORMAL:attribute(normals,false)},material});
   });
   scene.buffers[0].byteLength=bytes;
   const json=new TextEncoder().encode(JSON.stringify(scene));
   const n=(json.length+3)&~3;
   const output=new Uint8Array(28+n+bytes),data=new DataView(output.buffer);
   [0x46546c67,2,output.length,n,0x4e4f534a].forEach((x,i)=>data.setUint32(i*4,x,true));
   output.fill(32,20,20+n);output.set(json,20);
   data.setUint32(20+n,bytes,true);data.setUint32(24+n,0x004e4942,true);
   let offset=28+n;
   for(const x of chunks) for(let j=0;j<x.length;j++,offset+=4)data.setFloat32(offset,x[j],true);
   return output;
 }
 globalThis[key]=glb;
})();

