// Check the six packed meshes against the exact data used by the offline preview.
const assert=require('node:assert/strict'),fs=require('node:fs'),{createHash}=require('node:crypto');
const art=require('./shells.js');
async function run(){
  const {f14,loadF14Shell}=await import('./index.mjs');
  assert.deepEqual(Object.keys(f14),art.ids);
  const shapes=new Set();
  for(const id of art.ids)for(const level of ['near','far']){
    // URL-only loader stub. Real GLB import is independently checked in Blender.
    const url=await loadF14Shell({loadAsync:async s=>({scene:new URL(s)})},id,level);
    const bytes=fs.readFileSync(url),u32=i=>bytes.readUInt32LE(i);
    assert.equal(u32(0),0x46546c67);assert.equal(u32(4),2);assert.equal(u32(8),bytes.length);
    const offset=20+u32(12),doc=JSON.parse(bytes.subarray(20,offset).toString());
    assert.equal(u32(16),0x4e4f534a);assert.equal(u32(offset+4),0x004e4942);
    assert.equal(offset+8+u32(offset),bytes.length);
    assert.equal(doc.buffers[0].byteLength,u32(offset));
    for(const k of ['animations','skins','textures','images','extensionsRequired'])assert.equal(doc[k],undefined);
    assert.equal(doc.buffers[0].uri,undefined);assert.equal(doc.meshes.length,1);
    assert.equal(doc.nodes.length,1);assert.equal(doc.nodes[0].mesh,0);
    const expected=art.build(id,level), prim=doc.meshes[0].primitives;
    assert.equal(prim.length,expected.length);assert.equal(prim.length,level==='near'?4:1);
    const parts=createHash('sha256');let count=0,vertexCount=0;
    function get(index,ctor,type) {
      const a=doc.accessors[index],v=doc.bufferViews[a.bufferView];
      assert.equal(v.byteOffset%4,0);assert.equal(a.type,type);
      assert.equal(a.componentType,ctor===Uint8Array?5121:ctor===Uint16Array?5123:ctor===Uint32Array?5125:5126);
      assert.equal(v.byteLength,ctor.BYTES_PER_ELEMENT*a.count*({VEC3:3,VEC4:4,SCALAR:1})[type]);
      const start=offset+8+v.byteOffset;
      assert(start+v.byteLength<=bytes.length);
      return new ctor(bytes.buffer.slice(bytes.byteOffset+start,bytes.byteOffset+start+v.byteLength));
    }
    prim.forEach(({attributes:a,indices,material},i)=>{
      const ref=expected[i],pos=get(a.POSITION,Float32Array,'VEC3'),nor=get(a.NORMAL,Float32Array,'VEC3'),
        col=get(a.COLOR_0,Uint8Array,'VEC4'),idx=get(indices,ref.idx.constructor,'SCALAR');
      assert.deepEqual(pos,ref.pos);assert.deepEqual(idx,ref.idx);assert.deepEqual(nor,ref.nor);
      assert.equal(doc.accessors[a.COLOR_0].normalized,true);
      assert.equal(doc.materials[material].name,ref.name);
      assert(pos.every(Number.isFinite));assert.equal(pos.length,nor.length);
      for(let k=0;k<pos.length;k+=3){
        assert(Math.abs(Math.hypot(...nor.subarray(k,k+3))-1)<1e-5);
        const j=k/3*4;
        assert(col[j]===ref.col[k]&&col[j+1]===ref.col[k+1]&&col[j+2]===ref.col[k+2]&&col[j+3]===255);
      }
      assert.equal(idx.length%3,0);assert(idx.every(i=>i<pos.length/3));
      for(let k=0;k<idx.length;k+=3)assert(idx[k]!==idx[k+1]&&idx[k+1]!==idx[k+2]&&idx[k]!==idx[k+2]);
      count+=idx.length/3;vertexCount+=pos.length/3;parts.update(pos);parts.update(idx);
    });
    const hash=parts.digest('hex');assert(!shapes.has(hash));shapes.add(hash);
    console.log(id,level,vertexCount,'vertices',count,'triangles',prim.length,'primitives',hash);
  }
  await assert.rejects(loadF14Shell(null,'missing'),RangeError);
  await assert.rejects(loadF14Shell(null,'c17','medium'),RangeError);
}
run().catch(e=>{console.error(e);process.exitCode=1});
