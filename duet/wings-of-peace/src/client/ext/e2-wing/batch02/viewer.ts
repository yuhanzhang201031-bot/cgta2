import * as T from 'three';
import {checkAll} from './check';
import {fixture} from 'e2:fixture';
import {decorate,type Detail,type Fixture} from './wing';
import {styles,type ModelId} from './paint';

const $=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E;
const canvas=$<HTMLCanvasElement>('viewport');
const context=canvas.getContext('webgl2',{antialias:true,alpha:true,preserveDrawingBuffer:true});
if(!context){$('failure').hidden=false;throw Error('This art viewer requires WebGL 2');}
const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true,preserveDrawingBuffer:true});
renderer.setClearColor(0,0); renderer.autoClear=false;
renderer.info.autoReset=false;
renderer.setPixelRatio(Math.min(2,devicePixelRatio));
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,180);
scene.add(new T.HemisphereLight(0xe9f3ff,0xa5b2be,1.56));
for(const [x,y,z,color,power] of [[3,7,5,0xfff1da,2.12],[-4,2,-5,0xb6dcff,1.65],[2,-5,1,0xf0f4ff,.98]]){
  const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light);
}
const ids=Object.keys(styles) as ModelId[];
type View='spread'|'plan'|'edge'|'bottom'|'detail';
let id:ModelId, view:View='spread',lod:Detail='near',amount=0,playing=false;
let original:Fixture,updated:Fixture,art:ReturnType<typeof decorate>;
let yaw=0,pitch=0,zoom=1,drag:number[]|undefined;
const range=$<HTMLInputElement>('pose');
const tap=(selector:string,active:string)=>{
  for(const b of document.querySelectorAll<HTMLButtonElement>('[data-'+selector+']'))
    b.setAttribute('aria-pressed',String(b.dataset[selector]===active));
};
const eachMesh=(node:T.Object3D,fn:(o:T.Mesh)=>void)=>node.traverse(o=>{if(o instanceof T.Mesh)fn(o);});
function release(f:Fixture){
  scene.remove(f.root);
  eachMesh(f.root,o=>{o.geometry.dispose();});
}
const directions:Record<View,[number,number]>={
  spread:[.50,.93],plan:[0,Math.PI/2-.001],edge:[2.89,.28],bottom:[.36,-.86],detail:[2.8,.8]
};
function viewport(x:number,y:number,w:number,h:number,mode:View,right:boolean){
  const detail=mode==='detail';
  const [az,el]=detail?styles[id].camera:directions[mode];
  const a=az+yaw,e=Math.min(1.569,Math.max(-1.569,el+pitch));
  const out=new T.Vector3(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e));
  camera.position.copy(out).multiplyScalar(60);camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  const bounds=new T.Box3(),v=new T.Vector3(),local=new T.Matrix4();
  // Fit to the unmodified fixture once per viewport. Keep a common centre and
  // magnification regardless of the display pose. This prevents comparison drift.
  const left=original.sheets.find(s=>!s.low&&s.side===1)!;
  const focus=detail?left.group:original.near;
  const toWing=left.group.matrixWorld.clone().invert();
  eachMesh(focus,m=>{
    const p=m.geometry.attributes.position;
    local.multiplyMatrices(camera.matrixWorldInverse,m.matrixWorld);
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i);
      bounds.expandByPoint(v.applyMatrix4(local));
      if(detail&&id==='tornado'){
        v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);
        v.applyMatrix4(toWing);
        v.z-=.303*v.x;v.x*=.898;
        bounds.expandByPoint(v.applyMatrix4(left.group.matrixWorld).applyMatrix4(camera.matrixWorldInverse));
      }
    }
  });
  const middle=bounds.getCenter(v), ext=bounds.getSize(new T.Vector3());
  const pad=detail?1.19:1.17;
  const size=Math.max(ext.x*h/w,ext.y)*pad/zoom;
  
  camera.left=middle.x-size*w/h/2;camera.right=middle.x+size*w/h/2;
  camera.top=middle.y+size*.5;camera.bottom=middle.y-size*.5;
  camera.updateProjectionMatrix();
  original.root.visible=!right;updated.root.visible=right;
  renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h);
  renderer.render(scene,camera);
}
function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const halves=Math.floor(w/2),halfH=Math.floor(h/2);
  if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
  renderer.info.reset();
  renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true);
  original.near.visible=lod!=='far';original.far.visible=!original.near.visible;
  art.detail(lod);art.pose(amount);scene.updateMatrixWorld(true);
  for(const right of [false,true]){
    const x=right?w-halves:0;
    if(view==='spread'){
      viewport(x,h-halfH,halves,halfH,'spread',right);
      viewport(x,0,halves,halfH,'detail',right);
    }else viewport(x,0,halves,h,view,right);
  }
  $('pct').textContent=Math.round(amount*100)+'%';range.value=String(amount*100);
  $('stage').classList.toggle('split',view==='spread');
  canvas.dataset.sample=id;
  canvas.dataset.stats=JSON.stringify({...art.stats,view,lod,amount,triangles:renderer.info.render.triangles,calls:renderer.info.render.calls});
  tap('view',view);tap('lod',lod);
}
function resetCamera(){yaw=0;pitch=0;zoom=1;}
let token=0;
function pause(){
  playing=false;cancelAnimationFrame(token);$('play').textContent='▶　演示';
}
function choose(next:ModelId){
  pause();resetCamera();amount=0;
  if(art){art.dispose();release(original);release(updated);}
  id=next;original=fixture(id,false);updated=fixture(id);art=decorate(updated);
  scene.add(original.root,updated.root);
  $('modelPicker').setAttribute('aria-label','机型 '+styles[id].name);
  $<HTMLSelectElement>('modelPicker').value=id;
  $('number').textContent=String(ids.indexOf(id)+1).padStart(2,'0')+' / 15';
  $('name').textContent=styles[id].name;$('identity').textContent=id;
  $('description').textContent=styles[id].label;draw();
}
const picker=$<HTMLSelectElement>('modelPicker');
for(const [n,k] of ids.entries()){
  const option=document.createElement('option');option.value=k;
  option.textContent=String(n+1).padStart(2,'0')+'　'+styles[k].name;
  $(n<7?'jets':'historic').appendChild(option);
}
picker.onchange=()=>choose(picker.value as ModelId);
function step(delta:number){choose(ids[(ids.indexOf(id)+delta+ids.length)%ids.length]);}
$('prev').onclick=()=>step(-1);
$('next').onclick=()=>step(1);
for(const b of document.querySelectorAll<HTMLButtonElement>('[data-view]')){
  b.onclick=()=>{view=b.dataset.view as View;resetCamera();draw();};
}
for(const b of document.querySelectorAll<HTMLButtonElement>('[data-lod]')){
  b.onclick=()=>{lod=b.dataset.lod as Detail;draw();};
}
$('play').onclick=()=>{
  if(playing){pause();return;}
  playing=true;$('play').textContent='Ⅱ　暂停';
  const start=performance.now()-Math.acos(1-2*amount)*980;
  function animate(now:number){
    if(!playing)return;
    amount=(1-Math.cos((now-start)/980))*.5;
    draw();token=requestAnimationFrame(animate);
  }
  token=requestAnimationFrame(animate);
};
range.oninput=()=>{pause();amount=range.valueAsNumber/100;draw();};
$('reset').onclick=()=>{view='spread';lod='near';pause();amount=0;resetCamera();draw();};
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch];};
canvas.onpointermove=e=>{
  if(!drag)return;
  yaw=drag[2]-(e.clientX-drag[0])*.008;pitch=drag[3]+(e.clientY-drag[1])*.006;draw();
};
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>{drag=undefined;};
canvas.ondblclick=()=>{resetCamera();draw();};
canvas.onwheel=e=>{
  e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.52,3.8);draw();
};
const request=new URLSearchParams(location.search).get('id') as ModelId;
choose(ids.includes(request)?request:ids[0]);
new ResizeObserver(draw).observe(canvas);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
window.addEventListener('pagehide',event=>{
  if(!event.persisted){pause();art.dispose();release(original);release(updated);renderer.dispose();}
});
if(new URLSearchParams(location.search).has('check')){
  const report=checkAll();
  canvas.dataset.check=JSON.stringify(report);
  console.table(report);
}

