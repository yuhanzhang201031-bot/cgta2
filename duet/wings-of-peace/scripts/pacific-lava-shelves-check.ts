import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as T from 'three';
import { MAPS } from '../src/shared/maps';
import { buildWorld, Surf, type World } from '../src/shared/world';
import { PRESETS } from '../src/client/settings';
import { Environment3D } from '../src/client/render/env';
import { dressPacificLavaShelves, LAVA_SHELVES } from '../src/client/render/pacificLavaShelves';
import { Reserve, nearLot } from '../src/client/street/grid';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const snapshot = (w:World) => JSON.stringify([w.def.id,w.heights,w.surf,w.buildings,w.roads,w.piers,w.bridges,w.tunnels,w.rocks,w.trees,w.airfields,w.captures,w.service,w.spawns]);
for(const local of [false,true]){
  const w=buildWorld(MAPS[0],local),reserve=new Reserve(w);
  const env=new Environment3D(w,PRESETS.medium,false,local?w:undefined);
  const stable=snapshot(w);
  const entry=env.group.getObjectByName(LAVA_SHELVES)!;
  const repeated=dressPacificLavaShelves(w);
  assert(entry.children.length>=4&&entry.children.length<=7);
  assert.equal(repeated.children.length,entry.children.length);
  let tris=0, buried=0, exposed=0, shelves=0;
  for(let i=0;i<entry.children.length;i++){
    const m=entry.children[i] as T.Mesh, again=repeated.children[i] as T.Mesh;
    const gp=m.geometry.getAttribute('position'),nn=m.geometry.getAttribute('normal'),ix=m.geometry.index!;
    assert(!m.castShadow&&env.tiles.some(t=>t.obj===m&&t.maxDistance===155&&Number.isFinite(t.cy)));
    assert.deepEqual(gp.array,again.geometry.getAttribute('position').array);
    assert.deepEqual(ix.array,again.geometry.index!.array);
    shelves+=m.userData.shelves;
    for(let j=0;j<ix.count;j+=3){
      const u=new T.Vector3().fromBufferAttribute(gp,ix.getX(j));
      const v=new T.Vector3().fromBufferAttribute(gp,ix.getX(j+1));
      const q=new T.Vector3().fromBufferAttribute(gp,ix.getX(j+2));
      assert(v.sub(u).cross(q.sub(u)).lengthSq()>1e-12);
    }
    for(let j=0;j<gp.count;j++){
      const x=gp.getX(j),y=gp.getY(j),z=gp.getZ(j),h=w.heightAt(x,z),delta=y-h;
      assert([x,y,z,nn.getX(j),nn.getY(j),nn.getZ(j)].every(Number.isFinite));
      assert(y>7.7&&delta<1.08&&!reserve.paved(x,z,8)&&!w.pierAt(x,z,10)&&!w.buildings.some(b=>nearLot(b,x,z,5)));
      assert([Surf.Sand,Surf.Grass,Surf.Forest].includes(w.surfAt(x,z)));
      if(delta<-.015)buried++;
      if(delta>.24)exposed++;
    }
    tris+=ix.count/3;
    again.geometry.dispose();
  }
  (repeated.children[0] as T.Mesh).material instanceof T.Material && ((repeated.children[0] as T.Mesh).material as T.Material).dispose();
  const bounds=(entry.children[1] as T.Mesh).geometry.boundingSphere!;
  env.update(1,bounds.center.clone().add(new T.Vector3(0,4,0)));
  assert(entry.children[1].visible);
  env.update(2,bounds.center.clone().add(new T.Vector3(0,300,0)));
  assert(entry.children.every(o=>!o.visible));
  assert(tris>2600&&tris<=19000&&buried>500&&exposed>500);
  assert.equal(snapshot(w),stable);
  env.dispose();
  console.log({local,shelves,triangles:tris,batches:entry.children.length,buried,exposed});
}
assert.equal(dressPacificLavaShelves(buildWorld(MAPS[0],true),true).children.length,0);
for(const def of MAPS.slice(1))assert.equal(dressPacificLavaShelves(buildWorld(def,true)).children.length,0);
