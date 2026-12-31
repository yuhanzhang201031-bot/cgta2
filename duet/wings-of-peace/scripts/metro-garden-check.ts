/** Fixed city landscaping, not an extra map surface or a gameplay object. */
import {strict as a} from 'node:assert';
import * as T from 'three';
import {MAPS} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {PRESETS} from '../src/client/settings';
import {pocketParks,parkPath} from '../src/client/street/pocketParks';
import {MetroGarden} from '../src/client/street/metroGarden';
import {streetReserve} from '../src/client/street/grid';
import {planStreets} from '../src/client/street/routes';

const def=MAPS.find(x=>x.id==='metro')!,w=buildWorld(def,true),lots=pocketParks(w);
a.equal(lots.length,16);
for(const x of MAPS.filter(x=>x!==def))a.equal(pocketParks(buildWorld(x,true)).length,0);
const reserve=streetReserve(w,true),plans=planStreets(reserve,true,.85);
const worldBefore=JSON.stringify([w.buildings,w.rocks,w.trees,w.roads,plans]);
let samples=0,triangles=0;
for(const preset of ['low','high'] as const){
 const g=new MetroGarden(w,reserve,lots,{preset,...PRESETS[preset]});
 a.equal(new Set(g.islands.map(i=>i.park.x+':'+i.park.z)).size,16);
 a(g.islands.length>70&&g.islands.length<130);a(g.group.children.length<=15);
 for(const island of g.islands){
  const {x,z,r,y,park}=island;
  a.equal(w.heightAt(x,z),y);
  a(!reserve.paved(x,z,r+1.4));a(!reserve.obstacle(x,z,r+1.7));
  for(let i=0;i<32;i++)for(const radial of [0,.3,.6,.9,1]){
   const f=i*Math.PI/16;
   const u=x-park.x+(r+.15)*radial*Math.cos(f),v=z-park.z+(r+.15)*radial*Math.sin(f);
   a(parkPath(u,v,park.style)>1.15,'vegetation spills onto an existing path');samples++;
  }
 }
 let count=0;
 for(const m of g.group.children){
  a(m instanceof T.Mesh&&m.geometry.boundingSphere&&m.receiveShadow&&!m.castShadow);
  const s=m.geometry.getAttribute('position');
  for(const attr of Object.values(m.geometry.attributes) as T.BufferAttribute[]){
   a.equal(attr.count,s.count);a(attr.array.every(Number.isFinite));
  }
  a(m.geometry.index!.array.every(j=>j<s.count));
  count+=m.geometry.index!.count/3;
 }
 a(count<=(preset==='low'?10600:31500),'dressing budget exceeded');
 g.update(new T.Vector3(80000,10,80000));a(g.group.children.every(m=>!m.visible));
  g.update(new T.Vector3(-525,12,-270));a(g.group.children.some(m=>m.visible));
  triangles+=count;g.dispose();a.equal(g.group.children.length,0);
 console.log(preset,{islands:g.islands.length,triangles:count});
}
a.equal(JSON.stringify([w.buildings,w.rocks,w.trees,w.roads,plans]),worldBefore,'layout and collision must not change');
console.log({parks:lots.length,clearanceSamples:samples,triangles});
