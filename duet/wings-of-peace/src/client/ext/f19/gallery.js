// F19 • offline, draw on demand. No timed movement or game imports.
(() => {
'use strict'
const $=id=>document.getElementById(id), canvas=$('view')
const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true})
if(!gl){
  $('missing').hidden=false
  $('missing').textContent='当前浏览器无法使用 WebGL 2，请启用硬件加速后再打开。'
  return
}
const V=`#version 300 es
layout(location=0) in vec3 pos;
layout(location=1) in vec3 nor;
layout(location=2) in vec4 pigment;
uniform mat3 camera;
uniform vec2 scale,center,offset;
uniform bool casting;
out vec3 n,p,spos;
out vec4 surface;
const vec3 light=vec3(-0.42,0.81,0.41);
void main(){
 vec3 D=normalize(light);
 vec3 U=normalize(cross(vec3(0,1,0),D)), W=cross(D,U);
 spos=vec3(dot(pos,U),dot(pos,W),-dot(pos,D))*.155;
 vec3 q=camera*pos;
 gl_Position=casting?vec4(spos,1.):vec4((q.xy-center)*scale+offset,-q.z*.14,1.);
 n=nor; p=pos; surface=pigment;
}`
const F=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 n,p,spos;
in vec4 surface;
uniform vec3 eye;
uniform sampler2DShadow shadow;
out vec4 outColor;
void main(){
 vec3 N=normalize(n); if(dot(N,eye)<0.)N*=-1.;
 vec3 L=normalize(vec3(-.42,.81,.41));
 vec3 H=normalize(eye+L);
 float d=max(0.,dot(N,L));
 vec3 tex=spos*.5+.5;
 float vis=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  vis+=texture(shadow,vec3(tex.xy+vec2(i,j)*.00072,tex.z-.00073-.00055*(1.-d)));
 }
 vis/=9.;
 float gloss=surface.a;
 vec3 fill=mix(vec3(.54,.53,.52),vec3(.78,.85,.9),N.y*.5+.5);
 vec3 light=fill+vec3(.42,.37,.30)*d*vis;
 float rim=pow(1.-max(dot(N,eye),.0),3.);
 float spec=pow(max(dot(N,H),0.),16.+gloss*86.);
 vec3 refl=reflect(-eye,N);
 float window=smoothstep(.12,.28,refl.y)*(1.-smoothstep(.35,.68,refl.y));
 vec3 c=surface.rgb*light+vis*spec*gloss*.68;
 c+=gloss*(vec3(.14,.163,.18)*window+vec3(.2,.22,.24)*rim);
 outColor=vec4(c,1.);
}`
function program(f){
 const obj=gl.createProgram()
 for(const [s,t] of [[V,gl.VERTEX_SHADER],[f,gl.FRAGMENT_SHADER]]){
  const shader=gl.createShader(t)
  gl.shaderSource(shader,s);gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(obj,shader)
 }
 gl.linkProgram(obj)
 if(!gl.getProgramParameter(obj,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(obj))
 return obj
}
const main=program(F), depth=program('#version 300 es\nprecision highp float;void main(){}')
const size=1536, target=gl.createFramebuffer(), tex=gl.createTexture()
gl.bindTexture(gl.TEXTURE_2D,tex)
gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null)
for(const [key,value] of [
 [gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
 [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],
 [gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]
])gl.texParameteri(gl.TEXTURE_2D,key,value)
gl.bindFramebuffer(gl.FRAMEBUFFER,target)
gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0)
gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow buffer unavailable')
gl.bindFramebuffer(gl.FRAMEBUFFER,null)
gl.enable(gl.DEPTH_TEST)
const buf=gl.createBuffer()
gl.bindBuffer(gl.ARRAY_BUFFER,buf)
for(let i=0;i<3;i++){
 gl.vertexAttribPointer(i,i===2?4:3,gl.FLOAT,false,40,i*12)
 gl.enableVertexAttribArray(i)
}
const U=(name,obj=main)=>gl.getUniformLocation(obj,name)
const angles={hero:[-.95,.45],top:[Math.PI,Math.PI/2],side:[-Math.PI/2,0],front:[0,0],rear:[2.46,.385]}
const items=F19.items.filter(x=>x.key!=='ki15'||globalThis.F19Panels)
let index=0,lod='near',mesh,angle='hero',zoom=1,[az,el]=angles.hero
const buttons=(which,fn)=>document.querySelectorAll('[data-'+which+']').forEach(b=>fn(b,b.dataset[which]))
function indicate(){
 for(let [key,b] of [['item',String(index)],['angle',angle],['lod',lod]])
  buttons(key,(e,v)=>e.setAttribute('aria-pressed',String(v===b)))
}
function draw(){
 const compact=innerWidth<=680, ratio=Math.min(2,window.devicePixelRatio||1)
 const [w,h]=[canvas.clientWidth,canvas.clientHeight].map(x=>Math.max(1,Math.round(x*ratio)))
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null)
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
 if(lod==='before')return
 const {sin,cos}=Math
 const eye=[sin(az)*cos(el),sin(el),cos(az)*cos(el)]
 const A=[cos(az),0,-sin(az)],B=[-sin(az)*sin(el),cos(el),-cos(az)*sin(el)]
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
 const d=mesh.vertices
 for(let k=0;k<d.length;k+=10){
   let x=A[0]*d[k]+A[2]*d[k+2],y=B[0]*d[k]+B[1]*d[k+1]+B[2]*d[k+2]
   x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
 }
 const lateral=angle==='side'||angle==='front'
 const fit=zoom*Math.min(w*(compact ? .94:.763)/(x1-x0),h*(compact ? .408:innerWidth<1051 ? .53:lateral ? .546:.634)/(y1-y0))
 gl.useProgram(main)
 gl.uniformMatrix3fv(U('camera'),false,[A[0],B[0],eye[0],0,B[1],eye[1],A[2],B[2],eye[2]])
 gl.uniform2f(U('scale'),fit*2/w,fit*2/h)
 gl.uniform2f(U('center'),(x0+x1)/2,(y0+y1)/2)
 gl.uniform2f(U('offset'),0,compact ? .122:lateral ? -.058:.031)
 gl.uniform3fv(U('eye'),eye)
 gl.uniform1i(U('shadow'),0)
 gl.drawArrays(gl.TRIANGLES,0,d.length/10)
}
function select(k=index,level=lod){
 index=(k+items.length)%items.length;lod=level
 const item=items[index]
 $('no').textContent=item.number
 $('zh').textContent=item.zh
 $('name').textContent=item.name
 $('caption').textContent=lod==='before'?'按型号、译名和几何资产查重。新增候选可在近景和远景中查看。':item.caption
 $('stamp').textContent='1937  /  '+item.region+'  ·  '+(item.region==='中国'?'CHINA':'JAPAN')
 $('swatch').style.background='#'+item.paint.toString(16).padStart(6,'0')
 $('finish').textContent=item.finish
 $('missing').hidden=lod!=='before'
 if(lod!=='before'){
  mesh=F19.build(item.id,lod,globalThis.F19Panels)
  gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW)
  gl.bindFramebuffer(gl.FRAMEBUFFER,target)
  gl.viewport(0,0,size,size);gl.clear(gl.DEPTH_BUFFER_BIT)
  gl.useProgram(depth)
  gl.uniform1i(U('casting',depth),1)
  gl.drawArrays(gl.TRIANGLES,0,mesh.vertices.length/10)
 }
 $('stats').textContent=lod==='before'?'V0   /   —':(lod==='near'?'LOD 0':'LOD 1')+'   /   '+mesh.triangles.toLocaleString('en-US')+' TRI'
 indicate();draw()
}
function preset(v){angle=v;[az,el]=angles[v];zoom=1;indicate();draw()}
function thumbnail(d){
 // Rasterise a small independent plan silhouette for each miniature.
 const q=document.createElement('canvas');q.width=176;q.height=80
 const c=q.getContext('2d')
 const sc=37/d.reduce((m,v,j)=>j%10===2?Math.max(m,Math.abs(v)):m,0)
 c.translate(88,40);c.scale(sc,sc)
 for(let i=0;i<d.length;i+=30){
  c.beginPath();c.moveTo(d[i],-d[i+2]);c.lineTo(d[i+10],-d[i+12]);c.lineTo(d[i+20],-d[i+22]);c.closePath();c.fill()
 }
 return q.toDataURL()
}
$('total').textContent=String(items.length).padStart(2,'0')
items.forEach((it,i)=>{
 const b=document.createElement('button')
 const url=thumbnail(F19.build(it.id,'far',globalThis.F19Panels).vertices)
 b.dataset.item=String(i)
 b.innerHTML='<svg aria-hidden="true" viewBox="0 0 176 80"><mask id="mask'+i+'" mask-type="alpha"><image href="'+url+'" width="176" height="80"/></mask><rect width="176" height="80" fill="currentColor" mask="url(#mask'+i+')"/></svg><span><span class="num">'+it.number+'</span>'+it.zh+'</span>'
 b.addEventListener('click',()=>select(i));$('catalog').appendChild(b)
})
buttons('angle',(b,k)=>b.onclick=()=>preset(k))
buttons('lod',(b,k)=>b.onclick=()=>select(index,k))
window.addEventListener('keydown',e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){select(index+(e.key==='ArrowRight'?1:-1));e.preventDefault()}
 if(e.key==='Home')preset('hero')
})
let drag
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,az,el]
}
canvas.onpointermove=e=>{
 if(!drag||!canvas.hasPointerCapture(e.pointerId))return
 angle='custom';az=drag[2]-(e.clientX-drag[0])*.008
 el=Math.max(-1.57,Math.min(1.57,drag[3]+(e.clientY-drag[1])*.008))
 indicate();draw()
}
canvas.onlostpointercapture=()=>drag=null
canvas.addEventListener('wheel',e=>{
 e.preventDefault();zoom=Math.min(2.75,Math.max(.55,zoom*Math.exp(-e.deltaY*.001)));draw()
},{passive:false})
new ResizeObserver(draw).observe(canvas)
select()
})()

