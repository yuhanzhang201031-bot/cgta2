// Run only after the accompanying gallery hook has been reviewed and applied.
// Reads the isolated exterior table. No application bootstrap, network or simulation.
import assert from 'node:assert/strict'
import {studies} from '../newjets/studies.js'
import {buildJet} from '../newjets/buildJet.js'
import {historyIds,historyProfile} from './portraits.js'
import {historyBody} from './historyBody.js'
import {readFileSync} from 'node:fs'
const expected=JSON.parse(readFileSync(new URL('./audit.json',import.meta.url),'utf8'))
const reserved='mig15 mig17 mig19 mig23 mig27 mig25 su7 su9 su15 su17 su24 yak38 tu128 mig144 su47 f86 f100 f101 f102 f106 f104 f105 f111 f8 a4 a6 a7 yf12 yf23 f20'.split(' ')
assert.equal(historyIds.length,30)
assert.deepEqual(new Set(historyIds),new Set(studies.filter(s=>s.insignia==='usa'||s.id==='rf86f40').map(s=>s.id)))
for(const id of [...reserved, ...studies.map(s=>s.id).filter(id=>!historyIds.includes(id)), 'su35','constructor','__proto__']){
  assert.equal(historyBody({id}),false,id)
}
assert.equal(historyProfile('rf86f40').radius,0)
assert.equal(historyProfile('rf86f40').number,'')
for(const id of historyIds){
  const s=studies.find(x=>x.id===id)
  const original=JSON.stringify(s.body)
  const {root,near,far}=buildJet(s.recess?{...s,parkedWell:true,liveDoors:true}:s)
  assert.equal(JSON.stringify(s.body),original,id)
  assert.equal(near.userData.role,'lod')
  assert.equal(far.userData.role,'lodfar')
  assert.equal(near.visible,true)
  assert.equal(far.visible,false)
  const {L,k,tris}=root.userData.air
  const ref=expected.find(x=>x.id===id)
  assert.equal(L,ref.L)
  assert.equal(k,ref.k)
  assert.deepEqual(tris,ref.after,id+' / check hook or base version')
  assert.ok(tris.far<tris.near)
  const counts=[near,far].map(group=>{
    let meshes=0
    group.traverse(o=>{
      if(!o.isMesh)return
      meshes++
      const {attributes,index}=o.geometry
      for(const key of ['position','normal','color']){
        const a=attributes[key]
        if(!a&&key!=='position')continue
        assert.equal(a.count,attributes.position.count,id)
        for(const v of a.array)if(!Number.isFinite(v))throw Error(id+' '+key)
      }
      if(index)for(const i of index.array)if(i>=attributes.position.count)throw Error(id+' index')
    })
    return meshes
  })
  assert.deepEqual(counts,ref.meshes,id)
  if(global.gc)global.gc()
}
console.log('E6: 30 US gallery exteriors / 60 level checks passed. E9 selectors excluded.')
