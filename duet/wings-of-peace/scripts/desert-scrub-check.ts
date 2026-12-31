import {strict as A} from 'node:assert';
import {createRequire} from 'node:module';
import * as T from 'three';
import {Environment3D} from '../src/client/render/env';
import {MAPS} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {PRESETS} from '../src/client/settings';
import {dressDesertScrub,desertScrubBands} from '../src/client/render/desertSage';
import {Reserve} from '../src/client/street/grid';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const w=buildWorld(MAPS.find(m=>m.id==='desert')!,true);
const snapshot=JSON.stringify([w.heights,w.surf,w.roads,w.airfields,w.buildings,w.landmarks]);
const fans=desertScrubBands(w),reserve=new Reserve(w);
A(fans.length>=12&&fans.length<=24);
A.deepEqual(fans,desertScrubBands(w));
const normal=new Environment3D(w,PRESETS.medium,false,w);
const name='Desert | roadside scrub fans',g=normal.group.getObjectByName(name);
A(g);
let tris=0,grounded=0;
for(const mesh of g.children as T.Mesh[]){
 A(mesh.receiveShadow&&!mesh.castShadow&&normal.tiles.some(t=>t.obj===mesh));
 const p=mesh.geometry.getAttribute('position');tris+=p.count/3;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),delta=y-w.heightAt(x,z);
  A(y>2.8&&delta<1.1&& !reserve.paved(x,z,1));
  if(Math.abs(delta)<.11)grounded++;
 }
}
const a=fans[0],y=w.heightAt(a.x,a.z);
normal.update(1,new T.Vector3(a.x,y+4,a.z));
const near=g.children.filter(m=>m.visible).length;
A(near>0&&near<g.children.length);
normal.update(2,new T.Vector3(a.x,y+900,a.z));
A(g.children.every(m=>!m.visible));
A(tris<=24*7*7*2&&tris>1000&&grounded>=tris/2);
A.equal(JSON.stringify([w.heights,w.surf,w.roads,w.airfields,w.buildings,w.landmarks]),snapshot);
A.equal(dressDesertScrub(w,true).children.length,0);
for(const def of MAPS.filter(m=>m.id!=='desert'))A.equal(dressDesertScrub(buildWorld(def,true)).children.length,0);
const low=new Environment3D(w,PRESETS.low,false,w);
A.equal(low.group.getObjectByName(name)?.children.length,0);
console.log({fans:fans.length,tris,grounded,batches:g.children.length,near,low:0});
normal.dispose();low.dispose();
