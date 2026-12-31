import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {buildWorld} from '../src/shared/world';
import {MAPS} from '../src/shared/maps';
import {PRESETS} from '../src/client/settings';
import {MetroGarden} from '../src/client/street/metroGarden';
import {pocketParks} from '../src/client/street/pocketParks';
import {streetReserve} from '../src/client/street/grid';

for(const online of [false,true]){
 const w=buildWorld(MAPS.find(m=>m.id==='metro')!,online),lots=pocketParks(w),reserve=streetReserve(w,true);
 for(const preset of ['low','medium','high'] as const){
  const g=new MetroGarden(w,reserve,lots,{preset,...PRESETS[preset]});
  const shape=createHash('sha256'),paint=createHash('sha256');
  for(const m of g.group.children as T.Mesh<T.BufferGeometry>[]){
   for(const [name,at] of Object.entries(m.geometry.attributes)){
    const b=Buffer.from(at.array.buffer,at.array.byteOffset,at.array.byteLength);
    (name==='color'?paint:shape).update(b);
    assert(at.array.every(Number.isFinite));
   }
   const a=m.geometry.index!.array;
   shape.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
  }
  const geo=shape.digest('hex'),colors=paint.digest('hex'),low=preset==='low';
  assert.equal(g.group.children.length,15);
  // medium/high re-baselined 12-26 after the garden was brought under metro-garden-check's 31.5k budget (low unchanged)
  assert.equal(g.group.children.reduce((n,m)=>n+(m as T.Mesh).geometry.index!.count/3,0),low?10392:31340);
  assert.equal(geo,low?'71320a4528f5635b7dfbe2e7a087847cd8eb80fc102afc07ea21d85d3074ef6f':'051bfba91b05995aba34d33932b55830d21aca946f3425243ef19c0b35ea9e9f');
  assert.equal(colors,low?'df14f8466eab38c211692cf3e72529e7150391a56a9f19cc2fc54cd2ef030502':'983b1e0ea6c8fc7ec5c82c221006070f558d4231534c0e792491c1cfeeb4ce10');
  console.log({online,preset,batches:g.group.children.length,geometry:low?'exact baseline':'optimized court only',paint:low?'exact baseline':'shrub shading'});
  g.dispose();
 }
}
