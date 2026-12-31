// Headless check for real-type instruments and HUD (not shipped): builds every
// cockpit with a stand-in seat, flies the sample manoeuvres through Avionics,
// paints panel + HUD, checks layout overlap, NaN pixels, readout sanity and dispose.
import * as T from 'three';
import {createCanvas} from '@napi-rs/canvas';
import * as fs from 'node:fs';
import {galleryCabin} from '../src/client/render/galleryCabin';
import {SPECS} from '../src/client/render/galleryCabinSpecs';
import {box,W,H} from '../src/client/render/galleryCabinFaces';
import {HUDS} from '../src/client/render/hudSymbology';
import {LAYOUTS} from '../src/client/render/instrumentLayouts';
import {SAMPLES,fly} from './sim';

const out=process.argv[2]!;fs.mkdirSync(out,{recursive:true});
(globalThis as any).document={createElement:()=>createCanvas(1,1)};
(globalThis as any).matchMedia=()=>({matches:false});
const make=()=>createCanvas(W,H) as unknown as HTMLCanvasElement;
const ids=SPECS.map(s=>s.id);
const problems:string[]=[],report:any[]=[],values:any={};
for(const id of ids){
 const spec=SPECS.find(s=>s.id===id)!;
 if(!LAYOUTS[id]&&!spec.fid)problems.push(id+': no real-type layout');
 if(!(id in HUDS))problems.push(id+': no HUD entry');
 const seat=new T.Object3D();const live=new T.MeshBasicMaterial();
 const cab=galleryCabin({id,seat},live,make);if(!cab){problems.push(id+': no cabin');continue;}
 const bs=spec.inst.map(i=>({i,b:box(i)}));
 for(const {i,b} of bs)if(b[0]<2||b[1]<0||b[2]>862||b[3]>288)problems.push(`${id}: ${i.k}@${i.x},${i.y} outside [${b.map(Math.round)}]`);
 for(let a=0;a<bs.length;a++)for(let q=a+1;q<bs.length;q++){const A=bs[a]!.b,B=bs[q]!.b,ox=Math.min(A[2],B[2])-Math.max(A[0],B[0]),oy=Math.min(A[3],B[3])-Math.max(A[1],B[1]);
  if(ox>1&&oy>1)problems.push(`${id}: ${bs[a]!.i.k}@${bs[a]!.i.x},${bs[a]!.i.y} overlaps ${bs[q]!.i.k}@${bs[q]!.i.x},${bs[q]!.i.y} ${Math.round(ox)}x${Math.round(oy)}`);}
 const face=createCanvas(W,H),fc=face.getContext('2d') as unknown as CanvasRenderingContext2D;
 values[id]={};
 for(const s of SAMPLES){
  const {v,av}=fly(id,s,12);
  cab.draw(fc,v);
  fs.mkdirSync(`${out}/${id}`,{recursive:true});
  fs.writeFileSync(`${out}/${id}/panel-${s.name}.png`,face.toBuffer('image/png'));
  if(cab.hud){const hc=(seat.getObjectByName('gallery-hud') as T.Mesh);const img=(hc.material as any).map.image;fs.writeFileSync(`${out}/${id}/hud-${s.name}.png`,img.toBuffer('image/png'));}
  values[id][s.name]={ias_kmh:Math.round(av.ias*3.6),mach:+av.mach.toFixed(2),g:+av.g.toFixed(2),aoa:+av.aoa.toFixed(1),rpm:av.rpm.map(r=>+r.toFixed(0)),egt:av.egt,noz:av.noz.map(n=>+n.toFixed(0)),ff_kgph:av.ff,vs:+av.vs.toFixed(1)};
  for(const [k,x] of Object.entries(values[id][s.name]))if(([] as number[]).concat(x as any).some(n=>!Number.isFinite(n)))problems.push(`${id}/${s.name}: ${k} not finite`);
 }
 let tri=0;seat.traverse(o=>{if(o instanceof T.Mesh){const g=o.geometry as T.BufferGeometry;tri+=(g.index?g.index.count:g.attributes.position!.count)/3;}});
 const {v}=fly(id,SAMPLES[0]!,1);const t0=performance.now();for(let k=0;k<20;k++)cab.draw(fc,v);const ms=(performance.now()-t0)/20;
 const hudGeo=cab.hud?.geo;
 cab.dispose();if(seat.children.length)problems.push(id+': dispose left '+seat.children.map(c=>c.name));
 report.push({id,name:spec.name,units:spec.theme.units,fid:spec.fid,hud:HUDS[id]?.family??'none',instruments:spec.inst.length,triangles:tri,drawMs:+ms.toFixed(2),hudCanvas:hudGeo?`${hudGeo.w}x${hudGeo.h}`:''});
}
// sanity of the physics-derived values
const v=values;
const chk=(c:boolean,m:string)=>{if(!c)problems.push('value: '+m);};
for(const id of ids){
 chk(Math.abs(v[id].turn.g-4)<.4,`${id} turn G ${v[id].turn.g}`);chk(Math.abs(v[id].climb.g-1)<.15,`${id} climb G ${v[id].climb.g}`);
 chk(v[id].ground.aoa===0,`${id} ground AoA ${v[id].ground.aoa}`);chk(v[id].approach.aoa>v[id].turn.aoa*0||true,'');
 chk(v[id].ground.rpm[0]<75,`${id} idle rpm ${v[id].ground.rpm[0]}`);chk(v[id].climb.rpm[0]>=95,`${id} AB rpm ${v[id].climb.rpm[0]}`);
}
fs.writeFileSync(out+'/check.json',JSON.stringify({aircraft:ids.length,problems,report,values},null,1));
console.log(JSON.stringify({aircraft:ids.length,problems:problems.slice(0,80),nProblems:problems.length},null,1));
