import * as T from 'three'
import {collections,assetKinds,createAirbaseAsset} from './index.js'
import {builder,palette} from './surfaces.js'

const $=s=>document.querySelector(s)
const stage=$('#stage'), canvas=$('canvas'), scene=new T.Scene()
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
const camera=new T.PerspectiveCamera(32,1,.05,1000)
const sky=new T.HemisphereLight(0xfffcf2,0xe0e5db,1.84)
const sun=new T.DirectionalLight(0xfff3da,2.28)
sun.castShadow=true
sun.shadow.mapSize.set(2048,2048)
sun.shadow.bias=-.0002
sun.shadow.radius=2
const rim=new T.DirectionalLight(0xe1f8ff,1)
rim.position.set(-3,4,-5)
scene.add(sky,sun,rim,sun.target)
const swatches=palette()
const names=['机库','塔楼','地勤工坊','仓库','风向袋','边灯','标牌','行李车','装饰伞']
const captions=[
 ['砖砌门柱 · 弧顶采光窗','雪白外墙 · 非对称折板','赭色灰泥 · 绿釉菱纹','海蓝锯齿顶 · 黄色遮阳板'],
 ['阶梯砖楼 · 奶油色压顶','木色格栅 · 深蓝挑檐','连拱窗 · 青釉攒尖顶','收分柱身 · 放射状檐托'],
 ['红砖工坊 · 细框长窗','木格雨棚 · 折线檐口','深廊 · 连拱门扇','双色挑篷 · 修理工坊'],
 ['弧形屋面 · 双开装卸间','蓝灰折顶 · 木色压条','暖沙墙面 · 釉砖饰带','蓝色弧顶 · 装卸月台'],
 '斜垂布褶 · 朱白相间','磨砂灯罩 · 烤漆底座','虚构编号 · 双面包边','金属护架 · 织物行包','拼色伞衣 · 独立造型动画'
]
let style='gb',index=0,detail=0,asset,plinth,entourage=[]
let azimuth=.6,elevation=.42,zoom=1,reach=1,focus=new T.Vector3(),radius=10
let orbit=false,dusk=false,play=false,pose=1,phase=0,dirty=true,then=performance.now()

function bindList(id,list,pick,action) {
  const root=$(id)
  for(const [v,label] of list) {
    const button=document.createElement('button')
    button.dataset.key=v
    button.innerHTML=label
    button.onclick=()=>{action(v);sync();dirty=true}
    root.append(button)
  }
  function sync(){[...root.children].forEach(b=>b.setAttribute('aria-pressed',String(pick())===b.dataset.key))}
  sync()
}

bindList('#styles',Object.entries(collections).map(([key,p])=>[key,p.name]),()=>style,s=>{style=s;select()})
bindList('#kinds',names.map((v,i)=>[i,'<span class="number">0'+(i+1)+'</span>'+v]),()=>index,i=>{index=i;select()})
bindList('#levels',[['auto','自动'],[0,'近景'],[1,'中景'],[2,'远景']],()=>detail,v=>{
  detail=v
  asset.setDetail(v)
  for(const item of entourage)item.setDetail(v)
})

// The plinth and occasional scale references belong only to the gallery.
function displayBase(w,d,unit,h,ground) {
  const b=builder(0,swatches)
  function edge(y,inset) {
    const x=w*.5-inset,z=d*.5-inset,c=unit*.027
    return [[-x+c,y,z],[x-c,y,z],[x,y,z-c],[x,y,-z+c],[x-c,y,-z],[-x+c,y,-z],[-x,y,-z+c],[-x,y,z-c]]
  }
  const bottom=-unit*.039+h,top=h-.002*unit
  b.shell(0x345554,edge(bottom,.014*unit),edge(top-.014*unit,0))
  b.shell(0xd89557,edge(top-.014*unit,0),edge(top-.011*unit,0))
  b.shell(0xbfbbae,edge(top-.011*unit,0),edge(h,.003*unit))
  if(ground) {
    const grid=Math.max(4,Math.ceil(w/4.7))
    for(let i=1;i<grid;i++){
      const c=i/grid-.5
      b.box(0x95988f,c*w,h+.003,0,.022,.009,d-.66)
      b.box(0x95988f,0,h+.003,c*d,w-.66,.009,.022)
    }
    const line=d*.5-.77
    b.box(0xffc556,0,h+.014,line,w*.81,.009,.14,'paint')
    for(let i=0;i<9;i++)b.box(0xf4ebd8,(-.36+.09*i)*w,h+.016,line-.51,w*.041,.009,.116,'paint')
    for(const sign of [-1,1]) {
      b.box(0x636e66,sign*(w/2-.48),h+.013,0,.29,.013,d*.73)
      for(let i=-20;i<=20;i++)b.box(0x9da296,sign*(w/2-.48),h+.024,i*d*.017,.25,.009,.06,'metal')
    }
  }else if(index===8) {
    b.ring(0x466865,0,0,h+.002,.019,1.72,1.72,48)
    b.ring(0xc6c9ba,0,0,h+.023,.018,1.61,1.61,48)
  }
  plinth=b.finish('display')
  scene.add(plinth)
}

function place(kind,x,z) {
  const a=createAirbaseAsset(kind,{detail})
  a.root.position.set(x,0,z)
  scene.add(a.root)
  entourage.push(a)
}

function select(){
  asset?.dispose()
  entourage.forEach(a=>a.dispose())
  entourage=[]
  if(plinth) {
    scene.remove(plinth)
    plinth.traverse(o=>o.geometry?.dispose())
  }
  asset=createAirbaseAsset(assetKinds[index],{style,detail})
  scene.add(asset.root)
  const base=new T.Box3().setFromObject(asset.root.levels[0].object)
  const span=base.getSize(new T.Vector3()),center=base.getCenter(new T.Vector3())
  const building=index<4
  const u=Math.max(span.x,span.y,span.z)
  const w=span.x+u*(index===0?.31:.23),d=span.z+u*(index===0?.42:.24)
  const h=index===8?-2.74:-.0001*u
  const z=building?-u*(index===0?.094:.048):0
  asset.root.position.set(-center.x,0,-center.z+z)
  displayBase(w,d,u,h,building)
  if(index===0) {
    place('windsock',-w/2+2,10.32)
    place('trolley',8,12.4)
    place('marker',-10.3,13.15)
    for(const x of [-15.1,15.1])place('beacon',x,15.33)
  }
  focus.set(0,index===8?-.65:span.y*(index===1?.43:building?.29:.42),0)
  radius=Math.max(w,d,u)
  const sc=sun.shadow.camera
  Object.assign(sc,{left:-radius,right:radius,top:radius,bottom:-radius,near:radius*.1,far:radius*7})
  sc.updateProjectionMatrix()
  sun.shadow.normalBias=radius*.0016
  sun.target.position.copy(focus)
  const p=collections[style]
  $('#styles').hidden=!building
  $('#edition').textContent='D2   /   '+(building?style.toUpperCase()+' · '+p.id:'STUDIO')+'   /   0'+(index+1)
  $('#title').textContent=(building?p.town+' · ':'')+names[index]
  $('#description').textContent=building?captions[index][Object.keys(collections).indexOf(style)]:captions[index]
  $('#fold').hidden=index!==8
  play=false
  $('#loop').setAttribute('aria-pressed',false)
  if(index===8)changePose(1)
  reset()
}
function reset(){
  azimuth=[.56,.67,.56,.61,-.47,.75,.43,.58,1.02][index]
  elevation=[.415,.25,.4,.4,.21,.41,.25,.35,.24][index]
  zoom=1
  dirty=true
}
function frame(){
  const width=stage.clientWidth,height=stage.clientHeight
  if(canvas.width!==Math.floor(width*renderer.getPixelRatio()) || canvas.height!==Math.floor(height*renderer.getPixelRatio()))renderer.setSize(width,height,false)
  camera.aspect=width/height
  const bbox=new T.Box3().setFromObject(plinth)
  bbox.union(new T.Box3().setFromObject(asset.root.levels[0].object))
  // Use local bounds translated to world for the rotating display, preserving zoom.
  const size=bbox.getSize(new T.Vector3())
  const dx=size.x*Math.abs(Math.cos(azimuth))+size.z*Math.abs(Math.sin(azimuth))
  const dz=size.z*Math.abs(Math.cos(azimuth))+size.x*Math.abs(Math.sin(azimuth))
  const dy=size.y*Math.cos(elevation)+dz*Math.sin(elevation)
  const mobile=width<741
  const maxH=mobile?.58:index===8?.69:.77
  const maxW=mobile?.92:.72
  reach=(Math.max(dx/camera.aspect/maxW,dy/maxH)/(2*Math.tan(camera.fov*Math.PI/360))+.13*dz)*zoom
  camera.near=radius*.016
  camera.far=radius*140
  camera.updateProjectionMatrix()
  const target=focus.clone()
  if(mobile) target.y+=.019*reach
  camera.position.set(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.cos(azimuth)*Math.cos(elevation)).multiplyScalar(reach).add(target)
  camera.lookAt(target)
  sun.position.set(dusk?-1.55:-1.13,dusk?.65:1.99,1.45).multiplyScalar(radius).add(focus)
  sun.color.setHex(dusk?0xffb66b:0xfff3da)
  sky.intensity=dusk?1.09:1.96
  sun.intensity=dusk?2.67:2.28
  renderer.render(scene,camera)
  const level=asset.root.levels.findIndex(l=>l.object.visible)
  const count=asset.root.levels[level].object.userData.triangles
  $('#faces').textContent='LOD '+level+'   /   '+count.toLocaleString('en-US')+' TRI'
  $('#fail').textContent=''
  stage.dataset.rendered=style+'-'+assetKinds[index]+'-'+level
  dirty=false
}
function changePose(value) {
  pose=value
  asset.setPose?.(value)
  $('#pose').value=Math.round(value*100)
  dirty=true
}
function manualPose(value) {play=false;$('#loop').setAttribute('aria-pressed',false);changePose(value)}
$('#open').onclick=()=>manualPose(1)
$('#shut').onclick=()=>manualPose(0)
$('#pose').oninput=e=>manualPose(+e.target.value/100)
$('#loop').onclick=e=>{
  play=!play
  phase=Math.acos(pose*2-1)
  e.currentTarget.setAttribute('aria-pressed',play)
}
$('#orbit').onclick=e=>{orbit=!orbit;e.currentTarget.setAttribute('aria-pressed',orbit)}
$('#light').onclick=e=>{dusk=!dusk;e.currentTarget.setAttribute('aria-pressed',dusk);dirty=true}
$('#reset').onclick=reset
canvas.ondblclick=reset
let last
canvas.onpointerdown=e=>{last=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}
canvas.onlostpointercapture=()=>{last=null}
canvas.onpointermove=e=>{
  if(!last||!canvas.hasPointerCapture(e.pointerId))return
  steer((last[0]-e.clientX)*.008,(e.clientY-last[1])*.006)
  last=[e.clientX,e.clientY]
}
function steer(x,y,z=1) {
  azimuth+=x
  elevation=Math.max(.045,Math.min(1.4,elevation+y))
  zoom=Math.max(.32,Math.min(13,zoom*z))
  dirty=true
}
canvas.onwheel=e=>{e.preventDefault();steer(0,0,Math.exp(e.deltaY*.001))}
canvas.onkeydown=e=>{
  const key={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,.09],ArrowDown:[0,-.09],'+':[0,0,.9],'-':[0,0,1.1]}[e.key]
  if(key){e.preventDefault();steer(...key)}
}
new ResizeObserver(()=>{dirty=true}).observe(stage)
function tick(now) {
  const dt=Math.min((now-then)/1000,.1)
  then=now
  if(orbit)steer(dt*.27,0)
  if(play) {phase+=dt*1.23;changePose(.5+.5*Math.cos(phase))}
  if(dirty)frame()
  requestAnimationFrame(tick)
}
select()
requestAnimationFrame(tick)
