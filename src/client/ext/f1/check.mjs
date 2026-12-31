// Run with Node.js. Uses only F1 geometry data and built-in modules.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {cards,build} from './index.mjs';
const hashes=new Set();
for(const c of cards){
  let nearCount;
  for(const lod of ['near','far']){
    const model=build(c.id,lod),h=createHash('sha256');
    let triangles=0;
    for(const b of model.groups){
      const {positions:p,normals:n,indices:i,colors:k}=b;
      assert.equal(p.length,k.length);assert.equal(p.length,n.length);
      assert(p.every(Number.isFinite));assert(k.every(x=>x>=0&&x<=1));
      assert.equal(p.length%3,0);assert.equal(i.length%3,0);
      assert(p.length/3<=65535&&i.every(x=>x<p.length/3));
      for(let j=0;j<n.length;j+=3)assert(Math.abs(Math.hypot(n[j],n[j+1],n[j+2])-1)<1e-5);
      for(let j=0;j<i.length;j+=3){
        const a=i[j]*3,b=i[j+1]*3,c=i[j+2]*3;
        const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
        const X=p[c]-p[a],Y=p[c+1]-p[a+1],Z=p[c+2]-p[a+2];
        assert(Math.hypot(y*Z-z*Y,z*X-x*Z,x*Y-y*X)>1e-10,'Collapsed triangle');
      }
      triangles+=i.length/3;
      h.update(p);h.update(i);
    }
    assert.equal(triangles,model.triangles);
    if(lod==='near')nearCount=triangles;
    else assert(triangles<.3*nearCount);
    const digest=h.digest('hex');
    assert(!hashes.has(digest));hashes.add(digest);
    console.log(model.id,lod,triangles,digest);
  }
}
assert.throws(()=>build('f1-unknown'),RangeError);
assert.throws(()=>build('f1-j7','unknown'),RangeError);
assert.equal(hashes.size,6);
