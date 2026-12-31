import {strict as A} from 'node:assert';
import {createRequire} from 'node:module';
import * as T from 'three';
import {Environment3D} from '../src/client/render/env';
import {MAPS} from '../src/shared/maps';
import {buildWorld,Surf} from '../src/shared/world';
import {PRESETS} from '../src/client/settings';
import {dressBeachWrack,beachStrands} from '../src/client/render/beachWrack';
import {Reserve} from '../src/client/street/grid';

const req=createRequire(import.meta.url);
const {createCanvas}=req('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const w=buildWorld(MAPS.find(m=>m.id==='pacific')!,true);
const snapshot=JSON.stringify([w.heights,w.surf,w.roads,w.piers,w.bridges,w.airfields,w.landmarks]);
const spots=beachStrands(w), reserve=new Reserve(w);
A(spots.length>=8&&spots.length<=20);
A.deepEqual(spots,beachStrands(w));
for(const {x,z} of spots){
 A(w.surfAt(x,z)===Surf.Sand);
 A(w.heightAt(x,z)>.85);
 A(!reserve.paved(x,z,11)&&!w.pierAt(x,z,15));
}
A.equal(dressBeachWrack(w,true).children.length,0);
for(const def of MAPS.filter(m=>m.id!=='pacific'))A.equal(dressBeachWrack(buildWorld(def,true)).children.length,0);
const normal=new Environment3D(w,PRESETS.medium,false,w);
const g=normal.group.getObjectByName('Pacific | stranded driftwood');A(g);
let verts=0,tris=0,buried=0,exposed=0;
for(const m of g.children as T.Mesh[]){
 A(m.receiveShadow&&!m.castShadow&&normal.tiles.some(t=>t.obj===m));
 const p=m.geometry.getAttribute('position');verts+=p.count;tris+=m.geometry.index!.count/3;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),y=p.getY(i),delta=y-w.heightAt(x,z);
  A(y>.28 && delta<.5 && !reserve.paved(x,z,3));
  if(delta<-.03)buried++;
  if(delta>.12)exposed++;
 }
}
normal.update(1,new T.Vector3(spots[0].x,4,spots[0].z));
A(g.children.some(m=>m.visible)&&g.children.some(m=>!m.visible));
normal.update(2,new T.Vector3(spots[0].x,900,spots[0].z));
A(g.children.every(m=>!m.visible));
A(tris<=3520&&g.children.length<=20&&buried>30&&exposed>30);
A.equal(JSON.stringify([w.heights,w.surf,w.roads,w.piers,w.bridges,w.airfields,w.landmarks]),snapshot);
const low=new Environment3D(w,PRESETS.low,false,w);
A.equal(low.group.getObjectByName('Pacific | stranded driftwood')?.children.length,0);
console.log({spots:spots.length,verts,tris,buried,exposed,batches:g.children.length,lowBatches:0});
normal.dispose();low.dispose();
