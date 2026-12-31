import * as T from 'three';
import {catalogue,makeVehicleLOD,disposeVehicle} from './index.js';
import {verify} from './checks.js';

const $=s=>document.querySelector(s);
const canvas=$('#view'),params=new URLSearchParams(location.search);
const angles={front:[.918,.343],rear:[2.255,.335],side:[Math.PI/2,.067],top:[.001,Math.PI/2-.001]};
const state={id:catalogue.find(m=>m.id===params.get('id'))?.id||catalogue[0].id,
 level:[0,1,2].includes(+params.get('level'))?+params.get('level'):0,
 angle:Object.hasOwn(angles,params.get('view'))?params.get('view'):'front',before:params.get('base')==='v0'};
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.05,70);
let renderer;
try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})}
catch(e){$('#empty').hidden=false;$('#empty').textContent='此预览需要 WebGL 2';throw e}
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
const hemi=new T.HemisphereLight(0xfff8e6,0xd9d9d1,1.93);
const key=new T.DirectionalLight(0xffedcc,2.38);
key.position.set(4.9,8.9,5.5);key.castShadow=true;
key.shadow.mapSize.set(1024,1024);
Object.assign(key.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.1,far:30});
key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.00018;key.shadow.normalBias=.014;key.shadow.radius=3;
const rim=new T.DirectionalLight(0xcce6ff,1.46);rim.position.set(-3,4,-6);
scene.add(hemi,key,rim);
const plane=new T.Mesh(new T.PlaneGeometry(40,40),new T.ShadowMaterial({opacity:.255,color:0x423a29}));
plane.rotation.x=-Math.PI/2;plane.position.y=-.002;plane.receiveShadow=true;scene.add(plane);
const swatch=document.createElement('canvas');swatch.width=swatch.height=128;
const ctx=swatch.getContext('2d'),shade=ctx.createRadialGradient(64,64,0,64,64,64);
shade.addColorStop(0,'#000a');shade.addColorStop(.6,'#0006');shade.addColorStop(1,'#0000');
ctx.fillStyle=shade;ctx.fillRect(0,0,128,128);
const contact=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
 map:new T.CanvasTexture(swatch),color:0x392e20,transparent:true,opacity:.58,depthWrite:false}));
contact.rotation.x=-Math.PI/2;scene.add(contact);
let model,yaw,pitch,zoom=1;
function pose(v){
 state.angle=v;[yaw,pitch]=angles[v];zoom=1;
}
pose(state.angle);
function render(){
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 const ratio=Math.min(window.devicePixelRatio||1,2);
 if(Math.abs(canvas.width-w*ratio)>=1||Math.abs(canvas.height-h*ratio)>=1){
  renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
 }
 // Turn the studio light with the viewer to keep the short shadow in frame.
 key.position.set(4.65*Math.sin(yaw-.47),11,4.65*Math.cos(yaw-.47));
 const v=model.children[0].geometry.attributes.position,p=new T.Vector3();
 camera.position.set(20*Math.sin(yaw)*Math.cos(pitch),20*Math.sin(pitch),20*Math.cos(yaw)*Math.cos(pitch));
 camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
 // All tiers and the v0 comparison share the same camera fit from the near shell.
 let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
 for(let i=0;i<v.count;i++){
  p.fromBufferAttribute(v,i).applyMatrix4(camera.matrixWorldInverse);
  left=Math.min(left,p.x);right=Math.max(right,p.x);bottom=Math.min(bottom,p.y);top=Math.max(top,p.y);
 }
 const cx=(left+right)/2,cy=(top+bottom)/2;
 const scale=Math.max((right-left)/(.805*w),(top-bottom)/(.636*h))/zoom;
 camera.left=cx-scale*w/2;camera.right=cx+scale*w/2;
 camera.top=cy+scale*h*.542;camera.bottom=cy-scale*h*.458;camera.updateProjectionMatrix();
 renderer.render(scene,camera);
}
function update(){
 const item=catalogue.find(m=>m.id===state.id);
 if(model?.name!==item.id){
  if(model)disposeVehicle(model);
  model=makeVehicleLOD(item.id);model.autoUpdate=false;scene.add(model);
  const size=model.children[0].geometry.boundingBox.getSize(new T.Vector3());
  contact.scale.set(size.x*1.42,size.z*1.23,1);
 }
 const mesh=model.children[state.level];
 model.children.forEach(o=>o.visible=o===mesh);
 contact.visible=model.visible=!state.before;
 $('#ref').textContent='F31  /  '+item.no+'　'+item.category;
 $('h1').textContent=item.name+' · '+item.type;$('#eng').textContent=item.en;
 $('#brief').textContent=state.before?'本车为本组新增外观。':item.detail;
 $('#stat').textContent=state.before?'v0　/　0 TRI':'LOD '+state.level+'　/　'+(mesh.geometry.attributes.position.count/3).toLocaleString('en-US')+' TRI';
 $('#empty').hidden=!state.before;
 $('#compare').textContent=state.before?'返回 F31':'查看 v0';
 $('#compare').setAttribute('aria-pressed',String(state.before));
 for(const [attr,key] of [['data-v','angle'],['data-l','level'],['data-id','id']])
  document.querySelectorAll('['+attr+']').forEach(b=>b.setAttribute('aria-pressed',String(b.getAttribute(attr)===String(state[key]))));
 render();
}
for(const item of catalogue){
 const b=document.createElement('button');b.dataset.id=item.id;
 b.innerHTML='<small>'+item.no+'</small><div>'+item.name+'<span>'+item.type+'</span></div>';
 b.onclick=()=>{state.id=item.id;zoom=1;update()};$('#list').append(b);
}
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{pose(b.dataset.v);update()});
document.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{state.level=+b.dataset.l;update()});
$('#compare').onclick=()=>{state.before=!state.before;update()};
$('#reset').onclick=()=>{pose('front');state.before=false;state.level=0;update()};
window.addEventListener('keydown',e=>{
 if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
 const n=catalogue.findIndex(m=>m.id===state.id);
 state.id=catalogue[(n+(e.key==='ArrowLeft'?7:1))%8].id;zoom=1;update();
});
let drag;
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]};
canvas.onlostpointercapture=()=>drag=null;
canvas.onpointermove=e=>{
 if(!drag)return;
 yaw=drag[2]-(e.clientX-drag[0])*.009;pitch=T.MathUtils.clamp(drag[3]+(e.clientY-drag[1])*.007,.034,1.56);
 if(state.angle){state.angle='';update()}else render();
};
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.68,2.7);render()},{passive:false});
update();
new ResizeObserver(render).observe(canvas);
if(params.get('check')==='1'){
 const results=verify();
 document.body.dataset.checks=JSON.stringify(results);
}
document.body.dataset.ready=T.REVISION;
