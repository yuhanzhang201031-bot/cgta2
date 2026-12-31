import * as T from './three/three.module.js';
import {createType15} from './index.mjs';
const $=q=>document.querySelector(q);
const canvas=$('#art'), status=$('#status');
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
renderer.shadowMap.autoUpdate=false;
const scene=new T.Scene();
const camera=new T.PerspectiveCamera(20,1,.1,125);
const model=createType15(T,{switchAt:25});
scene.add(model.root);
const sky=new T.HemisphereLight(0xf4f9ff,0xbfb398,1.56);
scene.add(sky);
const key=new T.DirectionalLight(0xfff3db,2.37);
key.position.set(4.7,8,3.6);
key.castShadow=true;
Object.assign(key.shadow.camera,{left:-5.6,right:5.6,top:5.6,bottom:-5.6,near:.1,far:24});
key.shadow.mapSize.set(2048,2048);
key.shadow.normalBias=.013;
key.shadow.bias=-.00014;
key.shadow.radius=5.1;
scene.add(key);
const rim=new T.DirectionalLight(0xe1f3ff,1.94);
rim.position.set(-4,3,-3);
scene.add(rim);
const bounce=new T.DirectionalLight(0xffeedf,.39);
bounce.position.set(1,.4,-4);
scene.add(bounce);
const plane=new T.Mesh(new T.PlaneGeometry(55,55),new T.ShadowMaterial({opacity:.198,color:0x45473d,depthWrite:false}));
plane.rotation.x=-Math.PI/2;
plane.receiveShadow=true;
plane.renderOrder=1;
scene.add(plane);
function contact() {
  const c=document.createElement('canvas');
  c.width=256;c.height=512;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#26312c';
  for(const [blur,alpha] of [[17,.32],[7,.48],[2,.68]]){
    ctx.filter='blur('+blur+'px)';
    ctx.globalAlpha=alpha;
    ctx.fillRect(50,106,156,300);
    for(const x of [43,182])ctx.fillRect(x,112,31,288);
  }
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  const pad=new T.Mesh(new T.PlaneGeometry(4.7,9.4),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  pad.rotation.x=-Math.PI/2;pad.position.y=.004;
  scene.add(pad);return pad;
}
const pad=contact();
const views={
  front:[58,20,1,0,1.1,0],side:[90,7,1.08,0,1.16,0],
  back:[-123,24,.93,0,1.05,0],top:[90,87,.94,0,1.05,0],
  detail:[79,11,2.07,1,1.67,.07]
};
let az,el,zoom,frame,mode='near',lastMode='',pointer,view;
const target=new T.Vector3();
function choose(id){
  view=id;
  const [a,e,k,...coords]=views[id];
  az=a;el=e;zoom=k;target.set(...coords);
  draw();
}
function mark(attr,active){
  for(const b of document.querySelectorAll('[data-'+attr+']'))b.setAttribute('aria-pressed',String(active===b.dataset[attr]));
}
function draw(){
  const hidden=mode==='v0',auto=mode==='auto';
  model.root.visible=pad.visible=plane.visible=!hidden;
  model.root.autoUpdate=auto;
  const r=T.MathUtils.degToRad;
  const distance=frame/zoom;
  camera.position.set(Math.sin(r(az))*Math.cos(r(el)),Math.sin(r(el)),Math.cos(r(az))*Math.cos(r(el)))
    .multiplyScalar(distance).add(target);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  if(auto)model.root.update(camera);
  else {
    model.near.visible=mode==='near';
    model.far.visible=mode==='far';
  }
  const current=hidden?'v0':model.near.visible?'near':'far';
  if(current!==lastMode)renderer.shadowMap.needsUpdate=true;
  lastMode=current;
  status.hidden=!hidden;
  $('main').classList.toggle('close',!hidden && (zoom>1.15 || !view));
  $('.swatch').hidden=hidden;
  $('.legend p').textContent=hidden?'v0 外观名录　/　查重结果':'静态车体　/　峡谷数码迷彩';
  $('#tips').textContent=hidden?'选择近景或远景查看新增外观':'拖动旋转　·　滚轮缩放　·　双击复位';
  if(hidden)status.innerHTML='<strong>v0 未收录 15 式</strong><p>无对应外观，保留空展位</p>';
  $('#mode').textContent=hidden?'改前　/　v0 目录核对':('F27　/　'+(auto?'自动 · ':'')+(current==='near'?'近景':'远景')+'　'+
    (model[current].geometry.attributes.position.count/3).toLocaleString('en-US')+' 面');
  mark('view',view);mark('lod',mode);
  canvas.dataset.active=current;
  renderer.render(scene,camera);
}
function size(){
  const w=innerWidth,h=innerHeight;
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(w,h,false);
  camera.aspect=w/h;
  const span=Math.max(6.63,9.16/camera.aspect);
  frame=span/2/Math.tan(radians(10));
  camera.far=Math.max(125,frame*2.5);
  camera.fov=20;
  camera.setViewOffset(w,h,0,-Math.round(h*(w<h?-.017:.012)),w,h);
  camera.updateProjectionMatrix();
}
function radians(d){return d*Math.PI/180}
function rotate(dx,dy){
  az-=dx*.37;el=T.MathUtils.clamp(el+dy*.28,4,89);view='';draw();
}
function magnify(k){
  zoom=T.MathUtils.clamp(zoom*k,.49,2.55);
  draw();
}
for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>choose(button.dataset.view);
for(const button of document.querySelectorAll('[data-lod]'))button.onclick=()=>{mode=button.dataset.lod;draw()};
canvas.addEventListener('pointerdown',e=>{pointer=e.pointerId;canvas.setPointerCapture(pointer)});
canvas.addEventListener('pointermove',e=>{if(pointer===e.pointerId)rotate(e.movementX,e.movementY)});
canvas.addEventListener('lostpointercapture',()=>pointer=null);
canvas.addEventListener('wheel',e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.001))},{passive:false});
canvas.addEventListener('dblclick',()=>choose('front'));
canvas.addEventListener('keydown',e=>{
  const actions={ArrowLeft:()=>rotate(18,0),ArrowRight:()=>rotate(-18,0),ArrowUp:()=>rotate(0,18),ArrowDown:()=>rotate(0,-18),
    '+':()=>magnify(1.1),'-':()=>magnify(.91),Home:()=>choose('front')};
  if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]()}
});
window.addEventListener('resize',()=>{size();draw()});
window.addEventListener('pagehide',e=>{if(!e.persisted){
  model.dispose();pad.material.map.dispose();pad.material.dispose();pad.geometry.dispose();
  plane.material.dispose();plane.geometry.dispose();key.shadow.dispose();renderer.dispose()
}});
size();
choose('front');
canvas.dataset.ready='1';
