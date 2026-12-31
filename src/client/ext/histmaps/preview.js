import * as THREE from 'three';
import {chapters,createHistMap} from './index.js';
const $=s=>document.querySelector(s);
const canvas=$('canvas'), status=$('#status'), counts=$('output');
const params=new URLSearchParams(location.search);
const ids=Object.keys(chapters);
const tabs=Array.from(document.querySelectorAll('nav button'));
const views=Array.from(document.querySelectorAll('.views button'));
let id=ids.includes(params.get('scene'))?params.get('scene'):'ash';
let view=['wide','near','air'].indexOf(params.get('view'));
if(view<0)view=0;
let quality=params.get('quality')==='low'?'low':'high';
let map, ticket=0, yaw=0, pitch=0, zoom=1, motion=false, frame=0;
const camera=new THREE.PerspectiveCamera();
const renderContext=canvas.getContext('webgl2',{alpha:false,antialias:true});
if(!renderContext) {
  status.textContent='需要支持 WebGL 2 的浏览器。';
  throw new Error('WebGL 2 unavailable');
}
const renderer=new THREE.WebGLRenderer({canvas,context:renderContext,antialias:true});
renderer.debug.onShaderError=(gl,program,vs,fs)=>{
  throw new Error([gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs)].join('\n'));
};
function render() {
  if(!map)return;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const factor=Math.min(devicePixelRatio||1,quality==='high'?1.6:1,Math.sqrt((quality==='high'?3200000:1050000)/(w*h)));
  const width=Math.floor(w*factor),height=Math.floor(h*factor);
  if(width!==canvas.width||height!==canvas.height)renderer.setSize(width,height,false);
  camera.aspect=w/h;
  map.applyView(camera,view,yaw,pitch,zoom);
  renderer.render(map.scene,camera);
  const {calls,triangles}=renderer.info.render;
  const {textures,geometries}=renderer.info.memory;
  let instances=0;
  for(const o of map.scene.children)if(o.isInstancedMesh)instances+=o.count;
  counts.textContent=width+' × '+height+'  ·  Three r'+THREE.REVISION+'\n'+
      calls+' 次绘制  ·  '+triangles.toLocaleString()+' 三角形\n'+
      instances.toLocaleString()+' 个实例  ·  '+textures+' 纹理  ·  '+geometries+' 几何体';
  Object.assign(counts.dataset,{triangles,calls,textures,geometries,instances});
}
function pose(next) {
  view=next;
  yaw=pitch=0;zoom=1;
  views.forEach((b,i)=>b.setAttribute('aria-current',i===view));
  const p=new URLSearchParams({scene:id,view:['wide','near','air'][view],quality});
  history.replaceState(null,'','?'+p);
  render();
}
function stop() {
  cancelAnimationFrame(frame);
  motion=false;
  $('#motion').setAttribute('aria-pressed','false');
}
async function show(next,q=quality,angle=0) {
  const version=++ticket;
  stop();
  status.textContent='正在准备地貌…';
  status.hidden=false;
  try {
    const active=await createHistMap(next,{quality:q});
    if(ticket!==version){active.dispose(); return;}
    map?.dispose();
    map=active;
    quality=q;
    id=next;
    $('#motion').hidden=id==='steppe';
    $('#quality').textContent=quality==='high'?'精细':'轻量';
    $('h1').textContent=chapters[id].title;
    $('#subtitle').textContent=chapters[id].subtitle;
    tabs.forEach(b=>b.setAttribute('aria-current',b.dataset.id===id));
    pose(angle);
    status.hidden=true;
    canvas.dataset.ready=id+'-'+quality;
  } catch(e){
    if(ticket===version){
      console.error(e);
      status.textContent='未能显示场景。'+e.message;
    }
  }
}
tabs.forEach(b=>b.onclick=()=>show(b.dataset.id));
views.forEach((b,i)=>b.onclick=()=>pose(i));
$('#quality').onclick=()=>show(id,quality==='high'?'low':'high',view);
$('#stats').onclick=()=>{
  counts.hidden=!counts.hidden;
  $('#stats').setAttribute('aria-pressed',!counts.hidden);
};
$('#motion').onclick=()=>{
  if(motion){ stop(); return; }
  motion=true;
  $('#motion').setAttribute('aria-pressed','true');
  const start=performance.now();
  let previous=0;
  function loop(time) {
    if(!motion)return;
    if(time-previous>=32){previous=time;map.setTime((time-start)*.001);render();}
    frame=requestAnimationFrame(loop);
  }
  frame=requestAnimationFrame(loop);
};
const toggle=()=>document.body.classList.toggle('clean');
$('#clean').onclick=toggle;
const points=new Map();
let startPoint;
function span(){
  const [a,b]=points.values();
  return Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]));
}
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  points.set(e.pointerId,[e.clientX,e.clientY]);
  startPoint=points.size===1?[e.clientX,e.clientY]:null;
};
canvas.onpointermove=e=>{
  if(!points.has(e.pointerId))return;
  const [x,y]=points.get(e.pointerId);
  const prev=points.size===2?span():0;
  points.set(e.pointerId,[e.clientX,e.clientY]);
  if(prev)zoom=THREE.MathUtils.clamp(zoom*span()/prev,1,2.4);
  else {
    yaw=THREE.MathUtils.clamp(yaw-(e.clientX-x)*.11/zoom,-16,16);
    pitch=THREE.MathUtils.clamp(pitch+(e.clientY-y)*.1/zoom,-9,9);
  }
  render();
};
canvas.onpointerup=e=>{
  if(startPoint&&Math.hypot(e.clientX-startPoint[0],e.clientY-startPoint[1])<4&&document.body.classList.contains('clean'))toggle();
  points.delete(e.pointerId);
};
canvas.onpointercancel=e=>points.delete(e.pointerId);
canvas.onwheel=e=>{
  e.preventDefault();
  zoom=THREE.MathUtils.clamp(zoom*Math.exp(-.001*e.deltaY),1,2.4);
  render();
};
canvas.ondblclick=()=>pose(view);
window.addEventListener('keydown',e=>{
  if(e.key.toLowerCase()==='h')toggle();
  if(['1','2','3'].includes(e.key))show(ids[Number(e.key)-1]);
  if(e.key==='Escape')document.body.classList.remove('clean');
});
window.addEventListener('resize',render);
window.addEventListener('pagehide',e=>{stop();if(!e.persisted){map?.dispose();renderer.dispose();}});
canvas.addEventListener('webglcontextrestored',()=>requestAnimationFrame(render));
show(id,quality,view);
