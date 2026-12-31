import fs from 'node:fs'
import assert from 'node:assert/strict'
import {loadImage,createCanvas} from '@napi-rs/canvas'
const read=file=>JSON.parse(fs.readFileSync(file))
const old='../QA004/',now='../QA005/'
const base=read(old+'maps/after.json'),next=read(now+'map16.log')
assert.equal(base.length,4)
for(const [i,a] of base.entries()){
 const b=next[i]
 for(const k of ['id','hash','postHash','rays'])assert.equal(a[k],b[k])
 for(const [j,v] of a.views.entries())for(const k of ['name','pos','target','hist','hidden','meshes','freight','triangles'])assert.deepEqual(v[k],b.views[j][k])
 console.log(a.id,a.rays,'rays + layout OK')
}
const pixels=async f=>{
 const a=await loadImage(f)
 assert(a.width===800&&a.height===450)
 const c=createCanvas(800,450).getContext('2d')
 c.drawImage(a,0,0)
 return c.getImageData(0,0,800,450).data
}
let n=0
for(const id of ['pacific','desert','metro','alpine','isles','mist','snow']){
 const get=root=>read(root+'maps/current/'+id+'.json').shots
 const before=get(old),after=get(now)
 assert.equal(before.length,after.length)
 for(const [i,s] of before.entries()){
  const t=after[i]
  for(const k of ['name','pos','target'])assert.deepEqual(s[k],t[k])
  for(const p of t.passes)assert(p.error===0&&p.triangles>0)
  const key=id+'-'+s.name,rel='maps/current/'+key+'.png'
  const a=await pixels(old+rel),b=await pixels(now+rel)
  let changes=0
  for(let j=0;j<a.length;j+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(a[j+k]-b[j+k])))>=5)changes++
  console.log(key,'changed pixels >=5',changes,'of 360000')
  n++
 }
}
assert.equal(n,24)
