// From Game: node --import tsx scripts/map16.mjs [path-to-Game] > result.json
import '../simenv.mjs'
import * as T from 'three'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
let seed=4242
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const load=p=>import(pathToFileURL(resolve(process.argv[2]||'.','src',p+'.ts')).href)
const {MAPS}=await load('shared/maps'), {buildWorld}=await load('shared/world')
const {Terrain}=await load('client/render/terrain'),{Environment3D}=await load('client/render/env'),{Water}=await load('client/render/water')
const {PRESETS}=await load('client/settings')
const gfx={...PRESETS.medium,preset:'medium',shadows:0}
const results=[]
function fingerprint(w){
 const digest=createHash('sha256')
 for(const item of [w.heights,w.surf,w.spawns,w.captures,w.airfields,w.buildings,w.bridges,w.service,w.roads,w.piers,w.laserSites,w.trees,w.rocks]){
  digest.update(ArrayBuffer.isView(item)?Buffer.from(item.buffer,item.byteOffset,item.byteLength):JSON.stringify(item))
 }
 return digest.digest('hex')
}
function test(def){
 const w=buildWorld(def,true),hash=fingerprint(w), t0=performance.now()
 const land=new Terrain(w,gfx)
 const sea=new Water(w,{sunDir:new T.Vector3(0,1,0),sun:new T.DirectionalLight(),horizon:new T.Color(),zenith:new T.Color(),lightLevel:1},false,0,gfx.effects)
 const env=new Environment3D(w,gfx)
 const setupMS=+(performance.now()-t0).toFixed(2)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(45,16/9,.5,45000),fr=new T.Frustum(),mat=new T.Matrix4()
 scene.add(land.group,sea.mesh,env.group)
 const views=[]
 let t=0
 function move(){
  t+=1/60
  land.update(cam.position,fr);env.update(t,cam.position);env.district.update(1/60,cam,fr,[]);sea.update(t,cam.position)
  scene.updateMatrixWorld()
 }
 function view(name,pos,target){
  cam.position.fromArray(pos);cam.lookAt(...target);cam.updateMatrixWorld()
  fr.setFromProjectionMatrix(mat.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  t+=.3
  for(let k=0;k<10;k++)move()
  const ms=[]
  for(let i=0;i<7;i++){
   const start=performance.now()
   for(let j=0;j<30;j++)move()
   ms.push(+((performance.now()-start)/30).toFixed(4))
  }
  const hist=[0,0,0,0,0],visible=()=>land.chunks.filter(c=>c.mesh.visible)
  const before=visible()
  for(const c of before)hist[c.level]++
  land.mirrorPass(true)
  const hidden=before.length-visible().length
  assert(visible().every(c=>c.maxY>=-.5))
  land.mirrorPass(false)
  assert.deepEqual(visible().map(c=>c.mesh.id),before.map(c=>c.mesh.id))
  let meshes=0,triangles=0,freight=0
  scene.traverseVisible(o=>{
   if(!o.isMesh||o.frustumCulled&&!fr.intersectsObject(o))return
   if(o.name==='Pacific · freight shutters')freight++
   meshes++
   const g=o.geometry
   const count=Math.min(g.drawRange.count,g.index?.count??g.attributes.position.count)
   triangles+=Math.floor(count/3)*(o.isInstancedMesh?o.count:1)
  })
  assert(meshes>0&&triangles>0)
  views.push({name,pos,target,hist,hidden,meshes,triangles,freight,ms,median:[...ms].sort((a,b)=>a-b)[3]})
 }
 let rays=0
 for(const af of w.airfields){
  const {x,y,z,heading:h,team}=af,s=Math.sin(h),c=Math.cos(h)
  const point=(d,a,b)=>[x+d*s+a*c,y+b,z+d*c-a*s]
  view('near'+team,point(-790,-86,54),point(-644,-20,0))
  const near=views.at(-1)
  assert(near.hist[0]>0)
  const ray=new T.Raycaster()
  const active=land.chunks.filter(a=>a.mesh.visible).map(a=>a.mesh)
  for(const d of [-720,-680,-640])for(const a of [-18,0,18]){
   const v=new T.Vector3(...point(d,a,50))
   ray.set(v,new T.Vector3(0,-1,0))
   const hit=ray.intersectObjects(active,false)[0]
   assert(hit&&Math.abs(hit.point.y-w.heightAt(v.x,v.z))<.01,def.id+' runway depth')
   rays++
  }
  view('far'+team,point(-3100,-420,1030),point(0,0,0))
  assert(views.at(-1).hist[0]===0)
  view('return'+team,point(-790,-86,54),point(-644,-20,0))
  assert.deepEqual(near.hist,views.at(-1).hist)
 }
 const p=w.piers[0]
 view('ocean',[p.x+200,155,p.z-300],[p.x,2,p.z])
 if(def.id==='pacific'){
  view('depot',[-33,40,-2950],[-70,13,-2880])
  view('distance',[-33,165,-3500],[-70,13,-2880])
  assert(views.at(-2).freight>0&&!views.at(-1).freight)
 }
 const postHash=fingerprint(w)
 console.error(def.id,setupMS,rays,views.map(v=>[v.name,v.triangles,v.hidden,v.median]))
 return {id:def.id,hash,postHash,setupMS,rays,views}
}
for(const def of MAPS)results.push(test(def))
console.log(JSON.stringify(results,null,2))
