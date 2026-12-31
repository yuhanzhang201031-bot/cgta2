import A from 'node:assert/strict';
import * as T from 'three';
import { MAPS } from '../src/shared/maps';
import { buildWorld } from '../src/shared/world';
import { nearLot, Reserve } from '../src/client/street/grid';
import { dressCapePines, CAPE_PINE_LIMIT } from '../src/client/render/pacificCapePines';

for(const solo of [false,true]){
 const w=buildWorld(MAPS.find(q=>q.id==='pacific')!,solo),reserve=new Reserve(w);
 const freeze=()=>JSON.stringify([w.heights,w.surf,w.roads,w.buildings,w.rocks,w.trees,w.piers]);
 const old=freeze(), positions=Array.from({length:321},(_,i)=>{
  const t=.72+.18*i/320;return Array.from({length:5},(_,j)=>[2000+600*t+(j-2)*.9,-2450+350*t-(j-2)*1.54]);
 }).flat();
 const route=()=>positions.map(([x,z])=>[w.heightAt(x,z),w.surfAt(x,z),reserve.paved(x,z),!!w.pierAt(x,z,1)]);
 const oldRoute=route();
 for(const low of [false,true]){
  const m=dressCapePines(w,low)!,again=dressCapePines(w,low)!,g=m.geometry,ix=g.index!,p=g.attributes.position;
  A(m&&m.userData.roots.length===4);A(!m.castShadow&&m.receiveShadow&&!m.matrixAutoUpdate&&!m.material.transparent);
  A.equal(m.material.map,null);A.equal(g.groups.length,0);A.equal(m.children.length,0);
  A(CAPE_PINE_LIMIT<200&&g.boundingSphere!.radius<65);
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();let buried=0,crown=0;
  for(let j=0;j<p.count;j++){
   a.fromBufferAttribute(p,j);const delta=a.y-w.heightAt(a.x,a.z);
   A(!reserve.paved(a.x,a.z,7)&&!w.pierAt(a.x,a.z,7)&&!w.buildings.some(o=>nearLot(o,a.x,a.z,4)));
   A([a.x,a.y,a.z,g.attributes.normal.getY(j)].every(Number.isFinite));if(delta<-.01)buried++;if(delta>1.3)crown++;
  }
  A(buried>14&&crown>500);
  for(let j=0;j<ix.count;j+=3){
   a.fromBufferAttribute(p,ix.getX(j));b.fromBufferAttribute(p,ix.getX(j+1));c.fromBufferAttribute(p,ix.getX(j+2));
   A(b.sub(a).cross(c.sub(a)).lengthSq()>1e-12,'collapsed triangle');
  }
  A.equal(ix.count/3,low?1800:6456); A.deepEqual(p.array,again.geometry.attributes.position.array);
  A.deepEqual(g.attributes.color.array,again.geometry.attributes.color.array);A.deepEqual(oldRoute,route());
  console.log({solo,low,trees:m.userData.roots.length,triangles:ix.count/3,routeSamples:positions.length,batches:1});
  m.geometry.dispose();m.material.dispose();again.geometry.dispose();again.material.dispose();
 }
 A.equal(freeze(),old);
}
for(const map of MAPS.filter(q=>q.id!=='pacific'))A.equal(dressCapePines(buildWorld(map,true)),null);
