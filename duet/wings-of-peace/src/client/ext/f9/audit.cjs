/* Run with node audit.cjs. Does not import the game. */
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
require('./shell.js');
const unique=new Set();
function inspect(id,level){
  const {position:p,normal:n,index:x,color:c,surface:s}=PeaceF9.build(id,level);
  assert.equal(p.length,n.length);
  assert.equal(p.length,c.length);
  assert.equal(p.length,s.length*3);
  assert.equal(x.length%3,0);
  assert(p.every(Number.isFinite)&&n.every(Number.isFinite)&&c.every(z=>z>=0&&z<=1));
  assert(x.every(z=>z<s.length));
  const digest=createHash('sha256').update(p).digest('hex');
  assert(!unique.has(digest));unique.add(digest);
  let degenerate=0,reversed=0,badNormals=0;
  for(let k=0;k<n.length;k+=3)if(Math.abs(Math.hypot(...n.slice(k,k+3))-1)>.003)badNormals++;
  for(let k=0;k<x.length;k+=3){
    let a=x[k]*3,b=x[k+1]*3,c=x[k+2]*3;
    let [u,v,w]=p.slice(b,b+3).map((z,k)=>z-p[a+k]),[d,e,f]=p.slice(c,c+3).map((z,k)=>z-p[a+k]);
    let normal=[v*f-w*e,w*d-u*f,u*e-v*d];
    if(Math.hypot(...normal)<1e-8)degenerate++;
    if(normal.reduce((sum,z,j)=>sum+z*(n[a+j]+n[b+j]+n[c+j]),0)<0)reversed++;
  }
  console.log([id,level,'vertices='+p.length/3,'triangles='+x.length/3,'degenerate='+degenerate,'reversed='+reversed,'badNormals='+badNormals,digest].join(' '));
  if(degenerate+reversed+badNormals)process.exitCode=1;
  return x.length;
}
for(const {id} of PeaceF9.catalog)assert(inspect(id,'near')>inspect(id,'far')*2);
assert.throws(()=>PeaceF9.build('unknown'),RangeError);
assert.throws(()=>PeaceF9.build('x29','medium'),RangeError);
