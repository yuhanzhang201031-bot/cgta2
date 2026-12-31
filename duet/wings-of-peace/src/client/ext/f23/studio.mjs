import * as T from './engine/three.module.js'
import {catalog,createShip,disposeShip} from './index.mjs'

const qs=new URLSearchParams(location.search)
const $=s=>document.querySelector(s)
const canvas=$('#stage')
if(qs.has('clean')) document.body.classList.add('clean')
const fail=error=>{
  const alert=$('[role=alert]')
  alert.hidden=false
  alert.textContent='预览无法绘制 · '+error.message
}
let renderer
try {
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true})
} catch(e){fail(e);throw e}
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.outputColorSpace=T.SRGBColorSpace
const scene=new T.Scene()
const camera=new T.OrthographicCamera(-70,70,50,-50,.2,650)
const sun=new T.DirectionalLight(0xffecd3,2.52)
sun.position.set(-58,82,47)
sun.castShadow=true
sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-58,right:58,top:58,bottom:-58,near:12,far:218})
sun.shadow.normalBias=.026
sun.shadow.bias=-.00018
sun.shadow.radius=2
const rim=new T.DirectionalLight(0xc9e2ff,1.13)
rim.position.set(38,25,-27)
scene.add(sun,rim,new T.HemisphereLight(0xe7f5ff,0x7a98a2,1.79))
scene.background=new T.Color(0x16445b)

const sea=new T.Mesh(new T.PlaneGeometry(2800,2800),new T.ShaderMaterial({
  uniforms:{beam:{value:6}},
  vertexShader:`
    varying vec3 vWorld;
    void main(){
      vec4 world=modelMatrix*vec4(position,1.);
      vWorld=world.xyz;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
  fragmentShader:`
    varying vec3 vWorld;
    uniform float beam;

    float hash(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main() {
      vec2 p=vWorld.xz;
      float l=p.y/51.;
      float w=beam*(1.-.36*pow(abs(l),3.))*(1.-.75*smoothstep(.45,1.,l));
      float off=max(abs(p.x)-max(.1,w),abs(p.y)-49.);
      float contact=smoothstep(-2.,6.,off);
      float wash=smoothstep(-.8,.05,off)*(1.-smoothstep(.05,2.,off));
      vec2 a=vec2(dot(p,vec2(.41,.08)),dot(p,vec2(-.21,1.4)));
      float swell=noise(p*.075)+.42*noise(p*.2);
      a.y+=swell*1.6;
      float f=.53*noise(a)+.27*noise(a*2.2)+.15*noise(a*4.2)+.05*noise(a*9.3);
      float strip=noise(vec2(p.x*.12+p.y*.053,p.y*.53));
      vec3 blue=mix(vec3(.007,.049,.079),vec3(.021,.152,.186),clamp(swell*.54+f*.32,0.,1.));
      blue+=vec3(.013,.04,.046)*(f-.44)*1.7;
      blue+=vec3(.19,.24,.27)*smoothstep(.71,.91,f+.11*(strip-.5));
      blue*=mix(.31,1.,contact);
      blue+=vec3(.16,.32,.33)*wash*smoothstep(.23,.79,f);
      gl_FragColor=vec4(blue,1.);
      #include <colorspace_fragment>
    }`
}))
sea.rotation.x=-Math.PI/2
sea.position.y=-.32
scene.add(sea)
const views={bow:[-1.04,.395],side:[-Math.PI/2,.027],plan:[-Math.PI/2,1.569],stern:[2.22,.477]}
let i=Math.max(0,catalog.findIndex(row=>row.id===qs.get('ship')))
let level=qs.get('level')==='far'?'far':'near'
let view=Object.hasOwn(views,qs.get('view'))?qs.get('view'):'bow'
let [yaw,pitch]=views[view],zoom=1,model
const preset=(key)=>{view=key;[yaw,pitch]=views[key];zoom=1;draw()}
function choose(index) {
  if(model) disposeShip(model)
  i=index
  const item=catalog[i]
  model=createShip(T,item.id,level)
  scene.add(model)
  sea.material.uniforms.beam.value=i===1?9.47:6.05
  $('#title').textContent=item.title
  $('#kind').textContent=item.kind
  $('#num').textContent=item.number
  $('#english').textContent=item.english
  const tris=model.children.reduce((sum,m)=>sum+m.geometry.getAttribute('position').count/3,0)
  $('#stat').textContent=(level==='near'?'近景':'远景')+'   /   '+tris.toLocaleString('en-US')+' TRI   /   '+model.children.length+' MESH'
  canvas.dataset.tris=tris
  draw()
}
function draw(){
  const w=window.innerWidth,h=window.innerHeight,aspect=w/h
  renderer.setSize(w,h,false)
  const clean=document.body.classList.contains('clean')
  const vertical=aspect<.86&&view==='bow'
  const angle=vertical?-.59:yaw
  const elevation=vertical?.53:pitch
  const v=Math.max(1/Math.max(.18,aspect),.52)
  const span=(vertical?83:clean?116:123)*v/zoom
  const focus=new T.Vector3(0,view==='plan'?0:view==='side'?10:6,0)
  camera.position.setFromSphericalCoords(260,Math.PI/2-elevation,angle).add(focus)
  camera.lookAt(focus)
  Object.assign(camera,{left:-span*aspect/2,right:span*aspect/2,bottom:-span/2,top:span/2})
  camera.updateProjectionMatrix()
  sea.visible=elevation>.095
  renderer.render(scene,camera)
  document.querySelectorAll('button').forEach(button=>{
    const d=button.dataset
    button.setAttribute('aria-pressed',String(d.view===view||d.level===level||d.id===catalog[i].id))
  })
  Object.assign(canvas.dataset,{ready:'yes',id:catalog[i].id,level,view})
}
catalog.forEach((row,j)=>{
  const btn=document.createElement('button')
  btn.dataset.id=row.id
  const label=document.createElement('span')
  label.textContent=row.number
  btn.append(label,row.title)
  btn.onclick=()=>choose(j)
  $('#ships').appendChild(btn)
})
document.querySelectorAll('[data-view]').forEach(el=>el.onclick=()=>preset(el.dataset.view))
document.querySelectorAll('[data-level]').forEach(el=>el.onclick=()=>{level=el.dataset.level;choose(i)})
let drag=null
canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)})
canvas.addEventListener('lostpointercapture',()=>drag=null)
canvas.addEventListener('pointermove',e=>{
  if(!drag)return
  if(view==='bow'&&innerWidth/innerHeight<.86){yaw=-.59;pitch=.53}
  view='custom'
  yaw-=(e.clientX-drag[0])*.008
  pitch=T.MathUtils.clamp(pitch+(e.clientY-drag[1])*.006,.026,1.569)
  drag=[e.clientX,e.clientY]
  draw()
})
canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  zoom=T.MathUtils.clamp(zoom*Math.exp(-.0009*e.deltaY),.65,3.8)
  draw()
},{passive:false})
canvas.addEventListener('dblclick',()=>preset('bow'))
window.addEventListener('resize',draw)
choose(i)
