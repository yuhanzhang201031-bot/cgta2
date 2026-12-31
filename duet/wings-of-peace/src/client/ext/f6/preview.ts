import * as THREE from 'three'
import { F6, F6_IDS, F6_TIERS, makeF6Shell, releaseF6, type F6Tier, type F6Id } from './index'

const el=(id:string)=>document.getElementById(id)!
const canvas=el('view') as HTMLCanvasElement
const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
renderer.setPixelRatio(Math.min(2,Math.max(1.4,window.devicePixelRatio)))
renderer.shadowMap.enabled=true
renderer.shadowMap.type=THREE.PCFShadowMap
const stage=new THREE.Scene(), cam=new THREE.OrthographicCamera(-1,1,1,-1,.1,100)
const key=new THREE.DirectionalLight(0xfff1da,2.05)
key.position.set(-4,10,5)
key.castShadow=true
key.shadow.mapSize.set(1536,1536)
Object.assign(key.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.2,far:30})
key.shadow.normalBias=.027
key.shadow.bias=-.00029
key.shadow.radius=5
stage.add(key,new THREE.HemisphereLight(0xeffaff,0xc6ceda,1.57))
const rim=new THREE.DirectionalLight(0xbadfff,1.08)
rim.position.set(2,3,-9)
stage.add(rim)
const fill=new THREE.DirectionalLight(0xfffaeb,.39)
fill.position.set(8,5,2)
stage.add(fill)
const ground=new THREE.Mesh(new THREE.PlaneGeometry(48,48),new THREE.ShadowMaterial({color:0x294351,opacity:.136,depthWrite:false}))
ground.rotation.x=-Math.PI/2
ground.position.y=-.946
ground.receiveShadow=true
stage.add(ground)
const pen=document.createElement('canvas')
pen.width=pen.height=128
const ctx=pen.getContext('2d')!
const ramp=ctx.createRadialGradient(64,64,0,64,64,64)
ramp.addColorStop(0,'rgba(36,56,73,0.29)')
ramp.addColorStop(.54,'rgba(36,56,73,0.105)')
ramp.addColorStop(1,'rgba(36,56,73,0)')
ctx.fillStyle=ramp;ctx.fillRect(0,0,128,128)
const tex=new THREE.CanvasTexture(pen)
tex.colorSpace=THREE.SRGBColorSpace
const soft=new THREE.Mesh(new THREE.PlaneGeometry(6.1,11.8),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}))
soft.position.set(.08,-.943,0)
soft.rotation.x=-Math.PI/2
stage.add(soft)

const angles=[[.899,.502],[Math.PI/2,0],[Math.PI,Math.PI/2-.0001],[2.365,.427],[.086,.134]]
const params=new URLSearchParams(location.search)
const valid=<T extends string>(list:readonly T[],key:string)=>list.find(x=>x===params.get(key))??list[0]
let id:F6Id=valid(F6_IDS,'id'),tier:F6Tier=valid(F6_TIERS,'lod')
let view=Number(params.get('view'))||0
if(!angles[view])view=0
let compare=params.get('compare')==='1',zoom=1,model:THREE.Group|undefined
let [az,alt]=angles[view],pts:THREE.Vector3[]=[]
const hex=(c:number)=>'#'+c.toString(16).padStart(6,'0')
function choices(id:string,labels:readonly string[],cb:(index:number)=>void){
  labels.forEach((label,index)=>{
    const b=document.createElement('button')
    if(id==='choices'){
      const tag=document.createElement('span')
      tag.className='num';tag.textContent='0'+(index+1)
      b.appendChild(tag)
    }
    b.append(label)
    b.onclick=()=>cb(index)
    el(id).appendChild(b)
  })
}
function mark(k:string,i:number){
  Array.from(el(k).children).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
}
choices('choices',F6_IDS.map(k=>F6[k].name),i=>{id=F6_IDS[i];zoom=1;rebuild()})
choices('views',['展览','侧面','俯视','后侧','正前'],i=>{view=i;resetView()})
choices('tier',['近','中','远'],i=>{tier=F6_TIERS[i];rebuild()})
el('mode').onclick=()=>{compare=!compare;sync();draw()}
function sync(){
  const c=F6[id],r=document.documentElement.style
  r.setProperty('--accent',hex(c.dark));r.setProperty('--stripe',hex(c.stripe))
  el('title').textContent=c.name;el('cn').textContent=c.subtitle;el('shape').textContent=c.shape
  el('finish').textContent=c.edition+' · '+c.number
  el('finishEn').textContent=c.en
  el('set').textContent=(compare?'新增外观':'飞机外观')+'　/　0'+(F6_IDS.indexOf(id)+1)+' — 03'
  el('colors').replaceChildren(...[c.low,c.base,c.dark,c.stripe].map(col=>{
    const chip=document.createElement('span');chip.style.background=hex(col);return chip
  }))
  el('old').hidden=!compare
  document.body.classList.toggle('compare',compare)
  el('missing').textContent=c.name+' 未收录'
  el('prior').textContent=c.prior
  el('priorIds').textContent=id==='f16v'?'f16a · f16b · f16c · f16d':'fa18e → f18'
  el('mode').setAttribute('aria-pressed',String(compare))
  el('variant').textContent='F6　/　原创静态外壳　·　'+['近景','中景','远景'][F6_TIERS.indexOf(tier)]+'　/　未接入游戏'
  mark('choices',F6_IDS.indexOf(id));mark('tier',F6_TIERS.indexOf(tier));mark('views',view)
  const url=new URL(location.href)
  url.search=new URLSearchParams({id,lod:tier,view:String(Math.max(0,view)),compare:compare?'1':'0'}).toString()
  history.replaceState({},'',url)
}
function rebuild(){
  if(model)releaseF6(model)
  model=makeF6Shell(id,tier);stage.add(model)
  pts=[]
  let tri=0
  for(const obj of model.children){
    if(!(obj instanceof THREE.Mesh))continue
    const g=obj.geometry
    tri+=g.index.count/3
    const xyz=g.getAttribute('position')
    for(let j=0;j<xyz.count;j++)pts.push(new THREE.Vector3().fromBufferAttribute(xyz,j))
  }
  el('status').innerHTML='<strong>'+tri.toLocaleString('en-US')+'</strong> 三角面'
  sync();draw()
}
function resetView(){
  if(view<0)view=0
  ;[az,alt]=angles[view];zoom=1;sync();draw()
}
function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h||!model)return
  const small=window.innerWidth<=620,wide=compare&&!small
  cam.position.set(Math.sin(az)*Math.cos(alt),Math.sin(alt),Math.cos(az)*Math.cos(alt)).multiplyScalar(22)
  cam.lookAt(0,0,0)
  cam.updateMatrixWorld()
  const bounds=new THREE.Box3(),tmp=new THREE.Vector3()
  for(const p of pts)bounds.expandByPoint(tmp.copy(p).applyMatrix4(cam.matrixWorldInverse))
  const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3())
  const factor=Math.max(size.x/(w*(wide?.581:small?.91:.758)),size.y/(h*(small&&compare?.475:view===2?.774:view===3||view<0?.602:.701)))/zoom
  const x=center.x-(wide?.151:0)*w*factor,y=center.y+(small&&compare?.005:view===3||view<0?.089:.024)*h*factor
  cam.left=x-w*.5*factor;cam.right=x+w*.5*factor;cam.top=y+h*.5*factor;cam.bottom=y-h*.5*factor
  cam.updateProjectionMatrix()
  ground.visible=soft.visible=alt>.108
  renderer.render(stage,cam)
  document.body.dataset.ready=[id,tier,view,+compare].join('/')
}
let down=false,x=0,y=0
canvas.onpointerdown=e=>{down=true;x=e.clientX;y=e.clientY;canvas.setPointerCapture(e.pointerId)}
canvas.onpointermove=e=>{
  if(!down)return
  az-=(e.clientX-x)*.009;alt=THREE.MathUtils.clamp(alt+(e.clientY-y)*.009,-1.54,1.566)
  x=e.clientX;y=e.clientY;view=-1;mark('views',view);draw()
}
canvas.onlostpointercapture=canvas.onpointerup=()=>{down=false}
canvas.ondblclick=()=>{view=0;resetView()}
canvas.onwheel=e=>{e.preventDefault();zoom=THREE.MathUtils.clamp(zoom*Math.exp(-.001*e.deltaY),.64,2.6);draw()}
function resize(){renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);draw()}
new ResizeObserver(resize).observe(canvas)
resize();rebuild()

