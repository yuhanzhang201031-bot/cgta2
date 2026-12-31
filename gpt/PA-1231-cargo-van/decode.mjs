import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const decoder=process.env.MESHOPT_DECODER_PATH ? await import(pathToFileURL(process.env.MESHOPT_DECODER_PATH).href) : await import('meshoptimizer');
const {MeshoptDecoder}=decoder;
const root=path.dirname(fileURLToPath(import.meta.url));
await MeshoptDecoder.ready;
const reports=[];
for(const kind of ['hero','mid','far']){
 const input=path.join(root,'sources',`van-${kind}.glb`);
 const b=fs.readFileSync(input);
 if(b.toString('ascii',0,4)!=='glTF'||b.readUInt32LE(8)!==b.length)throw Error('invalid GLB');
 const len=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+len).toString('utf8')),bin=b.subarray(28+len);
 let parts=[],offset=0,details=[];
 for(const view of g.bufferViews){
  const ext=view.extensions?.EXT_meshopt_compression;
  let payload;
  if(ext){
   if(ext.buffer!==0)throw Error('unexpected buffer');
   payload=Buffer.alloc(ext.count*ext.byteStride);
   MeshoptDecoder.decodeGltfBuffer(payload,ext.count,ext.byteStride,bin.subarray(ext.byteOffset||0,(ext.byteOffset||0)+ext.byteLength),ext.mode,ext.filter||'NONE');
   if(payload.length!==view.byteLength)throw Error('length mismatch');
   details.push({mode:ext.mode,filter:ext.filter||'NONE',count:ext.count,decoded:payload.length});
  }else{
   if(view.buffer!==0)throw Error('unsupported fallback view');
   payload=bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength);
  }
  const pad=(4-offset%4)%4;if(pad){parts.push(Buffer.alloc(pad));offset+=pad}
  view.buffer=0;view.byteOffset=offset;view.byteLength=payload.length;parts.push(payload);offset+=payload.length;
  if(view.extensions){delete view.extensions.EXT_meshopt_compression;if(!Object.keys(view.extensions).length)delete view.extensions}
 }
 let data=Buffer.concat(parts);
 g.buffers=[{byteLength:data.length}];
 for(const k of ['extensionsRequired','extensionsUsed'])if(g[k]){g[k]=g[k].filter(x=>x!=='EXT_meshopt_compression');if(!g[k].length)delete g[k]}
 // No game or vehicle-control data exported in the static copy.
 for(const n of g.nodes||[])delete n.extras;
 for(const m of g.meshes||[])delete m.extras;
 delete g.extras; delete g.animations;delete g.skins;
 const jb0=Buffer.from(JSON.stringify(g)),jb=Buffer.concat([jb0,Buffer.alloc((4-jb0.length%4)%4,32)]);
 data=Buffer.concat([data,Buffer.alloc((4-data.length%4)%4)]);
 const header=Buffer.alloc(20);header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(20+jb.length+8+data.length,8);header.writeUInt32LE(jb.length,12);header.write('JSON',16);
 const binHead=Buffer.alloc(8);binHead.writeUInt32LE(data.length);binHead.write('BIN\0',4);
 const outfile=path.join(root,`decoded-${kind}.glb`);fs.writeFileSync(outfile,Buffer.concat([header,jb,binHead,data]));
 reports.push({kind,original:b.length,decoded:fs.statSync(outfile).size,views:details,original_nodes:g.nodes.length,static_extras_removed:true});
}
fs.writeFileSync(path.join(root,'decode-report.json'),JSON.stringify(reports,null,2));console.log('MESHOPT DECODE PASS',reports);
