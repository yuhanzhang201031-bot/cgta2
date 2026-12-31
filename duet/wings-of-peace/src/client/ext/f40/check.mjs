import assert from 'node:assert/strict';
import {list,find,finishes} from './paint.mjs';
import './fixtures.js';
const {build}=globalThis.F40Samples;
assert.equal(list.length,16);
for(const prop of ['id','title','en','colors'])
  assert.equal(new Set(list.map(d=>String(d[prop]))).size,list.length);
assert.equal(new Set(list.map(d=>d.code)).size,8);
for(const d of list){
  assert.equal(find(d.id),d);
  assert.match(d.id,/^f40-[a-z]{2}-(now|heritage)$/);
  assert.equal(list.filter(x=>x.code===d.code&&x.era!==d.era).length,1);
  assert.ok(d.colors.every(x=>/^#[a-f0-9]{6}$/.test(x)))
}
assert.throws(()=>find('factory'),RangeError);
for(const family of Object.keys(finishes)){
  let prev=Infinity;
  for(const lod of ['near','far']){
    const {triangles,batches}=build(family,lod);
    assert.ok(triangles>0&&triangles<prev);prev=triangles;
    for(const b of batches){
      assert.equal(b.vertices.length%24,0);
      assert.ok(b.vertices.every(Number.isFinite));
      assert.ok(['side','top','edge','fixed'].includes(b.panel))
    }
    assert.equal(new Set(batches.map(b=>b.panel)).size,4);
    console.log(family,lod,triangles,'triangles',batches.length,'batches')
  }
}
console.log('OK · 8 countries, 16 distinct palettes, 3 finishes, 2 LODs');
