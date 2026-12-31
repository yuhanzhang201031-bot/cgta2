import * as T from 'three';
import { blankSea } from './coasts.mjs';
import { createIsland, disposeIsland, islands } from './index.mjs';

const $=s=>document.querySelector(s);
const options=new URLSearchParams(location.search);
const stage=$('#stage');
const web=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});
web.setPixelRatio(Math.min(2,devicePixelRatio));
web.shadowMap.enabled=true;
web.shadowMap.type=T.PCFShadowMap;
web.shadowMap.autoUpdate=false;
web.domElement.setAttribute('aria-label','可旋转与缩放的三维海岛景观');
stage.append(web.domElement);
const scene=new T.Scene();
const camera=new T.PerspectiveCamera(31,1,.6,2600);
const sky=new T.HemisphereLight(0xe4f6ff,0xffe4c8,1.67);
const sun=new T.DirectionalLight(0xffefd6,2.03);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-89,right:89,top:80,bottom:-80,near:1,far:355});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias=-.00021;
sun.shadow.normalBias=.055;
sun.shadow.radius=2.2;
scene.add(sun,sky,sun.target);

const target=new T.Vector3();
let k=Math.min(2,Math.max(0,Number(options.get('island'))|0));
let far=options.get('lod')==='far';
let warm=options.has('warm'),before=options.has('before');
let view=options.get('view')||'all';
let root, empty, yaw, pitch, radius,dirty=false;
const views=[
  { all:[-.21,.68,191,0,1,20], close:[-.58,.36,46,-1,2.9,15], plan:[0,1.55,187,0,0,18] },
  { all:[.28,.50,187,-2,8,-2], close:[.64,.28,50,10,10,-9], plan:[0,1.55,182,0,6,0] },
  { all:[-.28,.51,196,-1,6,4], close:[.45,.28,46,9,7.5,12], plan:[0,1.55,189,0,5,0] }
];
function updateView() {
  if(!Object.hasOwn(views[k],view)) view='all';
  const [a,b,d,x,y,z]=views[k][view];
  yaw=a; pitch=b; radius=d;
  target.set(x,y,z);
  draw();
}
function updateLight() {
  sun.position.set(...(warm?[-113,54,45]:[-64,104,63]));
  sun.color.set(warm?0xffbc7a:0xfff0d9);
  sun.intensity=warm?2.95:2.16;
  sky.color.set(warm?0xb7c2ed:0xe6f5ff);
  sky.intensity=warm?1.24:1.58;
  scene.background=new T.Color(warm?0xffc48c:0xbfe5f2);
  scene.fog=new T.FogExp2(scene.background,warm?.00195:.00122);
  web.shadowMap.needsUpdate=true;
  draw();
}
function setModel() {
  if(root) disposeIsland(root);
  if(empty) {disposeIsland(empty);empty=undefined;}
  const item=islands[k];
  root=createIsland(item.id,{lod:far?'far':'near'});
  scene.add(root);
  $('#num').textContent='F35  /  0'+(k+1);
  $('#zh').textContent=item.name;
  $('#en').textContent=item.en;
  $('#desc').textContent=item.detail;
  web.shadowMap.needsUpdate=true;
  draw();
}

function draw() {
  if(dirty) return;
  dirty=true;
  requestAnimationFrame(()=>{
    dirty=false;
    const aspect=stage.clientWidth/stage.clientHeight;
    const portrait=aspect<.72 && view!=='close';
    const framing=portrait?1.08:(view==='close'?1.23:1.65);
    const ratio=Math.max(1,framing/aspect);
    const distance=radius*ratio;
    scene.fog.density=(warm?.00195:.00122)/ratio;
    camera.aspect=aspect;
    camera.updateProjectionMatrix();
    const tilt=portrait?Math.min(1.55,pitch+.39):pitch;
    const angle=portrait?yaw-views[k][view][0]+1.46:yaw;
    camera.position.setFromSphericalCoords(distance,Math.PI/2-tilt,angle).add(target);
    camera.lookAt(target);
    for(const b of document.querySelectorAll('[data-k]')) b.setAttribute('aria-pressed',+b.dataset.k===k);
    for(const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed',b.dataset.view===view);
    $('#low').setAttribute('aria-pressed',far);
    $('#light').setAttribute('aria-pressed',warm);
    document.body.classList.toggle('before',before);
    // A blank studio, explicitly labelled. The coast shading is part of the new island.
    root.visible=!before;
    if(before&&!empty) {empty=blankSea(k);scene.add(empty);}
    if(empty) empty.visible=before;
    web.render(scene,camera);
    $('#oops').hidden=true;
    document.body.dataset.ready=[k,view,far?'far':'near',warm?'warm':'day',before?'empty':'model'].join('/');
  });
}
function resize() {
  web.setSize(stage.clientWidth,stage.clientHeight);
  draw();
}
for(const b of document.querySelectorAll('[data-k]')) b.onclick=()=>{
  k=+b.dataset.k;
  before=false;
  setModel(); updateView();
};
for(const b of document.querySelectorAll('[data-view]')) b.onclick=()=>{
  view=b.dataset.view; updateView();
};
$('#light').onclick=()=>{warm=!warm; updateLight();};
$('#low').onclick=()=>{far=!far; setModel();};
window.addEventListener('keydown',e=>{
  if(e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  switch(e.key.toLowerCase()) {
    case 'r': view='all'; updateView(); break;
    case 'h': document.body.classList.toggle('clean'); break;
    case 'b': before=!before; web.shadowMap.needsUpdate=true; draw(); break;
  }
});
const fingers=new Map();
function span() {
  const [[a,b],[x,y]]=fingers.values();
  return Math.hypot(a-x,b-y);
}
stage.onpointerdown=e=>{
  stage.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId,[e.clientX,e.clientY]);
};
stage.onlostpointercapture=e=>fingers.delete(e.pointerId);
stage.onpointermove=e=>{
  const point=fingers.get(e.pointerId);
  if(!point) return;
  const old=fingers.size===2 ? span() : 0;
  fingers.set(e.pointerId,[e.clientX,e.clientY]);
  if(old) radius=T.MathUtils.clamp(radius*old/Math.max(1,span()),17,390);
  else if(fingers.size===1) {
    yaw-=(e.clientX-point[0])*.007;
    pitch=T.MathUtils.clamp(pitch+(e.clientY-point[1])*.006,.12,1.558);
  }
  draw();
};
stage.addEventListener('wheel',e=>{
  e.preventDefault();
  radius=T.MathUtils.clamp(radius*Math.exp(e.deltaY*.001),17,390);
  draw();
},{passive:false});
window.addEventListener('resize',resize);
if(options.has('clean')) document.body.classList.add('clean');
setModel(); updateView(); updateLight(); resize();
if(options.has('check')) {
  const {verify}=await import('./check.mjs');
  const result=verify();
  console.table(result.map(v=>({id:v.id,near:v.near.triangles,far:v.far.triangles})));
  document.body.dataset.check=JSON.stringify(result);
}
