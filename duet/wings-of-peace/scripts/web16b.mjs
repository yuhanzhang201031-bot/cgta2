// node scripts/web16b.mjs GAME_ROOT OUTPUT [map ...] with CHROME set to a WebGL2 Chromium executable
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const [root,out,...selection]=process.argv.slice(2)
fs.mkdirSync(out,{recursive:true})
const code=(await build({stdin:{resolveDir:path.resolve(root),contents:`
import * as T from 'three'
import {MAPS} from './src/shared/maps'
import {buildWorld} from './src/shared/world'
import {buildPracticeWorld} from './src/client/practiceFields'
import {Terrain} from './src/client/render/terrain'
import {Environment3D} from './src/client/render/env'
import {Water} from './src/client/render/water'
import {PRESETS} from './src/client/settings'
window.run=async id=>{
 let seed=4242
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const r=new T.WebGLRenderer({preserveDrawingBuffer:true,logarithmicDepthBuffer:true})
 r.setSize(800,450)
 const gl=r.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info')
 const gfx={...PRESETS.medium,preset:'medium',shadows:0}
 const def=MAPS.find(m=>m.id===id),w=def?buildWorld(def,true):buildPracticeWorld(false,id)
 const land=new Terrain(w,gfx),env=new Environment3D(w,gfx)
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,16/9,.5,45000),fr=new T.Frustum()
 scene.background=new T.Color(0xa4c9df)
 scene.fog=new T.FogExp2(scene.background,.00023)
 const sun=new T.DirectionalLight(0xffefda,2.25)
 sun.position.set(.48,.8,.35).normalize()
 const sea=new Water(w,{sunDir:sun.position,sun,horizon:scene.background,zenith:new T.Color(0x4676aa),lightLevel:1},true,0,gfx.effects)
 sea.setSize(800,450)
 scene.add(sun,new T.HemisphereLight(0xe9f6ff,0xa49e98,1.75),land.group,env.group,sea.mesh)
 const shots=[]
 async function shot(name,pos,target){
  cam.position.fromArray(pos);cam.lookAt(...target);cam.updateMatrixWorld()
  fr.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  for(let i=0;i<10;i++){
   land.update(cam.position,fr);env.update(9.5,cam.position);env.district.update(1/60,cam,fr,[]);sea.update(9.5,cam.position)
  }
  scene.updateMatrixWorld()
  const passes=[]
  for(let i=0;i<2;i++){
   let mirrored=false
   sea.renderMirror(r,scene,cam,on=>{land.mirrorPass(on);mirrored||=on})
   r.render(scene,cam)
   const png=r.domElement.toDataURL()
   await new Promise(ok=>setTimeout(ok,20))
   passes.push({mirrored,seen:sea.waterSeen(r),...r.info.render,error:gl.getError()})
   if(i===1)shots.push({name,pos,target,passes,png})
  }
 }
 const af=w.airfields[0],{x,y,z,heading:h}=af,s=Math.sin(h),c=Math.cos(h)
 const point=(d,a,b)=>[x+d*s+a*c,y+b,z+d*c-a*s]
 const d=-af.length*.5
 await shot('end',point(d-76,-36,70),point(d-12,0,0))
 if(id==='pacific')await shot('surf',[-800,85,-3010],[-800,0,-2956])
 if(id==='metro')await shot('plant',[-455,69,-1330],[-525,17,-1415])
 if(id==='desert')await shot('plant',[1215,79,-1390],[1150,28,-1470])
 await shot('far',point(d-2200,-300,820),point(0,0,0))
 await shot('back',point(d-76,-36,70),point(d-12,0,0))
 return {map:w.def.id,renderer:debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),shots}
}
`},bundle:true,write:false,format:'iife'})).outputFiles[0].text
for(const id of selection.length?selection:['pacific','desert','metro','alpine','isles','mist','snow']){
 const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
 try{
 const page=await browser.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text());errors.push(m.text())}})
 await page.addScriptTag({content:code})
 const data=await page.evaluate(id=>window.run(id),id)
 for(const shot of data.shots){
  fs.writeFileSync(path.join(out,id+'-'+shot.name+'.png'),Buffer.from(shot.png.split(',')[1],'base64'))
  delete shot.png
  assert(shot.passes.every(p=>p.error===0&&p.triangles>0))
 }
 assert.deepEqual(errors,[])
 fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify(data,null,2))
 console.log(id,data.renderer,data.shots.map(s=>[s.name,s.passes.at(-1)]))
 }finally{await browser.close()}
}
