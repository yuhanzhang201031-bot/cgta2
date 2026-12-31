import * as T from 'three';
import {F21,makeF21,disposeF21} from './index.mjs';

const $=q=>document.querySelector(q);
const canvas=$('canvas'),scene=new T.Scene(),camera=new T.OrthographicCamera();
let renderer;
try{
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
}catch(e){
  $('#error').textContent='此预览需要 WebGL 2。请检查浏览器图形加速设置。';throw e;
}
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
scene.add(new T.HemisphereLight(0xe0f0ff,0x8395a8,1.45));
const sun=new T.DirectionalLight(0xffeed4,2.74);
sun.position.set(-62,87,64);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-54,right:54,bottom:-54,top:54,near:1,far:200});
sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.00023;sun.shadow.normalBias=.045;sun.shadow.radius=2;
scene.add(sun);
const rim=new T.DirectionalLight(0xcbeaff,1.44);rim.position.set(2,1,-1.5);scene.add(rim);

// Painted sea with fine ripples, broad colour washes and a soft contact patch.
const water=new T.ShaderMaterial({
 uniforms:{wide:{value:0},res:{value:new T.Vector2()}},
 vertexShader:`varying vec3 p;
 void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`varying vec3 p; uniform float wide; uniform vec2 res;
 float hash(vec2 p){vec3 r=fract(vec3(p.xyx)*vec3(.1031,.1021,.0973));r+=dot(r,r.yzx+33.33);return fract((r.x+r.y)*r.z);}
 float noise(vec2 p){
   vec2 q=floor(p),f=fract(p); f=f*f*(3.-2.*f);
   return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),mix(hash(q+vec2(0,1)),hash(q+vec2(1,1)),f.x),f.y);
 }
 void main(){
   vec2 u=gl_FragCoord.xy/res;
   vec2 w=p.zx*mat2(.91,.405,-.405,.91);
   float a=noise(w*vec2(.11,.17)),b=noise(w*vec2(.56,1.61)+a*1.83);
   float c=noise(w*vec2(.89,4.27)+b*.92),d=noise(w*vec2(1.82,7.23)+c*.46);
   float wash=clamp(.17+u.y*.66+u.x*.12+.23*a+.12*b-.27*length(u-.5),0.,1.);
   vec3 col=mix(vec3(.005,.044,.065),vec3(.088,.245,.291),wash);
   col*=.80+.14*b+.15*c+.12*d;
   col+=vec3(.25,.36,.39)*smoothstep(.74,.93,b*.44+c*.41+d*.15)*(.16+pow(u.y,3.));
   float f=length(vec2(p.x/mix(6.1,10.85,wide),p.z/53.));
   col*=.59+.41*smoothstep(.83,1.52,f);
   col+=vec3(.12,.26,.27)*smoothstep(.55,.92,c*.55+b*.45)*(1.-smoothstep(.83,1.16,f));
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
 }`
});
const plane=new T.PlaneGeometry(24000,24000);
for(const [m,h] of [[water,0],[new T.ShadowMaterial({color:0x021422,opacity:.39}),.012]]){
  const mesh=new T.Mesh(plane,m);mesh.rotation.x=-Math.PI/2;mesh.position.y=h;mesh.receiveShadow=h>0;scene.add(mesh);
}

const angles=[[.55,.335],[0,.105],[2.51,.39],[-.16,1.39],[.64,.36]];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
let study=-1,detail='',model,view=0,yaw,pitch,zoom,focus=false,frame=0;
function buttons(id,labels,handler){
  const nav=$(id);
  labels.forEach((label,i)=>{
    const b=document.createElement('button');b.textContent=label;b.type='button';
    b.addEventListener('click',()=>handler(i));nav.append(b);
  });
  return value=>[...nav.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===value)));
}
const markShip=buttons('#ships',F21.map(x=>x.label),i=>select(i,detail));
const markLevel=buttons('#details',['近景','远景'],i=>select(study,i?'far':'near'));
const markView=buttons('#views',['艏侧','侧视','艉侧','俯视','局部'],angle);
function select(i,level){
  if(model){scene.remove(model);disposeF21(model)}
  study=i;detail=level;const v=F21[i];
  model=makeF21(v.id,level);scene.add(model);
  water.uniforms.wide.value=i===2?1:0;
  document.documentElement.style.setProperty('--accent',v.accent);
  $('h1').textContent=v.label+' 型'+v.title;
  $('#motif').textContent=v.motif;
  const count=model.children.reduce((a,c)=>a+c.geometry.attributes.position.count/3,0);
  $('output').textContent=count.toLocaleString('en-US')+' 三角形 · '+model.children.length+' 批';
  markShip(study);markLevel(detail==='far'?1:0);draw();
}
function angle(i){
  view=i;[yaw,pitch]=angles[i];zoom=1;focus=i===4;markView(view);draw();
}
function resize(){
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
  water.uniforms.res.value.set(canvas.width,canvas.height);
  draw();
}
function draw(){
  if(!frame)frame=requestAnimationFrame(render);
}
function render(){
  frame=0;
  const ar=canvas.width/canvas.height,p=Math.cos(pitch);
  const dir=new T.Vector3(-Math.cos(yaw)*p,Math.sin(pitch),Math.sin(yaw)*p);
  const right= new T.Vector3().crossVectors(camera.up,dir).normalize();
  const up= new T.Vector3().crossVectors(dir,right);
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
  const v=new T.Vector3();
  for(const object of model.children){
    const pos=object.geometry.attributes.position;
    for(let k=0;k<pos.count;k+=1){
      v.fromBufferAttribute(pos,k);
      const x=v.dot(right),y=v.dot(up);
      l=Math.min(l,x);r=Math.max(r,x);t=Math.max(t,y);b=Math.min(b,y);
    }
  }
  const target=focus?new T.Vector3(study===2?-5:0,[10,9.5,13][study],[8,6,5][study]):
    right.multiplyScalar((l+r)/2).addScaledVector(up,(b+t)/2);
  const span=focus?Math.max(33,54/ar):Math.max((r-l)/(.88*ar),(t-b)/(ar>1.9?.69:.65));
  const h=span/(2*zoom);
  // Keep the entire sea in front of the near plane even in a tall portrait viewport.
  const distance=Math.max(230,(h*p+Math.abs(target.y)+10)/dir.y);
  Object.assign(camera,{left:-ar*h,right:ar*h,top:h,bottom:-h,near:1,far:distance*2+260});
  camera.position.copy(target).addScaledVector(dir,distance);camera.lookAt(target);camera.updateProjectionMatrix();
  renderer.render(scene,camera);
  canvas.dataset.rendered=[F21[study].id,detail,view].join('/');
}
let drag;
canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY,yaw,pitch];canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{
  if(!drag)return;
  yaw=drag[2]-(e.clientX-drag[0])*.009;pitch=clamp(drag[3]+(e.clientY-drag[1])*.006,.085,1.55);
  view=-1;markView(view);draw();
});
canvas.addEventListener('lostpointercapture',()=>{drag=null});
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-.001*e.deltaY),.55,3.5);draw()},{passive:false});
canvas.addEventListener('dblclick',()=>angle(0));
window.addEventListener('resize',resize);
angle(0);select(0,'near');resize();
