// Local preview only. The bench supplies a virtual, allowlisted art fixture.
import * as T from 'three';
import {fixture} from './fixture.js';
import {gearStudy,skins} from './index.js';

const $=q=>document.querySelector(q);
const inputs=[$('#open'),$('#settle')];
const canvas=$('canvas'), section=$('section'),select=$('#air');
window.addEventListener('error',e=>{ $('#issue').hidden=false;$('#issue').textContent=e.message; });
for(const [id,s] of Object.entries(skins))select.add(new Option(s.label+'  /  '+id,id));

const gl=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
gl.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
gl.autoClear=false;
const camera=new T.OrthographicCamera(-1,1,1,-1,.02,80);
const scene=new T.Scene(), stage=new T.Group();
scene.add(stage,new T.HemisphereLight(0xfffcf2,0xc7d7e6,1.95));
function key(x,y,z,c,i){
  const light=new T.DirectionalLight(c,i);
  light.position.set(x,y,z);scene.add(light);
}
key(4,7,4,0xffecd5,2.35);
key(-4,3,-4,0xd3e9ff,2.36);
key(2,-2,-6,0xdaeeff,.72);

const palette=new Uint8Array(64*64*4);
for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const r2=((x-31.5)**2+(y-31.5)**2)/992.25;
  palette.set([255,255,255,Math.round(255*Math.max(0,1-r2)**3)],4*(y*64+x));
}
const tex=new T.DataTexture(palette,64,64);
tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
const mat=new T.MeshBasicMaterial({color:0x132230,map:tex,transparent:true,opacity:.56,depthWrite:false});
const plane=new T.PlaneGeometry().rotateX(-Math.PI/2);
const spots=new T.Group();
scene.add(spots);
const refFor=id=>{
  const {base:source,original,config}=fixture(id);
  const rig=gearStudy(id,source.gear);
  const farGear=source.far.getObjectByName('gear');
  const item={source,rig,original,config,farGear};
  return item;
};

let current,far=false,solo=false,view='main',yaw,elevation,zoom;

function load(){
  if(current){
    current.rig.dispose();
    for(const part of [current.source,current.original])part?.root.traverse(o=>{
      if(o.isMesh)o.geometry.dispose();
    });
  }
  stage.clear();
  current=refFor(select.value);
  stage.add(current.source.root,current.rig.root);
  if(current.original)stage.add(current.original.root);
  spots.clear();
  for(const {wx,x,r,ground,z,dz,rows} of current.rig.fit){
    for(const distance of rows)for(const offset of wx){
      const spot=new T.Mesh(plane,mat);
      spot.position.set(x+offset,ground-.002,z+dz+distance);
      spot.scale.set(2.24*r,1,2.48*r);
      spots.add(spot);
    }
  }
  changeView(view);
}

function changeView(next){
  view=next;
  for(const b of document.querySelectorAll('[data-view]'))
    b.setAttribute('aria-pressed',String(b.dataset.view===view));
  const oblique=view==='belly';
  const style=skins[select.value];
  yaw=oblique?.52:view==='wide'?.58:view==='front'?Math.PI/2:view==='nose'?(select.value==='su25'?Math.PI-.66:.66):style.yaw;
  elevation=oblique?-.73:view==='wide'?-.19:view==='front'?-.065:
    view==='main'&&select.value==='a10'?-.097:
    ['a10','yf23','su25','mig19','yak38'].includes(select.value)?.018:.079;
  zoom=1;
  render();
}
function paintVariant(after,w,h,left){
  const {rig,source,original,farGear}=current;
  const open=+inputs[0].value/100,settle=+inputs[1].value/100;
  const {offsetY}=rig.show({open,settle,far});
  source.root.visible=after||!original;
  if(original){
    original.root.visible=!after;
    original.near.visible=!far;
    original.far.visible=far;
  }
  source.near.visible=!far;
  source.far.visible=far;
  source.gear.visible=!after;
  if(farGear)farGear.visible=!after;
  rig.root.visible=after&&open>0;
  stage.position.y=after?offsetY:0;
  spots.visible=elevation>-.105&&(!after||open===1)&&(!far||after||!!farGear);
  const fits=rig.fit,all=['wide','belly','front'].includes(view);
  const f=fits.find(q=>q.key===view)??fits[1];
  const aspect=w/h;
  const span=Math.abs(fits[0].z-fits[1].z);
  const full=Math.max(3,Math.abs(Math.cos(yaw))*span+2.8+Math.abs(Math.sin(yaw))*2*Math.max(...fits.map(o=>o.x)));
  const width=(all?Math.max(full,aspect*3.1):
    Math.max((f.ceiling-f.ground+.43)*aspect,(f.tandem?5.63:3.67)*f.r+.295))/zoom;
  const focus=new T.Vector3(all?0:f.x+f.wx.reduce((a,v)=>a+v,0)/f.wx.length,
    all?f.ground+.87:(f.ceiling+f.ground)*.5+.04,
    all?(fits[0].z+fits[1].z)*.5:f.z+f.dz*.4);
  const c=Math.cos(elevation);
  const normal=new T.Vector3(Math.cos(yaw)*.071,1,Math.sin(yaw)*.071).normalize();
  for(const o of spots.children)o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),normal);
  camera.position.set(c*Math.cos(yaw),Math.sin(elevation),c*Math.sin(yaw))
    .multiplyScalar(28).add(focus);
  camera.lookAt(focus);
  camera.left=-width*.5;camera.right=width*.5;
  camera.top=width*.5/aspect;camera.bottom=-camera.top;
  camera.updateProjectionMatrix();
  gl.setViewport(left,0,w,h);
  gl.setScissor(left,0,w,h);
  gl.render(scene,camera);
}

function render(){
  if(!current)return;
  const {clientWidth:w,clientHeight:h}=section;
  if(!w||!h)return;
  if(w!==displayW||h!==displayH){gl.setSize(w,h,false);displayW=w;displayH=h;}
  gl.setScissorTest(false);
  gl.clear();
  gl.setScissorTest(true);
  const left=solo?0:Math.floor(w*.5);
  if(!solo)paintVariant(false,left,h,0);
  paintVariant(true,w-left,h,left);
  gl.setScissorTest(false);
  const t=+inputs[0].value,l=+inputs[1].value;
  const id=select.value,style=skins[id];
  $('#a').value=t+'%';
  $('#b').value=l+'%';
  $('#status').textContent=style.label+' · '+(t===100?(l?'沉降 '+l+'%':'展开'):t?'展开 '+t+'%':'收起');
  $('#description').textContent=(far?'远景':'近景')+'  /  '+id+'  ·  '+current.rig.fit.reduce((n,q)=>n+q.wx.length*q.rows.length,0)+' 个轮胎'+
   (far&&!current.farGear?'  ·  v0 远景无轮组':'');
}
let displayW=0,displayH=0;
function slider(){
  inputs[1].disabled=+inputs[0].value!==100;
  if(inputs[1].disabled)inputs[1].value=0;
  render();
}
inputs.forEach(input=>input.addEventListener('input',slider));
function toggles(){
  $('#lod').setAttribute('aria-pressed',String(far));
  $('#solo').setAttribute('aria-pressed',String(solo));
  section.classList.toggle('solo',solo);
  render();
}
$('#solo').onclick=()=>{solo=!solo;toggles()};
$('#lod').onclick=()=>{far=!far;toggles()};
$('#reset').onclick=()=>{
  inputs[0].value=100;inputs[1].value=0;inputs[1].disabled=false;
  solo=far=false;toggles();changeView('main');
};
select.onchange=load;
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>changeView(b.dataset.view);
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return;
  yaw-=.009*e.movementX;
  elevation=T.MathUtils.clamp(elevation+.007*e.movementY,-1.5,1.4);
  render();
};
canvas.onwheel=e=>{
  e.preventDefault();
  zoom=T.MathUtils.clamp(zoom*Math.exp(-.001*e.deltaY),.42,4.5);
  render();
};
canvas.onkeydown=e=>{
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','+','-'].includes(e.key))return;
  e.preventDefault();
  if(e.key==='ArrowUp'||e.key==='ArrowDown')
    elevation=T.MathUtils.clamp(elevation+(e.key==='ArrowUp'?.12:-.12),-1.5,1.4);
  else if(e.key==='+'||e.key==='-')zoom=T.MathUtils.clamp(zoom*(e.key==='+'?1.2:1/1.2),.42,4.5);
  else yaw+=e.key==='ArrowLeft'?-.15:.15;
  render();
};
new ResizeObserver(render).observe(section);
const q=new URLSearchParams(location.search);
if(q.has('qa')&&Object.hasOwn(skins,q.get('air')))select.value=q.get('air');
load();
if(q.has('qa')){
  const {audit}=await import('./verify.js');
  window.e4audit=()=>audit(current,gl,render,view,camera);
}
document.body.dataset.ready='yes';
