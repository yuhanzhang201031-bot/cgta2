import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {createModel} from '../src/client/render/models';
import {practiceAircraft} from '../src/client/flightRoster';
const context=new Proxy({
  createImageData:(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),
  getImageData:(_x:number,_y:number,w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),
  measureText:(s:string)=>({width:s.length*7}),
  createLinearGradient:()=>({addColorStop:()=>{}}),createRadialGradient:()=>({addColorStop:()=>{}}),
},{get:(o,k)=>Reflect.get(o,k)??(()=>{})});
Object.assign(globalThis,{window:globalThis,
  document:{documentElement:{dataset:{}},createElement:()=>({width:1,height:1,getContext:()=>context})},
  localStorage:{getItem:()=>null,setItem:()=>{}},
});
const hash=(a:ArrayBufferView)=>createHash('sha256').update(new Uint8Array(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
const census=(group:T.Object3D)=>{
  const map:string[]=[];let calls=0,triangles=0;
  group.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    const g=o.geometry as T.BufferGeometry;
    calls++;triangles+=(g.index?.count??g.attributes.position.count)/3;
    map.push(hash(g.attributes.position.array));
  });return {calls,triangles,signature:hash(Buffer.from(map.join(',')))};
};
for(const id of ['su35','su27','j16','j20','f14d']){
  assert(practiceAircraft.some(a=>a.id===id));
  const air=createModel(id,'factory',true,false);
  assert(air.cockpit&&air.canopyHinge&&air.canopy&&air.canopyHinge.parent===air.canopy);
  assert.equal(air.storeInfo?.code,'');
  assert(air.storeInfo!.drawn.every(n=>n===0));
  const gl=air.canopyHinge.children.find((o):o is T.Mesh<T.BufferGeometry,T.MeshPhysicalMaterial> =>
    o instanceof T.Mesh && o.material instanceof T.MeshPhysicalMaterial);
  assert(gl&&gl.material.transparent&&gl.renderOrder===2);
  const near=census(air.lod[0]),far=census(air.lodFar[0]),p=gl.geometry.attributes.position,
    bodyShape=hash(p.array);
  if(id==='su35'){
    assert.equal(bodyShape,'03bcd963062c4fef89072bc407d290085205a702b2c591faabcddd70e56eced0');
    assert.equal(p.count,437);
    assert.equal(gl.material.opacity,.55); assert.equal(gl.material.roughness,.16);
    assert(gl.geometry.attributes.color.array.every(Number.isFinite));
    assert.equal(near.triangles,31005); assert.equal(far.triangles,1458);
  }
  assert.equal(p.count,437);
  console.log(JSON.stringify({id,practicePayload:0,glazingShape:bodyShape,near,far}));
}
