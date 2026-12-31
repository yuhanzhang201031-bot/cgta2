import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {buildWorld} from '../src/shared/world';
import {MAPS} from '../src/shared/maps';
import { Environment3D } from '../src/client/render/env';
import { OrthoStudy } from '../src/client/render/ortho';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
const w=buildWorld(MAPS.find(m=>m.id==='metro')!,true);
const other=Object.assign(Object.create(w),{def:{...w.def,id:'alpine'}});
const build=(world:typeof w)=>{
 const env=Object.assign(Object.create(Environment3D.prototype),{group:new T.Group(),w:world,materials:[]});
 env.buildBridges();env.group.updateMatrixWorld(true);
 const meshes:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]=[];
 env.group.traverse((o:T.Object3D)=>{if((o as T.Mesh).isMesh && o.name!=='Causeway · roadside barrier'&&o.name!=='Metro · mainland ramp rail')/* metro-only rail added later (metroRampRail.ts) */meshes.push(o as typeof meshes[number])});
 return meshes;
};
const before=build(other),after=build(w), wet:number[]=[];
assert.equal(after.length,before.length);
for(let i=0;i<before.length;i++){
 const a=before[i],b=after[i];
 assert.deepEqual([...b.geometry.attributes.position.array],[...a.geometry.attributes.position.array]);
 assert.deepEqual(b.matrixWorld.elements,a.matrixWorld.elements);
 assert.equal(b.geometry.index?.count,a.geometry.index?.count);
 assert.deepEqual(b.userData,a.userData);
 assert.equal(b.castShadow,a.castShadow);
 if(b.material.map){
  wet.push(i); const {position, uv}=b.geometry.attributes;
  const y=b.getWorldPosition(new T.Vector3()).y;
  assert(b.userData.support.floor<0 && !b.userData.support.end);
  for(let j=0;j<position.count;j++){
   assert(Math.abs(uv.getY(j)*160-128-position.getY(j)-y)<.00002);
   assert(uv.getX(j)>=0&&uv.getX(j)<=1);
   assert(uv.getY(j)>=0&&uv.getY(j)<=1);
  }
 }else{
  assert.equal(b.material.color.getHex(),a.material.color.getHex());
  assert.deepEqual([...b.geometry.attributes.uv.array],[...a.geometry.attributes.uv.array]);
 }
}
assert(wet.length>=8&&wet.length<=18);
const sample=after[wet[Math.floor(wet.length/2)]];
assert(wet.every(i=>after[i].material===sample.material));
const p=sample.getWorldPosition(new T.Vector3());
const sides:any[]=[];
const proof=createCanvas(1080,465),inset=proof.getContext('2d');
inset.fillStyle='#182731';inset.fillRect(0,0,1080,465);
inset.fillStyle='#ecf1ee';inset.font='bold 22px sans-serif';
inset.fillText('COASTAL METROPOLIS   /   CAUSEWAY MATERIAL ABOVE THE WATERLINE',24,38);
for(const [n,list]of [before,after].entries()){
 const root=new T.Group();
 const candidate=list[wet[Math.floor(wet.length/2)]].clone();
 // Clip the isolated comparison geometry at the existing water plane.
 // Preserve the exact original side surface and the world-height UV.
 candidate.geometry=candidate.geometry.clone();
 const {position,uv}=candidate.geometry.attributes;
 for(let i=0;i<position.count;i++)if(position.getY(i)+p.y<0){
  position.setY(i,-p.y);
  if(n)uv.setY(i,128/160);
 }
 candidate.matrix.copy(list[wet[Math.floor(wet.length/2)]].matrixWorld);
 candidate.matrix.setPosition(0,p.y,0);candidate.matrixAutoUpdate=false;
 root.add(candidate);
 const c=createCanvas(510,354),g=c.getContext('2d');
 g.fillStyle='#8eabbd';g.fillRect(0,0,510,354);
 new OrthoStudy(root,22,true).draw(c,{az:.65,elev:.13,zoom:.92});
 sides.push(g.getImageData(0,0,510,354).data);
 inset.drawImage(c,24+522*n,58);
 inset.fillStyle='#deebe7';inset.font='bold 18px sans-serif';
 inset.fillText(n?'AFTER  /  TIDE LINE AND CONCRETE RUNOFF':'BEFORE  /  UNIFORM DRY CONCRETE',24+522*n,438);
}
let pixels=0;for(let i=0;i<sides[0].length;i+=4)if(sides[0][i]!==sides[1][i]||sides[0][i+1]!==sides[1][i+1]||sides[0][i+2]!==sides[1][i+2])pixels++;
assert(pixels>3000);
console.log({supportsWithFinish:wet.length,draws:before.length,changedPixels:pixels,texture:[sample.material.map!.image.width,sample.material.map!.image.height]});
if(process.argv[2])writeFileSync(process.argv[2],proof.toBuffer('image/jpeg',92));
