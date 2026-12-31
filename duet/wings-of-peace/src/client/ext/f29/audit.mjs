// Node.js 18+ | only imports F29 art code and standard Node modules.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {catalogue,build,glb} from './index.mjs';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const entries=new Set();
assert.equal(new Set(catalogue.map(m=>m.id)).size,6);
assert.throws(()=>build('unknown'));
assert.throws(()=>build(catalogue[0].id,'other'));
for(const {id} of catalogue){
  const levels=['near','far'].map(lod=>build(id,lod));
  assert.ok(levels[1].triangles<levels[0].triangles*.3);
  for(const m of levels){
    assert.equal(m.min[1],0);
    const chunks=createHash('sha256');
    for(const g of m.groups){
      const p=g.positions,n=g.normals;
      assert.ok(g.style.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
      assert.match(g.hex,/^[a-f0-9]{6}$/);
      assert.ok(n.length===p.length && p.length%9===0 && p.every(Number.isFinite));
      chunks.update(p);
      for(let i=0;i<n.length;i+=3)assert.ok(Math.abs(Math.hypot(...n.subarray(i,i+3))-1)<1e-5);
      for(let i=0;i<p.length;i+=9){
        const x=p[i+3]-p[i],y=p[i+4]-p[i+1],z=p[i+5]-p[i+2];
        const u=p[i+6]-p[i],v=p[i+7]-p[i+1],w=p[i+8]-p[i+2];
        assert.ok(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>1e-8);
      }
    }
    const signature=chunks.digest('hex');
    assert.ok(!entries.has(signature));entries.add(signature);
    const data=glb(m),view=new DataView(data.buffer),size=view.getUint32(12,true);
    assert.equal(sha(data),sha(glb(build(id,m.lod))));
    assert.equal(view.getUint32(0,true),0x46546c67);assert.equal(view.getUint32(4,true),2);
    assert.equal(view.getUint32(8,true),data.length);assert.equal(view.getUint32(16,true),0x4e4f534a);
    assert.equal(view.getUint32(24+size,true),0x004e4942);
    const doc=JSON.parse(new TextDecoder().decode(data.slice(20,20+size)));
    assert.equal(doc.buffers[0].byteLength,data.length-28-size);
    assert.equal(view.getUint32(20+size,true),doc.buffers[0].byteLength);
    assert.equal(doc.meshes[0].primitives.length,m.groups.length);
    assert.equal(doc.nodes[0].name,id+'_'+m.lod);
    let points=0;
    for(const prim of doc.meshes[0].primitives){
      const {POSITION,NORMAL}=prim.attributes,a=doc.accessors[POSITION],b=doc.accessors[NORMAL];
      assert.equal(a.count,b.count);points+=a.count;
      for(const attrib of [a,b]){
        const buf=doc.bufferViews[attrib.bufferView];
        assert.ok(buf.byteOffset+buf.byteLength<=doc.buffers[0].byteLength);
        assert.equal(buf.byteLength,attrib.count*12);
        assert.equal(attrib.componentType,5126);
      }
    }
    assert.equal(m.triangles,points/3);
    console.log(id,m.lod,m.triangles,data.length,signature.slice(0,14),sha(data));
  }
}
assert.equal(entries.size,12);

