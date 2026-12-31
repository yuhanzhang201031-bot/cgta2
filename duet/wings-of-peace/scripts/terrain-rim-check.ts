// Renderer only. No simulation, contact or network state is changed.
// NODE_PATH=... node --import tsx scripts/terrain-rim-check.ts
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import * as T from 'three';
import { MAPS } from '../src/shared/maps';
import { buildWorld, CELL, GRID, HALF } from '../src/shared/world';
import { PRESETS } from '../src/client/settings';
import { CH, Terrain } from '../src/client/render/terrain';

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis, { window: globalThis, document: {
  documentElement: { dataset: {} }, createElement: () => createCanvas(1, 1),
} });
const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0,-1,0));
const all = { intersectsBox: () => true } as unknown as T.Frustum;
const round = (n: number) => +n.toFixed(5);
const edge = (x: number, z: number) => Math.max(Math.abs(x),Math.abs(z)) === HALF;
const key = (x: number, z: number) => (z+HALF)/CELL * (GRID+1) + (x+HALF)/CELL;
const pair = (a: number, b: number) => Math.min(a,b) * 1e6 + Math.max(a,b);

for (const def of MAPS) {
  const w = buildWorld(def,true);
  const original = w.heights.slice();
  const t = new Terrain(w, {...PRESETS.low, preset:'low', viewDistance:50000});
  const rim = t.outer, g = rim.geometry, ix = g.index!.array;
  rim.updateMatrixWorld(true);
  const a = g.attributes.position, corners = new Map<number, number>();
  let maxStep = 0, gaps = 0, land = 0, rays = 0;
  // Same points that exposed the old square seam, including a ~417 m
  // drop in Alpine and a ~106 m phantom cliff at Metro's headland.
  for (let side=0; side<4; side++) for (let s=-HALF+CELL; s<HALF; s+=2*CELL) {
    const p = HALF+1;
    const [x,z] = [[s,p],[s,-p],[-p,s],[p,s]][side];
    ray.ray.origin.set(x,3000,z);
    const hit = ray.intersectObject(rim,false)[0]; assert(hit, 'hole in terrain rim');
    const c = (v:number) => Math.max(-HALF,Math.min(HALF-.01,v));
    const h = w.heightAt(c(x),c(z)), gap = Math.abs(hit.point.y-h);
    rays++; maxStep = Math.max(maxStep,gap);
    if (h>0) { land++; if (gap>5) gaps++; }
  }
  console.log(def.id, {rays,land,gaps,maxStep:round(maxStep),triangles:ix.length/3});
  assert.equal(gaps,0); assert(maxStep < 5);
  assert.equal(rim.material,t.material);
  assert.equal(rim.position.y,0); assert(ix.length/3 <= (def.id==='alpine'?10974:8600));
  assert.equal(t.group.children.length,t.chunks.length+1);
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),z=a.getZ(i);
    assert(Number.isFinite(a.getY(i)));
    assert(Math.max(Math.abs(x),Math.abs(z))>=HALF);
    if(!edge(x,z))continue;
    const k=key(x,z); assert(!corners.has(k)); corners.set(k,i);
    assert.equal(a.getY(i),w.heights[k]);
  }
  assert.equal(corners.size,4*GRID);
  // Internal edges have two incident faces. Only the two true boundaries
  // may be open. This detects radial slits, T-junctions and missing corners.
  const uses = new Map<number,number>(), join = new Set<number>();
  for(let i=0;i<ix.length;i+=3){
    const b=ix[i],c=ix[i+1],d=ix[i+2];
    const up=(a.getZ(c)-a.getZ(b))*(a.getX(d)-a.getX(b))-(a.getX(c)-a.getX(b))*(a.getZ(d)-a.getZ(b));
    assert(up>0,'inverted or degenerate exterior triangle');
    for(let j=0;j<3;j++){
      const p=pair(ix[i+j],ix[i+(j+1)%3]);
      uses.set(p,1+(uses.get(p)??0));
    }
  }
  for(const [p,count] of uses){
    if(count===2)continue;
    assert.equal(count,1);
    const b=Math.floor(p/1e6),c=p%1e6;
    const radius=(v:number)=>Math.max(Math.abs(a.getX(v)),Math.abs(a.getZ(v)));
    if(radius(b)===40000&&radius(c)===40000)continue;
    assert.equal(radius(b),HALF); assert.equal(radius(c),HALF);
    join.add(pair(key(a.getX(b),a.getZ(b)),key(a.getX(c),a.getZ(c))));
  }
  assert.equal(join.size,4*GRID);
  // Drive all five LODs via terrain.update. Check every exterior edge,
  // including colour/UV/lighting identity, on the actually indexed chunks.
  const chunks=t.chunks.filter(ch=>ch.cx===0||ch.cz===0||ch.cx===GRID/CH-1||ch.cz===GRID/CH-1);
  let checks=0;
  for (const [level,distance] of [0,700,1500,3400,6100].entries()) {
    const remaining=new Set(join);
    for (const ch of chunks) {
      // Narrow frustum so testing the far edge does not fill unrelated LODs.
      const one={intersectsBox:(b:T.Box3)=>b.containsPoint(ch.center)} as unknown as T.Frustum;
      t.update(new T.Vector3(ch.center.x+distance+CH*CELL/2,ch.center.y,ch.center.z),one);
      assert.equal(ch.level,level);
      const body=ch.mesh.geometry, p=body.attributes.position, ids=body.index!.array;
      for(let j=0;j<ids.length;j+=3){
        // Ignore vertical corner skirts. They carry the same XZs but lowered Y.
        const u=ids[j],v=ids[j+1],o=ids[j+2];
        if((p.getX(v)-p.getX(u))*(p.getZ(o)-p.getZ(u))===(p.getX(o)-p.getX(u))*(p.getZ(v)-p.getZ(u)))continue;
        for(let n=0;n<3;n++){
          const b=ids[j+n], c=ids[j+(n+1)%3];
          const x=p.getX(b), z=p.getZ(b), xx=p.getX(c),zz=p.getZ(c);
          if(!edge(x,z)||!edge(xx,zz)||(x!==xx&&z!==zz))continue;
          const k=key(x,z), match=corners.get(k); assert(match!==undefined);
          assert(remaining.delete(pair(k,key(xx,zz))),'edge missing or repeated');
          for(const attr of ['position','normal','color','uv']){
            const outer=g.attributes[attr], inner=body.attributes[attr];
            for(let i=0;i<outer.itemSize;i++)assert.equal(inner.array[b*inner.itemSize+i],outer.array[match*outer.itemSize+i]);
          }
          checks++;
        }
      }
    }
    assert.equal(remaining.size,0);
  }
  t.update(new T.Vector3(0,0,0),all);
  const cost=t.chunks.reduce((s,c)=>s+c.mesh.geometry.index!.count/3,ix.length/3);
  console.log('  welded edge checks',checks,'total terrain triangles at origin',cost);
  assert.deepEqual(w.heights,original);
  t.dispose();
}
