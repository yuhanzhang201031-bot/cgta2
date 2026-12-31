'use strict';
const $=id=>document.getElementById(id);
const cameras={
 harbour:['海平面',[42,3.16,118],[-12,8.49,52],41],
 street:['滨水街',[-81,5.13,53.91],[-31,8.7,46],53],
 beach:['沙湾',[-296,9.75,68.3],[-396,9.5,80],52],
 bluff:['岩岸',[-371,6.4,102],[-589,9.5,92],45],
 jetty:['栈桥',[58.76,5.43,66.56],[53.18,2.18,79],58],
 coast:['低空',[360,148,397],[-114,40,2],46],
 island:['高空',[1020,1670,2820],[-155,48,-1620],43],
 horizon:['远海',[-564,58,49],[-890,34,607],45]
};
let r,cam=new T.PerspectiveCamera(44,1,.25,39000),look=new V(),active='harbour',isOld=false,detail=-1,frame=4.812,anim=false,previous=-1,t0,stats;
const el=$('view');
function paint(){
 let v=cameras[active],lod=detail===-1?(cam.position.y>580?2:cam.position.y>65||cam.position.distanceTo(look)>270?1:0):detail;
 let start=performance.now();r.info.reset();r.clear();r.shadowMap.enabled=!isOld;
 if(isOld){
  const m=orig.sky.uniforms;m.hd.value=Math.atan2(look.x-cam.position.x,cam.position.z-look.z);m.aspect.value=cam.aspect;m.clock.value=frame;m.coord.value.set(OX+cam.position.x,OZ+cam.position.z);orig.sea.material.uniforms.time.value=frame;
  r.render(backdrop,ortho);r.render(original,cam);
 }else{
  if(previous!==lod){
   for(let {obj,near,far}of tiers)obj.visible=lod>=near&&lod<far;
   previous=lod;r.shadowMap.needsUpdate=true;
  }
  waterTime.value=frame;mirror(r,cam,look,lod);r.render(scene,cam);
 }
 stats={key:active,pose:[cam.position.toArray(),look.toArray(),cam.fov],old:isOld,lod:isOld?null:lod,frame,width:el.width,height:el.height,triangles:r.info.render.triangles,calls:r.info.render.calls,textures:r.info.memory.textures,submitMS:performance.now()-start};
 $('state').innerHTML=(isOld?'合并包 · 双岛原型':'潮栖港 · '+['近景','中景','远景'][lod])+'<br>'+v[0]+'　海面以上 '+(cam.position.y-1).toFixed(1)+' m';
 $('compare').textContent=isOld?'返回潮栖港':'原型对照';$('compare').classList.toggle('active',isOld);$('quality').disabled=isOld;
 for(let b of $('places').children)b.classList.toggle('active',b.dataset.id===active);
}
function select(name){
 active=name;const [,a,b,fov]=cameras[name];cam.position.fromArray(a);look.fromArray(b);cam.fov=fov;cam.near=Math.min(8,Math.max(.19,a[1]*.003));cam.lookAt(look);cam.updateProjectionMatrix();paint();
}
function resize(){
 let s=Math.min(devicePixelRatio,1920/innerWidth,1250/innerHeight);r.setSize(Math.round(innerWidth*s),Math.round(innerHeight*s),false);
 cam.aspect=el.width/el.height;cam.updateProjectionMatrix();
}
function advance(now){
 if(!anim)return;
 frame+=(now-t0)*.001;t0=now;paint();requestAnimationFrame(advance);
}
function toggle(){document.body.classList.toggle('clean')}
async function main(){
 r=new T.WebGLRenderer({canvas:el,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});
 r.autoClear=false;r.info.autoReset=false;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.shadowMap.autoUpdate=false;
 resize();await assets();oldLand();light();isle();ocean();outcrops();seed=1083927497;harbour();terraces();grove();beachDetail();commit();
 for(let [k,v]of Object.entries(cameras)){
  let b=document.createElement('button');b.dataset.id=k;b.textContent=v[0];b.onclick=()=>select(k);$('places').appendChild(b);
 }
 $('compare').onclick=()=>{isOld=!isOld;paint()};
 $('quality').onchange=e=>{detail=Number(e.target.value);paint()};
 $('motion').onclick=()=>{anim=!anim;$('motion').textContent=anim?'暂停潮汐':'播放潮汐';if(anim){t0=performance.now();requestAnimationFrame(advance)}};
 $('hide').onclick=toggle;
 window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='h')toggle();if(e.key==='Escape')document.body.classList.remove('clean');if(e.key==='0')select(active);});
 let drag;
 el.onpointerdown=e=>{drag=[e.clientX,e.clientY,false];el.setPointerCapture(e.pointerId)};
 el.onpointermove=e=>{
  if(!drag)return;
  const dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(!dx&&!dy)return;
  let sph=new T.Spherical().setFromVector3(look.clone().sub(cam.position));
  sph.theta-=dx*.003;sph.phi=C.clamp(sph.phi-dy*.003,.26,PI-.08);
  look.setFromSpherical(sph).add(cam.position);cam.lookAt(look);drag=[e.clientX,e.clientY,true];paint();
 };
 el.onpointerup=()=>{if(drag&&!drag[2]&&document.body.classList.contains('clean'))toggle();drag=null};
 el.onwheel=e=>{e.preventDefault();cam.fov=C.clamp(cam.fov+e.deltaY*.043,22,76);cam.updateProjectionMatrix();paint()};
 window.addEventListener('resize',()=>{resize();paint()});
 select(active);
 window.Coast={report,cameras,info:()=>stats};document.body.classList.add('ready');
}
main().catch(e=>{$('wait').textContent='渲染中断 · '+e.message;console.error(e);});
