import * as T from 'three';
import {exhibits,makeExhibit,disposeExhibit} from './index.mjs';

const $=s=>document.querySelector(s);
const canvas=$('canvas'), main=$('main');
const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.01,110);
let renderer;
try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})}
catch(e){$('#notice').className='show';throw e}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.14;
scene.add(new T.HemisphereLight(0xe5f2ff,0x929da5,1.21));
function softbox(x,y,z,tint,power){
  const l=new T.DirectionalLight(tint,power);l.position.set(x,y,z);scene.add(l);
}
softbox(3,7,6,0xfff0df,1.97);softbox(-3,4,-5,0xc8eaff,1.86);softbox(4,-1,-4,0xbbd4ff,.75);
const room=document.createElement('canvas');room.width=512;room.height=256;
const c=room.getContext('2d');
c.fillStyle='#182d40';c.fillRect(0,0,512,256);
c.fillStyle='#899aaf';c.fillRect(0,0,512,104);
c.fillStyle='#fdf2db';c.fillRect(20,52,176,31);
c.fillStyle='#c0e6ff';c.fillRect(311,42,74,86);
c.fillStyle='#7eaaba';c.fillRect(69,180,290,8);
const environment=new T.CanvasTexture(room);
environment.colorSpace=T.SRGBColorSpace;environment.mapping=T.EquirectangularReflectionMapping;
scene.environment=environment;scene.environmentIntensity=.63;
const clay=new T.MeshStandardMaterial({color:'#b3c3ca',roughness:.79,side:T.DoubleSide});
const views=[['前侧',51,28],['俯视',180,89.999],['侧面',90,4],['后侧',-133,21],['仰视',54,-32]];
let index=0,level=0,yaw,pitch,zoom,angle,root,plain=false;
let framing;
function fit(){
  // Frame the actual projection, with reserved margins for the gallery labels.
  const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
  const c=Math.cos(a),s=Math.sin(a),up=Math.cos(b),depth=Math.sin(b);
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const {geometry} of root.children){
    const pos=geometry.getAttribute('position').array;
    for(let i=0;i<pos.length;i+=3){
      const x=c*pos[i]-s*pos[i+2],y=up*(pos[i+1]-.21)-depth*(s*pos[i]+c*pos[i+2]);
      minX=Math.min(x,minX);maxX=Math.max(x,maxX);minY=Math.min(y,minY);maxY=Math.max(y,maxY);
    }
  }
  framing={x:(minX+maxX)*.5,y:(minY+maxY)*.5,w:maxX-minX,h:maxY-minY};
}
function makeTabs(parent,names,handler){
  names.forEach((n,i)=>{
    const b=document.createElement('button');b.textContent=n;b.onclick=()=>handler(i);$(parent).append(b);
  });
}
const mark=(selector,i)=>[...$(selector).children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
function display(){
  const w=main.clientWidth,h=main.clientHeight,aspect=w/h;
  if(!framing)fit();
  const {x,y,w:sw,h:sh}=framing;
  const r=.5*Math.max(sh/(aspect<1?.63:.80),sw/(aspect<1?.89:.78)/aspect)/zoom;
  const dx=x-(aspect>1.45?.027:0)*r*aspect,dy=y+(aspect<1?.07:0)*r;
  camera.top=dy+r;camera.bottom=dy-r;camera.left=dx-r*aspect;camera.right=dx+r*aspect;
  camera.updateProjectionMatrix();
  const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
  const cy=.21;
  camera.position.set(24*Math.sin(a)*Math.cos(b),cy+24*Math.sin(b),24*Math.cos(a)*Math.cos(b));
  camera.lookAt(0,cy,0);
  scene.overrideMaterial=plain?clay:null;
  renderer.render(scene,camera);
  $('#stat').textContent=renderer.info.render.triangles.toLocaleString('en-US');
  $('#lod').textContent='LOD '+level;
  mark('#views',angle);mark('#planes',index);mark('#levels',level);
  $('#material').setAttribute('aria-pressed',plain);
  document.body.dataset.state=[exhibits[index].id,level,angle,Number(plain)].join('/');
}
function load(){
  if(root)disposeExhibit(root);
  const card=exhibits[index];
  root=makeExhibit(card.id,level);scene.add(root);
  framing=null;
  $('#idx').textContent='0'+(index+1);$('#label').textContent=card.label;
  $('#caption').textContent=card.title+'　/　'+card.note;
  document.body.style.setProperty('--accent',['#ffac86','#77e6d6','#ffc08f'][index]);
  display();
}
function aim(i){angle=i;[,yaw,pitch]=views[i];zoom=1;framing=null;display()}
function reset(){aim(0)}
makeTabs('#planes',exhibits.map(e=>e.title),i=>{index=i;load()});
makeTabs('#levels',['近景','中景','远景'],i=>{level=i;load()});
makeTabs('#views',views.map(v=>v[0]),aim);
$('#material').onclick=()=>{plain=!plain;display()};
$('#reset').onclick=reset;
canvas.ondblclick=reset;
let drag;
canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,yaw,pitch];canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{
  if(!drag)return;
  yaw=drag[2]-(e.clientX-drag[0])*.46;
  pitch=T.MathUtils.clamp(drag[3]+(e.clientY-drag[1])*.46,-89.99,89.99);
  angle=-1;framing=null;display();
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>drag=null;
canvas.onwheel=e=>{
  e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.0012),.6,3.3);display();
};
angle=0;[,yaw,pitch]=views[angle];zoom=1;
renderer.setSize(main.clientWidth,main.clientHeight,false);load();
new ResizeObserver(()=>{renderer.setSize(main.clientWidth,main.clientHeight,false);display()}).observe(main);
