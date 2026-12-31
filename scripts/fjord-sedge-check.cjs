const assert=require("node:assert/strict"),{Vector3}=require("three"),{createCanvas}=require("@napi-rs/canvas");
const {MAPS}=require("../src/shared/maps.ts"),{buildWorld}=require("../src/shared/world.ts");
const {Reserve}=require("../src/client/street/grid.ts"),{dressFjordSedge}=require("../src/client/render/fjordBanks.ts");
const {Environment3D}=require("../src/client/render/env.ts"),{PRESETS}=require("../src/client/settings.ts");

Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const def=MAPS.find(d=>d.id==='alpine');
for(const local of [false,true]){
 const w=buildWorld(def,local),h=w.heights.slice(),s=w.surf.slice(),road=JSON.stringify(w.roads);
 const reserve=new Reserve(w);
 assert.equal(dressFjordSedge(w,true).children.length,0);
 const group=dressFjordSedge(w),near=group.children;
 assert(near.length>=4&&near.length<=14);
 let tris=0;
 for(const mesh of near){
  assert.equal(mesh.material,near[0].material);assert(!mesh.castShadow);
  const p=mesh.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   assert(Number.isFinite(x+y+z));assert(w.heightAt(x,z)>5);assert(!reserve.paved(x,z,1));
  }
  assert(p.count/3<=528);tris+=p.count/3;
  mesh.geometry.dispose();
 }
 near[0].material.dispose();
 const env=new Environment3D(w,{...PRESETS.medium,preset:'medium'});
 const tiles=env.tiles.filter(t=>t.obj.userData.fjordSedge);
 assert.equal(tiles.length,near.length);let maxNear=0;
 for(const t of tiles){
  assert(t.closeRadius&&t.cy!==undefined);
  env.update(.1,new Vector3(t.cx,t.cy+3,t.cz));
  assert(t.obj.visible);maxNear=Math.max(maxNear,tiles.filter(t=>t.obj.visible).length);
  env.update(.2,new Vector3(t.cx,t.cy+900,t.cz));assert(tiles.every(t=>!t.obj.visible));
 }
 assert(maxNear<=5);
 assert.equal(JSON.stringify(w.roads),road);assert.deepEqual(w.heights,h);assert.deepEqual(w.surf,s);
 env.dispose();
 console.log({local,patches:near.length,tris,maxNear});
}
for(const m of MAPS.filter(m=>m.id!=='alpine'))assert.equal(dressFjordSedge(buildWorld(m,false)).children.length,0);
