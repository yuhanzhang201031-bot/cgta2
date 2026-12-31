/** CPU-only. On an authentic metro walking track, assert that the upgraded body
 * is really instanced and that all other per-preset bodies are left unchanged.
 * With an optional JSON path, export one real Stride pose for visual regression. */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {District} from '../src/client/street/district';
import {Traffic} from '../src/client/street/traffic';
import {walker} from '../src/client/street/art';
import {buildWorld} from '../src/shared/world';
import {MAP_BY_ID} from '../src/shared/maps';
import {PRESETS} from '../src/client/settings';
const count=(g:T.BufferGeometry)=>g.attributes.position.count/3;
const fallback=walker(1),detailed=walker(1,true);
assert(count(detailed)-count(fallback)<450);
for(const type of [0,2])for(const key of ['position','normal','color'])assert.deepEqual(walker(type).getAttribute(key).array,walker(type,true).getAttribute(key).array);
for(const key of ['position','normal','color'])assert(detailed.getAttribute(key).array.every(Number.isFinite));
const stats=[];
for(const preset of ['low','high'] as const){
 const w=buildWorld(MAP_BY_ID.metro,true),host=buildWorld(MAP_BY_ID.metro,false);
 const gfx={...PRESETS[preset],preset};
 const d=new District(w,gfx,host);
 const trails=d.traffic.routes.trails.filter(r=>r.walk&&r.type===1);assert(trails.length>0);
 let active=0;
 // Sample the real route pool with the normal street population present.
 for(const r of trails.slice(0,30)){
  const x=r.x+r.dx*r.length*r.phase,z=r.z+r.dz*r.length*r.phase;
  d.traffic.update(0,new T.Vector3(x,w.heightAt(x,z)+1.6,z),[]);
  const pool=d.traffic.pools.find(p=>p.node.name==='street/walkers-1')!.node;
  assert.equal(count(pool.geometry),count(preset==='low'?fallback:detailed));
  if(pool.count)active++;
 }
 assert(active);
 stats.push({preset,routes:trails.length,activeNearCamera:active,bodyTriangles:count(preset==='low'?fallback:detailed),batches:d.traffic.pools.length});
 if(preset==='high'&&process.argv[2]){
  // Use just one real route for an uncluttered same-camera geometric portrait.
  const r={...trails[0]},isolated=new Traffic(w,{trails:[r],bays:[],lamps:[]},gfx,new T.Group());
  const dt=0.24,u=(r.phase+dt*r.speed/r.length)%1,x=r.x+r.dx*r.length*u,z=r.z+r.dz*r.length*u;
  isolated.update(dt,new T.Vector3(x,w.heightAt(x,z)+1.6,z),[]);
  const body=isolated.pools.find(p=>p.node.name==='street/walkers-1')!.node;
  assert.equal(body.count,1);
  const m0=new T.Matrix4();body.getMatrixAt(0,m0);const inv=m0.clone().invert();
  const mesh=(baseline:boolean)=>{
   const positions:number[]=[],colors:number[]=[],normals:number[]=[];
   for(const pool of isolated.pools.map(p=>p.node)){
    if(!['street/walkers-1','street/stride-limbs','street/stride-shoes'].includes(pool.name))continue;
    const geo=baseline&&pool===body?fallback:pool.geometry;
    for(let k=0;k<pool.count;k++){
     const mat=new T.Matrix4();pool.getMatrixAt(k,mat);mat.premultiply(inv);
     const nm=new T.Matrix3().getNormalMatrix(mat);
     const tint=new T.Color(1,1,1);if(pool.instanceColor)pool.getColorAt(k,tint);
     for(let i=0;i<geo.attributes.position.count;i++){
      positions.push(...new T.Vector3().fromBufferAttribute(geo.attributes.position,i).applyMatrix4(mat).toArray());
      normals.push(...new T.Vector3().fromBufferAttribute(geo.attributes.normal,i).applyMatrix3(nm).normalize().toArray());
      colors.push(...new T.Color().fromBufferAttribute(geo.attributes.color,i).multiply(tint).toArray());
     }
    }
   }
   return {positions,colors,normals};
  };
  writeFileSync(process.argv[2],JSON.stringify({before:mesh(true),after:mesh(false)}));
 }
 d.dispose();
}
console.log(JSON.stringify(stats));
