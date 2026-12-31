import * as T from './three.module.js';
import {catalogue,createF15,disposeF15} from './index.mjs';
const el=id=>document.getElementById(id);
const opts=new URLSearchParams(location.search);
if(opts.has('clean')) document.body.classList.add('hide-ui');
const angles={hero:[.83,.40],side:[Math.PI/2,0],top:[Math.PI,Math.PI/2-.0001],front:[0,.054],rear:[2.35,.30]};
let idx=Math.max(0,catalogue.findIndex(row=>row.id===opts.get('id')));
let level=['near','far','base'].includes(opts.get('lod'))?opts.get('lod'):'near';
let view=Object.hasOwn(angles,opts.get('view'))?opts.get('view'):'hero';
let [az,elv]=angles[view],zoom=1;
const canvas=el('canvas'),station=el('stage');
let renderer;
try {
  renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
} catch (error) {
  el('missingTitle').textContent='需要 WebGL 2';
  el('missingText').textContent='浏览器无法初始化渲染。请启用硬件加速或查看独立图包。';
  el('missing').hidden=false;
  throw error;
}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
const scene=new T.Scene(),camera=new T.OrthographicCamera(-6,6,4,-4,.1,110);
const key=new T.DirectionalLight(0xfff1d6,2.13);
key.position.set(5,10,7);key.castShadow=true;
Object.assign(key.shadow.camera,{left:-8,right:8,bottom:-8,top:8,near:.2,far:36});
key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.00016;key.shadow.normalBias=.018;key.shadow.radius=3;
const rim=new T.DirectionalLight(0xe0efff,1.65);
rim.position.set(-5,5,-8);
scene.add(key,rim,new T.HemisphereLight(0xfffdf6,0xc8c4bd,1.92));
const floor=new T.Mesh(new T.PlaneGeometry(75,75),new T.ShadowMaterial({opacity:.115,depthWrite:false}));
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor);
let model,center=new T.Vector3(),points=[],queued=false;
function draw(){
  queued=false;
  if(!model)return;
  const {clientWidth:w,clientHeight:h}=station;
  renderer.setSize(w,h,false);
  const aspect=w/h;
  camera.position.set(Math.sin(az)*Math.cos(elv),Math.sin(elv),Math.cos(az)*Math.cos(elv)).multiplyScalar(27).add(center);
  camera.lookAt(center);camera.updateMatrixWorld();
  const v=new T.Vector3();
  let x0=1e3,x1=-1e3,y0=1e3,y1=-1e3;
  for(const p of points)for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(camera.matrixWorldInverse);
    x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);
    y0=Math.min(y0,v.y);y1=Math.max(y1,v.y);
  }
  const k=Math.max((y1-y0)/.79,(x1-x0)/aspect/.825)/zoom;
  const x=(x1+x0)/2,y=(y1+y0)/2-.014*k;
  Object.assign(camera,{left:x-k*aspect/2,right:x+k*aspect/2,top:y+k/2,bottom:y-k/2});
  camera.updateProjectionMatrix();
  floor.visible=elv>.12&&elv<1.19;
  renderer.render(scene,camera);
  const triangles=model.children.reduce((n,m)=>n+m.geometry.index.count/3,0);
  el('stats').textContent=(level==='near'?'近景':'远景')+'　/　'+triangles.toLocaleString('en-US')+' 三角面';
  canvas.dataset.ready=[catalogue[idx].id,level,view].join('/');
}
function schedule(){if(!queued){queued=true;requestAnimationFrame(draw)}}
function pressed(parent,attr,selected){
  for(const b of el(parent).children){
    const active=b.dataset[attr]===selected;
    b.setAttribute('aria-pressed',String(active));
    if(parent!=='list')b.classList.toggle('active',active);
  }
}
function update(){
  pressed('level','lod',level);pressed('view','view',view);pressed('list','id',catalogue[idx].id);
}
function mount(){
  const row=catalogue[idx];
  if(model)disposeF15(model);
  model=null;points=[];
  update();
  for(const k of ['year','name','zh','category','note'])el(k).textContent=row[k];
  el('stamp').textContent='F15　/　0'+(idx+1)+'　—　08';
  const empty=level==='base';
  el('missing').hidden=!empty;canvas.hidden=empty;el('stats').hidden=empty;
  if(empty){canvas.dataset.ready=row.id+'/base';return}
  model=createF15(T,row.id,level);
  scene.add(model);
  const bounds=new T.Box3().setFromObject(model);
  center=bounds.getCenter(center);floor.position.y=bounds.min.y-.04;
  points=model.children.map(o=>o.geometry.getAttribute('position'));
  draw();
}
function choose(i){idx=(i+catalogue.length)%catalogue.length;zoom=1;mount()}
const labels=['法布尔','单壳竞速机','贝诺伊斯特','容克 F 13','九翼飞船','佩雷串翼','海狮 II','法曼客机'];
catalogue.forEach((row,i)=>{
  const b=document.createElement('button');b.dataset.id=row.id;b.className='deck';
  const num=document.createElement('small'),label=document.createElement('strong');
  num.textContent='0'+(i+1)+' / '+row.year;label.textContent=labels[i];
  b.title=row.name;b.append(num,label);b.onclick=()=>choose(i);el('list').append(b);
});
for(const b of el('level').children)b.onclick=()=>{level=b.dataset.lod;mount()};
for(const b of el('view').children)b.onclick=()=>{
  view=b.dataset.view;[az,elv]=angles[view];zoom=1;update();draw();
};
let drag=null;
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,az,elv]};
canvas.onpointermove=e=>{
  if(!drag)return;
  az=drag[2]-(e.clientX-drag[0])*.008;
  elv=T.MathUtils.clamp(drag[3]+(e.clientY-drag[1])*.007,-1.563,1.563);
  view='orbit';update();schedule();
};
canvas.onlostpointercapture=()=>{drag=null};
canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.62,2.65);schedule()};
addEventListener('keydown',e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();choose(idx+(e.key==='ArrowLeft'?-1:1))}
});
new ResizeObserver(schedule).observe(station);
mount();
