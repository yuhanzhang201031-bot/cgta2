/** Display-only colour smoke. Requires @napi-rs/canvas, never a GPU. */
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import * as T from 'three';
import {SHIPS,AIRCRAFT,TANKS,isNaval,isAir}from '../src/shared/vehicles';
import {skinsFor}from '../src/shared/skins';
import {skinMaterial} from '../src/client/render/skins';
import {surfaces,toLinear,studioPrint,hangarLights,softboxes}from '../src/client/render/atelier';
import {createModel,disposeModel}from '../src/client/render/models';
import {airStudyModel,studioPose}from '../src/client/render/airStudyMesh';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
assert(toLinear[0]===0&&toLinear[255]===1);
assert(toLinear.every((value,i)=>i===0||value>toLinear[i-1]));
assert(studioPrint.every((value,i)=>i===0||value>=studioPrint[i-1]));
assert(studioPrint[0]>=16&&studioPrint[studioPrint.length-1]<255);
assert(surfaces.ground.rough>surfaces.ship.rough&&surfaces.ship.rough>surfaces.air.rough);
const env=softboxes();
assert.equal(env.children.length,3);
for(const mesh of env.children){
 assert(mesh instanceof T.Mesh);assert(mesh.material instanceof T.MeshBasicMaterial);
 mesh.geometry.dispose();mesh.material.dispose();
}
const rig=hangarLights();
const palettes=new Set<T.Texture>();
const rows=[];
let appearances=0,mats=0;
for(const v of [...SHIPS,...AIRCRAFT,...TANKS]){
 const family=isNaval(v.cls)?'ship':isAir(v.cls)?'air':'ground';
 const p=surfaces[family];
 rig.set(family,v.size);
 const c=rig.sun.shadow.camera;
 assert(c.near>0&&c.far>c.near&&c.right>0&&c.left<0);
 assert(c.projectionMatrix.elements.every(Number.isFinite));
 assert(rig.edge.intensity>0&&rig.bounce.intensity>0);
 for(const s of skinsFor(v)){
  const m=skinMaterial(v,s),t=m.map;
  assert.equal(m,skinMaterial(v,s));
  assert(t&&t.colorSpace===T.SRGBColorSpace);
  if(s==='factory'){
   assert.equal(m.roughness,p.rough);assert.equal(m.metalness,p.metal);
   assert.equal(m.envMapIntensity,p.reflection);
  }
  palettes.add(t);mats++;
  const img=t.image as HTMLCanvasElement;
  const rgba=img.getContext('2d')!.getImageData(0,0,img.width,img.height).data;
  let r=0,g=0,b=0,n=0;
  for(let i=0;i<rgba.length;i+=4*43){r+=rgba[i];g+=rgba[i+1];b+=rgba[i+2];n++;}
  r/=n;g/=n;b/=n;
  assert(r>14&&g>14&&b>14&&r<248&&g<248&&b<248, v.id+' '+s);
  if(s==='ocean'){
   assert(b>121&&r>60&&b>g&&g>r);
   const view=airStudyModel(v.id,s),canvas=createCanvas(512,304),ctx=canvas.getContext('2d');
   view.model.draw(canvas,studioPose('gallery',true));
   const px=ctx.getImageData(0,0,512,304).data;
   let y=0,opaque=0;
   for(let i=0;i<px.length;i+=4)if(px[i+3]){y+=.2126*px[i]+.7152*px[i+1]+.0722*px[i+2];opaque++;}
   assert(opaque>5000&&y/opaque>75&&y/opaque<155);
   rows.push({id:v.id,paint:s,avgPaintRgb:[r,g,b].map(Math.round),cpuY:+(y/opaque).toFixed(2)});
  }
  if(s==='factory'||s==='carrier35'){
   const model=createModel(v.id,s);assert.equal(model.root.userData.studio,family);
   disposeModel(model);appearances++;
  }
 }
}
// 61: the count in the V165 source as delivered (two more appearances than when this check was written)
assert.equal(rows.length,4);assert.equal(appearances,61);
const report={appearances,paintCombos:mats,sharedPaintTextures:palettes.size,ocean:rows,scope:'material setup and CPU gallery, not WebGL'};
console.log(JSON.stringify(report));
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n');

