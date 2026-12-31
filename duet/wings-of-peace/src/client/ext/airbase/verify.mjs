// Run from the 175 checkout with existing dependencies. No DOM or game bootstrap.
import assert from 'node:assert/strict'
import * as T from 'three'
import {createAirbaseAsset,assetKinds,collections} from './index.js'

const camera=new T.PerspectiveCamera()
const stats=[]
const counts=[0,0,0]
let maxDraws=0
for(const [i,kind] of assetKinds.entries()){
  for(const style of i<4?Object.keys(collections):['gb']){
    const a=createAirbaseAsset(kind,{style}), {root}=a
    assert.equal(root.levels.length,3)
    const sizes=[]
    let prev=Infinity
    const materials=new Set(),geometry=new Set()
    for(const [lod,{object}] of root.levels.entries()){
      const box=new T.Box3().setFromObject(object)
      const size=box.getSize(new T.Vector3())
      assert(size.toArray().every(v=>v>0 && Number.isFinite(v)))
      if(kind!=='canopy')assert(Math.abs(box.min.y)<.0001,kind+' origin '+box.min.y)
      sizes.push(size)
      let n=0
      maxDraws=Math.max(maxDraws,object.children.length)
      for(const mesh of object.children){
        const g=mesh.geometry
        materials.add(mesh.material)
        geometry.add(g)
        assert(mesh.isMesh && g.index.count%3===0)
        assert(!g.index.array.some(v=>v>=g.attributes.position.count))
        for(const attr of [...Object.values(g.attributes),...Object.values(g.morphAttributes).flat()]){
          assert.equal(attr.count,g.attributes.position.count)
          assert(attr.array.every(Number.isFinite))
        }
        assert(Number.isFinite(g.boundingSphere.radius) && g.boundingSphere.radius>0)
        n+=g.index.count/3
      }
      assert(n>0 && n<prev,kind+' LOD '+lod)
      assert.equal(n,object.userData.triangles)
      prev=n
      counts[lod]+=n
      a.setDetail(lod)
      assert(root.levels.every((v,j)=>v.object.visible===(j===lod)))
    }
    for(const d of sizes.slice(1))for(const k of ['x','y','z']){
      assert(Math.abs(d[k]/sizes[0][k]-1)<.3,kind+' LOD '+k+' '+d[k]+' / '+sizes[0][k])
    }
    a.setDetail('auto')
    assert(root.autoUpdate)
    for(const level of [0,1,2,1,0]){
      const z=[.1,root.levels[1].distance*1.2,root.levels[2].distance*1.2][level]
      camera.position.z=z
      camera.updateMatrixWorld()
      root.update(camera)
      assert.equal(root.getCurrentLevel(),level)
      assert(root.levels.every((v,j)=>v.object.visible===(j===level)))
    }
    if(kind==='canopy'){
      for(const pose of [0,.25,.5,.75,1]){
        a.setPose(pose)
        for(const {object} of root.levels){
          const m=object.children[0]
          assert.equal(m.morphTargetInfluences[0],1-pose)
          const v=new T.Vector3()
          m.getVertexPosition(0,v)
          assert(v.toArray().every(Number.isFinite))
        }
      }
      assert.throws(()=>a.setPose(NaN),TypeError)
    }
    const row=root.levels.map(l=>l.object.userData.triangles)
    stats.push([style,kind,...row])
    let disposed=0
    for(const r of [...materials,...geometry])r.addEventListener('dispose',()=>disposed++)
    a.dispose()
    a.dispose()
    assert.equal(disposed,materials.size+geometry.size)
    assert.equal(root.children.length,0)
  }
}
assert.equal(stats.length,21)
assert.throws(()=>createAirbaseAsset('unknown'),RangeError)
for(const row of stats)console.log(row.join(' | '))
console.log('PASS',stats.length,'assets /',stats.length*3,'levels / totals',counts,'/ max meshes per visible level',maxDraws)
