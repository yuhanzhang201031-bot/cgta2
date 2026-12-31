import assert from 'node:assert/strict';
import { PerspectiveCamera, Scene } from 'three';
import { createFieldArt, fieldArt } from './index.js';
import { cerca_madeira, arbustos } from './garden.js';

function sweep(garden) {
  let faces=0;
  for(const [xyz,indices] of garden){
    assert.equal(xyz.length%3,0);
    assert.equal(indices.length%3,0);
    assert(xyz.every(Number.isFinite));
    assert(indices.every(i=>Number.isInteger(i)&&i>=0&&3*i<xyz.length));
    faces+=indices.length/3;
  }
  return faces;
}
assert.equal(sweep(cerca_madeira),348);
assert.equal(sweep(arbustos),200);

function inspect(node){
  let faces=0, meshes=0;
  node.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry, p=g.getAttribute('position');
    assert(p.count>0 && p.array.every(Number.isFinite));
    for(const a of Object.values(g.attributes)){
      assert.equal(p.count,a.count);
      assert(a.array.every(Number.isFinite));
    }
    if(g.index) assert(g.index.array.every(i=>i<p.count));
    const n=g.index?.count??p.count;
    assert.equal(n%3,0);
    faces+=n/3;
    meshes++;
  });
  return {faces,meshes};
}
const cam=new PerspectiveCamera();
const scene=new Scene();
for(const light of ['day','dusk']){
  const art=createFieldArt({light});
  assert.equal(art.root.name,fieldArt.id);
  scene.add(art.root);
  const levels=[];
  for(const i of [0,1,2]){
    art.setDetail(i);
    assert.equal(art.level,i);
    const stats=inspect(art.root);
    const detail=inspect(art.display);
    console.log(light,i,{...stats,displayFaces:detail.faces});
    levels.push(stats.faces);
  }
  assert(levels[0]>levels[1] && levels[1]>levels[2]);
  assert.throws(()=>art.setDetail(-1),RangeError);
  art.setDetail('auto');
  // Include both boundaries in both directions and a transformed parent.
  art.root.position.set(19,-4,-9);
  art.root.scale.setScalar(1.75);
  for(const [distance,expected] of [[18,0],[46,0],[49,1],[84,1],[95,2],[83,2],[78,1],[44,1],[42,0]]){
    cam.position.set(19-7.5*1.75,-4+2*1.75,-9+1.75*(distance-3.5));
    art.update(cam);
    assert.equal(art.level,expected);
  }
  assert.equal(inspect(art.root).faces,levels[0]);
  let pending=0;
  art.root.traverse(node=>{
    if(node.isMesh) for(const item of [node.geometry,node.material]){
      pending++;
      item.addEventListener('dispose',()=>pending--);
    }
  });
  art.dispose();
  art.dispose();
  assert.equal(scene.children.length,0);
  assert.equal(pending,0);
}
const unlit=createFieldArt({rig:false,detail:2});
unlit.root.traverse(node=>assert(!node.isLight));
unlit.dispose();
console.log('OK • CC0 meshes, vertex data, LOD order, scaled distances, lights, release');
