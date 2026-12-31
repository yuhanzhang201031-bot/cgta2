// Standalone CPU z-buffer, with no imports from the viewer or game.
// Node 22.2+ for zlib.crc32. Omit --png for an in-memory test only.
import assert from 'node:assert/strict'
import { deflateSync, crc32 } from 'node:zlib'
import { createHash } from 'node:crypto'
import { writeFileSync,mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { catalog,createGeometry,createShipLOD,disposeShip } from './index.mjs'

const option=flag=>process.argv.slice(2).find(s=>s.startsWith('--'+flag+'='))?.split('=')[1]
const three=option('three')
const T=three?await import(pathToFileURL(resolve(three,'build/three.module.js'))):null
const out=option('png')
if(out) mkdirSync(out,{recursive:true})
const W=1400,H=442
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0)
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const sub=(a,b)=>a.map((v,i)=>v-b[i])
const norm=a=>a.map(v=>v/Math.hypot(...a))
function raster(groups,plan){
  const depth=new Float32Array(W*H).fill(-Infinity)
  const rgb=Buffer.alloc(W*H*4)
  const light=norm([-1,1.4,.45])
  const camera=plan?[0,1,0]:[-1,0,0]
  const screen=([x,y,z])=>[W*.5+12.85*z,H*.5-(plan?x:y-12)*12.85,plan?y:-x]
  function px(a,b,c,ink) {
    const normal=norm(cross(sub(b,a),sub(c,a)))
    const intensity=.52+.56*Math.max(0,dot(normal,light)*Math.sign(dot(normal,camera)))
    const colors=ink.map(v=>Math.min(255,Math.round(255*Math.pow(v*intensity,1/2.2))))
    const [x,y,z]=screen(a),[u,v,w]=screen(b),[s,t,r]=screen(c)
    const det=(v-t)*(x-s)+(s-u)*(y-t)
    if(Math.abs(det)<1e-6)return
    const left=Math.floor(Math.min(x,u,s)),right=Math.ceil(Math.max(x,u,s))
    const low=Math.floor(Math.min(y,v,t)),high=Math.ceil(Math.max(y,v,t))
    assert(left>0&&right<W-1&&low>0&&high<H-1,'frame clips artwork')
    for(let py=low;py<=high;py++) for(let q=left;q<=right;q++) {
      const m=((v-t)*(q+.5-s)+(s-u)*(py+.5-t))/det
      const n=((t-y)*(q+.5-s)+(x-s)*(py+.5-t))/det
      const l=1-m-n
      if(m<0||n<0||l<0)continue
      const h=z*m+w*n+r*l,idx=py*W+q
      if(h<=depth[idx])continue
      depth[idx]=h
      rgb[idx*4]=colors[0]
      rgb[idx*4+1]=colors[1]
      rgb[idx*4+2]=colors[2]
      rgb[idx*4+3]=255
    }
  }
  for(const {position:p,color} of groups) for(let i=0;i<p.length;i+=9){
    const read=k=>[p[i+k],p[i+k+1],p[i+k+2]]
    const a=read(0),b=read(3),c=read(6)
    assert(Math.hypot(...cross(sub(b,a),sub(c,a)))>1e-8,'zero-area face')
    px(a,b,c,[color[i],color[i+1],color[i+2]])
  }
  return rgb
}
function store(name,pixels) {
  const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
  function chunk(tag,data){
    const payload=Buffer.concat([Buffer.from(tag),data])
    return Buffer.concat([u32(data.length),payload,u32(crc32(payload))])
  }
  const lines=Buffer.alloc(H*(4*W+1))
  for(let j=0;j<H;j++)pixels.copy(lines,j*(4*W+1)+1,j*4*W,(j+1)*4*W)
  const header=Buffer.concat([u32(W),u32(H),Buffer.from([8,6,0,0,0])])
  const png=Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',deflateSync(lines)),chunk('IEND',Buffer.alloc(0))])
  writeFileSync(resolve(out,name+'.png'),png)
}
function iou(a,b) {
  let u=0,both=0
  for(let i=3;i<a.length;i+=4) {
    if(a[i]||b[i])u++
    if(a[i]&&b[i])both++
  }
  assert(u>60000&&u<W*H*.78,'empty or clipped view')
  return Math.round(10000*both/u)/100
}
const report={node:process.version,three:T?.REVISION??null,results:[]}
const hashes=new Set()
for(const {id} of catalog) {
  const row={id}
  const side=[],plan=[]
  for(const level of ['near','far']) {
    const parts=createGeometry(id,level)
    assert.equal(parts.length,level==='near'?3:1)
    const digest=createHash('sha256')
    let triangles=0
    for (const {position,color} of parts) {
      assert.equal(position.length,color.length)
      assert.equal(position.length%9,0)
      assert(position.every(Number.isFinite))
      assert(color.every(v=>Number.isFinite(v)&&v>=0))
      triangles+=position.length/9
      digest.update(position)
    }
    assert.deepEqual(createGeometry(id,level),parts)
    const sha256=digest.digest('hex')
    assert(!hashes.has(sha256))
    hashes.add(sha256)
    row[level]={triangles,meshes:parts.length,sha256}
    side.push(raster(parts,false))
    plan.push(raster(parts,true))
    if(out){store(id+'-'+level+'-side',side.at(-1));store(id+'-'+level+'-plan',plan.at(-1))}
  }
  row.sideOverlapPct=iou(...side)
  row.planOverlapPct=iou(...plan)
  row.removedPct=+(100*(1-row.far.triangles/row.near.triangles)).toFixed(2)
  assert(row.removedPct>75&&row.planOverlapPct>90&&row.sideOverlapPct>90)
  if(T){
    const parent=new T.Group(), cam=new T.PerspectiveCamera()
    const root=createShipLOD(T,id)
    parent.add(root)
    let free=0
    root.traverse(n=>{
      if(!n.isMesh)return
      assert(n.geometry.attributes.normal.array.every(Number.isFinite))
      n.geometry.addEventListener('dispose',()=>free++)
      n.material.addEventListener('dispose',()=>free++)
    })
    for (const [distance,choice] of [[80,0],[320,1],[252,1],[190,0]]) {
      cam.position.set(0,0,distance)
      cam.updateMatrixWorld()
      root.update(cam)
      assert.equal(root.getCurrentLevel(),choice)
    }
    disposeShip(root)
    assert.equal(free,8)
    assert.equal(parent.children.length,0)
  }
  report.results.push(row)
}
assert.throws(()=>createGeometry('unknown'),RangeError)
assert.throws(()=>createGeometry(catalog[0].id,'invalid'),RangeError)
console.log(JSON.stringify(report,null,2))
