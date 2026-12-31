import * as T from 'three';
import {createVegetation} from './index.mjs';
import {makeLand,plantLandscape,ground} from './land.mjs';

const canvas=document.querySelector('canvas'),$=id=>document.getElementById(id);
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.55));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
renderer.outputColorSpace=T.SRGBColorSpace;

const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,1,.075,250);
scene.fog=new T.FogExp2(0xc6d6d2,.0109);
scene.add(new T.HemisphereLight(0xfff9eb,0x9bad96,1.32));
const key=new T.DirectionalLight(0xffedc3,2.7);
key.position.set(-26,30,13);key.castShadow=true;
key.shadow.mapSize.set(2048,2048);
Object.assign(key.shadow.camera,{left:-33,right:33,bottom:-33,top:33,near:.5,far:93});
key.shadow.normalBias=.014;key.shadow.bias=-.00018;
key.shadow.camera.updateProjectionMatrix();
scene.add(key,key.target);
const sky=new T.Mesh(new T.SphereGeometry(180,48,32),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:[
    'varying vec3 dir;',
    'float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}',
    'void main(){vec3 d=normalize(dir);float t=max(0.,d.y);',
    'vec3 col=mix(vec3(.69,.79,.76),vec3(.108,.339,.604),smoothstep(0.,.68,t));',
    'vec2 p=d.xz/max(.09,d.y+.08)*vec2(1.4,3.8);',
    'float clouds=n(p)*.51+n(p*2.3)*.27+n(p*5.1)*.14+n(p*13.)*.08;',
    'col=mix(col,vec3(1.,.985,.92),smoothstep(.52,.8,clouds)*smoothstep(.0,.24,t)*.72);',
    'gl_FragColor=vec4(col,1.);',
    '#include <colorspace_fragment>',
    '}'
  ].join('\n')
}));
sky.frustumCulled=false;scene.add(sky);

const land=makeLand(),field=new T.Group(),samples=new T.Group(),input=new T.Group();
scene.add(land.mesh,field,samples,input);
const kit=createVegetation(),nursery=createVegetation();
const counts=plantLandscape(field,kit);
for(const [id,x] of [['araucaria',-5],['cecropia',5]]){
  const points=[{x,z:0,y:ground(x,0)-.04,yaw:.58}];
  samples.add(nursery.plant(id,points).mesh);
  input.add(nursery.plant(id,points,{source:true}).mesh);
}
const views=[
  ['林缘',[2.64,4.46,9.8],[-2.75,3.81,-7],58,'林缘混生带 · 巴拉那松与号角树'],
  ['花田',[-2.04,2.25,5.35],[-5.56,1.54,2.43],48,'向日葵 · 卷瓣、籽盘与心形叶'],
  ['草穗',[1.42,.89,1.94],[2.1,.61,.52],47,'狼尾草 · 弧形叶片和绒穗'],
  ['田垄',[3.1,2.02,4.6],[6.17,1.4,.4],50,'高粱 · 旗叶、分枝与红穗'],
  ['林冠',[-12,25.6,-5],[-17,14.1,-27],54,'上层林冠 · 伞形枝序与掌叶'],
  ['俯瞰',[12.3,30.8,25],[-2,1,-3.1],51,'种植分区 · 左侧花田、右侧高粱与林地'],
  ['树样',[2,8,27],[-2,9.17,0],48,'两种树冠 · 同角度原模对照']
];
const state={view:0,band:'auto',before:false};
let target=new T.Vector3(),orbit=new T.Spherical(),busy=0;
function frame(){
  camera.position.setFromSpherical(orbit).add(target);
  const {x,z}=camera.position;
  camera.position.y=Math.max(camera.position.y,ground(x,z)+.27+Math.max(0,Math.hypot(x,z)-43)*.28);
  camera.lookAt(target);
  camera.updateMatrixWorld(true);
  sky.position.copy(camera.position);
  const test=state.view===6;
  field.visible=!test&&!state.before;
  input.visible=test&&state.before;samples.visible=test&&!state.before;
  if(test)nursery.update(camera,state.band);
  else if(field.visible)kit.update(camera,state.band);
  const focus=state.view>=1&&state.view<=3;
  const span=focus?12:state.view===5?43:34;
  const center=focus?target:new T.Vector3(0,2,-7);
  key.target.position.copy(center);key.position.copy(center).add(new T.Vector3(-31,45,23));
  Object.assign(key.shadow.camera,{left:-span,right:span,bottom:-span,top:span,far:130});
  key.shadow.camera.updateProjectionMatrix();
  renderer.render(scene,camera);
}
function request(){
  if(!busy)busy=requestAnimationFrame(()=>{busy=0;frame()});
}
function resize(){
  renderer.setSize(innerWidth,innerHeight,false);
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();if(state.view===6)reset();request();
}
function reset(){
  const [,p,q,fov]=views[state.view];
  camera.fov=fov;camera.updateProjectionMatrix();target.fromArray(q);
  orbit.setFromVector3(new T.Vector3().fromArray(p).sub(target));
  if(state.view===6&&camera.aspect<1.15){
    orbit.radius*=Math.min(1.63,Math.max(1,.80/camera.aspect));
    orbit.phi-=.14;
    camera.fov=Math.min(74,Math.max(fov,2*Math.atan(Math.tan(fov*Math.PI/360)*.595/camera.aspect)*180/Math.PI));
    camera.updateProjectionMatrix();
  }
}
const controls=[];
function controlsFor(id,key,labels,values){
  labels.forEach((label,i)=>{
    const b=document.createElement('button'),value=values?.[i]??i;
    b.textContent=label;b.type='button';
    b.onclick=()=>{state[key]=value;if(key==='view')reset();redraw()};
    $(id).appendChild(b);controls.push({key,b,value});
  });
}
controlsFor('views','view',views.map(v=>v[0]));
controlsFor('compare','before',['改前','改后'],[true,false]);
controlsFor('lod','band',['自动','近','中','远'],['auto',0,1,2]);
function redraw(){
  for(const {key,b,value} of controls){
    b.setAttribute('aria-pressed',String(state[key]===value));
    b.disabled=key==='band'&&state.before;
  }
  $('caption').textContent=(state.before?(state.view===6?'CC0 原模 · 未加枝叶细节':'仅试验地 · F36 植被关闭'):views[state.view][4])+'　/　拖动环视 · 双击复位';
  request();
}
let drag=null;
canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
canvas.onpointermove=e=>{
  if(!drag)return;
  orbit.theta-=(e.clientX-drag[0])*.006;
  orbit.phi=T.MathUtils.clamp(orbit.phi-(e.clientY-drag[1])*.005,.1,1.69);
  drag=[e.clientX,e.clientY];request();
};
canvas.onwheel=e=>{e.preventDefault();orbit.radius=T.MathUtils.clamp(orbit.radius*Math.exp(e.deltaY*.00085),.6,76);request()};
canvas.ondblclick=()=>{reset();redraw()};
addEventListener('keydown',e=>{if(e.key.toLowerCase()==='h')document.body.classList.toggle('clean')});
addEventListener('resize',resize);
resize();reset();redraw();
window.f36={
  counts,
  lifecycle(){
    const factory=createVegetation();
    const c=new T.PerspectiveCamera();
    const b=factory.plant('sunflower',[{x:0,y:0,z:0}]);
    const levels=[2,9.3,11,8.9,8.2,35,28,26].map(z=>{
      c.position.set(0,.8,z);
      factory.update(c);
      return b.band;
    });
    let release=0;
    factory.atlas.addEventListener('dispose',()=>release++);
    b.mesh.addEventListener('dispose',()=>release++);
    factory.dispose();factory.dispose();
    return {levels,release};
  },
  inspect(){
    if(busy){cancelAnimationFrame(busy);busy=0;frame()}
    const levels={},submitted={};
    for(const group of [field,samples,input])if(group.visible)for(const obj of group.children){
      const [,species,band]=obj.geometry.name.split('/');
      levels[band]=(levels[band]||0)+obj.count;
      submitted[species]=(submitted[species]||0)+obj.count*obj.geometry.index.count/3;
    }
    return {...state,levels,submitted,triangles:renderer.info.render.triangles,
      calls:renderer.info.render.calls,revision:T.REVISION,error:renderer.getContext().getError()};
  }
};
