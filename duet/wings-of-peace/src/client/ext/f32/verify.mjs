// Standalone geometry audit. Uses the actual Three.js builder, without a DOM.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createMoonplume,id} from './moonplume.mjs'

const THREE = await import(process.argv[2]
  ? pathToFileURL(resolve(process.argv[2],'three.module.js')).href
  : 'three')
const {Vector3,Box3,Triangle,Group} = THREE
const counts = {}, boxes = {}
assert.throws(()=>createMoonplume(THREE,{lod:'medium'}),RangeError)
assert.throws(()=>createMoonplume(THREE,{radiance:NaN}),TypeError)
for (const lod of ['near','far']) {
  const holder = new Group()
  const art = createMoonplume(THREE,{lod})
  holder.add(art.root)
  const box = boxes[lod] = new Box3()
  let tris = 0, verts = 0, disposed = 0, minArea = Infinity
  for (const mesh of art.root.children) {
    assert(mesh.isMesh && mesh.name.startsWith(id+'/'))
    const geometry = mesh.geometry
    const {position,normal,color}=geometry.attributes
    assert.equal(position.count,normal.count)
    assert.equal(position.count,color.count)
    for (const attr of [position,normal,color]) assert(attr.array.every(Number.isFinite))
    const norm = new Vector3()
    for(let j=0;j<normal.count;j++) {
      norm.fromBufferAttribute(normal,j)
      assert(Math.abs(norm.length()-1)<1e-5,mesh.name+' normal '+j)
    }
    assert.equal(geometry.index.count%3,0)
    const indices = geometry.index.array
    assert(indices.every(i=>i>=0 && i<position.count))
    const tri = new Triangle()
    for (let j=0;j<indices.length;j+=3) {
      tri.a.fromBufferAttribute(position,indices[j])
      tri.b.fromBufferAttribute(position,indices[j+1])
      tri.c.fromBufferAttribute(position,indices[j+2])
      const area = tri.getArea()
      assert(area>0 && Number.isFinite(area),mesh.name+' triangle '+j/3)
      minArea = Math.min(minArea,area)
    }
    if(!mesh.material.transparent) box.expandByObject(mesh,true)
    verts += position.count
    tris += indices.length/3
    for (const item of [geometry,mesh.material]) item.addEventListener('dispose',()=>disposed++)
  }
  counts[lod] = tris
  const parts = art.root.children.length
  const light = art.root.getObjectByName(id+'/opal').material
  const halo = art.root.getObjectByName(id+'/corona')?.material
  art.setRadiance(-1)
  assert.equal(light.emissiveIntensity,0)
  if (halo) assert.equal(halo.opacity,0)
  art.setRadiance(2)
  assert.equal(light.emissiveIntensity,1.15)
  if (halo) assert.equal(halo.opacity,.53)
  assert.throws(()=>art.setRadiance(NaN),TypeError)
  console.log({lod,tris,verts,parts,minArea,box})
  art.dispose()
  art.dispose()
  assert.equal(disposed,parts*2)
  assert.equal(holder.children.length,0)
  assert.equal(art.root.children.length,0)
}
assert(counts.far < counts.near*.12)
for (const k of ['min','max']) assert(boxes.near[k].distanceTo(boxes.far[k]) < .001)
console.log('PASS · Three r'+THREE.REVISION+' · both LODs')
