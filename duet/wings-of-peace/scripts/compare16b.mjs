// node scripts/compare16b.mjs ../evidence
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {loadImage,createCanvas} from '@napi-rs/canvas'
const root=process.argv[2]+'/'
const read=name=>JSON.parse(fs.readFileSync(root+name+'.json'))
const old=read('before'),now=read('after')
assert.equal(old.length,4)
function median(m){return m.views.map(v=>v.median).sort((a,b)=>a-b)[m.views.length>>1]}
for(const [i,m] of old.entries()){
 const n=now[i]
 for(const k of ['id','hash','postHash','rays'])assert.equal(n[k],m[k])
 assert.equal(m.views.length,n.views.length)
 const added=[]
 for(const [j,v] of m.views.entries()){
  const w=n.views[j]
  for(const k of ['name','pos','target','hist','hidden','meshes','freight'])assert.deepEqual(w[k],v[k],m.id+' '+v.name+' '+k)
  const delta=w.triangles-v.triangles
  // Full medium factory totals minus baseline, from map14b.
  assert.equal(delta,v.name==='ocean'?({metro:3940-720,desert:3220-700}[m.id]||0):0)
  if(delta)added.push([v.name,delta])
 }
 console.log('CPU',m.id,median(m),median(n),'ms',m.rays,'rays',JSON.stringify(added))
}
async function pixels(key){
 const img=await loadImage(root+key+'.png')
 assert(img.width===800&&img.height===450)
 const ctx=createCanvas(800,450).getContext('2d')
 ctx.drawImage(img,0,0)
 return ctx.getImageData(0,0,800,450).data
}
function diff(a,b){
 let n=0
 for(let i=0;i<a.length;i+=4)if(Math.max(...[0,1,2].map(j=>Math.abs(a[i+j]-b[i+j])))>=5)n++
 return n
}
for(const id of ['pacific','desert','metro','alpine','isles','mist','snow']){
 const a=read('original/'+id),b=read('current/'+id)
 assert.equal(a.map,b.map)
 assert.equal(a.shots.length,b.shots.length)
 for(const [i,s] of a.shots.entries()){
  const t=b.shots[i],key=id+'-'+s.name
  for(const k of ['name','pos','target'])assert.deepEqual(t[k],s[k])
  const x=s.passes.at(-1),y=t.passes.at(-1)
  for(const p of [...s.passes,...t.passes])assert.equal(p.error,0)
  const delta=diff(await pixels('original/'+key),await pixels('current/'+key))
  if(['surf','plant'].includes(s.name)||s.name==='end'&&old.some(m=>m.id===id))assert(delta>100,key)
  if(key==='pacific-surf')assert(y.seen&&y.mirrored)
  console.log(key,'pixels>=5',delta,'calls',x.calls,y.calls,'tris',x.triangles,y.triangles,'visible/mirror',y.seen,y.mirrored)
 }
 for(const dir of ['original/','current/']){
  const changed=diff(await pixels(dir+id+'-end'),await pixels(dir+id+'-back'))
  console.log(dir+id,'return pixels>=5',changed)
  assert(changed<3600)
 }
}
// Optional repeated runs. Require identical scene counters, time separately.
for(const phase of ['before','after']){
 const runs=['','paired/','quiet/'].filter(d=>fs.existsSync(root+d+phase+'.json')).map(d=>read(d+phase))
 for(const [i,map] of runs[0].entries()){
  const med=[]
  for(const run of runs){
   const m=run[i]
   for(const k of ['id','hash','postHash','rays'])assert.equal(m[k],map[k])
   assert.deepEqual(m.views.map(({ms,median,...v})=>v),map.views.map(({ms,median,...v})=>v))
   med.push(median(m))
  }
  console.log(phase,map.id,'per-run medians',med.join(','),'middle',med.sort((a,b)=>a-b)[med.length>>1])
 }
}
