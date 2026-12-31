/**
 * Reproducible offline model checks. Optional test dependency: @napi-rs/canvas.
 * The counts below describe geometry, not FPS, recorded GPU draws or timestamps.
 */
import { strict as assert } from 'node:assert';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {isWorkboat} from '../src/shared/fleet';
import {SHIPS, ALL_VEHICLES,isAir} from '../src/shared/vehicles';
import {createModel,disposeModel} from '../src/client/render/models';
import {updateShipLod} from '../src/client/render/shipLod';
import {VESSELS,STUDIES} from '../src/client/render/register';
import {PHOTOS} from '../src/client/render/photos';
import {OrthoStudy} from '../src/client/render/ortho';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{createElement:()=>createCanvas(1,1)}});
const count=(m:ReturnType<typeof createModel>)=>{
 let triangles=0,meshes=0,indices=0;
 m.root.updateMatrixWorld(true);
 m.root.traverseVisible(o=>{
  const a=o as T.Mesh<T.BufferGeometry,T.Material>;
  if(!a.isMesh||!a.material?.visible)return;
  indices+=a.geometry.index?.count??a.geometry.attributes.position.count;meshes++;
 });
 triangles=indices/3;
 assert(Number.isSafeInteger(triangles)&&triangles>0&&meshes>0);
 return {triangles,meshes};
};
const seen=new Set<T.BufferGeometry>();
const bytes=(g:T.BufferGeometry)=>{
 if(!g||seen.has(g))return 0;
 seen.add(g);
 let n=g.index?.array.byteLength??0;
 for(const a of Object.values(g.attributes)){
    n+=a.array.byteLength;
    assert.equal(a.count,g.attributes.position.count);
    for(let i=0;i<a.array.length;i++)if(!Number.isFinite(a.array[i]))throw new Error('Invalid vertex');
 }
 if(g.index)for(const v of g.index.array)if(v>=g.attributes.position.count)throw new Error('Invalid index');
 return n;
};
const log:any[]=[];
for(const def of SHIPS){
 const m=createModel(def.id),near=count(m);
 const refit=m.root.userData.boatyard;
 if(!isWorkboat(def.id)){
  assert.equal(refit?.id,def.id,'Missing refit: '+def.id);
  assert(refit.triangles>450);
 }else{assert.equal(m.mounts.length,0);assert.equal(m.radars.length,0);}
 if(def.id==='sh_auriga'||def.id==='sh_headland')assert(m.root.userData.science,'No science module');
 let storage=0;m.root.traverse(o=>{
  const mesh=o as T.Mesh;
  if(!mesh.isMesh)return;
  storage+=bytes(mesh.geometry);
  for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
    if(mat.userData.weather)assert(mesh.geometry.attributes.aH,'Missing height input: '+def.id);
    if((mat as T.MeshStandardMaterial).map)assert(mesh.geometry.attributes.uv,'Missing UV: '+def.id);
  }
 });
 assert(m.lod.length>0,'Ship LOD guard: '+def.id);
 const q='high';
 const view=(d:number,own=false)=>{updateShipLod(m,q,d,own);return count(m)};
 const medium=view(2500),distant=view(6400),own=view(6400,true);
 assert.deepEqual(own,near);
 assert.equal(distant.meshes,1);
 assert(medium.triangles<near.triangles);
 for(const quality of ['low','medium','high'] as const){
   for(let i=0;i<2;i++){
     updateShipLod(m,quality,7000);assert.equal(count(m).meshes,1);
     updateShipLod(m,quality,345);assert.deepEqual(count(m),near);
   }
 }
 let ref;
 if(VESSELS[def.id]){
  const spec=VESSELS[def.id];assert(PHOTOS[def.id]);
  for(const o of [m.horizon!.detail,m.horizon!.proxy]){
    const shell=o===m.horizon!.detail?m.root.userData.shell:(o as T.Mesh).geometry.userData.shell;
    const length=shell.length*o.scale.z, beam=shell.beam*o.scale.x;
    assert(Math.abs(length-spec.length)<1e-5&&Math.abs(beam-spec.beam)<1e-5,'Visual shell mismatch: '+def.id);
    assert(Math.abs(shell.center*o.scale.z+o.position.z)<1e-5);
    ref={length,beam,basis:spec.basis};
  }
 }
 const sw=new OrthoStudy(m.root,VESSELS[def.id]?.length??def.shape.L);
 const c=createCanvas(640,240);
 for(const [az,elev] of [[0,0],[Math.PI,0],[.8,.49],[0,Math.PI/2]]){
  sw.draw(c,{az,elev,fast:true});
  const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  let paint=0;for(let j=3;j<a.length;j+=4)if(a[j]>0)paint++;
  assert(paint>4000,'No profile: '+def.id);
 }
 if(['burke','type055','type45','atago','fremm'].includes(def.id)){
   const skin=createModel(def.id,'fleet');let markings=0,hidden=0;
   skin.root.traverse(o=>{if(o.userData.pennant){markings++;if(!o.visible)hidden++}});
   assert(markings===1&&hidden===1,'Pennant and fleet skin overlap');
   disposeModel(skin);
 }
 disposeModel(m);
 log.push({id:def.id,storage,near,medium,distant,ref,refit,science:m.root.userData.science});
}
// One close, five middle, six distant. A fixed rendering workload, not a
// simulated fight, with the same meshes, display settings and optical distance.
const sample=['sh_tico','sh_sejong','sh_sachsen','sh_sundog','sh_vesper','iowa','burke','type055','yamato','bismarck','atago','type45'];
const total=(rows:any[])=>rows.reduce((a,v)=>({triangles:a.triangles+v.triangles,meshes:a.meshes+v.meshes}),{triangles:0,meshes:0});
const metrics={
 ships:SHIPS.length,air:ALL_VEHICLES.filter(v=>isAir(v.cls)).length,
 verifiedSizes:log.filter(v=>v.ref).length,
 storage:log.reduce((a,v)=>a+v.storage,0),
 near:total(log.map(v=>v.near)),medium:total(log.map(v=>v.medium)),distant:total(log.map(v=>v.distant)),
 sample:total(sample.map((id,i)=>log.find(v=>v.id===id)[i===0?'near':i<=5?'medium':'distant']))
};
console.log(metrics);
assert.equal(metrics.ships,28);assert.equal(metrics.air,18);assert.equal(metrics.verifiedSizes,17);
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify({metrics,sample,log},null,2)+'\n');

