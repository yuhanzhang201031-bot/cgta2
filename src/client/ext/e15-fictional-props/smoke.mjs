import { paint,collection } from './cameos.ts';
import { Box3, Vector3 } from 'three';
import assert from 'node:assert/strict';
for (const [i, art] of collection.entries()) {
  let previous=Infinity;
  for (const lod of [0,1,2]) {
    const root=paint(i,lod);
    assert.equal(root.children.length,3);
    const box=new Box3().setFromObject(root,true);
    const span=box.getSize(new Vector3());
    assert.ok(Math.abs(span.x - 4)<1e-5);
    assert.ok(box.getCenter(new Vector3()).length()<1e-5);
    let triangles=0;
    for (const mesh of root.children) {
      const geo=mesh.geometry, attrs=geo.attributes, count=attrs.position.count;
      for (const key of ['position','normal','color']) {
        assert.equal(attrs[key].count,count);
        assert.ok(attrs[key].array.every(Number.isFinite));
      }
      assert.ok(geo.index.array.every(k=>k>=0&&k<count));
      assert.equal(geo.index.count%3,0);
      triangles+=geo.index.count/3;
      geo.dispose();
      mesh.material.dispose();
    }
    assert.ok(triangles<previous && triangles>0);
    previous=triangles;
    console.log(art.title,lod,triangles,'OK');
  }
}
