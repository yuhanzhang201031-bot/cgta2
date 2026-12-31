import assert from 'node:assert/strict';
import * as T from 'three';
import {createHash} from 'node:crypto';
import {buildWorld,type World} from '../src/shared/world';
import {MAPS} from '../src/shared/maps';
import {pocketParks,parkPath} from '../src/client/street/pocketParks';
import {streetReserve} from '../src/client/street/grid';
import {gardenIslands} from '../src/client/street/metroGarden';
import {planStreets} from '../src/client/street/routes';
import {MetroGatePlanting} from '../src/client/street/metroGatePlanting';

function shape(w:World){
 return [w.heights,w.surf].map(a=>createHash('sha256').update(new Uint8Array(a.buffer,a.byteOffset,a.byteLength)).digest('hex'))
  .concat(JSON.stringify([w.roads,w.bridges,w.buildings,w.trees,w.rocks]));
}

const wDef=MAPS.find(m=>m.id==='metro')!;
for(const def of MAPS.filter(m=>m!==wDef)){
 const w=buildWorld(def,false),r=streetReserve(w,false);
 assert.equal(MetroGatePlanting.create(w,r,pocketParks(w),[],false),undefined);
}
for(const decor of [false,true])for(const solo of [false,true]){
 const w=buildWorld(wDef,decor),parks=pocketParks(w),reserve=streetReserve(w,solo);
 const routeDigest=()=>createHash('sha256').update(JSON.stringify(planStreets(streetReserve(w,solo),solo,.85))).digest('hex');
 planStreets(reserve,solo,.85);
 const base=shape(w),routes=routeDigest(),
  route=()=>Array.from({length:1441},(_,i)=>[1050,970,1012].map(x=>w.vehicleGroundAt(x,-310+i*.05)));
 const heights=route();
 for(const low of [false,true]){
  const g=MetroGatePlanting.create(w,reserve,parks,gardenIslands(w,reserve,parks,low),low);
  assert(g);
  const p=g.mesh.geometry.attributes.position,n=g.mesh.geometry.attributes.normal,c=g.mesh.geometry.attributes.color;
  assert.equal(p.count,n.count);assert.equal(c.count,p.count);
  const m=g.mesh,view=(x:number,z=0)=>g.update(new T.Vector3(g.site.x+x,g.site.y+1,g.site.z+z));
  view(180);assert(m.visible);
  view(182);assert(!m.visible);
  view(68);assert(m.visible);assert.equal(m.geometry.drawRange.start,0);assert.equal(m.geometry.drawRange.count,g.farCount);
  view(9);assert(m.visible);assert.equal(m.geometry.drawRange.start,low?0:g.farCount);assert.equal(m.geometry.drawRange.count,low?g.farCount:g.nearCount);
  let path=Infinity,max=0,min=100;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);assert([x,y,z].every(Number.isFinite));
   const h=y-w.heightAt(x,z);max=Math.max(max,h);min=Math.min(min,h);
   path=Math.min(path,parkPath(x-g.site.park.x,z-g.site.park.z,g.site.park.style));
   assert(!reserve.paved(x,z,.8));assert(!reserve.obstacle(x,z,.32));
   assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.001);
  }
  assert(min>-.04&&max<4&&path>4.4);
  assert(g.farCount/3<450&&g.nearCount/3<4500);
  assert.deepEqual(shape(w),base);assert.equal(routeDigest(),routes);
  assert.deepEqual(route(),heights);
  const parent=new T.Group().add(g.mesh);g.dispose();assert.equal(parent.children.length,0);
  console.log({decor,solo,low,maxHeight:+max.toFixed(2),pathClearance:+path.toFixed(2),farTriangles:g.farCount/3,
    nearTriangles:g.nearCount/3,batches:1,untouchedVehicleContact:heights.flat().length});
 }
}
