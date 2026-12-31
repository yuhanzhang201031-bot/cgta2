// node verify.mjs  (Node 22.12+, no engine, game, DOM, GPU or network)
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {catalogue, mesh} from './index.js';
import {render} from './studio.js';
const width=560,height=316,len=width*height;
// Minimal in-memory canvas for the renderer's unlit silhouette mode.
function target(w,h){
  const data=new Uint8ClampedArray(w*h*4);
  return {canvas:{width:w,height:h},data,fillRect(){data.fill(244)},createLinearGradient(){return {addColorStop(){}}},
    createImageData(){return {data}},getImageData(){return {data}},putImageData(){}};
}
function project(model,yaw,pitch){
  const ctx=target(width,height);
  const {pixels}=render(ctx,model,{yaw,pitch,ink:true});
  assert(pixels>len*.045);
  const mask=new Uint8Array(len);
  for(let i=0;i<len;i++)mask[i]=+(ctx.data[i*4]===32);
  assert.equal(mask.reduce((a,b)=>a+b,0),pixels);
  for(let i=0;i<len;i++)if(mask[i]){
    assert(i>=width && i<len-width && i%width>0 && i%width<width-1);
  }
  return mask;
}
function agreement(a,b){
  let common=0,total=0;
  for(let i=0;i<len;i++){common+=a[i]&b[i];total+=a[i]|b[i]}
  return +(common/total).toFixed(4);
}
function check(model){
  const {position:p,color,gloss}=model;
  assert.equal(p.length%9,0);
  assert.equal(color.length,p.length);assert.equal(gloss.length*3,p.length);
  let yMin=Infinity;
  for(let i=0;i<p.length;i+=9){
    const [x,y,z,u,v,w,a,b,c]=p.subarray(i,i+9);
    const area=Math.hypot((v-y)*(c-z)-(w-z)*(b-y),(w-z)*(a-x)-(u-x)*(c-z),(u-x)*(b-y)-(v-y)*(a-x));
    assert(Number.isFinite(area)&&area>1e-9);
    yMin=Math.min(yMin,y,v,b);
  }
  assert.equal(yMin,0);
  return {triangles:p.length/9,positionSHA256:createHash('sha256').update(p).digest('hex')};
}
const views=[[0,1],[31,17],[-36,15],[90,8],[180,1],[0,89],[-90,9],[142,35]];
const results=[],shapes=[];
for(const row of catalogue){
  const close=mesh(row.id),far=mesh(row.id,'far'),a=check(close),b=check(far);
  assert.deepEqual(close,mesh(row.id));
  assert(b.triangles<a.triangles*.15);
  const pairs=views.map(([yaw,pitch])=>{
    const c=project(close,yaw,pitch),f=project(far,yaw,pitch);
    if(!yaw&&pitch===1)shapes.push(c);
    const ratio=agreement(c,f);assert(ratio>.74);
    return ratio;
  });
  results.push({id:row.id,near:a,far:b,reductionPct:+(100-100*b.triangles/a.triangles).toFixed(2),silhouetteIoU:pairs});
}
assert.equal(new Set(results.map(r=>r.near.positionSHA256)).size,6);
const sideComparison=shapes.map((a,i)=>shapes.slice(i+1).map(b=>agreement(a,b)));
assert(Math.max(...sideComparison.flat())<.965);
assert.throws(()=>mesh('unknown'),RangeError);
assert.throws(()=>mesh(catalogue[0].id,'none'),RangeError);
function parts(mask){
  const answer=[];
  const stack=[];
  for(let i=0;i<len;i++)if(mask[i]){
    stack.push(i);mask[i]=0;let size=0;
    while(stack.length){
      size++;
      const p=stack.pop();
      for(let k of [-width,0,width])for(let a=-1;a<=1;a++)if(mask[p+k+a]){mask[p+k+a]=0;stack.push(p+k+a)}
    }
    if(size>8)answer.push([size,i%width,Math.floor(i/width)]);
  }
  return answer.sort((a,b)=>b[0]-a[0]).slice(1)
}
for(const r of catalogue)for(let l of ['near','far']){
 let data=mesh(r.id,l);
 for(let yaw=-180;yaw<180;yaw+=15)for(let pitch of [1,17,68]){
  const clusters=parts(project(data,yaw,pitch));
  assert(!clusters.length,JSON.stringify([r.name,l,yaw,pitch,clusters]));
 }
}
console.log(JSON.stringify({views,results,sideComparison,connectivity:{images:864,minimumSecondaryPixels:9,failures:0}},null,2));
