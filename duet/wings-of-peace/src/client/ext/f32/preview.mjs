import * as T from './three.module.js'
import {createMoonplume} from './moonplume.mjs'

const element = id => document.getElementById(id)
const status = element('status')
const canvas = element('model')
const scene = new T.Scene()
const camera = new T.OrthographicCamera(-1,1,1,-1,.1,50)
camera.position.z = 12
let renderer
try {
  renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:true})
} catch (e) {
  element('error').textContent = '无法创建 WebGL 2 画面，请检查浏览器图形加速。'
  throw e
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2))
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.outputColorSpace = T.SRGBColorSpace
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const key = new T.DirectionalLight(0xffecd2,2.2)
const fill = new T.DirectionalLight(0x9cdfff,.85)
const sky = new T.HemisphereLight(0xe0f4ff,0x647992,1)
key.position.set(-4,6,6)
key.castShadow = true
key.shadow.mapSize.set(1024,1024)
key.shadow.normalBias=.008
key.shadow.bias=-.00026
key.shadow.radius=3.5
key.shadow.intensity=.74
Object.assign(key.shadow.camera,{left:-4.5,right:4.5,top:4.5,bottom:-4.5,near:1,far:18})
key.shadow.camera.updateProjectionMatrix()
fill.position.set(3,2,1)
scene.add(key,fill,sky)

// Locally generated softboxes. No external images or lighting presets.
function studio() {
  const w=256, h=128, pixels = new Float32Array(w*h*4)
  for (let i=0;i<w*h;i++) {
    const a = (i%w/w-.5)*2*Math.PI, b = (Math.floor(i/w)/h-.5)*Math.PI
    const box = (x,y,s,t) => Math.exp(-(((a-x)/s)**4+((b-y)/t)**4))
    const cold = 3.8*box(.58,.42,.11,.63)+1.6*box(2.75,.45,.09,.86)
    const warm = 3*box(1.98,.61,.40,.21)+2*box(-1.6,1.1,1,.27)
    const base = .095+.26*Math.max(0,Math.sin(b))
    pixels.set([base+cold*.65+warm,base+cold*.87+warm*.91,base*1.25+cold+warm*.72,1],i*4)
  }
  const map = new T.DataTexture(pixels,w,h,T.RGBAFormat,T.FloatType)
  map.mapping = T.EquirectangularReflectionMapping
  map.needsUpdate = true
  return map
}
scene.environment = studio()

// The same abstract swatch stays in both views. It is not part of the model.
function swatch() {
  const positions=[], colors=[], indices=[]
  const rows=[[.925,-.32,0x233744],[.987,-.22,0x19344b],[1,-.16,0x2b4a5d],
    [.999,-.099,0x37566b],[.985,-.054,0x78919b],[.978,-.045,0x36546a],
    [.967,-.038,0x213e52],[.954,-.032,0x122331],[.951,-.029,0x122331],
    [.944,-.022,0x496677],[.936,-.016,0x324f62],[.919,-.01,0x2b485e],
    [.81,-.006,0x203a50],[.58,-.005,0x1a3449],[.001,-.005,0x1e364a]]
  const steps=160
  const round = x => Math.sign(x)*Math.abs(x)**.63
  rows.forEach(([r,z,c],j)=>{
    for (let i=0;i<steps;i++) {
      const a = Math.PI*2*i/steps
      const x = Math.cos(a), y = Math.sin(a)
      positions.push(3.68*r*round(x),1.52*r*round(y)*(1-.052*x),z)
      const rgb = new T.Color(c).multiplyScalar(.88+.1*y-.05*x)
      colors.push(rgb.r,rgb.g,rgb.b)
      if(j) {
        const k = j*steps+i, next=j*steps+(i+1)%steps
        indices.push(k-steps,next-steps,next,k-steps,next,k)
      }
    }
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({vertexColors:true,roughness:.43,metalness:.45})
  return new T.Mesh(geo,mat)
}
const body = swatch()
body.receiveShadow = true
const before = new T.Group(), after = new T.Group()
after.add(body)
before.add(body.clone())
scene.add(before,after)
const variants = {near:createMoonplume(T),far:createMoonplume(T,{lod:'far'})}
after.add(variants.near.root,variants.far.root)
const state = {view:'after',lod:'near',lighting:'day'}
const initial = {x:-.17,y:.21}
let rot = {...initial}

let sizeW=0,sizeH=0
function draw() {
  const {width:w,height:h} = canvas.getBoundingClientRect()
  if (!w || !h) return
  if (w!==sizeW || h!==sizeH) {
    sizeW=w
    sizeH=h
    renderer.setSize(w,h,false)
  }
  const split = state.view==='pair', stack=window.innerWidth<=760
  const night = state.lighting==='night'
  const variant = variants[state.lod]
  const zoom = state.lod==='near'?1:.57
  const span = split ? (stack ? 8.6:16.25) : 8.65
  const minH = split && stack ? 8.6 : 3.95
  const half = Math.max(span*h/w,minH)*.5/zoom
  camera.left = -half*w/h
  camera.right = half*w/h
  camera.top=half
  camera.bottom=-half
  camera.updateProjectionMatrix()
  before.visible = state.view!=='after'
  after.visible = state.view!=='before'
  for (const obj of [before,after]) {
    const d = (obj===before?-1:1)*Number(split)
    obj.position.set(stack?0:d*half*w/h*.5, stack?-d*half*.5:0,0)
    obj.rotation.set(rot.x,rot.y,0,'YXZ')
  }
  for (const v of Object.values(variants)) v.root.visible = v===variant
  variant.setRadiance(night ? .96:.18)
  scene.environmentIntensity=night ? .32:1.15
  renderer.toneMappingExposure=night ? .92:1.08
  key.intensity=night ? .52:2.33
  key.color.setHex(night?0x9dc9ff:0xffecd2)
  fill.intensity=night ? .62:.85
  sky.intensity=night ? .23:.94
  renderer.render(scene,camera)
  const tris = after.visible?variant.root.children.reduce((n,m)=>n+m.geometry.index.count/3,0):0
  status.textContent = '饰板  '+tris.toLocaleString('en-US')+'  三角面  /  '+(after.visible?variant.root.children.length:0)+'  批次'
  canvas.dataset.ready = 'true'
}
function update() {
  document.querySelector('main').dataset.scene=state.lighting
  element('captions').innerHTML=state.view==='pair'?'<span>素面</span><span>月翎</span>':''
  element('legend').innerHTML = state.view==='before'?'<b>素面样板</b>　无附加装饰':'<b>鎏金月弧</b>　渐色珐琅　微光珠'
  for(const id of Object.keys(state)){
    for(const button of element(id).querySelectorAll('button')){
      button.setAttribute('aria-pressed',String(state[id]===button.value))
    }
  }
  draw()
}
for(const id of Object.keys(state)) {
  element(id).addEventListener('click',e=>{
    if(e.target.nodeName!=='BUTTON')return
    state[id]=e.target.value
    update()
  })
}
function rotate(dx,dy) {
  rot.x = T.MathUtils.clamp(rot.x+dy,-.97,.97)
  rot.y = T.MathUtils.clamp(rot.y+dx,-1.1,1.1)
  draw()
}
canvas.addEventListener('pointerdown',e=>canvas.setPointerCapture(e.pointerId))
canvas.addEventListener('pointermove',e=>{
  if (canvas.hasPointerCapture(e.pointerId)) rotate(e.movementX*.007,e.movementY*.007)
})
canvas.addEventListener('keydown',e=>{
  const steps={ArrowLeft:[-.09,0],ArrowRight:[.09,0],ArrowUp:[0,-.09],ArrowDown:[0,.09]}
  if (Object.hasOwn(steps,e.key)) {e.preventDefault(); rotate(...steps[e.key])}
})
element('reset').onclick=()=>{rot={...initial}; draw()}
new ResizeObserver(draw).observe(canvas)
update()
