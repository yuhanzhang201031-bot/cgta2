// node verify.cjs   —   geometry and independent orthographic coverage checks
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const mod={exports:{}};
vm.runInNewContext(fs.readFileSync(__dirname+'/shells.js','utf8'),{module:mod});
const api=mod.exports;
const W=512;
function silhouette(data,yaw,pitch) {
  const mask=new Uint8Array(W*W);
  const a=yaw*Math.PI/180,b=pitch*Math.PI/180,{cos,sin}=Math;
  function project(i){
    const x=data[i],y=data[i+1],z=data[i+2];
    return [W/2+(x*cos(a)-z*sin(a))*32,W/2+(y*cos(b)-(x*sin(a)+z*cos(a))*sin(b))*32];
  }
  for(let i=0;i<data.length;i+=36){
    const [x,y]=project(i),[q,r]=project(i+12),[u,v]=project(i+24);
    const det=(q-x)*(v-y)-(r-y)*(u-x);
    if(Math.abs(det)<1e-10)continue;
    const xmax=Math.max(x,q,u),ymax=Math.max(y,r,v);
    for(let j=Math.floor(Math.min(y,r,v));j<=ymax;j++)for(let k=Math.floor(Math.min(x,q,u));k<=xmax;k++){
      const a=((k+.5-x)*(v-y)-(j+.5-y)*(u-x))/det,b=((j+.5-y)*(q-x)-(k+.5-x)*(r-y))/det;
      if(a>=0&&b>=0&&a+b<=1)mask[j*W+k]=1;
    }
  }
  return mask;
}
function iou(a,b){
  let both=0,either=0;
  for(let i=0;i<a.length;i++){both+=a[i]&b[i];either+=a[i]|b[i];}
  assert(either>1000);
  return +(both/either).toFixed(4);
}
const views=[[46,29],[180,90],[90,0],[142,23],[46,-32]],tops=[];
const results=[];
for(const {id} of api.catalog){
  const [near,far]=['near','far'].map(lod=>{
    const mesh=api.build(id,lod),d=mesh.data;
    assert.equal(d.length%36,0);assert(d.every(Number.isFinite));
    assert.equal(mesh.pieces.reduce((n,p)=>n+p.count,0),d.length/12);
    for(let i=0;i<d.length;i+=12){
      assert(Math.hypot(...d.subarray(i,i+3))<8);
      assert(Math.abs(Math.hypot(...d.subarray(i+3,i+6))-1)<1e-5);
      assert(d.subarray(i+6,i+12).every(x=>x>=0&&x<=1));
      if(i%36===0){
        const ax=d[i+12]-d[i],ay=d[i+13]-d[i+1],az=d[i+14]-d[i+2];
        const bx=d[i+24]-d[i],by=d[i+25]-d[i+1],bz=d[i+26]-d[i+2];
        assert(Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)>1e-11);
      }
    }
    return {triangles:mesh.triangles,masks:views.map(v=>silhouette(d,...v))};
  });
  assert(far.triangles<near.triangles*.25);
  const overlap=near.masks.map((s,i)=>iou(s,far.masks[i]));
  tops.push(near.masks[1]);
  results.push({id,near:near.triangles,far:far.triangles,overlap});
}
const distinct=iou(tops[0],tops[1]);
console.log(JSON.stringify({views,results,distinct},null,2));
assert(distinct<.8);
for(const item of results)assert(Math.min(...item.overlap)>.9);
assert.throws(()=>api.build('swan','near'));
assert.throws(()=>api.build(api.catalog[0].id,'fake'));
