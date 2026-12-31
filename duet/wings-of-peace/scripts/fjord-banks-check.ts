/** Render-only geomorphology on the two existing Alpine fjord faces. */
import {strict as a} from 'node:assert';
import * as T from 'three';
import {MAPS} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {Reserve} from '../src/client/street/grid';
import {dressFjord,FJORD_BANKS,fjordBenches,fjordExposure} from '../src/client/render/fjordBanks';
const m=MAPS.find(x=>x.id==='alpine')!,w=buildWorld(m,true);
const signature=JSON.stringify([w.heights,w.surf,w.roads,w.trees,w.rocks,w.buildings,w.piers]);
const guard=new Reserve(w),ledges=fjordBenches(w),g=dressFjord(w);
a(ledges.length>95&&ledges.length<=140);
let vertices=0,triangles=0,roof=0,buried=0,clearance=0;
for(const k of ledges){
 const r=Math.hypot(.58*k.span,k.depth+1.4);
 a.equal(k.y,w.heightAt(k.x,k.z));
 a(!guard.paved(k.x,k.z,r+3));a(!w.pierAt(k.x,k.z,r+8));
 a(FJORD_BANKS.some(b=>b.side===k.side&&k.z>=b.from&&k.z<=b.to));
 for(const t of [-1,0,1])for(const v of [-1,0,1]){
  const x=k.x+k.dx*t*k.span*.5+k.dz*v*k.depth*k.side;
  const z=k.z+k.dz*t*k.span*.5-k.dx*v*k.depth*k.side;
  a(!guard.paved(x,z,1));clearance++;
 }
}
for(const m of g.children){
 a(m instanceof T.Mesh);
 a(m.geometry.boundingSphere&&m.geometry.index);
 a(m.receiveShadow&&!m.castShadow);
 const p=m.geometry.getAttribute('position');vertices+=p.count;triangles+=m.geometry.index.count/3;
 a(m.geometry.index.array.every(i=>i<p.count));
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),h=w.heightAt(x,z),extension=y-h;
  a(Number.isFinite(extension)&&extension<1.5,'visual ledge protrudes beyond render-only shell');
  a(!guard.paved(x,z,.25),'decorative rock intrudes into a real road');
  if(extension>.13)roof++;
  if(extension<-.1)buried++;
 }
}
a(roof>300&&buried>900);
a(vertices===ledges.length*24&&triangles===ledges.length*38);
a(triangles<5500&&g.children.length<=6);
for(const b of MAPS.filter(x=>x!==m))a.equal(dressFjord(buildWorld(b,true)).children.length,0);
for(const z of [-1802,-1420,-1270,-1100,-485,210])a.equal(fjordExposure(800,z,8,.54),0);
a.equal(JSON.stringify([w.heights,w.surf,w.roads,w.trees,w.rocks,w.buildings,w.piers]),signature);
for(const m of g.children as T.Mesh[])m.geometry.dispose();
(g.children[0] as T.Mesh).material.dispose();
console.log({banks:FJORD_BANKS.length,sections:ledges.length,vertices,triangles,roof,buried,clearance,batches:g.children.length});
