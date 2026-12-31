/** Offline QA only. No host imports. Run with Node from a v0 checkout with its dev dependencies. */
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { strict as assert } from 'node:assert';
const source = await build({
  stdin:{contents:'export * from "./heritage"; export * from "./workboats";',
    resolveDir:fileURLToPath(new URL('.',import.meta.url))},
  bundle:true,format:'esm',platform:'node',write:false
});
const { buildHarbourDisplay, displays, addCivilFinish, hasCivilFinish } =
  await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64'));

function check(g) {
  const {position:p,normal:n,color:c}=g.attributes;
  const indices=g.index.array;
  for (const a of [p,n,c]){
    assert.equal(a.count,p.count);
    assert(a.array.every(Number.isFinite));
  }
  assert(c.array.every(v=>v>=0&&v<=1));
  assert(indices.every(i=>i<p.count));
  assert.equal(indices.length%3,0);
  for(let i=0;i<n.count;i++)assert(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))>.9,'degenerate face '+i);
  g.computeBoundingBox();
  return indices.length/3;
}
for(const key of Object.keys(displays)){
  const {root,setLOD,dispose}=buildHarbourDisplay(key);
  const counts=[];
  for(const tier of ['detail','near','distant','detail']){
    setLOD(tier);
    let count=0,pieces=0;
    root.traverseVisible(o=>{
      if(!o.isMesh)return;
      count+=check(o.geometry);pieces++;
    });
    counts.push(count);
    assert.equal(pieces,tier==='detail'?2:1);
  }
  assert(counts[0]>counts[1]&&counts[1]>counts[2]);
  assert.equal(counts[0],counts[3]);
  let released=0;
  for(const o of root.children)o.geometry.addEventListener('dispose',()=>released++);
  root.children[0].material.addEventListener('dispose',()=>released++);
  dispose();assert.equal(released,4);
  console.log(key,counts.slice(0,3));
}
// A plain rectangle exercises the interface only. Captured reviews use v0's rendered contours.
for(const [id,L,B,H] of [['sh_ternlight',98,17,5.3],['sh_lanternreef',124,19.7,5.8],['sh_borealis',145,25,6.8]]){
  const polar=id==='sh_borealis',survey=id==='sh_lanternreef';
  const dy=z=>H+.65*Math.pow(z/L,2), hb=()=>B/2;
  const bz=L*(polar?.051:survey?.128:.176);
  const by=dy(bz)-.18,bw=B*(polar?.73:.68),bl=L*(polar?.26:survey?.23:.19);
  const counts=[],trim={};
  function add(m,g){
    assert.equal(m,trim);counts.push(check(g));
    assert(g.boundingBox.max.z<L*.52&&g.boundingBox.min.z>=-L*.51);
    assert(g.boundingBox.min.y>0);
    g.dispose();
  }
  assert(hasCivilFinish(id));
  addCivilFinish({id,L,B,dy,hb,bz,by,bw,bl,trim,p:{add},dp:{add}});
  assert.equal(counts.length,2);
  assert(counts[0]<counts[1]);
  console.log(id,'E12 body, trim',counts);
}
for(const id of ['unknown','__proto__','constructor','']){
  assert(!hasCivilFinish(id));addCivilFinish({id});
}
console.log('E12 geometry checks passed');
