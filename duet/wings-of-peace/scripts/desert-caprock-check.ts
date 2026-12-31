import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {MAPS} from '../src/shared/maps';
import {buildWorld, GRID, HALF} from '../src/shared/world';
import {terrainRim} from '../src/client/render/terrainRim';
import {desertMesa} from '../src/client/render/desertMesa';

const sum=(a:Uint8Array|Float32Array|string)=>createHash('sha256').update(
  typeof a==='string'?a:new Uint8Array(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
const unchanged=(w:ReturnType<typeof buildWorld>)=>({
  height:sum(w.heights),surface:sum(w.surf),roads:sum(JSON.stringify(w.roads)),bridges:sum(JSON.stringify(w.bridges)),
  contact:sum(new Float32Array(Array.from({length:32768},(_,i)=>{
    const x=(i%256)*40-HALF,z=Math.floor(i/256)*80-HALF;return w.vehicleGroundAt(x,z);
  })))
});
for(const def of MAPS.filter(m=>m.id!=='desert'))for(const low of [true,false])assert.equal(desertMesa(def.id,low),undefined);
for(const local of [false,true]){
  const w=buildWorld(MAPS.find(m=>m.id==='desert')!,local),original=unchanged(w);
  const dummy=new Float32Array((GRID+1)**2*3),rim=new T.Mesh(terrainRim(w,dummy,dummy),new T.MeshBasicMaterial());
  rim.updateMatrixWorld(true);const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  for(const low of [false,true]){
    const g=desertMesa('desert',low)!,p=g.attributes.position,n=g.attributes.normal,ix=g.index!.array;
    assert.equal(ix.length/3,low?1984:5952);
    const bounds=new T.Box3().setFromBufferAttribute(p as T.BufferAttribute);assert(bounds.min.z>HALF);
    assert(Number.isFinite(bounds.max.y)); for(let i=0;i<p.count;i++){
      assert(Number.isFinite(p.getX(i))&&Number.isFinite(p.getY(i))&&Number.isFinite(p.getZ(i)));
      assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.0001);
    }
    // The three concealed bottom loops are the only allowed open edges.
    const edges=new Map<number,number>();const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    for(let i=0;i<ix.length;i+=3){
      a.fromBufferAttribute(p,ix[i]);b.fromBufferAttribute(p,ix[i+1]);c.fromBufferAttribute(p,ix[i+2]);
      assert(b.sub(a).cross(c.sub(a)).lengthSq()>0.0001);
      for(let j=0;j<3;j++){
        const a=ix[i+j],b=ix[i+(j+1)%3],key=Math.min(a,b)*65536+Math.max(a,b);
        edges.set(key,(edges.get(key)??0)+1);
      }
    }
    let open=0,cover=Infinity;
    for(const [key,count] of edges){
      if(count===2)continue;assert.equal(count,1);open++;
      const i=Math.floor(key/65536);ray.ray.origin.set(p.getX(i),3000,p.getZ(i));
      const h=ray.intersectObject(rim,false)[0];assert(h);cover=Math.min(cover,h.point.y-p.getY(i));
    }
    assert.equal(open,low?64:192);assert(cover>5);
    assert.deepEqual(unchanged(w),original);console.log(JSON.stringify({local,low,triangles:ix.length/3,
      openBuried:open,minBurial:+cover.toFixed(1),minimumDistanceOutsideMap:+(bounds.min.z-HALF).toFixed(1),...original}));
    g.dispose();
  }
  rim.geometry.dispose();rim.material.dispose();
}
