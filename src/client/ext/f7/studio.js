import * as T from 'three';
import { RoomEnvironment } from './RoomEnvironment.js';
import { createF7, disposeF7, f7Exhibits } from './index.js';

const $=s=>document.querySelector(s), canvas=$('canvas');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=.91;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;

const scene=new T.Scene(), camera=new T.OrthographicCamera(-7,7,5,-5,.1,80);
const room=new RoomEnvironment(), pmrem=new T.PMREMGenerator(renderer);
const environment=pmrem.fromScene(room,.035);
room.dispose();pmrem.dispose();
scene.environment=environment.texture;scene.environmentIntensity=.47;
const hemi=new T.HemisphereLight(0xc5e4ff,0xe8d4c2,.79);
scene.add(hemi);
function lamp(color,gain,x,y,z){
  const light=new T.DirectionalLight(color,gain);light.position.set(x,y,z);scene.add(light);return light
}
const sun=lamp(0xffefd4,2.02,5,11,4);
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.1,far:36});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.016;sun.shadow.bias=-.00022;
sun.shadow.radius=3.5;
lamp(0xc8e0ff,1.18,-5,6,-4);
lamp(0xe8f5ff,.58,3,2,-8);
const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.ShadowMaterial({opacity:.13}));
floor.rotation.x=-Math.PI/2;floor.position.y=-1.14;floor.receiveShadow=true;scene.add(floor);

const tabs={
  model:f7Exhibits.map(e=>[e.key,e.label]),
  stage:[['v0','原版'],['clay','素模'],['art','完成']],
  camera:[['cover','斜前'],['side','侧面'],['top','俯视'],['rear','斜后'],['bottom','底面']],
  lod:[['near','近景'],['mid','中景'],['far','远景']]
};
const cameras={cover:[.77,.64,.66],side:[1,.047,0],top:[0,1,0],rear:[.88,.54,-.82],bottom:[.25,-1,.12]};
const query=new URLSearchParams(location.search);
const state={model:'mirage5',stage:'art',camera:'cover',lod:'near'};
let craft, direction=new T.Vector3(), zoom=1, drag=null, triangles=0;
const clay=new T.MeshStandardMaterial({color:0xa3adb1,roughness:.68,metalness:.13});

function activate(key,value){
  const changed=state[key]!==value;
  state[key]=value;
  if(changed&&(key==='model'||key==='lod'||!craft||value==='v0'))build();
  if(key==='camera'||key==='model')setView();
  refresh()
}
for(const [key,options] of Object.entries(tabs)){
  if(options.some(([value])=>value===query.get(key)))state[key]=query.get(key);
  for(const [val,label] of options){
    const button=document.createElement('button');button.textContent=label;
    button.dataset.value=val;button.onclick=()=>activate(key,val);
    $('#'+key).append(button)
  }
}
function setView(){if(!cameras[state.camera])state.camera="cover";direction.set(...cameras[state.camera]).normalize();zoom=1}
function build(){
  if(craft){disposeF7(craft);craft=null}
  triangles=0;
  if(state.stage==='v0')return;
  craft=createF7(state.model,state.lod);
  craft.traverse(m=>{
    if(!m.isMesh)return;
    
    triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3
  });
  scene.add(craft)
}
function refresh(){
  const w=innerWidth,h=innerHeight;
  if(renderer.getPixelRatio()!==Math.min(devicePixelRatio,2))renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  if(renderer.getSize(new T.Vector2()).x!==w||renderer.getSize(new T.Vector2()).y!==h)renderer.setSize(w,h,false);
  const item=f7Exhibits.find(e=>e.key===state.model);
  const label=key=>tabs[key].find(([v])=>state[key]===v)?.[1]||'自由视角';
  $('h1').textContent=item.name;
  $('#caption').textContent=item.label+'  ·  '+(state.stage==='v0'?'收录核查':state.stage==='clay'?'轮廓检查':item.finish);
  $('#number').textContent='0'+(f7Exhibits.indexOf(item)+1);
  $('#state').textContent=state.stage==='v0'?'v0  /  查重记录':label('stage')+'  /  '+label('lod');
  $('#viewName').textContent=craft?label('camera'):'原始名录';
  $('#missing').hidden=!!craft;
  $('#count').textContent=craft?triangles.toLocaleString('en-US')+' TRI  ·  '+craft.children.length+' MESH':'974 FILES   /   44 DIRS';
  $('#hint').textContent=craft?'拖动旋转  ·  滚轮缩放':'三款新增候选  /  无原版可对照';
  for(const key in state)for(const b of $('#'+key).children)b.setAttribute('aria-pressed',String(b.dataset.value===state[key]));
  camera.position.copy(direction).multiplyScalar(23);
  camera.up.set(0,1,0);
  if(Math.abs(direction.y)>.90)camera.up.set(-Math.sign(direction.y),0,0);
  camera.lookAt(0,0,0);camera.updateMatrixWorld();
  const bounds=new T.Box3(),v=new T.Vector3();
  if(craft)for(const mesh of craft.children){
    const pos=mesh.geometry.attributes.position;
    for(let i=0;i<pos.count;i++)bounds.expandByPoint(v.fromBufferAttribute(pos,i).applyMatrix4(camera.matrixWorldInverse))
  }
  const sz=bounds.getSize(new T.Vector3()),c=bounds.getCenter(new T.Vector3());
  const margin=w<=740&&h>520?.925:.79;
  const across=Math.max(sz.x/margin,sz.y*w/h/(w<=740&&h>520?.42:.585),1)/zoom;
  const high=across*h/w;
  const cy=c.y+(w<=740&&h>520?.012:.025)*high;
  camera.left=c.x-across/2;camera.right=c.x+across/2;
  camera.bottom=cy-high/2;camera.top=cy+high/2;
  camera.updateProjectionMatrix();
  floor.visible=state.stage==='art'&&direction.y>.15&&state.camera!=='top';
  scene.overrideMaterial=state.stage==='clay'?clay:null;
  renderer.render(scene,camera);
  document.body.dataset.ready=[state.model,state.lod,state.stage,state.camera].join('/');
}
function orbit(dx,dy){
  const a=new T.Spherical().setFromVector3(direction);
  a.theta-=dx*.008;a.phi=T.MathUtils.clamp(a.phi-dy*.008,.001,Math.PI-.001);
  direction.setFromSpherical(a).normalize();state.camera='free';refresh()
}
canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{if(!drag)return;orbit(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY]};
canvas.onlostpointercapture=()=>drag=null;
canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.65,2.6);refresh()};
canvas.onkeydown=e=>{
  const steps={ArrowUp:[0,14],ArrowDown:[0,-14],ArrowLeft:[-14,0],ArrowRight:[14,0]};
  if(steps[e.key]){e.preventDefault();orbit(...steps[e.key])}
  if(e.key==='Home'){activate('camera','cover')}
};
window.onresize=refresh;
setView();build();refresh();
