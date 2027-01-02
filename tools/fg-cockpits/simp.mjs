// node simp.mjs in.bin out.bin : per object, two index lists (near and far) over the same vertices
import {MeshoptSimplifier as S} from '../../node_modules/three/examples/jsm/libs/meshopt_simplifier.module.js';
import fs from 'node:fs';
await S.ready;S.useExperimentalFeatures=true;
const b=fs.readFileSync(process.argv[2]),n=b.readUInt32LE(0);let o=4;const out=[];
const u32=()=>{o+=4;return b.readUInt32LE(o-4)},f32=()=>{o+=4;return b.readFloatLE(o-4)};
const grab=(C,k)=>{const a=new C(b.buffer.slice(b.byteOffset+o,b.byteOffset+o+k*4));o+=k*4;return a;};
let t0=0,t1=0,t2=0;
for(let i=0;i<n;i++){
 const nv=u32(),ni=u32(),e0=f32(),e1=f32(),wn=f32(),wu=f32();
 const P=grab(Float32Array,nv*3),A=grab(Float32Array,nv*5),I=grab(Uint32Array,ni);
 const go=(I,e,fl)=>{if(I.length<36)return I;const [r]=S.simplifyWithAttributes(I,P,3,A,5,[wn,wn,wn,wu,wu],null,0,e,['ErrorAbsolute',...fl]);return r;};
 const a=go(I,e0,['Permissive']);let c=go(a,e1,['Permissive','Prune']);
 t0+=ni/3;t1+=a.length/3;t2+=c.length/3;
 const h=Buffer.alloc(8);h.writeUInt32LE(a.length,0);h.writeUInt32LE(c.length,4);out.push(h,Buffer.from(new Uint32Array(a).buffer),Buffer.from(new Uint32Array(c).buffer));
}
fs.writeFileSync(process.argv[3],Buffer.concat(out));console.log('triangles',t0,'near',t1,'far',t2);
