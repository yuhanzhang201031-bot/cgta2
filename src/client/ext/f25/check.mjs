// Offline geometry audit. Run "node check.mjs" inside this directory.
import {strict as assert} from 'node:assert';
import {catalog,geometry} from './index.mjs';
const {hypot,min,max,floor,ceil}=Math;
const sub=(u,v)=>u.map((x,k)=>x-v[k]);
const cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
const dot=(u,v)=>u.reduce((t,x,k)=>t+v[k]*x,0);
function audit(m) {
  const {position:v,normal:n,index:t,uv,color,parts}=m;
  assert(v.length>0&&v.length===n.length&&v.length===color.length&&uv.length===2*v.length/3);
  assert(t.length%3===0 && t.every(i=>i<v.length/3));
  for(const a of [v,n,uv,color])assert(a.every(Number.isFinite));
  assert(uv.every(x=>x>=0&&x<=1)&&color.every(x=>x>=0&&x<=1));
  const vec=(x,i)=>Array.from(x.subarray(3*i,3*i+3));
  for(let i=0;i<n.length/3;i++)assert(Math.abs(hypot(...vec(n,i))-1)<1e-5);
  let bad=0;
  for(const part of parts){
    const edges=new Map();
    for(let j=part.first;j<part.first+part.count;j+=3){
      const ii=Array.from(t.subarray(j,j+3)),p=ii.map(i=>vec(v,i));
      const face=cross(sub(p[1],p[0]),sub(p[2],p[0]));
      assert(hypot(...face)>1e-10);
      if(ii.reduce((a,i)=>a+dot(face,vec(n,i)),0)<=0)bad++;
      const key=p.map(pt=>pt.map(x=>Math.round(1e6*x)).join(','));
      for(let k=0;k<3;k++){
        const a=key[k],b=key[(k+1)%3],name=[a,b].sort().join(':');
        edges.set(name,(edges.get(name)||0)+(a<b?1:-1));
      }
    }
    assert([...edges.values()].every(x=>x===0),part.label+' open seam');
  }
  assert.equal(bad,0,'winding disagrees with normals');
}
// Independent JS rasterization with a fixed orthographic frame for every design.
// Scan triangles into one binary coverage mask without using color, texture or WebGL.
function mask({position:v,index:I},axis){
  const W=832,H=384,m=new Uint8Array(W*H);
  for(let i=0;i<I.length;i+=3){
    let p=[I[i],I[i+1],I[i+2]].map(j=>[416+80*v[3*j],192-80*v[3*j+axis]]);
    const [a,b,c]=p;
    if((b[0]-a[0])*(c[1]-a[1])<=(b[1]-a[1])*(c[0]-a[0]))continue;
    const y=p.map(x=>x[1]);
    for(let j=ceil(min(...y));j<max(...y);j++){
      const hit=[];
      for(let k=0;k<3;k++){
        const [x1,y1]=p[k],[x2,y2]=p[(k+1)%3];
        if(j>=min(y1,y2)&&j<max(y1,y2))hit.push(x1+(x2-x1)*(j-y1)/(y2-y1));
      }
      if(hit.length===2)m.fill(1,W*j+ceil(min(...hit)),W*j+ceil(max(...hit)));
    }
  }
  assert(m.reduce((a,b)=>a+b,0)>10000);
  return m;
}
function iou(a,b){
  let both=0,any=0;
  a.forEach((v,k)=>{both+=v&b[k];any+=v|b[k]});
  return +(both/any).toFixed(5);
}
const masks=[],counts=[],pairs=[];
assert.equal(catalog.length,6);assert.equal(new Set(catalog.map(x=>x.id)).size,6);
for(const code of ['CN','US','RU'])assert.equal(catalog.filter(x=>x.country===code).length,2);
for(const {id,title} of catalog){
  const near=geometry(id),far=geometry(id,'far');audit(near);audit(far);
  assert.deepEqual(geometry(id),near);
  assert(far.index.length<near.index.length*.15);
  const side=mask(near,1),top=mask(near,2);
  const sideIoU=iou(side,mask(far,1)),topIoU=iou(top,mask(far,2));
  assert(sideIoU>.94 && topIoU>.94);
  counts.push({title,near:near.index.length/3,far:far.index.length/3,sideIoU,topIoU});
  for(const m of masks){
    const profile=iou(side,m.side),above=iou(top,m.top);
    assert(profile<.98&&above<.98);
    pairs.push({one:m.title,two:title,profile,above});
  }
  masks.push({side,top,title});
}
assert.throws(()=>geometry('missing'));assert.throws(()=>geometry(catalog[0].id,'invalid'));
console.log(JSON.stringify({counts,pairs},null,2));
