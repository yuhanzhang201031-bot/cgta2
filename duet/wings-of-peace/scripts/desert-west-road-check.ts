import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {MAPS} from '../src/shared/maps';
import {buildWorld,segParam,type World} from '../src/shared/world';
import {dressDesertWestRoad,WEST_CANYON_NAME} from '../src/client/render/desertWestRoad';
const hashes=(w:World)=>[w.heights,w.surf].map(a=>createHash('sha256').update(
  new Uint8Array(a.buffer,a.byteOffset,a.byteLength)).digest('hex'));
const worldState=(w:World)=>[hashes(w),JSON.stringify([w.roads,w.bridges,w.tunnels,w.airfields,w.buildings,w.landmarks])];
const clearance=(x:number,z:number,w:World)=>Math.min(...w.roads.flatMap(r=>r.pts.slice(1).map(([bx,bz],i)=>{
  const [ax,az]=r.pts[i],q=segParam(x,z,ax,az,bx,bz);
  return (q.t<=0?Math.hypot(x-ax,z-az):q.t>=1?Math.hypot(x-bx,z-bz):q.d)-r.width*.5;
})));
for(const def of MAPS)for(const decor of [false,true]){
  const w=buildWorld(def,decor);
  const route=()=>Array.from({length:3001},(_,i)=>[-1380+i*.032,-992+Math.sin(i/3001*Math.PI)*19])
    .map(([x,z])=>w.vehicleGroundAt(x,z));
  const before=worldState(w),contact=route();
  if(def.id!=='desert'){assert.equal(dressDesertWestRoad(w),undefined);continue;}
  for(const low of [false,true]){
    const r=dressDesertWestRoad(w,low);assert(r);assert.equal(r.name,WEST_CANYON_NAME);
    assert(!r.castShadow && r.receiveShadow && !r.geometry.index && !r.material.map);
    const g=r.geometry,p=g.attributes.position,n=g.attributes.normal;
    assert.equal(p.count/3,low?1290:1920);
    let min=Infinity,lowest=Infinity,highest=-Infinity;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),h=p.getY(i)-w.heightAt(x,z);
      assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.00001);
      assert([x,h,z].every(Number.isFinite));min=Math.min(min,clearance(x,z,w));
      lowest=Math.min(lowest,h);highest=Math.max(highest,h);
    }
    assert(min>2.5);
    assert(lowest>-.35&&highest<2.7);
    assert.deepEqual(route(),contact);assert.deepEqual(worldState(w),before);
    console.log({low,decor,batches:1,triangles:p.count/3,minRoadEdgeClearance:+min.toFixed(1),
      heightRange:[+lowest.toFixed(2),+highest.toFixed(2)],contactSamples:contact.length});
    g.dispose();r.material.dispose();
  }
  // If an authored road is later moved into the decoration footprint,
  // the decoration opts out, not the road.
  w.roads.push({pts:[[-1380,-985],[-1315,-1001]],kind:'road',width:50});
  assert.equal(dressDesertWestRoad(w),undefined);
}
