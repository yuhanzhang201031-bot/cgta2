/** Deliberately isolated view. Loads only the four v0 street-art modules and E14. */
import * as T from 'three';
import {type Civilian,type Level,ids,makeVehicle,stock,disposeVehicle} from './index';
const titles:Record<Civilian,string>={
 sedan:'海港轿车',parcel:'邮运厢车',bus:'滨湾公交',roller:'双钢轮压路机',
 forklift:'仓储叉车',port:'港区集装箱拖车',cab:'市郊列车 · 头车',coach:'市郊列车 · 中间车'
};
const ui=(id:string)=>document.getElementById(id)!;
const canvas=document.querySelector('canvas')!;
const renderer=new T.WebGLRenderer({canvas,antialias:true});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
const scene=new T.Scene();
const camera=new T.PerspectiveCamera(29,1,.35,350);
scene.background=new T.Color(0xe8edeb);
scene.fog=new T.FogExp2(0xe8edeb,.007);
const ground=new T.Mesh(new T.PlaneGeometry(400,400),new T.MeshStandardMaterial({color:0xc7d0cf,roughness:1}));
ground.rotation.x=-Math.PI/2;ground.position.y=-.004;ground.receiveShadow=true;
scene.add(ground);
// Soft contact under the frame supplements the directional cast shadow.
const tile=document.createElement('canvas');tile.width=tile.height=128;
const ctx=tile.getContext('2d')!;
const pixels=ctx.createImageData(128,128);
for(let y=0;y<128;y++)for(let x=0;x<128;x++){
 const a=Math.max(Math.abs(x-64)/64-.52,0),b=Math.max(Math.abs(y-64)/64-.662,0);
 pixels.data[(y*128+x)*4+3]=Math.round(114*Math.exp(-24*a*a-53*b*b));
}
ctx.putImageData(pixels,0,0);
const contact=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
 map:new T.CanvasTexture(tile),transparent:true,depthWrite:false
}));
contact.rotation.x=-Math.PI/2;contact.position.y=-.002;scene.add(contact);
const hemi=new T.HemisphereLight(0xf3fcff,0xe9ddd3,1.48);
const sun=new T.DirectionalLight(0xfff2df,2.05);
const shadowResolution=innerWidth<1280?1024:2048;
sun.castShadow=true;sun.shadow.mapSize.set(shadowResolution,shadowResolution);sun.shadow.radius=4;
sun.shadow.normalBias=.011;sun.shadow.bias=-.00017;
const rim=new T.DirectionalLight(0xd2ebff,1.36);rim.position.set(-4,3,-4);
scene.add(hemi,sun,rim);
const query=new URLSearchParams(location.search);
const start=ids.find(id=>id===query.get('id'))??'parcel';
let asset:ReturnType<typeof makeVehicle>|undefined,kind=start,level:Level=0;
let yaw=.988,pitch=.326,zoom=1,spin=false,drag=false,prev=0;
const pivot=new T.Vector3(),size=new T.Vector3();
const views:Record<string,[number,number]>={front:[.975,.285],side:[Math.PI/2,.152],back:[2.206,.337],top:[1.571,1.248]};
function draw(){
 if(!asset)return;
 const compact=innerWidth<=840;
 const viewport=compact?.505:innerHeight<530?.55:.62;
 const frac=compact?.915:.825;
 const dir=new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
 const right=new T.Vector3(dir.z,0,-dir.x).normalize(),up=dir.clone().cross(right);
 let d=0;
 const factor=Math.tan(camera.fov*Math.PI/360);
 for(const a of [-.5,.5])for(const b of [-.5,.5])for(const c of [-.5,.5]){
  const v=new T.Vector3(a*size.x,b*size.y,c*size.z);
  d=Math.max(d,v.dot(dir)+Math.max(Math.abs(v.dot(right))/(camera.aspect*frac),Math.abs(v.dot(up))/viewport)/factor);
 }
 d*=zoom;
 camera.position.copy(pivot).addScaledVector(dir,d);
 camera.lookAt(pivot);
 renderer.render(scene,camera);
}
function resize(){
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));
 renderer.setSize(innerWidth,innerHeight);
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();draw();
}
function show(id:Civilian,l:Level){
 if(asset)disposeVehicle(asset);
 asset=makeVehicle(id,l);kind=id;level=l;
 scene.add(asset);
 // Frame all LODs and comparisons from the SAME stock bounds for this type.
 const reference=l===0?asset:makeVehicle(id,0);
 const bounds=new T.Box3().setFromObject(reference);
 if(reference!==asset)disposeVehicle(reference);
 bounds.getCenter(pivot);bounds.getSize(size);
 contact.scale.set(size.x*1.34,size.z*(id==='forklift'?.96:1.194),1);
 contact.position.z=id==='forklift'?-.612:pivot.z;
 const span=size.length()*.69;
 sun.position.set(span*.98,span*1.69,span*1.088);
 Object.assign(sun.shadow.camera,{left:-span,right:span,bottom:-span,top:span,near:.05,far:span*4});
 sun.shadow.camera.updateProjectionMatrix();
 ui('title').textContent=titles[id];
 ui('number').textContent=String(ids.indexOf(id)+1).padStart(2,'0')+' / 08';
 ui('stats').textContent=(stock(id)?['细节增补','v0 原车','v0 低档'][l]:['原创新增 · LOD 0','原创新增 · LOD 1','原创新增 · LOD 2'][l])+
  '   /   '+(asset.geometry.attributes.position.count/3).toLocaleString('en-US')+' TRI';
 for(const b of document.querySelectorAll<HTMLButtonElement>('[data-level]')){
  b.setAttribute('aria-pressed',String(Number(b.dataset.level)===level));
  if(b.dataset.level==='1')b.textContent=stock(id)?'原版 v0':'中景';
 }
 for(const b of document.querySelectorAll<HTMLButtonElement>('[data-model]'))b.setAttribute('aria-pressed',String(b.dataset.model===id));
 draw();
}
function orbit(active:boolean){
 if(active===spin)return;
 spin=active;
 ui('orbit').setAttribute('aria-pressed',String(spin));
 renderer.setAnimationLoop(active?time=>{
  if(prev)yaw+=Math.min(.05,(time-prev)*.001)*.248;
  prev=time;draw();
 }:null);
 prev=0;
}
function view(which:string){
 orbit(false);[yaw,pitch]=views[which]??views.front;zoom=1;draw();
}
for(const id of ids){
 const b=document.createElement('button');b.dataset.model=id;
 b.textContent=titles[id].replace('市郊列车 · ','列车');
 b.onclick=()=>{zoom=1;show(id,0);};
 document.querySelector('nav')!.append(b);
}
for(const b of document.querySelectorAll<HTMLButtonElement>('[data-level]'))b.onclick=()=>show(kind,Number(b.dataset.level) as Level);
for(const b of document.querySelectorAll<HTMLButtonElement>('[data-view]'))b.onclick=()=>view(b.dataset.view!);
ui('orbit').onclick=()=>orbit(!spin);
canvas.onpointerdown=e=>{orbit(false);drag=true;canvas.setPointerCapture(e.pointerId);};
canvas.onpointermove=e=>{
 if(!drag)return;
 yaw-=e.movementX*.01;pitch=T.MathUtils.clamp(pitch+e.movementY*.008,.025,1.54);draw();
};
canvas.onlostpointercapture=()=>{drag=false;};
canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.001),.47,2.6);draw();};
window.addEventListener('keydown',e=>{
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
  zoom=1;show(ids[(ids.indexOf(kind)+(e.key==='ArrowRight'?1:ids.length-1))%ids.length],0);
 }
});
window.addEventListener('resize',resize);
resize();view(query.get('view')??'front');
show(start,query.get('level')==='2'?2:query.get('level')==='1'?1:0);
