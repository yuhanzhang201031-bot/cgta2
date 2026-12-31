import * as T from 'three';
import { createF33District } from './index.js';
import { makeStage } from './stage.js';

const $=id=>document.getElementById(id);
const canvas=$('view'),params=new URLSearchParams(location.search);
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
const scene=new T.Scene(), camera=new T.PerspectiveCamera(36,1,.2,12000),aim=new T.Vector3();
const stage=makeStage(renderer,scene),block=createF33District(),before=createF33District({comparison:true});
const shots={
  bay:[[132,98,409],[0,77,-10],36],
  air:[[-240,246,339],[0,74,-9],46],
  gate:[[52,126,107],[0,123,-40],32],
  street:[[40.1,2.7,65],[52,20,-25],60],
  promenade:[[-13,4.1,77],[1,7.5,58],58],
  back:[[-208,132,-363],[0,84,-20],42],
  far:[[351,302,1105],[0,63,0],26]
};
const shot=$('shot'),lod=$('lod');
let night=params.has('night'),raw=params.has('before'),hidden=params.has('clean');
shot.value=Object.hasOwn(shots,params.get('shot'))?params.get('shot'):'bay';
lod.value=['0','1','2'].includes(params.get('lod'))?params.get('lod'):'auto';
function frame(){
  const group=raw?before.root:block.root;
  camera.lookAt(aim);
  camera.updateProjectionMatrix();
  stage.render(camera,aim);
  const current=group.levels.findIndex(l=>l.object.visible);
  const tris=group.levels[current].object.children.reduce((n,o)=>n+o.geometry.attributes.position.count/3,0);
  document.body.dataset.rendered=String(renderer.info.render.triangles);
  $('status').textContent=(raw?'Kenney C + E':'LOD '+current)+'  ·  '+tris.toLocaleString()+' △';
  document.body.dataset.level=String(current);
  document.body.dataset.triangles=String(tris);
  document.body.dataset.ready='true';
}
function setup(){
  $('before').setAttribute('aria-pressed',String(raw));
  $('night').setAttribute('aria-pressed',String(night));
  lod.disabled=raw;
  scene.remove(before.root,block.root);
  const group=raw?before:block;
  scene.add(group.root);
  group.setNight(night);
  group.setLOD(raw?0:lod.value==='auto'?'auto':Number(lod.value));
  stage.setNight(night);
  frame();
}
function reset(){
  const [p,q,f]=shots[shot.value];
  camera.position.fromArray(p);aim.fromArray(q);
  camera.fov=Math.min(100,2*Math.atan(Math.tan(f*Math.PI/360)*Math.max(1,1.56/camera.aspect))*180/Math.PI);
}
function resize(){
  renderer.setSize(innerWidth,innerHeight,false);
  camera.aspect=innerWidth/innerHeight;
  reset();setup();
}
function showControls(){
  for(const el of document.querySelectorAll('header,nav'))el.hidden=hidden;
}
shot.onchange=$('reset').onclick=()=>{reset();frame();};
$('night').onclick=()=>{night=!night;setup();};
$('before').onclick=()=>{raw=!raw;setup();};
lod.onchange=setup;
addEventListener('keydown',e=>{if(e.key.toLowerCase()==='h'){hidden=!hidden;showControls();}});
addEventListener('resize',resize);
let last=null,pending=0;
function updateOrbit(dx,dy,zoom){
  const orbit=new T.Spherical().setFromVector3(camera.position.clone().sub(aim));
  orbit.theta-=dx*.006;
  orbit.radius=T.MathUtils.clamp(orbit.radius*zoom,12,2300);
  orbit.phi=T.MathUtils.clamp(orbit.phi-dy*.005,.06,Math.acos(T.MathUtils.clamp((1.7-aim.y)/orbit.radius,-1,1))-.001);
  camera.position.setFromSpherical(orbit).add(aim);
  if(!pending)pending=requestAnimationFrame(()=>{pending=0;frame();});
}
canvas.onpointerdown=e=>{last=e;canvas.setPointerCapture(e.pointerId);};
canvas.onpointermove=e=>{if(last){updateOrbit(e.clientX-last.clientX,e.clientY-last.clientY,1);last=e;}};
canvas.onlostpointercapture=()=>{last=null;};
canvas.onwheel=e=>{e.preventDefault();updateOrbit(0,0,Math.exp(e.deltaY*.0011));};
addEventListener('pagehide',e=>{
  if(e.persisted)return;
  cancelAnimationFrame(pending);before.dispose();block.dispose();stage.dispose();renderer.dispose();
});
showControls();
resize();

