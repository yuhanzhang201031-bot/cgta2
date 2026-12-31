import * as T from 'three'
import {F6,F6_IDS,F6_TIERS,makeF6Lod,releaseF6} from './index'
const scene=new T.Scene(), size=360, height=238
const cam=new T.OrthographicCamera(-6,6,6*height/size,-6*height/size,.1,80)
const gpu=new T.WebGLRenderer({antialias:false})
gpu.setSize(size,height)
gpu.setClearColor(0)
const material=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide})
scene.overrideMaterial=material
const target=new T.WebGLRenderTarget(size,height)
gpu.setRenderTarget(target)
const views=['俯视','侧面','斜前']
const masks=new Map<string,Uint8Array>()
const failures:string[]=[]
function check(ok:boolean,msg:string){if(!ok)failures.push(msg)}
function draw(i:number){
  // Rotating the exhibits in the image plane keeps each outline fully inside the frame.
  if(i===0){cam.up.set(1,0,0);cam.position.set(0,25,0)}
  if(i===1){cam.up.set(0,1,0);cam.position.set(25,0,0)}
  if(i===2){cam.up.set(0,1,0);cam.position.set(19,10,12)}
  cam.lookAt(0,0,0)
  if(i===0){cam.top=4.52;cam.bottom=-4.52;cam.left=-4.52*size/height;cam.right=-cam.left}
  else{cam.top=6*height/size;cam.bottom=-cam.top;cam.left=-6;cam.right=6}
  cam.updateProjectionMatrix()
  gpu.render(scene,cam)
  const pixels=new Uint8Array(4*size*height)
  gpu.readRenderTargetPixels(target,0,0,size,height,pixels)
  return pixels.filter((_,j)=>j%4===0)
}
function overlap(x:Uint8Array,y:Uint8Array){
  let shared=0,union=0
  for(let j=0;j<x.length;j++){
    if(x[j]&&y[j])shared++
    if(x[j]||y[j])union++
  }
  return +(shared/union).toFixed(5)
}
function card(name:string,view:string,x:Uint8Array,y:Uint8Array){
  const item=document.createElement('article')
  const label=document.createElement('h2')
  label.textContent=name+'　·　'+view
  const canvas=document.createElement('canvas')
  canvas.width=size;canvas.height=height
  const ctx=canvas.getContext('2d')!, image=ctx.createImageData(size,height)
  for(let i=0;i<height;i++)for(let j=0;j<size;j++){
    const k=(height-1-i)*size+j
    const tint=x[k]?y[k]?[23,54,76,255]:[228,133,49,255]:y[k]?[1,167,154,255]:[0,0,0,0]
    image.data.set(tint,(i*size+j)*4)
  }
  ctx.putImageData(image,0,0)
  const score=document.createElement('p')
  score.textContent='近远剪影交并比　'+(100*overlap(x,y)).toFixed(2)+' %'
  item.append(label,canvas,score)
  document.querySelector('main')!.append(item)
}
const counts=[],stability=[],switches=[],pairs=[]
for(const id of F6_IDS){
  const lod=makeF6Lod(id)
  const count:number[]=[]
  for(const [i,tier] of F6_TIERS.entries()){
    const shell=lod.levels[i].object
    const copies=shell.clone()
    scene.add(copies)
    let triangles=0,zeroArea=0,invalid=0
    for(const part of copies.children){
      if(!(part instanceof T.Mesh))throw Error('Unexpected object')
      const geo=part.geometry as T.BufferGeometry
      const xyz=geo.getAttribute('position'),ix=geo.index!
      for(const att of Object.values(geo.attributes))for(const x of att.array)if(!Number.isFinite(x))invalid++
      const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
      for(let k=0;k<ix.count;k+=3){
        const idx=[ix.getX(k),ix.getX(k+1),ix.getX(k+2)]
        if(idx.some(n=>n<0||n>=xyz.count))invalid++
        a.fromBufferAttribute(xyz,idx[0]);b.fromBufferAttribute(xyz,idx[1]);c.fromBufferAttribute(xyz,idx[2])
        if(b.sub(a).cross(c.sub(a)).lengthSq()<1e-20)zeroArea++
      }
      triangles+=ix.count/3
      if(/\/(foil|print|ink)$/.test(part.name))part.visible=false
    }
    check(!invalid&&!zeroArea,id+' '+tier+' invalid geometry')
    counts.push({id,tier,triangles,zeroArea,invalid,meshes:shell.children.length})
    count.push(triangles)
    for(const i of [0,1,2]){
      const mask=draw(i)
      masks.set(id+tier+i,mask)
      const area=mask.reduce((acc,b)=>acc+Number(!!b),0)
      const clipped=mask.some((b,k)=>b>0&&(k<size||k>=mask.length-size||k%size===0||k%size===size-1))
      check(area>1200&&!clipped,id+' '+tier+' '+i+' bad framing')
    }
    copies.removeFromParent()
  }
  check(count[0]>count[1]&&count[1]>count[2],id+' triangle budget')
  for(let i=0;i<3;i++){
    const near=masks.get(id+'near'+i)!,mid=masks.get(id+'mid'+i)!,far=masks.get(id+'far'+i)!
    const nm=overlap(near,mid),nf=overlap(near,far)
    stability.push({id,view:views[i],near_mid:nm,near_far:nf})
    check(nm>.94&&nf>.89,id+' '+i+' outline changed')
    card(F6[id].name,views[i],near,far)
  }
  for(const [distance,expected] of [[9,0],[31,1],[75,2],[57,2],[45,1],[25,1],[18,0]]){
    cam.position.set(0,0,distance);cam.updateMatrixWorld()
    lod.update(cam)
    const active=lod.levels.findIndex(x=>x.object.visible)
    switches.push({id,distance,active})
    check(active===expected&&lod.levels.filter(x=>x.object.visible).length===1,id+' LOD '+distance)
  }
  releaseF6(lod)
}
for(let i=0;i<3;i++)for(let j=i+1;j<3;j++){
  const a=F6_IDS[i],b=F6_IDS[j]
  const scores=views.map((_,v)=>overlap(masks.get(a+'near'+v)!,masks.get(b+'near'+v)!))
  pairs.push({a,b,top:scores[0],side:scores[1],front:scores[2]})
  check(scores.every(x=>x<.99),a+'/'+b+' duplicate outline')
}
target.dispose();material.dispose();gpu.dispose()
const result={revision:T.REVISION,counts,stability,pairs,switches,failures}
document.querySelector('pre')!.textContent=JSON.stringify(result,null,2)
document.getElementById('summary')!.textContent=failures.length?failures.join(' / '):
  '通过　·　9 组几何　/　27 张剪影　/　21 次自动 LOD 切换取样　/　3 组跨型号比较'
document.body.dataset.ready=failures.length?'fail':'pass'
