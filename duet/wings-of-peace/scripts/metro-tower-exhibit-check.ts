import assert from 'node:assert/strict';
import * as T from 'three';
import {MAP_BY_ID} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {createMetroTowerExhibit,metroExhibitLots} from '../src/client/street/metroTowerExhibit';
const world=buildWorld(MAP_BY_ID.metro,false), decorated=buildWorld(MAP_BY_ID.metro,true), lots=metroExhibitLots(world);
const original=JSON.stringify(world.buildings);
assert.deepEqual(lots.map(a=>a.anchor.id),['M4421-084','M4421-100','M4421-113']);
assert.deepEqual(lots,metroExhibitLots(decorated));assert.equal(metroExhibitLots(buildWorld(MAP_BY_ID.pacific,false)).length,0);
for(const lot of lots){
 const out=[];
 for(const view of ['exterior','cutaway']as const)for(const detail of ['full','massing']as const){
  const {mesh,storeys}=createMetroTowerExhibit(lot,{view,detail}),g=mesh.geometry,p=g.getAttribute('position'),col=g.getAttribute('color'),norm=g.getAttribute('normal'),i=g.index!,f=storeys.length;
  assert.ok(f>=36&&f<=52);assert.equal(storeys[0].y,0);assert.equal(storeys.at(-1)!.top,lot.lot.h);
  for(let i=0;i<f;i++){assert.equal(storeys[i].number,i+1);assert.ok(storeys[i].top-storeys[i].y>3);
   if(i)assert.ok(Math.abs(storeys[i].y-storeys[i-1].top)<1e-7);}
  assert.equal(g.groups.length,0);assert.equal(mesh.children.length,0);assert.equal(mesh.material.map,null);
  assert.equal(col.count,p.count);assert.equal(norm.count,p.count);
  const {min,max}=g.boundingBox!;assert.ok(Math.abs(min.y)<1e-8);assert.ok(Math.abs(max.y-lot.lot.h)<.001);
  assert.ok(Math.max(Math.abs(min.x),max.x)<=lot.lot.w*.55);
  assert.ok(Math.max(Math.abs(min.z),max.z)<=lot.lot.d*.55);
  const hits:T.Intersection[]=[];mesh.raycast(new T.Raycaster(new T.Vector3(0,lot.lot.h*.5,-400),new T.Vector3(0,0,1)),hits);assert.equal(hits.length,0);
  assert.equal(i.count%3,0);const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3();
  const test=new Set<number>(), bytes=p.array.byteLength+norm.array.byteLength+col.array.byteLength+i.array.byteLength;
  for(let j=0;j<i.count;j+=3){
    a.fromBufferAttribute(p,i.getX(j));b.fromBufferAttribute(p,i.getX(j+1));c.fromBufferAttribute(p,i.getX(j+2));
    n.crossVectors(b.sub(a),c.sub(a));
    assert.ok(n.lengthSq()>1e-10,'no degenerate triangles');
    if(view==='cutaway'&&n.y>0&&Math.abs(b.y)<1e-5&&Math.abs(c.y)<1e-5)test.add(Math.round(a.y*1000));
  }
  assert.ok(view!=='cutaway'||test.size>=f,'upper face present on every visual slab');
  assert.ok(i.count/3<(detail==='massing'?(view==='cutaway'?4000:1200):26000));
  console.log(lot.anchor.id,view,detail,JSON.stringify({floors:f,drawCalls:1,tris:i.count/3,vertexBytes:bytes,slabLevels:test.size}));
  out.push(i.count/3);mesh.material.dispose();g.dispose();
 }
 assert.ok(out[0]>out[1]&&out[2]>out[3]);
}
assert.equal(original,JSON.stringify(world.buildings));
const invalid={...world,buildings:world.buildings.slice(1)};
assert.equal(metroExhibitLots(invalid as typeof world).length,0,'wrong anchor fingerprint fails closed');
