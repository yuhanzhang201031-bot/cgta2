// Run with node emit.mjs after changing index.mjs. No package installation required.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {gallery,sculpt} from './index.mjs';
const local=f=>new URL(f,import.meta.url);
const carat=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const v4=c=>[...c.slice(1).match(/../g).map(x=>carat(parseInt(x,16)/255)),1];
function glb(id,lod) {
  const name='f3-'+id+'-'+lod;
  const primitives=[],materials=[],accessors=[],bufferViews=[],chunks=[];
  let byteLength=0;
  function attribute(a,position) {
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
    for(let i=0;i<a.length;i++){min[i%3]=Math.min(min[i%3],a[i]);max[i%3]=Math.max(max[i%3],a[i])}
    const bufferView=bufferViews.push({buffer:0,byteOffset:byteLength,byteLength:a.byteLength,target:34962})-1;
    chunks.push(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
    byteLength+=a.byteLength;
    return accessors.push({bufferView,componentType:5126,type:'VEC3',count:a.length/3,...(position?{min,max}:{})})-1;
  }
  for(const {name,hex,position,normal,roughness,metalness} of sculpt(id,lod)){
    const material=materials.push({name,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:v4(hex),roughnessFactor:roughness,metallicFactor:metalness}})-1;
    primitives.push({attributes:{POSITION:attribute(position,true),NORMAL:attribute(normal,false)},material});
  }
  const json={asset:{version:'2.0',generator:'Wings of Peace / F3'},scene:0,scenes:[{nodes:[0]}],nodes:[{name,mesh:0}],meshes:[{name,primitives}],materials,accessors,bufferViews,buffers:[{byteLength}]};
  const j=Buffer.from(JSON.stringify(json)), pad=Buffer.alloc((4-j.length%4)%4,32);
  const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b};
  const n=j.length+pad.length;
  return Buffer.concat([Buffer.from('glTF'),u32(2),u32(28+n+byteLength),u32(n),Buffer.from('JSON'),j,pad,u32(byteLength),u32(0x004e4942),...chunks]);
}
await mkdir(local('models/'),{recursive:true});
for(const {id} of gallery)for(const lod of ['near','far']){
  const b=glb(id,lod);console.log(id,lod,b.length);
  await writeFile(local('models/'+id+'-'+lod+'.glb'),b);
}
// Keep the offline, double-click gallery in sync. Inline source only, no bundler or network.
const html=await readFile(local('preview.html'),'utf8');
const src=await readFile(local('index.mjs'),'utf8');
const a='// BEGIN F3 SOURCE',b='// END F3 SOURCE';
if(!html.includes(a)||!html.includes(b)||src.includes('</script>'))throw Error('Invalid gallery source markers.');
await writeFile(local('preview.html'),html.slice(0,html.indexOf(a)+a.length)+'\n'+src+html.slice(html.indexOf(b)));
