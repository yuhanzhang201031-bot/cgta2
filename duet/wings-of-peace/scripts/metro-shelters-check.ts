/** Test the production street layout and meshes. No game combat or server. */
import {strict as A} from 'node:assert';
import * as T from 'three';
import {createRequire} from 'node:module';
import {MAPS} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {District} from '../src/client/street/district';
import {PRESETS,type Preset} from '../src/client/settings';
import {metroShelterSites,MetroShelters} from '../src/client/street/metroShelters';
import {Reserve,streetReserve} from '../src/client/street/grid';
import {planStreets} from '../src/client/street/routes';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{createElement:()=>createCanvas(1,1)}});
const def=MAPS.find(x=>x.id==='metro')!;
const last=new Map<string,number[]>();
for(const mode of ['medium','high','ultra','low'] as Preset[])for(const solo of [false,true]){
 const w=buildWorld(def,true), untouched=buildWorld(def,true);
 const opts={preset:mode,...PRESETS[mode]},host=solo?buildWorld(def,true):undefined;
 const base=streetReserve(untouched,solo),prev=planStreets(base,solo,opts.treeDensity);
 const district=new District(w,opts,host), shelters=district.shelters;
 A.deepEqual(district.traffic.routes,prev,'lamps/traffic changed');
 for(const k of ['roads','buildings','rocks','trees','heights','airfields','surf','landmarks','captures'] as const)
  A.deepEqual(w[k],untouched[k],k+' was modified');
 if(mode==='low'){ A.equal(shelters,undefined);district.dispose();continue; }
 A(shelters instanceof MetroShelters);
 const {sites,group}=shelters,m=new T.Matrix4(),v=new T.Vector3(),h=new T.Vector3();
 A.deepEqual(sites,metroShelterSites(district.reserve));
 A(sites.length>=8&&sites.length<=12,'missing or unbounded street shelters');
 group.updateMatrixWorld(true);
 let tris=0,check=0,gd=0,maxBatches=0,nearTris=0;
 for(const [i,s] of sites.entries()){
  A.equal(s.line,i+1);
  A(sites.slice(0,i).every(r=>Math.hypot(r.x-s.x,r.z-s.z)>=176));
  const [x,z]=s.road.pts[0],[u,vv]=s.road.pts.at(-1)!;
  const L=Math.hypot(u-x,vv-z),dx=(u-x)/L,dz=(vv-z)/L;
  const toCurb=(s.x-x)*dz-(s.z-z)*dx;
  A(Math.abs(Math.abs(toCurb)-13.46)<1e-5);
  A(new T.Vector3(Math.sin(s.turn),0,Math.cos(s.turn)).dot(new T.Vector3(dz,0,-dx))*toCurb<0,'shelter faces away from curb');
  const point=group.children[i];A(!point.visible);A.equal(point.children.length,2);
  for(const [j,n] of (point.children as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]).entries()){
   A.equal(n.material.transparent,j===1);
   A.equal(n.material.depthWrite,j===0);
   A(!n.castShadow&&n.geometry.boundingSphere);
   m.copy(n.matrixWorld);
   const pos=n.geometry.attributes.position,N=n.geometry.attributes.normal;
   A(n.geometry.index);A.equal(n.geometry.index.count%3,0);tris+=n.geometry.index.count/3;
   for(let a=0;a<pos.count;a++){
    v.fromBufferAttribute(pos,a).applyMatrix4(m);
    h.fromBufferAttribute(N,a);
    A(h.length()>.99 && h.length()<1.01,'degenerate face');
    A(!district.reserve.paved(v.x,v.z,1.4)&&!district.reserve.obstacle(v.x,v.z,0.3),'geometry crosses street or street props');
    const delta=v.y-w.heightAt(v.x,v.z);
    A(delta>-.14&&delta<3.15,'floating or buried geometry');
    if(Math.abs(delta)<.1)gd++;
    check++;
   }
  }
 }
 A(gd>sites.length*24);
 shelters.update(new T.Vector3(sites[0].x,sites[0].y+950,sites[0].z));
 A(group.children.every(n=>!n.visible));
 for(const s of sites){
  for(let u=-162;u<=162;u+=18)for(let v=-162;v<=162;v+=18){
   shelters.update(new T.Vector3(s.x+u,s.y+1.65,s.z+v));
   const near=group.children.filter(n=>n.visible);
   maxBatches=Math.max(maxBatches,near.length*2);
   nearTris=Math.max(nearTris,near.reduce((sum,n)=>sum+(n.children as T.Mesh[]).reduce((a,m)=>a+m.geometry.index!.count/3,0),0));
  }
 }
 A(tris<=10460&&maxBatches<=8&&nearTris<2700); // route detail is baked into the original opaque mesh
 district.dispose();
 A(!group.parent&&group.children.length===0,'dispose retained geometry');
 last.set(mode+(solo?'/solo':'/remote'),[sites.length,tris,maxBatches,nearTris,check,gd]);
}
for(const def of MAPS.filter(m=>m.id!=='metro'))A.equal(metroShelterSites(new Reserve(buildWorld(def,true))).length,0);
console.log(JSON.stringify(Object.fromEntries(last),null,2));
