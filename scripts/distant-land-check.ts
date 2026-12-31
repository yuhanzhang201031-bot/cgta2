// Run with node --import tsx scripts/distant-land-check.ts, as for terrain-rim-check.
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import * as T from 'three';
import { MAPS } from '../src/shared/maps';
import { buildWorld, CELL, HALF } from '../src/shared/world';
import { PRESETS } from '../src/client/settings';
import { CH, Terrain } from '../src/client/render/terrain';

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis, { window: globalThis, document: {
  documentElement: { dataset: {} }, createElement: () => createCanvas(1, 1),
} });
const camera = new T.PerspectiveCamera(58, 1.83, .8, 90000);
const frustum = new T.Frustum(), vp = new T.Matrix4();
const missing: Record<string, number> = { desert:96, metro:76, alpine:94, pacific:27 };
const half = CH * CELL / 2;
for (const def of MAPS) {
  const world = buildWorld(def, true);
  const heights = world.heights.slice(), surfaces = world.surf.slice();
  const t = new Terrain(world, { ...PRESETS.low, preset:'low' });
  // Same frustum, no view-distance cutoff: this is the geometry the skyline
  // should have preserved. The actual play area and draw settings stay put.
  const full = new Terrain(world, { ...PRESETS.low, preset:'low', viewDistance:50000 });
  let peak = 0, peakBytes = 0, frames = 0, parts = 0, verified = 0;
  const offsets = new Map<T.BufferGeometry, number>();
  const ranges = new Set<number>();
  function view(x:number, y:number, z:number, vd:number, fov=58, aspect=1.83) {
    camera.fov=fov; camera.aspect=aspect;
    camera.updateProjectionMatrix();
    camera.position.set(x,y,z); camera.lookAt(.1,0,0); camera.updateMatrixWorld(true);
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    t.gfx.viewDistance=vd;
    t.update(camera.position,frustum);
    full.update(camera.position,frustum);
    const sources:T.BufferGeometry[]=[];
    for (const [i, ch] of full.chunks.entries()) {
      const local=t.chunks[i];
      const dx=Math.max(0,Math.abs(x-ch.center.x)-half), dz=Math.max(0,Math.abs(z-ch.center.z)-half);
      const dist=Math.hypot(dx,dz,Math.max(0,y-ch.maxY)*.5);
      assert.equal(local.mesh.visible, ch.mesh.visible && dist<vd+1500, 'near draw changed');
      if (!ch.mesh.visible) continue;
      if (local.mesh.visible) { assert.equal(local.level, ch.level); continue; }
      if (ch.maxY<-.5) continue; // only entirely submerged chunks are dispensable
      assert.equal(ch.level,4); sources.push(ch.mesh.geometry);
    }
    const batch=t.group.children.filter(c=>c.name==='Distant land'&&c.visible) as T.Mesh[];
    assert.equal(batch.length, Number(sources.length>0), 'one extra draw at most');
    if (!frames) assert.equal(sources.length,missing[def.id]);
    frames++; parts+=sources.length;
    if (!batch.length) return;
    const mesh=batch[0], g=mesh.geometry, ix=g.index!;
    assert.equal(mesh.material,t.material);
    assert(!mesh.castShadow && !mesh.frustumCulled && !g.groups.length);
    let cursor=0;
    for (const p of sources) {
      const src=p.index!.array, first=ix.array[cursor]-src[0];
      assert(first>=0 && first+p.attributes.position.count<=g.attributes.position.count);
      // Validate each chunk's actual submitted indices on every frame; a
      // missing or stale segment is visible as a large square hole.
      for (let j=0;j<src.length;j++) {
        if (ix.array[cursor++]!==src[j]+first) assert.fail('wrong chunk indices');
      }
      if (offsets.has(p)) { assert.equal(first,offsets.get(p)); continue; }
      offsets.set(p,first); verified++;
      for (const key of ['position','normal','color','uv']) {
        const a=p.attributes[key], b=g.attributes[key], start=first*a.itemSize;
        assert.deepEqual(b.array.subarray(start,start+a.array.length), a.array);
      }
      const a=p.attributes.position;
      for(let j=0;j<a.count;j++) {
        assert(Math.abs(a.getX(j))<=HALF && Math.abs(a.getZ(j))<=HALF, 'outside play square');
      }
    }
    assert.deepEqual(g.drawRange, { start:0,count:cursor });
    assert(cursor<=ix.count);
    peak=Math.max(peak,cursor/3); ranges.add(cursor);
    const bytes=Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,ix.array.byteLength);
    peakBytes=Math.max(peakBytes,bytes);
    // A stationary camera, mirror pass or retry must not append terrain,
    // redraw a hidden chunk or re-upload identical data every frame.
    const version=ix.version;
    t.mirrorPass(true); assert(mesh.visible); t.mirrorPass(false);
    t.update(camera.position,frustum);
    assert.equal(mesh.geometry,g); assert.equal(g.index!.version,version);
    assert.equal(t.gfx.viewDistance,vd);
  }
  view(0,2700,-4800,5000); // the original rectangular sea in the desert
  view(0,220,-4800,5000);
  view(0,220,-4800,15000); // hide the whole batch
  view(0,220,-4800,5000);  // restore saved draw range
  for(let k=0;k<64;k++){
    const a=k*Math.PI/32;
    view(Math.sin(a)*4950,2400+Math.sin(5*a)*1200,-Math.cos(a)*4950,
      [4000,5000,8000,11000][k%4], k%3 ? 70 : 96, k%5 ? 16/9 : 9/16);
  }
  view(0,17000,2500,5000); // stress the upper bound, not a gameplay prescription
  assert(peak<=72000 && peakBytes<=4*1024*1024 && ranges.size>10);
  assert.deepEqual(world.heights,heights); assert.deepEqual(world.surf,surfaces);
  const g=(t.group.getObjectByName('Distant land') as T.Mesh).geometry;
  let disposed=0;
  g.addEventListener('dispose',()=>disposed++);
  t.dispose(); full.dispose();
  assert.equal(disposed,1); assert(!t.group.getObjectByName('Distant land'));
  console.log(def.id,{frames,parts,verified,peak,peakBytes});
}
