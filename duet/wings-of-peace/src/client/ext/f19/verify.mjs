// Offline second renderer: Node >= 22, no DOM or GPU. Optional first
// argument is a file URL pointing to an installed Three.js ES module.
import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { deflateSync, crc32 } from 'node:zlib'
import { writeFileSync } from 'node:fs'
const api=(await import('./models.js')).default||globalThis.F19
const panels=(await import('./ki15-panels.js')).default||globalThis.F19Panels
const T=process.argv[2]?await import(process.argv[2]):null
const W=800,H=520
const hash=x=>createHash('sha256').update(x).digest('hex')
const uint=n=>{const out=Buffer.alloc(4);out.writeUInt32BE(n);return out}
function png(pix){
  const chunk=(key,data)=>{
    const v=Buffer.concat([Buffer.from(key),data])
    return Buffer.concat([uint(data.length),v,uint(crc32(v))])
  }
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([uint(W),uint(H),Buffer.from([8,2,0,0,0])])),
    chunk('IDAT',deflateSync(pix)),chunk('IEND',Buffer.alloc(0))])
}
function raster(m){
  const d=m.vertices
  const depth=new Float32Array(W*H).fill(-Infinity)
  const pixels=Buffer.alloc(H*(W*3+1),238)
  for(let i=0;i<H;i++)pixels[i*(W*3+1)]=0
  const projected=[]
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
  for(let i=0;i<d.length;i+=10){
    const X=d[i],Y=d[i+1],Z=d[i+2]
    const u=.6*X-.8*Z,v=.48*X-.8*Y+.36*Z,w=.64*X+.6*Y+.48*Z
    x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v)
    projected.push([u,v,w])
  }
  const scale=.88*Math.min(W/(x1-x0),H/(y1-y0))
  for(const v of projected){
    v[0]=(v[0]-(x0+x1)/2)*scale+W/2
    v[1]=(v[1]-(y0+y1)/2)*scale+H/2
  }
  for(let j=0;j<projected.length;j+=3){
    const [ax,ay,az]=projected[j],[bx,by,bz]=projected[j+1],[cx,cy,cz]=projected[j+2]
    const area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
    if(Math.abs(area)<1e-7)continue
    const startX=Math.ceil(Math.min(ax,bx,cx)),endX=Math.max(ax,bx,cx)
    const startY=Math.ceil(Math.min(ay,by,cy)),endY=Math.max(ay,by,cy)
    const i=j*10
    const t=.55+.52*Math.abs(.388*d[i+3]+.85*d[i+4]+.355*d[i+5])
    for(let y=startY;y<=endY;y++)for(let x=startX;x<=endX;x++){
      const a=((x-ax)*(cy-ay)-(y-ay)*(cx-ax))/area
      const b=((bx-ax)*(y-ay)-(by-ay)*(x-ax))/area
      if(a<0||b<0||a+b>1)continue
      const z=az+a*(bz-az)+b*(cz-az),p=y*W+x
      if(z<=depth[p])continue
      depth[p]=z
      for(let k=0;k<3;k++)pixels[p*3+y+1+k]=Math.min(255,Math.round(t*d[i+6+k]*255))
    }
  }
  const mask=Uint8Array.from(depth,Number.isFinite)
  const coverage=mask.reduce((a,b)=>a+b,0)
  assert(coverage>10000 && coverage<W*H*.65)
  if(process.env.F19_PROOFS==='1')writeFileSync(new URL('./'+m.item.id+'-'+m.lod+'.png',import.meta.url),png(pixels))
  return {mask,coverage,maskHash:hash(mask)}
}
assert.equal(api.items.length,8)
const log={node:process.version,three:T?.REVISION||'skipped',checks:[]}
const unique=new Set()
for(const {id} of api.items){
  let initial,near
  for(const lod of ['near','far']){
    const m=api.build(id,lod,panels),d=m.vertices
    assert.equal(d.length,30*m.triangles)
    assert(d.every(Number.isFinite))
    for(let i=0;i<d.length;i+=10){
      assert(Math.abs(Math.hypot(d[i+3],d[i+4],d[i+5])-1)<.001)
      for(let j=i+6;j<i+10;j++)assert(d[j]>=0&&d[j]<=1)
    }
    const fingerprint=hash(d)
    assert.equal(fingerprint,hash(api.build(id,lod,panels).vertices))
    if(T){
      const draw=api.toThree(T,m)
      assert.equal(draw.geometry.attributes.position.count,m.triangles*3)
      draw.geometry.computeBoundingSphere()
      assert(Number.isFinite(draw.geometry.boundingSphere.radius))
      draw.geometry.dispose()
      draw.material.dispose()
    }
    const r=raster(m)
    assert(!unique.has(r.maskHash))
    unique.add(r.maskHash)
    const row={id,lod,triangles:m.triangles,pixels:r.coverage,meshSHA256:fingerprint,maskSHA256:r.maskHash}
    if(lod==='near'){initial=r.mask;near=m.triangles}
    else{
      let intersection=0,union=0
      for(let i=0;i<initial.length;i++){intersection+=initial[i]&r.mask[i];union+=initial[i]|r.mask[i]}
      row.overlap=Number((intersection/union).toFixed(4))
      assert(row.overlap>.85 && m.triangles<near*.3)
    }
    log.checks.push(row)
  }
}
console.log(JSON.stringify(log,null,2))
