// Run with Node.js. No game or third-party module is loaded.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {catalog, build} from './index.mjs'
const ids = new Set(), hashes = new Set()
const normals = (arr,i) => arr.subarray(i*3,i*3+3)
const minus = (a,b) => a.map((v,i)=>v-b[i])
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
for(const entry of catalog){
  assert(!ids.has(entry.id)); ids.add(entry.id)
  let nearCount
  for(const level of ['near','far']){
    const model=build(entry.id,level)
    const hash=createHash('sha256')
    let count=0
    for(const p of model.parts){
      for(const a of [p.positions,p.normals,p.uv,p.colors,p.indices]) {
        assert(a.every(Number.isFinite))
      }
      const length=p.positions.length
      assert.equal(p.normals.length,length)
      assert.equal(p.colors.length,length)
      assert.equal(p.uv.length*3,length*2)
      assert.equal(p.indices.length%3,0)
      assert(Math.max(...p.indices)<length/3)
      assert(p.uv.every(v=>v===-1||v>=0&&v<=1))
      for(let i=0;i<length;i+=3)
        assert(Math.abs(Math.hypot(...p.normals.subarray(i,i+3))-1)<.00001)
      for(let i=0;i<p.indices.length;i+=3){
        const idx=p.indices.subarray(i,i+3)
        const [a,b,c]=Array.from(idx,k=>normals(p.positions,k))
        const n=cross(minus(b,a),minus(c,a))
        assert(Math.hypot(...n)>1e-11)
        assert(idx.every(j=>(p.uv[j*2]<0)===(p.uv[idx[0]*2]<0)))
        assert(idx.reduce((s,j)=>s+n.reduce((t,v,k)=>t+v*p.normals[j*3+k],0),0)>0)
      }
      count+=p.indices.length/3
      hash.update(p.positions).update(p.indices)
    }
    assert.equal(count,model.triangles)
    if(level==='near')nearCount=count
    else assert(count<nearCount*.35)
    const key=hash.digest('hex')
    assert(!hashes.has(key));hashes.add(key)
    console.log(entry.id,level,count,key)
  }
}
assert.equal(ids.size,4)
assert.throws(()=>build('f35a'),RangeError)
assert.throws(()=>build(catalog[0].id,'unknown'),RangeError)
console.log('OK · 4 models, 8 distinct position/index streams')
