import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {F5,buildF5Exhibit} from './index.js';
const $=s=>document.querySelector(s),canvas=$('#view'),stage=$('#stage');
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.918;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(27,1,.05,145);
const env=new RoomEnvironment(),gen=new T.PMREMGenerator(renderer);
const envTarget=gen.fromScene(env,.045);
scene.environment=envTarget.texture;scene.environmentIntensity=.57;gen.dispose();env.dispose();
const sun=new T.DirectionalLight(0xffefd8,1.81);
sun.position.set(-4,10,-4);
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.2,far:28});
sun.shadow.normalBias=.014;sun.shadow.bias=-.00025;sun.shadow.radius=4;
const rim=new T.DirectionalLight(0xcbe6ff,.845);rim.position.set(7,4,5);
const floor=new T.Mesh(new T.PlaneGeometry(60,60),new T.ShadowMaterial({opacity:.089}));
floor.rotation.x=-Math.PI/2;floor.position.y=-1.135;floor.receiveShadow=true;
scene.add(floor,sun,rim,new T.HemisphereLight(0xe8f7ff,0xe0d6bf,.49));

let art,az,el,distance,zoom,active='';
const state={model:'f15j',mode:'painted',lod:'near',angle:'front'};
const poses={front:[-.92,.567,-.739],top:[-.002,1,0],port:[-1,.107,0],rear:[.83,.454,.819],under:[-.48,-1,.393]};
const base={f15j:'f15a / f15c / f15e / f15ex',f2a:'mitsuf1 / f16a / f16b / f16c / f16d',f4ej:'f4e / F-4C 独立展品'};
function orbit(){
  camera.position.set(-Math.cos(az)*Math.cos(el),Math.sin(el),Math.sin(az)*Math.cos(el)).multiplyScalar(distance*zoom);
  camera.lookAt(0,0,0);camera.updateMatrixWorld();
}
function draw(){
  const target=F5.find(x=>x.id===state.model);
  const absent=state.mode==='absent', k=state.mode+state.model;
  if(k!==active){
    if(art)art.dispose();art=null;
    if(!absent){art=buildF5Exhibit(state.model,{plain:state.mode==='plain'});scene.add(art.root)}
    active=k;
  }
  floor.visible=el>.225&&!absent;orbit();
  if(art){
    art.root.autoUpdate=state.lod==='auto';
    if(art.root.autoUpdate)art.root.update(camera);
    else {art.near.visible=state.lod==='near';art.far.visible=!art.near.visible}
  }
  renderer.render(scene,camera);
  $('#empty').hidden=!absent;
  $('#matches').textContent='近似项　'+base[state.model];
  $('#count').textContent='0'+(F5.indexOf(target)+1)+'   /   03     ·     '+({absent:'v0',plain:'CLAY',painted:'F5'})[state.mode];
  $('h1').textContent=target.name;$('em').textContent=target.subtitle;
  $('#credit').textContent=absent?'仅显示查重结果，无该型号旧图':target.source+'　·　非功能展示外壳';
  $('#stats').textContent=absent?'v0  /  ID 与外观核查':(art.near.visible?'NEAR':'FAR')+'   /   '+(art.near.visible?art.near:art.far).userData.triangles.toLocaleString('en')+' TRI';
  for(const b of document.querySelectorAll('button'))b.setAttribute('aria-pressed',String(state[b.parentNode.id]===b.dataset.v));
  document.body.dataset.ready=active;
}
function fit(){
  const w=stage.clientWidth,h=stage.clientHeight;
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  const dir=new T.Vector3(...(poses[state.angle]||poses.front)).normalize();
  az=Math.atan2(dir.z,-dir.x);el=Math.asin(dir.y);
  zoom=1;distance=19;orbit();
  if(art){
    let d=0;const v=new T.Vector3(), slope=Math.tan(T.MathUtils.degToRad(camera.fov/2));
    const xlim=(w<650?.905:.855)*camera.aspect*slope,ylim=(w<650?.6:.826)*slope;
    for(const m of art.near.children){
      const p=m.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(camera.matrixWorldInverse);
        d=Math.max(d,v.z+distance+Math.max(Math.abs(v.x)/xlim,Math.abs(v.y)/ylim))
      }
    }
    distance=d;
  }
  draw()
}
for(const b of document.querySelectorAll('button'))b.onclick=()=>{
  const key=b.parentNode.id;state[key]=b.dataset.v;
  draw();if(key==='model'||key==='angle'||key==='mode')fit()
};
let drag=null;
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]};
canvas.onpointermove=e=>{
  if(!drag)return;
  az-=(e.clientX-drag[0])*.009;el=T.MathUtils.clamp(el+(e.clientY-drag[1])*.009,-1.564,1.564);
  drag=[e.clientX,e.clientY];draw()
};
canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>{drag=null};
canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.0012),.52,Math.min(4,94/distance));draw()};
canvas.ondblclick=fit;
new ResizeObserver(fit).observe(stage);
window.f5Proof=()=>{
  if(!art)return {absent:true};
  const g=art.near.visible?art.near:art.far, v=new T.Vector3(),box=new T.Box3();
  let triangles=0,invalid=0;
  for(const mesh of g.children){
    const p=mesh.geometry.attributes.position;
    triangles+=p.count/3;
    for(const a of Object.values(mesh.geometry.attributes))for(const val of a.array)if(!Number.isFinite(val))invalid++;
    for(let j=0;j<p.count;j++)box.expandByPoint(v.fromBufferAttribute(p,j).project(camera))
  }
  return {...state,visible:g===art.near?'near':'far',triangles,invalid,draws:g.children.length,ndc:[...box.min.toArray(),...box.max.toArray()],gl:renderer.getContext().getError(),textures:renderer.info.memory.textures}
};
draw();fit();

