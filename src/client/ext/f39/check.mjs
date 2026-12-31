// Only the two local pure art scripts are read. No host application modules.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source = ['separation.js','swatch.js'].map(name=>readFileSync(new URL(name,import.meta.url),'utf8'));
const [art, mesh] = runInNewContext(source.join('\n')+'\n;[F39Art,F39Swatch]', {}, {timeout:2000});
const total = {};
for (const [lod,{vertices,parts}] of Object.entries(mesh)) {
  assert.equal(vertices.length%3,0);
  assert(vertices.every(Number.isSafeInteger));
  total[lod]=0;
  for (const [k,seq] of Object.entries(parts)) {
    assert(k in art.frame({},0));
    assert.equal(seq.length%4,0);
    assert(seq.length);
    total[lod]+=seq.length/4;
    for(let i=0;i<seq.length;i+=4) {
      assert(seq[i]>=1 && seq[i]<=11);
      const ix = seq.slice(i+1,i+4);
      assert(ix.every(n=>Number.isInteger(n) && n>=0 && n<vertices.length/3));
      assert.equal(new Set(ix).size,3);
      const [a,b,c] = ix.map(n=>vertices.slice(n*3,n*3+3));
      const u=b.map((x,j)=>x-a[j]),v=c.map((x,j)=>x-a[j]);
      assert(u.some((x,j)=>x*v[(j+1)%3]!==v[j]*u[(j+1)%3]));
      if (k==='left') assert(a[0]>0 && b[0]>0 && c[0]>0);
      if (k==='right') assert(a[0]<0 && b[0]<0 && c[0]<0);
    }
  }
}
assert(total.near>total.far);
const ab = JSON.stringify(art.frame({},0));
const close = (x,y) => assert(Math.abs(x-y)<1e-9);
for(let mask=0;mask<8;mask++) {
  const selected=Object.fromEntries(art.keys.map((k,i)=>[k,!!(mask & 1<<i)]));
  const prev = {};
  for(let step=0;step<=100;step++) {
    const state=art.frame(selected,step/100);
    if (step===0 || mask===0) assert.equal(JSON.stringify(state),ab);
    assert.equal(state.base.visible,true);
    for (const k of art.keys) {
      const p=state[k], m=p.matrix, edge=state[k+'Edge'];
      assert(m.every(Number.isFinite));
      for (let a=0;a<3;a++) for(let b=0;b<3;b++)
        close([0,1,2].reduce((s,c)=>s+m[a*4+c]*m[b*4+c],0), a===b?1:0);
      assert(p.opacity>=0 && p.opacity<=(prev[k]??1));
      prev[k]=p.opacity;
      assert.equal(p.visible,p.opacity>0);
      assert.equal(edge.visible,edge.opacity>0);
      if (!selected[k]) {
        assert.deepEqual(p,state.base);
        assert.equal(edge.visible,false);
      } else {
        if (step===58) {
          assert(p.visible && edge.visible);
          assert.notDeepEqual(m,state.base.matrix);
        }
        if (step===100) assert(!p.visible && edge.visible);
      }
    }
  }
  assert.equal(JSON.stringify(art.frame(selected,0)), ab);
  assert.deepEqual(art.frame(selected,-1),art.frame(selected,0));
  assert.deepEqual(art.frame(selected,2),art.frame(selected,1));
}
assert.throws(()=>art.frame({},NaN));
console.log('PASS',JSON.stringify(total),'8 selections x 101 samples, reset, bounds, topology, side convention');
