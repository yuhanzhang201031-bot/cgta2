import {strict as assert} from 'node:assert';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {sculpt,gallery} from './index.mjs';
const here=f=>new URL(f,import.meta.url);
const [html,src]=await Promise.all(['preview.html','index.mjs'].map(f=>readFile(here(f),'utf8')));
assert(html.includes('// BEGIN F3 SOURCE\n'+src+'// END F3 SOURCE'));
const fingerprints=new Set();
const rows=[];
for(const item of gallery){
  let countNear=0;
  for(const level of ['near','far']){
    const id=item.id+'-'+level;
    const parts=sculpt(item.id,level);
    const bytes=await readFile(here('models/'+id+'.glb'));
    assert.equal(bytes.subarray(0,4).toString(),'glTF');
    assert.equal(bytes.readUInt32LE(4),2);
    assert.equal(bytes.readUInt32LE(8),bytes.length);
    const n=bytes.readUInt32LE(12);
    const data=JSON.parse(bytes.subarray(20,20+n).toString());
    const bin=bytes.subarray(28+n);
    assert.equal(bin.length,data.buffers[0].byteLength);
    assert.equal(data.meshes[0].primitives.length,parts.length);
    assert(!data.animations&&!data.skins&&!data.images&&!data.buffers[0].uri);
    const shape=createHash('sha256');
    let triangles=0;
    for(const [i,p] of parts.entries()){
      const u=data.meshes[0].primitives[i];
      assert.equal(data.materials[u.material].name,p.name);
      assert.equal(p.position.length,p.normal.length);
      for(const attrib of ['position','normal']){
        const a=data.accessors[u.attributes[attrib.toUpperCase()]], v=data.bufferViews[a.bufferView];
        assert.equal(a.count,p[attrib].length/3);
        assert(bin.subarray(v.byteOffset,v.byteOffset+v.byteLength).equals(Buffer.from(p[attrib].buffer)));
        assert(p[attrib].every(Number.isFinite));
      }
      shape.update(Buffer.from(p.position.buffer));
      for(let i=0;i<p.position.length;i+=9){
        const a=p.position,b=p.normal,ux=a[i+3]-a[i],uy=a[i+4]-a[i+1],uz=a[i+5]-a[i+2];
        const vx=a[i+6]-a[i],vy=a[i+7]-a[i+1],vz=a[i+8]-a[i+2];
        assert((uy*vz-uz*vy)*b[i]+(uz*vx-ux*vz)*b[i+1]+(ux*vy-uy*vx)*b[i+2]>1e-10,'zero area or inverted '+p.name);
        assert(Math.abs(Math.hypot(b[i],b[i+1],b[i+2])-1)<1e-5);
        triangles++;
      }
    }
    const hash=shape.digest('hex');
    assert(!fingerprints.has(hash));fingerprints.add(hash);
    if(level==='near')countNear=triangles;
    else assert(triangles<countNear/3);
    rows.push({id,triangles,materials:parts.length,bytes:bytes.length,shape:hash.slice(0,12)});
  }
}
assert.throws(()=>sculpt('j20'));
assert.throws(()=>sculpt('j20s','wrong'));
console.table(rows);
console.log('F3 preview, geometry and binary consistency checks passed.');
