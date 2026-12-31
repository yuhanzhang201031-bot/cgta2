/** Run with Node in the v0 directory tree, or pass the path to three.module.js. */
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {catalogItem,createType15} from './index.mjs';
const T=await import(process.argv[2]?pathToFileURL(process.argv[2]).href:'three');
assert.equal(catalogItem.id,'f27-ztq15');
assert.throws(()=>createType15(T,{switchAt:-5}),RangeError);
const {root,near,far,dispose}=createType15(T);
const scene=new T.Scene(),camera=new T.PerspectiveCamera();
scene.add(root);
const hash=data=>createHash('sha256').update(data).digest('hex');
const id=mesh=>hash(new Uint8Array(mesh.geometry.attributes.position.array.buffer));
const count=mesh=>mesh.geometry.attributes.position.count/3;
for(const mesh of [near,far]){
  const g=mesh.geometry;
  const {position,normal,uv,color}=g.attributes;
  assert.ok(Number.isInteger(count(mesh)));
  for(const attr of [position,normal,uv,color]){
    assert.equal(attr.count,position.count);
    assert.ok(attr.array.every(Number.isFinite));
  }
  for(let i=0;i<normal.count;i++){
    assert.ok(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<.0001);
  }
  assert.ok(uv.array.every(x=>x>=0&&x<=1));
  assert.ok(g.boundingBox.min.y>=0 && g.boundingBox.min.y<.05);
  assert.ok(g.boundingSphere.radius>0);
  console.log(mesh.name,count(mesh),'triangles',id(mesh));
}
assert.ok(count(far)<count(near)*.15);
assert.equal(near.material,far.material);
const map=near.material.map;
assert.equal(map.image.width,1024);
assert.equal(map.image.height,1024);
assert.ok(map.image.data.every((x,i)=>i%4!==3||x===255));
console.log('atlas',hash(map.image.data));
const again=createType15(T);
assert.equal(hash(again.near.material.map.image.data),hash(map.image.data));
assert.equal(id(again.near),id(near));
assert.equal(id(again.far),id(far));
again.dispose();
for(const [z,wantNear] of [[12,true],[26,false],[23,false],[21,true],[24,false],[10,true]]){
  camera.position.set(0,0,z);
  camera.updateMatrixWorld();root.updateMatrixWorld();root.update(camera);
  assert.equal(near.visible,wantNear);
  assert.equal(far.visible,!wantNear);
}
let n=0;
for(const obj of [near.geometry,far.geometry,near.material,map])obj.addEventListener('dispose',()=>n++);
dispose();dispose();
assert.equal(n,4);assert.equal(scene.children.length,0);
console.log('OK · geometry, deterministic print, LOD and release');
