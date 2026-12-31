const A=require('node:assert/strict'),T=require('three'),{createCanvas}=require('@napi-rs/canvas');
const {MAPS}=require('../src/shared/maps.ts'),{buildWorld,segParam}=require('../src/shared/world.ts');
const {dressAlpineOverlooks,alpineOverlooks}=require('../src/client/render/alpineOverlook.ts');
const {Environment3D}=require('../src/client/render/env.ts'),{PRESETS}=require('../src/client/settings.ts');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const snap=w=>JSON.stringify([w.roads,w.buildings,w.tunnels,w.bridges,w.airfields,w.captures,w.trees,w.rocks]);
const dist=(x,z,a,b)=>{const q=segParam(x,z,...a,...b);return q.t<0?Math.hypot(x-a[0],z-a[1]):q.t>1?Math.hypot(x-b[0],z-b[1]):q.d};
for(const local of [false,true]){
 const w=buildWorld(MAPS.find(d=>d.id==='alpine'),local),old=snap(w),hd=w.heights.slice(),sd=w.surf.slice();
 const a=dressAlpineOverlooks(w);A.equal(a.children.length,2);A.equal(snap(w),old);A.deepEqual(hd,w.heights);A.deepEqual(sd,w.surf);
 a.traverse(o=>o.geometry?.dispose());a.children[0].material.dispose();
 const sites=alpineOverlooks(w),foot=sites.map(s=>w.vehicleGroundAt(s.x,s.z));
 for(const preset of ['low','medium','high','ultra']){
  const env=new Environment3D(w,{...PRESETS[preset],preset});
  const tiles=env.tiles.filter(t=>t.obj.userData.alpineOverlook===true);A.equal(tiles.length,preset==='low'?0:2);
  let tris=0,min=Infinity;
  for(const q of tiles){
   const {obj,cx,cy,cz}=q;A.equal(obj.material,tiles[0].obj.material);A.equal(obj.material.map,null);A(!obj.castShadow&&obj.receiveShadow&&cy>0);
   const p=obj.geometry.attributes.position;A(p.array.every(Number.isFinite));tris+=p.count/3;
   for(let j=0;j<p.count;j++){
    const x=p.getX(j),z=p.getZ(j),gap=p.getY(j)-w.heightAt(x,z);
    const clear=Math.min(...w.roads.flatMap(r=>r.pts.slice(1).map((b,k)=>dist(x,z,r.pts[k],b)-r.width/2)));
    A(clear>6.5&&gap>-.39&&gap<2.5);min=Math.min(min,clear);
   }
   env.update(.1,new T.Vector3(cx,cy+5,cz));A(obj.visible);A.equal(tiles.filter(t=>t.obj.visible).length,1);
   env.update(.2,new T.Vector3(cx,cy+900,cz));A(!obj.visible);
   env.update(.3,new T.Vector3(cx+620,cy+5,cz));A(!obj.visible);
  }
  if(tiles.length)A.equal(tris,2892);
  env.dispose();console.log({preset,local,tris,min});
 }
 A.deepEqual(hd,w.heights);A.deepEqual(sd,w.surf);A.deepEqual(sites.map(s=>w.vehicleGroundAt(s.x,s.z)),foot);
}
for(const def of MAPS.filter(d=>d.id!=='alpine'))A.equal(dressAlpineOverlooks(buildWorld(def,false)).children.length,0);
