import {strict as A} from 'node:assert';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {roadTexture} from '../src/client/render/textures';
import {Environment3D} from '../src/client/render/env';
import {MAPS} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {PRESETS} from '../src/client/settings';

const req=createRequire(import.meta.url);
const {createCanvas}=req('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const art=new Map<string,Uint8ClampedArray>(), changedCenters:number[]=[];
const W=128,H=512;
for(const kind of ['road','street','highway','dirt'] as const){
 const tex=roadTexture(kind), can=tex.image;
 A.equal(tex,roadTexture(kind),'texture must remain shared');
 A.equal(tex.wrapT,T.RepeatWrapping);A.equal(tex.wrapS,T.RepeatWrapping);
 A.equal(tex.generateMipmaps,true);A.equal(tex.colorSpace,T.SRGBColorSpace);
 A.equal(can.width,W);A.equal(can.height,H);
 const data=can.getContext('2d').getImageData(0,0,W,H).data as Uint8ClampedArray;
 const r=(x:number,y:number)=>data[(x+W*y)*4];
 const mean=(x:number,y:number)=>{let v=0;for(let a=-2;a<=2;a++)for(let b=-6;b<=6;b++)v+=r(x+a,y+b);return v/65;};
 const proposals= kind==='street'?[[.285,.28],[.683,.74],[.803,.53]]:[[.257,.73],[.711,.351]];
 if(kind!=='dirt') for(const [u,v] of proposals){
  const x=Math.floor(u*W),y=Math.floor(v*H), outside=Math.round(.115*H);
  const contrast=(mean(x,y-outside)+mean(x,y+outside))/2-mean(x,y);
  A(contrast>4,kind+': patched aggregate not distinct '+contrast);
  changedCenters.push(contrast);
 }
 for(const [x,y] of [[4,38],[64,25],[123,477]]){
  if(kind!=='dirt')A(r(x,y)>145,'road stripe faded');
 }
 A(data.every((v,i)=>i%4!==3||v===255),'unexpected decal transparency');
 art.set(kind,data);
}
const counts:Record<string,number>={};
for(const def of MAPS){
 const w=buildWorld(def,true), original=JSON.stringify([w.roads,w.piers,w.bridges,w.airfields]), heights=w.heights.slice();
 const e=new Environment3D(w,{...PRESETS.low,preset:'low'},false,w);
 const installed=new Map(w.roads.map(r=>[roadTexture(r.kind),r.kind]));let count=0;
 for(const obj of e.tiles.map(t=>t.obj)){
  const m=obj as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
  if(!m.material?.map||!installed.has(m.material.map)||!m.geometry.hasAttribute('keepStripe'))continue;
  A(m.geometry.hasAttribute('uv'));A(m.geometry.getAttribute('position').count>0);
  count++;
 }
 A(count>0);counts[def.id]=count;
 A.equal(JSON.stringify([w.roads,w.piers,w.bridges,w.airfields]),original);
 A.deepEqual(w.heights,heights);e.dispose();
}
console.log({counts,repairCenterContrast:changedCenters.map(x=>+x.toFixed(1)),textures:art.size});
