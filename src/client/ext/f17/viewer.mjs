import * as T from './three.module.js';
import {catalogue, createModel, dispose} from './index.mjs';

const $=s=>document.querySelector(s),stage=$('#stage'),canvas=$('canvas');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
renderer.setClearColor(0x000000,0);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new T.Scene(), camera=new T.OrthographicCamera(-8,8,6,-6,.1,80);
scene.add(new T.HemisphereLight(0xf5faff,0xd3e0eb,1.58));
function light(color,strength,x,y,z){
  const l=new T.DirectionalLight(color,strength);l.position.set(x,y,z);scene.add(l);return l;
}
const key=light(0xfff4dc,2.03,5,11,7);
light(0xc6e4ff,.98,-6,4,-7);
light(0xffecce,.46,-4,1,7);
key.castShadow=true;key.shadow.mapSize.set(1536,1536);
Object.assign(key.shadow.camera,{left:-6,right:6,bottom:-6,top:6,near:.1,far:30});
key.shadow.bias=-.00022;key.shadow.normalBias=.009;key.shadow.radius=3;
const floor=new T.Mesh(new T.PlaneGeometry(30,30),new T.ShadowMaterial({opacity:.14,color:0x274053}));
floor.receiveShadow=true;floor.rotation.x=-Math.PI/2;scene.add(floor);

const presets={hero:[.81,.452],top:[0,Math.PI/2],side:[Math.PI/2,.0],front:[0,0],back:[-2.38,.351]};
let idx=0,level='near',view='hero',yaw=0,pitch=0,zoom=1,subject,fitPoints;
const two=n=>String(n).padStart(2,'0');
const nav=$('nav');
for(const [i,entry] of catalogue.entries()){
  const b=document.createElement('button');
  b.dataset.model=entry.id;
  b.innerHTML='<b>'+two(i+1)+'</b><em style="background:'+entry.color+'"></em><div><strong>'+entry.zh+'</strong><span>'+entry.en+'</span></div>';
  b.onclick=()=>select(i,level);
  nav.appendChild(b);
}
function draw(){
  if(!subject)return;
  const w=stage.clientWidth,h=stage.clientHeight;
  if(!w||!h)return;
  renderer.setSize(w,h,false);
  const cp=Math.cos(pitch);
  camera.position.set(22*cp*Math.sin(yaw),22*Math.sin(pitch),22*cp*Math.cos(yaw));
  camera.up.set(-Math.sin(yaw)*Math.sin(pitch),cp,-Math.cos(yaw)*Math.sin(pitch));
  camera.lookAt(0,0,0);camera.updateMatrixWorld();
  // Use the near silhouette for both detail levels, so toggling never reframes.
  const e=camera.matrixWorldInverse.elements;
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
  for(const p of fitPoints)for(let j=0;j<p.length;j+=3){
    const x=e[0]*p[j]+e[4]*p[j+1]+e[8]*p[j+2];
    const y=e[1]*p[j]+e[5]*p[j+1]+e[9]*p[j+2];
    l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y);
  }
  const top=Math.min(h*.189,$('#caption').offsetHeight+stage.clientHeight*.055);
  const bottom=$('#toolbar').offsetHeight+h*.054;
  const scale=Math.min(w*.855/(r-l),(h-top-bottom)*.931/(t-b))*zoom;
  const cx=(l+r)/2,cy=(t+b)/2+(top-bottom)*.5/scale;
  camera.left=cx-w*.5/scale;camera.right=cx+w*.5/scale;
  camera.top=cy+h*.5/scale;camera.bottom=cy-h*.5/scale;
  camera.updateProjectionMatrix();
  floor.visible=pitch>.07&&pitch<1.48;floor.material.opacity=.135;
  renderer.render(scene,camera);
  stage.dataset.ready=catalogue[idx].id+'-'+level+'-'+view;
}
function select(i,lod){
  if(subject)dispose(subject);
  const item=catalogue[i];idx=i;level=lod;
  const near=createModel(T,item.id,'near');
  fitPoints=near.children.map(x=>x.geometry.attributes.position.array);
  floor.position.y=new T.Box3().setFromObject(near).min.y-.065;
  if(lod==='far'){dispose(near);subject=createModel(T,item.id,'far')}else subject=near;
  scene.add(subject);zoom=1;
  for(const name of ['zh','en','note','kind'])$('#'+name).textContent=item[name];
  $('#credit').textContent=item.source;$('#num').textContent=two(i+1);
  $('#faces').textContent=subject.children.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0).toLocaleString('zh-CN')+' 三角面';
  $('#caption').style.setProperty('--paint',item.color);
  for(const [n,b] of [...nav.children].entries())b.setAttribute('aria-pressed',i===n);
  for(const id of ['near','far'])$('#'+id).setAttribute('aria-pressed',level===id);
  draw();
}
function setView(name){
  view=name;[yaw,pitch]=presets[name];zoom=1;
  for(const el of $('#views').children)el.setAttribute('aria-pressed',view===el.dataset.view);
  draw();
}
for(const b of $('#views').children)b.onclick=()=>setView(b.dataset.view);
for(const id of ['near','far'])$('#'+id).onclick=()=>select(idx,id);
$('#reset').onclick=()=>setView('hero');
$('#light').onclick=()=>{
  const dark=stage.classList.toggle('dark');
  $('#light').textContent=dark?'日光':'夜色';$('#light').setAttribute('aria-pressed',dark);
  key.intensity=dark?1.45:2.03;draw();
};
let drag;
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]};
canvas.onlostpointercapture=()=>{drag=null};
canvas.onpointermove=e=>{
  if(!drag)return;
  yaw=drag[2]-(e.clientX-drag[0])*.009;
  pitch=Math.max(-1.56,Math.min(1.56,drag[3]+(e.clientY-drag[1])*.008));
  view='free';for(const b of $('#views').children)b.setAttribute('aria-pressed',false);
  draw();
};
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.6,3.6);draw()},{passive:false});
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')select((idx+(e.key==='ArrowLeft'?7:1))%8,level);
  if(/^[1-8]$/.test(e.key))select(+e.key-1,level);
  if(e.key==='0')setView('hero');
});
setView('hero');select(0,'near');$('#loading').hidden=true;
new ResizeObserver(draw).observe(stage);
document.fonts.ready.then(draw);
