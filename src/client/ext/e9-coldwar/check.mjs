// Run after applying review-only.diff in an isolated copy of v0.
// No application entry, user settings, or simulation modules are loaded.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildJet, station, ring, materials } from '../newjets/buildJet.js';
import { SPECS as first } from '../coldwar/specs.js';
import { SPECS as extra } from '../newjets/specs.js';
import { portraits } from './portraits.js';
import { applyAirframeDetail } from '../airframe/airframeDetail.js';

const all=[...first,...extra];
const digest=x=>createHash('sha256').update(x).digest('hex');
const shapeKeys=new Set(), farKeys=new Set(), target=Object.keys(portraits);
assert.equal(target.length,30);
assert.equal(new Set(target.map(id=>portraits[id].title)).size,30);
const seen=new Set(), results=[], outlines=new Set();
for(const spec of all){
  const input=JSON.stringify(spec);
  const ext=buildJet(spec);
  assert.equal(JSON.stringify(spec),input);
  assert.equal(ext.root.name,spec.id);
  assert.equal(ext.near.visible,true);
  assert.equal(ext.far.visible,false);
  assert.equal(ext.near.userData.role,'lod');
  assert.equal(ext.far.userData.role,'lodfar');
  const result={id:spec.id};
  for(const lod of [ext.near,ext.far]){
    const near=lod===ext.near;
    const bodies=lod.children.filter(o=>o.userData.e9Body);
    if(!target.includes(spec.id)){ assert.equal(bodies.length,0);continue; }
    seen.add(spec.id);
    assert.equal(bodies.length,1);
    const [mesh]=bodies,g=mesh.geometry;
    assert.equal(mesh.userData.e9Body,spec.id);
    assert.equal(mesh.name,'paint');
    assert.equal(mesh.material.name,'jet:paint');
    assert.notEqual(mesh.material,materials().paint);
    assert.equal(mesh.material.vertexColors,true);
    for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite));
    const {position:p,normal:n,uv}=g.attributes;
    assert.ok(uv.array.every(x=>x>=-1e-5 && x<=1.00001));
    assert.ok(g.index.array.every(i=>i<p.count));
    const R=near?56:16, N=near?104:20, Lb=ext.root.userData.air.k*spec.L;
    let moved=0, protectedVertices=0, maxRelativeShift=0;
    for(let i=0;i<=N;++i){
      const k=i*(R+1);
      const f=(spec.L/2-p.getZ(k))/Lb;
      const st=station(spec.body,f);
      assert.ok(Math.abs(p.getX(k)-p.getX(k+R))<.0001);
      assert.ok(Math.abs(n.getX(k)-n.getX(k+R))<.0001);
      for(let j=0;j<=R;++j){
        const a=Math.PI*2*(j/R-.25), q=ring(st,a);
        const d=Math.hypot(p.getX(k+j)-q.x,p.getY(k+j)-q.y);
        if(i===0 || i===N || (Math.sin(a)>=.52 && f>=spec.canopy.zf0/spec.L && f<=spec.canopy.zf1/spec.L)){
          assert.ok(d<.0001,spec.id+' boundary mismatch');++protectedVertices;
        }
        if(d>.001)++moved;
        maxRelativeShift=Math.max(maxRelativeShift,d/spec.L);
      }
    }
    assert.ok(moved>R*N*.25,spec.id+' needs a geometric change');
    assert.ok(maxRelativeShift<.03);
    // Compare only the normalised side and plan silhouettes, without any
    // vertex colours, UVs, type names, absolute sizes or cap topology.
    const profile=[];
    if(near) {
      for(let i=1;i<N;i+=2) {
        const row=i*(R+1);
        profile.push(...[p.getX(row+R/4),p.getY(row),p.getY(row+R/2)]
          .map(x=>Math.round(x/spec.L*1000)));
      }
      outlines.add(digest(JSON.stringify(profile)));
    }
    const hash=digest(p.array);
    (near?shapeKeys:farKeys).add(hash);
    result[near?'near':'far']={hash,triangles:g.index.count/3,moved,protectedVertices,
      maxShiftInPercentOfArtLength:+(maxRelativeShift*100).toFixed(3)};
  }
  if(target.includes(spec.id)){
    applyAirframeDetail(ext.root,spec,{near:ext.near,materialTest:m=>m.name==='jet:paint'});
    const mesh=ext.near.children.find(o=>o.userData.e9Body);
    assert.ok(mesh.geometry.attributes.aSkin);
    assert.ok(mesh.geometry.attributes.aSkin.array.every(Number.isFinite));
    assert.equal(mesh.material.name,'jet:paint:skin');
    assert.equal(ext.far.children.find(o=>o.userData.e9Body).material.name,'jet:paint');
    results.push(result);
  }
  ext.root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});
}
for(const keys of [seen,shapeKeys,farKeys,outlines])assert.equal(keys.size,30);
assert.equal(all.length-seen.size,10);
assert.equal(materials().paint.map,null);
console.log(JSON.stringify({models:results.length,otherIds:all.filter(s=>!seen.has(s.id)).map(s=>s.id),
  distinctOutlines:outlines.size,distinctNear:shapeKeys.size,distinctFar:farKeys.size,results},null,2));
