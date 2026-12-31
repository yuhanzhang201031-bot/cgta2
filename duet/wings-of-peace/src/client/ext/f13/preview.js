import * as T from 'three';
import {createF13Model, disposeF13Model, f13Catalog} from './exterior.js';

const $=q=>document.querySelector(q);
const canvas=$('canvas'), viewer=$('#viewer'), report=$('#record');
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
const scene = new T.Scene();
const camera = new T.OrthographicCamera(-8,8,5,-5,.1,90);
const sun=new T.DirectionalLight(0xfff1da,2.35);
sun.position.set(7,12,6);
sun.castShadow=true;
sun.shadow.mapSize.set(1536,1536);
Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:1,far:36});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias=.014;
sun.shadow.bias=-.00017;
sun.shadow.radius=2;
const rim=new T.DirectionalLight(0xd9f4ff,1.42);
rim.position.set(-5,4,-7);
const fill=new T.DirectionalLight(0xe0f4ff,.48);
fill.position.set(6,1,-4);
scene.add(sun,rim,fill,new T.HemisphereLight(0xe1f2ff,0xacc5dd,1.39));

// A broad, translucent studio shadow painted by the viewer only.
const soft=new T.PlaneGeometry(10,6);
const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:'varying vec2 tex; void main(){tex=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'varying vec2 tex; void main(){ vec2 d=(tex-.5)*2.; float a=max(0.,1.-dot(d,d)); gl_FragColor=vec4(.11,.22,.3,.18*a*a*a);}'
});
const shadow=new T.Mesh(soft,mat);
shadow.rotation.x=-Math.PI/2;
shadow.position.set(.25,-1.36,-.3);
scene.add(shadow);

const text={
  kj500:['Heron T-4 已有高翼四桨外观。其机背、尾段和机鼻轮廓与本款不同。','云鹭采用独立的短鼻和上翘尾段，配以六叶静态桨饰、双侧尾片与松石色饰带。'],
  a50:['Horizon H-3 已有低翼四喷、常规尾翼与背部圆盘，覆盖 E-3 主要轮廓。本组跳过 E-3。','北辰采用宽机腹、高置后掠翼与 T 形尾翼。四只翼下短舱和双层深色窗带突出侧影。']
};
const angles={hero:[47,24],front:[0,0],side:[90,0],plan:[0,90],rear:[-139,22],lower:[-52,-21],detail:[54,12]};
let id='kj500', level='near', view='hero', az=47, el=24, zoom=1, model;
let points=[];
const v=new T.Vector3(), target=new T.Vector3();
const radians=T.MathUtils.degToRad;
function paint(){
  const w=viewer.clientWidth,h=viewer.clientHeight;
  if(!model||!w||!h)return;
  const a=radians(az), b=radians(el);
  camera.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(27);
  camera.up.set(0,1,0);
  if (el===90) camera.up.set(0,0,-1);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
  for (const data of points) {
    for (let i=0;i<data.count;i++){
      v.fromBufferAttribute(data,i).applyMatrix4(camera.matrixWorldInverse);
      x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);y0=Math.min(y0,v.y);y1=Math.max(y1,v.y);
    }
  }
  const aspect=w/h, portrait=aspect<1;
  const sy=Math.max((x1-x0)/(aspect*.86),(y1-y0)/(portrait?.61:.757))/zoom;
  const cx=(x1+x0)*.5, cy=(y1+y0)*.5+sy*.013;
  let tx=cx,ty=cy;
  if(view==='detail'){
    target.set(.5,.15,2.64).applyMatrix4(camera.matrixWorldInverse);
    tx=target.x;ty=target.y;
  }
  Object.assign(camera,{left:tx-sy*aspect*.5,right:tx+sy*aspect*.5,top:ty+sy*.5,bottom:ty-sy*.5});
  camera.updateProjectionMatrix();
  shadow.visible=el>7 && el<65 && view!=='detail';
  renderer.render(scene,camera);
  viewer.classList.toggle('close',view==='detail'||zoom>1.15);
  canvas.dataset.state=[id,level,view].join('/');
  $('#stats').innerHTML=level.toUpperCase()+' &nbsp; / &nbsp; '+model.children.length+(model.children.length===1?' DRAW<br>':' DRAWS<br>')+
    model.children.reduce((n,m)=>n+m.geometry.index.count/3,0).toLocaleString('en-US')+' TRI';
}
function resize(){
  renderer.setSize(viewer.clientWidth,viewer.clientHeight,false);
  paint();
}
function update(){
  if(model) disposeF13Model(model);
  model=createF13Model(id,level);
  points=model.children.map(m=>m.geometry.attributes.position);
  scene.add(model);
  const item=f13Catalog.find(x=>x.id===id);
  $('h1').textContent=item.name;
  $('#edition').textContent='F13  /  '+item.code+'   '+item.edition;
  $('#before').textContent=text[id][0]; $('#after').textContent=text[id][1];
  $('#info').textContent='静态外观  ·  拖动旋转  /  滚轮缩放';
  select();resize();
}
function select(){
  for(const [k,v] of Object.entries({id,level,view})){
    document.querySelectorAll('[data-'+k+']').forEach(e=>e.setAttribute('aria-pressed',e.dataset[k]===v));
  }
}
function preset(name){
  view=name; [az,el]=angles[name];zoom=name==='detail'?1.87:1;
  select();paint();
}
document.querySelectorAll('button[data-id]').forEach(b=>b.onclick=()=>{id=b.dataset.id;update()});
document.querySelectorAll('button[data-level]').forEach(b=>b.onclick=()=>{level=b.dataset.level;update()});
document.querySelectorAll('button[data-view]').forEach(b=>b.onclick=()=>preset(b.dataset.view));
$('#compare').onclick=()=>{
  report.hidden=!report.hidden;
  $('#compare').setAttribute('aria-pressed',!report.hidden);
  $('#compare').textContent=report.hidden?'原版对照':'关闭对照';
  resize();
};
let drag;
canvas.onpointerdown=e=>{
  drag=[e.clientX,e.clientY,az,el];canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{
  if(!drag)return;
  az=drag[2]-(e.clientX-drag[0])*.42;
  el=T.MathUtils.clamp(drag[3]+(e.clientY-drag[1])*.37,-89,89);
  if(view==='detail')zoom=1;
  view='orbit';select();paint();
};
canvas.onlostpointercapture=()=>{drag=null};
canvas.onwheel=e=>{
  e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.5,3.3);paint();
};
canvas.ondblclick=()=>preset('hero');
new ResizeObserver(resize).observe(viewer);
update();
$('#error').hidden=true;

