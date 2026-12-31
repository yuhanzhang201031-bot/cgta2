import * as T from 'three';
import {catalogue,levels,buildF18,disposeF18} from './index.mjs';
const $=id=>document.getElementById(id),cv=$('canvas');
const renderer=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setClearColor(0,0);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,130);
scene.add(new T.HemisphereLight(0xfff8ef,0xbecfda,1.53));
const light=(xyz,tint,strength)=>{
  const l=new T.DirectionalLight(tint,strength);
  l.position.set(...xyz);scene.add(l);return l;
};
const key=light([9,16,10],0xffeed5,2.13);
key.castShadow=true;
Object.assign(key.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:.1,far:53});
key.shadow.camera.updateProjectionMatrix();
key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.024;key.shadow.bias=-.00028;key.shadow.radius=3;
light([-6,4,-10],0xf0f8ff,1.9);light([-5,2,3],0xc2e3ff,.62);
const views=[['展览',.76,.46],['正面',0,0],['侧面',Math.PI/2,0],['俯视',0,Math.PI/2-.00001],['后侧',2.39,.31],['底面',.16,-1.43]];
const lodLabels=['近景','中景','远景'];
let idx=0,angle=0,lod=0,before=false,model,zoom=1,az=views[0][1],el=views[0][2],tris=0;
const pad=i=>String(i+1).padStart(2,'0');
const buttons=(id,labels,click)=>labels.forEach((label,i)=>{
  const b=document.createElement('button');b.type='button';b.innerHTML=label;
  b.onclick=()=>click(i);$(id).appendChild(b);
});
const select=(id,n)=>$(id).querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
const color=x=>'#'+x.toString(16).padStart(6,'0');
function draw(){
  const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h||!model)return;
  if(cv.width!==Math.floor(w*renderer.getPixelRatio())||cv.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
  camera.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(49);
  camera.lookAt(0,0,0);camera.updateMatrixWorld();
  const box=new T.Box3(),p=new T.Vector3();
  for(const obj of model.children){
    const pos=obj.geometry.attributes.position;
    for(let i=0;i<pos.count;i++)box.expandByPoint(p.fromBufferAttribute(pos,i).applyMatrix4(camera.matrixWorldInverse));
  }
  const {min,max}=box,cx=(max.x+min.x)/2,cy=(max.y+min.y)/2;
  const sy=Math.max((max.x-min.x)*h/w,max.y-min.y)*.554/zoom,sx=sy*w/h;
  Object.assign(camera,{left:cx-sx,right:cx+sx,bottom:cy-sy,top:cy+sy});
  camera.updateProjectionMatrix();renderer.render(scene,camera);
  $('ground').style.opacity=(before||Math.abs(el)>1.22)?0:.8;
}
function render(){
  const item=catalogue[idx];
  if(model)disposeF18(model);
  model=buildF18(T,item.id,levels[lod]);scene.add(model);
  tris=model.children.reduce((s,m)=>s+m.geometry.index.count/3,0);
  $('model').textContent=item.model;$('num').textContent='F18  /  '+pad(idx)+'  OF  08';
  $('maker').textContent=item.maker;$('tag').textContent=item.zh+' · '+item.tag;
  $('caption').textContent=before?'在原始美术名录、别名与外观资产中未检出该型号。':item.caption;
  $('empty').textContent=item.model;$('before').hidden=!before;cv.style.visibility=before?'hidden':'visible';
  $('swatches').innerHTML=before?'':item.palette.map(c=>'<i style="background:'+color(c)+'"></i>').join('');
  $('tris').textContent=before?'v0  /  空位':tris.toLocaleString('en-US')+' 三角面';
  $('level').textContent=before?'':lodLabels[lod]+'   /   '+model.children.length+' 个网格';
  select('list',idx);select('lod',lod);select('angles',angle);select('version',before?0:1);draw();
}
function viewpoint(i){
  angle=i;az=views[i][1];el=views[i][2];zoom=1;select('angles',angle);draw();
}
buttons('list',catalogue.map((m,i)=>'<span class="idx">'+pad(i)+'</span>'+m.model),i=>{idx=i;zoom=1;render()});
$('list').querySelectorAll('button').forEach((b,i)=>b.style.setProperty('--sw',color(catalogue[i].palette[3])));
buttons('angles',views.map(v=>v[0]),i=>{if(before){before=false;render()}viewpoint(i)});
buttons('lod',lodLabels,i=>{lod=i;before=false;render()});
buttons('version',['原版记录','新增外观'],i=>{before=!i;render()});
cv.onpointerdown=e=>cv.setPointerCapture(e.pointerId);
cv.onpointermove=e=>{
  if(!cv.hasPointerCapture(e.pointerId))return;
  angle=-1;select('angles',-1);az-=e.movementX*.008;
  el=Math.max(-1.56,Math.min(1.56,el+e.movementY*.008));draw();
};
cv.onwheel=e=>{e.preventDefault();zoom=Math.max(.62,Math.min(2.5,zoom*Math.exp(-e.deltaY*.001)));draw()};
cv.ondblclick=()=>viewpoint(0);
addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){idx=(idx+(e.key==='ArrowLeft'?7:1))%8;zoom=1;render()}
});
new ResizeObserver(draw).observe(cv);
render();document.body.dataset.loaded='true';
