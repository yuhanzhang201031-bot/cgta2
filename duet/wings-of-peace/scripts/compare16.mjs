// node scripts/compare16.mjs ../evidence
import assert from 'node:assert/strict'
import fs from 'node:fs'
const read=key=>JSON.parse(fs.readFileSync((process.argv[2]||'.')+'/'+key+'.json'))
const [b,a,c,d]=['before','after','after2','before2'].map(read)
const median=values=>{
 const s=[...values].sort((x,y)=>x-y),m=s.length/2
 return (s[Math.floor(m)]+s[Math.ceil(m)-1])/2
}
function times(x,y){return median([...x.views,...y.views].map(v=>v.median)).toFixed(4)}
assert.equal(b.length,4)
for(const [i,map] of b.entries()){
 for(const alt of [a,c,d]){
  const z=alt[i]
  for(const key of ['id','hash','postHash','rays'])assert.equal(z[key],map[key])
  assert.equal(z.views.length,map.views.length)
  for(const [j,v] of map.views.entries()){
    const keys=['name','pos','target','hist','hidden']
    if(v.name!=='depot'||alt===d)keys.push('meshes','triangles','freight')
    for(const key of keys)assert.deepEqual(z.views[j][key],v[key])
    if(v.name==='depot'&&alt!==d){
     assert(z.views[j].triangles<=v.triangles+6000)
     assert.equal(z.views[j].triangles,c[i].views[j].triangles)
    }
  }
 }
 console.log(map.id,map.views.length,map.rays,times(map,d[i]),times(a[i],c[i]))
}
