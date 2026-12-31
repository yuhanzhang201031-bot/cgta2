// node --import tsx scripts/metro-crossing-check.ts
import {strict as A} from 'node:assert';
import {createRequire} from 'node:module';
import * as T from 'three';
import {MAPS} from '../src/shared/maps';
import {buildWorld, type Road} from '../src/shared/world';
import {ROAD_LIFT,roadRibbon} from '../src/shared/roadmesh';
import {PRESETS} from '../src/client/settings';
import {junctionTexture,metroJunctions} from '../src/client/render/metroCrossings';
import {metroLayer,metroLocal} from '../src/client/render/metroGround';
import {Terrain} from '../src/client/render/terrain';
import {Environment3D} from '../src/client/render/env';
import {Reserve} from '../src/client/street/grid';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const gfx={...PRESETS.low,preset:'low'} as const;
const w=buildWorld(MAPS.find(d=>d.id==='metro')!,true),reserve=new Reserve(w);
const roads=JSON.stringify(w.roads), shape=w.heights.slice(), surface=w.surf.slice();
const crosses=metroJunctions(w),tex=junctionTexture(w),area=metroLayer(w);
const aux=Array.from(tex.image.data as Uint8Array);
A.equal(tex.minFilter,T.NearestFilter);A.equal(aux.length,289);
A.equal(crosses.length,160);A.equal(aux.filter(x=>x).length,crosses.length);
A.deepEqual([60,120,180].map(v=>aux.filter(x=>x===v).length),[44,60,56]);
for(const off of [0,1,2]) {
 const world=buildWorld(MAPS[off],true);A.equal(metroJunctions(world).length,0);
 const t=new Terrain(world,gfx),s={...T.ShaderLib.standard,uniforms:{}};
 t.material.onBeforeCompile(s as never,null as never);
 A(!('uMetroJunctions' in s.uniforms));t.dispose();
}
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
const mat=new T.MeshBasicMaterial({side:T.DoubleSide}),meshes=new Map<Road,T.Mesh>();
function mesh(rd:Road){
 const other=meshes.get(rd);if(other)return other;
 const r=roadRibbon(w,rd),g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(r.pos,3));g.setIndex(r.idx);g.computeBoundingSphere();
 const o=new T.Mesh(g,mat);meshes.set(rd,o);return o;
}
let hits=0,pads=0,maxError=0,overlap=0;
const seen=new Set<string>();
const pavers=(x:number,z:number)=>{
 const [u,v]=metroLocal(x,z),n=area.image.width;
 const xx=Math.floor(u*n),zz=Math.floor(v*n),data=area.image.data as Uint8Array;
 if(xx<0||xx>=n||zz<0||zz>=n)return 0;
 return data[2*(xx+zz*n)+1];
};
for(const {x,z,style,streets} of crosses){
 const id=x+':'+z;A(!seen.has(id));seen.add(id);
 const u=x/150+8,v=(z-100)/150+8;
 A.equal(aux[u+v*17],style*60);
 A(!(Math.abs(x-300)<102&&Math.abs(z-124)<32),'rail alignment gained misleading marks');
 for(const [axis,r] of streets.entries()){
   const art=mesh(r);
   for(const a of [-1,1])for(const along of [10.65,12.15,13.43,17.05])for(const b of [-8.53,-4,0,4,8.53]){
     const X=x+(axis===0?a*along:b),Z=z+(axis===0?b:a*along);
     const y=w.heightAt(X,Z),road=reserve.paved(X,Z,0);
     A(road,'a crosswalk extends beyond asphalt');
     ray.ray.origin.set(X,y+4,Z);const hit=ray.intersectObject(art,false)[0];
     A(hit,'marking lacks road geometry underneath');
     maxError=Math.max(maxError,Math.abs(hit.point.y-y-ROAD_LIFT));hits++;
   }
   // Crossing edges connect into all four existing sidewalks, not an
   // isolated paint island in the driving lanes.
   for(const a of [-1,1])for(const b of [-1,1]){
     const X=x+(axis===0?a*12.13:b*10.48),Z=z+(axis===0?b*10.48:a*12.13);
     A(!reserve.paved(X,Z,0));A(pavers(X,Z)>100,'corner missing paving support');pads++;
   }
 }
}
A.equal(hits,12800); A.equal(pads,1280); A(maxError<.075);
A(!seen.has('300:100') && seen.has('0:100') && seen.has('150:100'));
for(const m of meshes.values())m.geometry.dispose();area.dispose();tex.dispose();mat.dispose();

const terrain=new Terrain(w,gfx),sh={...T.ShaderLib.standard,uniforms:{} as Record<string,{value:T.DataTexture}>};
terrain.material.onBeforeCompile(sh as never,null as never);
A.deepEqual(Array.from(sh.uniforms.uMetroJunctions.value.image.data as Uint8Array),aux);
A(sh.fragmentShader.includes('junctionRect(corner') && sh.fragmentShader.includes('texelFetch(uMetroJunctions'));
let disposed=0;sh.uniforms.uMetroJunctions.value.addEventListener('dispose',()=>disposed++);
terrain.dispose();A.equal(disposed,1);
const env=Object.assign(Object.create(Environment3D.prototype),{w,gfx,group:new T.Group(),materials:[],tiles:[],district:{reserve}});
env.buildRoads();
let roadMaterials=0,roadsDraws=0,roadTris=0;
for(const m of env.group.children as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]){
 const g=m.geometry,n=g.attributes.position.count;
 A(g.attributes.keepStripe);
 roadsDraws++;roadTris+=n/3;
}
for(const m of env.materials as T.Material[]){
 const shader={...T.ShaderLib.standard,uniforms:{} as Record<string,{value:T.DataTexture}>};
 m.onBeforeCompile(shader as never,null as never);
 if(shader.uniforms.uMetroJunctions){
  A.equal(m.customProgramCacheKey(),'street/metro-crossing');roadMaterials++;
  A(shader.vertexShader.includes('vJunctionXZ=transformed.xz;'));
  A.deepEqual(Array.from(shader.uniforms.uMetroJunctions.value.image.data as Uint8Array),aux);
 }
}
A.equal(roadMaterials,1);
A.equal(roadTris,224886); // same original road ribbons; no decal batches
A.equal(roadsDraws,20);
A.equal(JSON.stringify(w.roads),roads);A.deepEqual(w.heights,shape);A.deepEqual(w.surf,surface);
console.log({crossings:crosses.length,hits,pads,maxError,roadTris,roadsDraws,textureBytes:aux.length});
