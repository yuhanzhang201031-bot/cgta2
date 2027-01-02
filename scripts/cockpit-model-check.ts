/** Converted cockpits (cockpitModel.ts): files read back whole, every moving part follows the flight data, nothing blocks the
 * sight, and both versions stay within their budget. Needs no canvas.   node scripts/run-check.mjs scripts/cockpit-model-check.ts */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {buildCockpitModel} from '../src/client/render/cockpitModel';
// the property plate paints on a canvas: a pen that does nothing
const pen=new Proxy({},{get:(_,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):()=>undefined,set:()=>true});
(globalThis as any).document??={createElement:()=>({width:0,height:0,getContext:()=>pen})};
const DIR=new URL('../src/client/render/cockpitModels/',import.meta.url).pathname.replace(/^.*?src\//,process.cwd()+'/src/'),live=new T.Texture();
const av=(k:number)=>({ias:120+200*k,tas:300,mach:.5+k,vs:-20+60*k,aoa:2+12*k,g:1+4*k,gMax:5,gMin:0,rpm:[60+35*k,60+35*k],egt:[400+350*k,400+350*k],noz:[0,0],ff:3000,fuel:2000+5000*k,fuelCap:9400,engines:2,ab:false,brk:false,ground:false,fpa:0,drift:0,agl:100+1000*k,hasAB:true,tLimit:900});
for(const [id,near,far] of [['su27',90000,32000]] as const)for(const low of [false,true]){
 const f=readFileSync(`${DIR}fg-${id}${low?'-low':''}.bin`),raw=gunzipSync(f),m=buildCockpitModel(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength) as ArrayBuffer,{width:4,height:4} as unknown as TexImageSource,low,live);
 assert(m.triangles<(low?far:near),`${id}: ${m.triangles} triangles`);assert(f.length<(low?6.5e5:1.6e6),`${id}: ${f.length} bytes`);
 assert(m.meta.credit.license&&m.meta.credit.commit.length===40,id+' has no credit');
 const meshes:T.Mesh[]=[];m.group.traverse(o=>{if((o as T.Mesh).isMesh)meshes.push(o as T.Mesh);});
 for(const q of meshes){const p=q.geometry.attributes.position!.array;for(let i=0;i<p.length;i++)assert(Number.isFinite(p[i]!)&&Math.abs(p[i]!)<2.5,`${id} ${q.name}: corner ${i}`);}
 // every group answers to the flight data
 const mv=meshes.find(q=>q.name==='cockpit-model-moving-solid')!,P=mv.geometry.attributes.position!.array,f0={speed:180,y:800,pitch:0,roll:0,yaw:.3,thr:.1,gear:false,av:av(0)},f1={speed:420,y:7300,pitch:.3,roll:.6,yaw:1.4,thr:1,gear:true,av:av(1)};
 m.update(f0 as never);const a=P.slice();m.update(f1 as never);let moved=0;for(let i=0;i<P.length;i+=3)if(Math.abs(P[i]!-a[i]!)+Math.abs(P[i+1]!-a[i+1]!)+Math.abs(P[i+2]!-a[i+2]!)>1e-4)moved++;
 assert(moved>P.length/3*.6,`${id}: only ${moved} of ${P.length/3} moving corners moved`);
 // needles against the marks of their dials: degrees clockwise from rest, as the pilot sees them
 if(id==='su27'){
  const op=(n:string)=>m.meta.groups.find(g=>g.name===n)!.ops[0]!,at=(n:string,v:number)=>{const t=op(n).tab!;for(let i=1;i<t.length;i++)if(v<=t[i]![0]){const [a,b]=t[i-1]!,[c,d]=t[i]!;return b+(d-b)*(v-a)/(c-a);}return t[t.length-1]![1];};
  const near=(a:number,b:number,what:string)=>assert(Math.abs(a-b)<3,`${id} ${what}: ${a} for ${b}`);
  const ralt=op('rdr.altimtr.needle').tab!;for(let i=1;i<ralt.length;i++)assert(ralt[i]![1]>ralt[i-1]![1],`${id}: radio altimeter runs back at ${ralt[i]![0]} m`);
  near(at('G-indic-Gload-needle',9),-113,'9 g');near(at('DA-200.Needle2',50*3.28084),78.7,'50 m/s climb');near(at('Turbine-Needle-right',600*1.8+32),131,'600 C');
  assert(op('DA-200.Needle1').f!*op('DA-200.Needle1').a[2]!>0,id+': turn needle leans away from the turn');
 }
 // the view ahead is open: no solid part within 4 degrees of straight ahead, sight glass aside
 const eye=new T.Vector3(0,.038,0);m.group.updateMatrixWorld(true);
 for(const [x,y] of [[0,0],[.05,0],[-.05,0],[0,.05],[0,-.05],[.3,.1],[-.3,.1]] as const){const r=new T.Raycaster(eye,new T.Vector3(x,y,1).normalize(),.05,2),hit=r.intersectObjects(meshes.filter(q=>/solid/.test(q.name)),false)[0];assert(!hit,`${id}: view blocked at ${x},${y}`);}
 assert(m.hud,'no sight');const top=(m.hud.position.y+m.hud.userData.h/2-eye.y)/m.hud.position.z,bot=(m.hud.position.y-m.hud.userData.h/2-eye.y)/m.hud.position.z;assert(top>.04&&bot<-.08,`${id}: sight glass off the line of sight`);
 console.log(`${id}${low?' low':''}: ${m.triangles} triangles, ${(f.length/1e6).toFixed(2)} MB, ${meshes.length} draws, ${m.meta.groups.length} moving groups`);m.dispose();
}
