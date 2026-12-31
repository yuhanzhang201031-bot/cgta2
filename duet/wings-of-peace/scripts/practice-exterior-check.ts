import assert from 'node:assert/strict';
import {buildPracticeExterior} from '../src/client/render/practiceExterior';
import * as T from 'three';
for(const id of ['workshop','supply','inspection'] as const){
  const m=buildPracticeExterior(id),g=m.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal'),c=g.getAttribute('color'),ii=g.index!;
  assert.equal(g.groups.length,0);assert.equal(m.children.length,0);assert.equal(Array.isArray(m.material),false);
  assert.equal(p.count,c.count);assert.equal(p.count,n.count);assert.equal(m.material.map,null);
  const paint=new Set<string>(),v=(i:number)=>new T.Vector3().fromBufferAttribute(p,i);
  for(let i=0;i<p.count;i++){
    const P=v(i);assert.ok([P.x,P.y,P.z].every(Number.isFinite));
    assert.ok(P.y>=0&&P.y<7.3);
    assert.ok(Math.abs(P.x)>=6.2||P.z>11,'central approach kept clear');
    assert.ok(Math.abs(P.x)>10.28||Math.abs(P.z)>11.27,'no art in usable floor area');
    if(n.getZ(i)<-.999)paint.add([c.getX(i),c.getY(i),c.getZ(i)].join(','));
    assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(n,i).length()-1)<.0001);
  }
  for(let i=0;i<ii.count;i+=3){
    const [a,b,d]=[0,1,2].map(o=>v(ii.getX(i+o)));
    assert.ok(new T.Vector3().crossVectors(b.clone().sub(a),d.clone().sub(a)).length()>.00001);
    // Prevent triangles bridging the doorway even if their vertices lie outside the lane.
    if(Math.min(a.z,b.z,d.z)<-10.5)assert.ok(Math.min(a.x,b.x,d.x)>6.2||Math.max(a.x,b.x,d.x)<-6.2);
  }
  const hits:T.Intersection[]=[];m.raycast(new T.Raycaster(new T.Vector3(8,4,-40),new T.Vector3(0,0,1)),hits);assert.equal(hits.length,0);
  assert.ok(paint.size>=9);assert.ok(ii.count/3<1200);
  const geomBytes=p.array.byteLength+n.array.byteLength+c.array.byteLength+ii.array.byteLength;
  console.log(id,JSON.stringify({vertices:p.count,triangles:ii.count/3,geometryBytes:geomBytes,meshCount:1,materials:1,textureCount:0,frontColours:paint.size}));
  m.geometry.dispose();m.material.dispose();
}
