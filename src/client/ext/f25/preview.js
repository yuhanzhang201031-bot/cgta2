/* F25 only. Standalone, offline WebGL 2 turntable. No game imports. */
(function(){
'use strict';
const f=globalThis.F25Art;
const el=id=>document.getElementById(id);
const stage=el('view'), gl=stage.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
if(!gl){
  el('fallback').hidden=false;
  el('fallback').textContent='此预览需要 WebGL 2。请启用浏览器图形加速后重新打开。';
  document.querySelectorAll('button').forEach(n=>n.disabled=true);
  return;
}
function shader(type,src) {
  const obj=gl.createShader(type);gl.shaderSource(obj,src);gl.compileShader(obj);
  if(!gl.getShaderParameter(obj,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(obj));
  return obj;
}
const v=shader(gl.VERTEX_SHADER,`#version 300 es
in vec3 position;
in vec3 normal;
in vec2 uv;
in vec3 color;
uniform mat3 rotation;
uniform vec2 scale,center;
uniform float persp;
out vec3 n,eye,p,tint;
out vec2 st;
void main(){
  vec3 pos=rotation*position;
  float w=1.-pos.z*persp;
  gl_Position=vec4((pos.xy-center*w)*scale,-pos.z*.061,w);
  n=rotation*normal;
  eye=vec3(-pos.xy*persp,w);
  p=position;
  tint=color;
  st=uv;
}`);
const frag=shader(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;
uniform sampler2D paint;
uniform int style;
in vec3 n,eye,p,tint;
in vec2 st;
out vec4 outColor;
void main(){
  if(style==2){outColor=vec4(.048,.116,.16,1.);return;}
  vec3 N=normalize(n), V=normalize(eye);
  vec3 albedo=style==1?vec3(.54,.61,.65):texture(paint,st).rgb*tint;
  vec3 L=normalize(vec3(-.57,.83,.61));
  vec3 L2=normalize(vec3(.68,.37,-.68));
  vec3 H=normalize(V+L);
  float key=max(0.,dot(N,L));
  float edge=pow(1.-clamp(dot(N,V),0.,1.),3.6);
  vec3 R=reflect(-V,N);
  float sky=smoothstep(-.29,.91,N.y);
  vec3 env=mix(vec3(.12,.23,.33),vec3(.58,.7,.81),sky);
  float shade=1.-.37*exp(-pow(abs(p.z)*2.75,2.))*smoothstep(.18,.59,p.y)*(1.-smoothstep(.78,1.16,p.y));
  vec3 lum=vec3(1.18,1.08,.96)*key+env+vec3(.28,.52,.71)*max(0.,dot(N,L2));
  vec3 rgb=pow(max(vec3(.0),albedo),vec3(2.2))*lum*shade;
  float strip=smoothstep(.51,.71,R.y)*(1.-smoothstep(.7,.97,R.y))*(.36+.64*(1.-smoothstep(-.86,.38,R.x)));
  float shine=pow(max(0.,dot(N,H)),42.)*.19+pow(max(0.,dot(N,H)),194.)*.18;
  float fill=pow(max(0.,dot(N,normalize(L2+V))),21.);
  rgb+=vec3(.81,.94,1.)*(shine+strip*.091+edge*.2)*shade;
  rgb+=vec3(.48,.83,1.)*(fill*.56+edge*sky*.36);
  rgb+=vec3(.29,.54,.69)*.14*pow(max(0.,dot(N,normalize(vec3(-.17,-.96,.22)))),12.);
  rgb=rgb/(.91+.29*rgb);
  outColor=vec4(pow(rgb,vec3(1./2.2)),1.);
}`);
const prog=gl.createProgram();
gl.attachShader(prog,v);gl.attachShader(prog,frag);gl.linkProgram(prog);
if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
gl.deleteShader(v);gl.deleteShader(frag);
gl.useProgram(prog);gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
const u=name=>gl.getUniformLocation(prog,name);
const vars={};
for(const s of ['rotation','scale','center','persp','style'])vars[s]=u(s);
const buffers=[];
const tex=gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D,tex);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
const ext=gl.getExtension('EXT_texture_filter_anisotropic');
if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
let mesh,atlas,current='',idx=0,lod='near',mode=0,yaw=32,tilt=18,zoom=1;
const views={portrait:[32,18],profile:[0,0],above:[0,90],reverse:[155,16]};
function setMesh(){
  const id=f.catalog[idx].id;
  if(current===id+lod)return;
  current=id+lod;
  mesh=f.geometry(id,lod);
  while(buffers.length)gl.deleteBuffer(buffers.pop());
  for(const name of ['position','normal','color','uv','index']) {
    const b=gl.createBuffer(),target=name==='index'?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER;
    buffers.push(b);gl.bindBuffer(target,b);gl.bufferData(target,mesh[name],gl.STATIC_DRAW);
    if(name!=='index'){
      const attr=gl.getAttribLocation(prog,name);
      gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,name==='uv'?2:3,gl.FLOAT,false,0,0);
    }
  }
  if(atlas)atlas.width=atlas.height=1;
  atlas=f.paint(id,lod);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
  gl.generateMipmap(gl.TEXTURE_2D);
  el('tris').textContent=(mesh.index.length/3).toLocaleString('en-US');
}
function draw(){
  const ratio=Math.min(2,window.devicePixelRatio||1);
  const w=Math.max(1,Math.round(stage.clientWidth*ratio)),h=Math.max(1,Math.round(stage.clientHeight*ratio));
  if(stage.width!==w||stage.height!==h){stage.width=w;stage.height=h}
  setMesh();
  const a=yaw*Math.PI/180,b=tilt*Math.PI/180;
  const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
  const mat=[ca,sa*sb,-sa*cb,0,cb,sb,sa,-ca*sb,ca*cb];
  const persp=(mode===2||tilt===90||(yaw===0&&tilt===0))?0:.047;
  let l=Infinity,r=-Infinity,t=-Infinity,d=Infinity;
  const v=mesh.position;
  for(let j=0;j<v.length;j+=3){
    const z=-v[j]*sa+v[j+2]*ca,y=v[j+1];
    const div=1-persp*(z*cb+y*sb);
    const X=(v[j]*ca+v[j+2]*sa)/div,Y=(y*cb-z*sb)/div;
    l=Math.min(l,X);r=Math.max(r,X);d=Math.min(d,Y);t=Math.max(t,Y);
  }
  const unit=Math.min(.89*w/Math.max(r-l,5),.81*h/(t-d))*zoom;
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(vars.rotation,false,mat);
  gl.uniform2f(vars.center,(l+r)/2,(d+t)/2);
  gl.uniform2f(vars.scale,2*unit/w,2*unit/h);
  gl.uniform1f(vars.persp,persp);gl.uniform1i(vars.style,mode);
  gl.drawElements(gl.TRIANGLES,mesh.index.length,gl.UNSIGNED_SHORT,0);
  el('az').textContent=Math.round((yaw%360+360)%360)+'° / '+Math.round(tilt)+'°';
  for(const n of document.querySelectorAll('[data-view]')){
    const [a,b]=views[n.dataset.view]; n.setAttribute('aria-pressed',a===yaw&&b===tilt);
  }
}
function update(){
  const m=f.catalog[idx];
  el('name').textContent=m.name;
  el('en').textContent=m.title;
  el('group').textContent=({CN:'中国',US:'美国',RU:'俄罗斯'})[m.country]+'   /   0'+(idx+1);
  el('detail').textContent=m.detail;
  document.documentElement.dataset.mode=mode;
  for(const n of document.querySelectorAll('[data-i]'))n.setAttribute('aria-pressed',Number(n.dataset.i)===idx);
  for(const n of document.querySelectorAll('[data-lod]'))n.setAttribute('aria-pressed',n.dataset.lod===lod);
  for(const n of document.querySelectorAll('[data-mode]'))if(n.tagName==='BUTTON')n.setAttribute('aria-pressed',Number(n.dataset.mode)===mode);
  draw();
}
// Monochrome thumbnails use the actual far mesh, with identical scale across designs.
function thumbnail(target,m){
  const ctx=target.getContext('2d'),{position:v,index:I}=f.geometry(m.id,'far');
  ctx.fillStyle='#133348';
  // Only front faces so that layered lobes have consistent winding.
  ctx.beginPath();
  for(let j=0;j<I.length;j+=3){
    const a=3*I[j],b=3*I[j+1],c=3*I[j+2];
    if((v[b]-v[a])*(v[c+1]-v[a+1])<=(v[c]-v[a])*(v[b+1]-v[a+1]))continue;
    ctx.moveTo(150+28*v[a],57-28*v[a+1]);
    ctx.lineTo(150+28*v[b],57-28*v[b+1]);
    ctx.lineTo(150+28*v[c],57-28*v[c+1]);ctx.closePath();
  }
  ctx.fill();
}
f.catalog.forEach((m,i)=>{
  const n=document.createElement('button');
  n.dataset.i=i;n.innerHTML='<span>'+m.country+' &nbsp; 0'+(i+1)+'</span><canvas width="300" height="88"></canvas><b>'+m.name+'</b>';
  n.onclick=()=>{idx=i;update()};
  el('catalog').append(n);thumbnail(n.querySelector('canvas'),m);
});
for(const n of document.querySelectorAll('button[data-lod]'))n.onclick=()=>{lod=n.dataset.lod;update()};
for(const n of document.querySelectorAll('button[data-mode]'))n.onclick=()=>{mode=Number(n.dataset.mode);update()};
for(const n of document.querySelectorAll('button[data-view]'))n.onclick=()=>{[yaw,tilt]=views[n.dataset.view];zoom=1;draw()};
el('reset').onclick=()=>{[yaw,tilt]=views.portrait;zoom=1;mode=0;lod='near';update()};
el('save').onclick=()=>F25GLB.save(f.catalog[idx].id+'-'+lod,mesh,atlas);
let drag;
stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,tilt]};
stage.onpointermove=e=>{
  if(!drag||!stage.hasPointerCapture(e.pointerId))return;
  yaw=(drag[2]-(e.clientX-drag[0])*.42)%360;
  tilt=Math.max(-90,Math.min(90,drag[3]+(e.clientY-drag[1])*.36));draw();
};
stage.onlostpointercapture=()=>drag=null;
stage.onwheel=e=>{e.preventDefault();zoom=Math.min(2.6,Math.max(.6,zoom*Math.exp(-e.deltaY*.0009)));draw()};
stage.ondblclick=()=>el('reset').click();
stage.onkeydown=e=>{
  if(e.key==='ArrowLeft')yaw-=10;
  else if(e.key==='ArrowRight')yaw+=10;
  else if(e.key==='ArrowUp')tilt=Math.min(90,tilt+10);
  else if(e.key==='ArrowDown')tilt=Math.max(-90,tilt-10);
  else if(e.key==='Home'){el('reset').click();return}
  else if(e.key==='+'||e.key==='=')zoom=Math.min(2.6,zoom*1.12);
  else if(e.key==='-')zoom=Math.max(.6,zoom/1.12);
  else return;
  e.preventDefault();draw();
};
window.addEventListener('resize',draw);
update();
})();
