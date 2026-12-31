/* Local, no third-party runtime or game entry. */
(()=>{
'use strict';
const $=s=>document.getElementById(s), cv=$('view'), entries=F20Art.entries;
const gl=cv.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
if(!gl){$('stage').innerText='当前浏览器需要启用 WebGL 2。';return;}
const program=gl.createProgram();
function shader(stage,code){
 const s=gl.createShader(stage);gl.shaderSource(s,'#version 300 es\n'+code);
 gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
 gl.attachShader(program,s);
}
shader(gl.VERTEX_SHADER,`
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec3 ink;
 uniform mat3 rot;
 uniform vec4 frame;
 out vec3 n,albedo,local;
 void main(){
   vec3 p=rot*position;
   gl_Position=vec4((p.xy-frame.xy)*frame.zw,-p.z*.35,1.);
   albedo=ink;n=rot*normal;local=position;
 }`);
shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 in vec3 n,albedo,local;
 uniform int kind;
 uniform bool night;
 out vec4 color;
 void main(){
   vec3 N=normalize(n+vec3(0,0,0.00001));
   if(N.z<0.)N=-N;
   vec3 V=vec3(0,0,1),L=normalize(vec3(-.61,.94,.54));
   if(night)L=normalize(vec3(.8,.36,.5));
   float edge=pow(1.-abs(N.z),3.);
   float key=max(dot(N,L),0.);
   float highlight=clamp(dot(N,normalize(V+L)),0.,1.);
   float sky=clamp(.54+N.y*.53,.0,1.);
   vec3 diffuse=albedo*(vec3(.44,.496,.557)+vec3(.169,.152,.125)*sky+key*vec3(.375,.333,.29));
   if(night) diffuse=albedo*(vec3(.33,.39,.56)+sky*vec3(.10,.113,.115)+key*vec3(.68,.43,.21));
   float gloss=kind==1?.54:kind==2?.49:kind==3?.06:kind==4?.36:.163;
   vec3 R=reflect(-V,N);
   float band=smoothstep(.04,.1,R.y)-smoothstep(.1,.21,R.y);
   vec3 reflection=vec3(.57,.83,1.)*edge*.425+vec3(.92,.98,1.)*band*.26;
   if(kind==1||kind==4){
     diffuse+=vec3(.17,.28,.352)*smoothstep(-.19,.42,R.y)+vec3(.015,.034,.07);
     diffuse*=.85+.15*cos(4.*local.y+local.x);
   }
   diffuse+=gloss*(reflection+pow(highlight,kind==2?46.:88.)*(night?vec3(1.,.76,.46):vec3(1.)));
   diffuse+=vec3(.09,.11,.17)*edge*sky;
   diffuse*=.96+.04*smoothstep(-.24,.16,local.y);
   color=vec4(diffuse,1.);
 }`);
gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
const uni=k=>gl.getUniformLocation(program,k);
let index=0,level='near',night=false,mode='main',yaw=0,pitch=0,zoom=1,parts=[],reference=[],base=false,triangles=0;
const press=(el,v)=>el.setAttribute('aria-pressed',String(v));
function buttons(){
 for(const b of $('angles').children)press(b,b.dataset.value===mode);
 for(const b of $('levels').children)press(b,b.dataset.value===level);
 for(const b of $('cards').querySelectorAll('button'))press(b,+b.dataset.id===index);
 press($('light'),night);press($('after'),!base);press($('base'),base);
 $('before').hidden=!base;cv.hidden=base;
 $('stats').textContent=base?'v0 · 名录和外壳静态比对':entries[index].credit+'　/　'+(level==='near'?'近景':'远景')+'　·　'+triangles.toLocaleString('en-US')+' 三角面';
}
function loadMesh(){
 for(const p of parts){gl.deleteVertexArray(p.vao);for(const b of p.buffers)gl.deleteBuffer(b);}
 const id=entries[index].id;
 const data=F20Art.read(id,level);
 reference=(level==='near'?data:F20Art.read(id,'near')).map(p=>p.positions);
 triangles=0;
 parts=data.map(({positions,normals,colors,kind,indices})=>{
  const vao=gl.createVertexArray(),buffers=[];gl.bindVertexArray(vao);
  [positions,normals,colors,indices].forEach((v,i)=>{
   const target=i===3?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER;
   const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,v,gl.STATIC_DRAW);buffers.push(b);
   if(i<3){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,i===2?gl.UNSIGNED_BYTE:gl.FLOAT,i===2,0,0);}
  });
  triangles+=indices.length/3;
  return {vao,buffers,count:indices.length,kind};
 });
 gl.bindVertexArray(null);
}
function draw(){
 buttons();if(base)return;
 let w=Math.round(cv.clientWidth*Math.min(devicePixelRatio,2)),h=Math.round(cv.clientHeight*Math.min(devicePixelRatio,2));
 if(!w||!h)return;
 if(w!==cv.width||h!==cv.height){cv.width=w;cv.height=h;}
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const c=Math.cos(yaw),s=Math.sin(yaw),b=Math.cos(pitch),d=Math.sin(pitch);
 const rot=[c,s*d,-s*b,0,b,d,s,-c*d,c*b];
 let x0=10,x1=-10,y0=10,y1=-10;
 for(const p of reference)for(let i=0;i<p.length;i+=3){
   const x=c*p[i]+s*p[i+2],y=s*d*p[i]+b*p[i+1]-c*d*p[i+2];
   x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
 }
 const f=zoom*1.72*Math.min(w/(x1-x0),h/(y1-y0));
 gl.uniformMatrix3fv(uni('rot'),false,rot);
 gl.uniform4f(uni('frame'),(x0+x1)/2,(y0+y1)/2,f/w,f/h);
 gl.uniform1i(uni('night'),night?1:0);
 for(const p of parts){
   gl.bindVertexArray(p.vao);gl.uniform1i(uni('kind'),p.kind);
   gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_SHORT,0);
 }
 gl.bindVertexArray(null);
 cv.dataset.drawn=entries[index].id+'/'+level+'/'+mode;
}
function angle(id){
 mode=id;base=false;zoom=1;
 const degrees={main:[[-36,-38,-42,-32,-24,-26,-7,-21][index],[22,22,18,23,23,25,16,23][index]],top:[0,90],side:[-90,0],rear:[159,14],bottom:[-31,-34]};
 [yaw,pitch]=degrees[id].map(v=>v*Math.PI/180);draw();
}
const reasons=["Kestrel T-1 与 Tern T-2 均为喷气外观，和斜撑高翼机不同。","未见具有低翼、连体座舱与 T 尾的 DA20。","Heron T-4 是四桨运输机，和双短舱教练机不同。","未见具备串列双座舱与细长 T 尾的滑翔教练机。","原版通用无人机为后推固定翼，未见四臂航拍机。","原版通用无人机为后推固定翼，未见六臂气象机。","未见具有双层旋翼与四足方舱的科研直升机。","Manta R-2 为后掠飞翼，未见弧形长直太阳翼。"];
function select(i){
 index=i; const e=entries[i];
 $('before').querySelector('p').textContent=reasons[i];
 $('meta').textContent='F20 / 0'+(index+1)+'　 '+e.kind;
 $('title').textContent=e.en;$('detail').textContent=e.zh+'　·　'+e.detail;
 loadMesh();angle('main');
}
for(const [i,e] of entries.entries()){
 if(i===0||i===4){const h=document.createElement('span');h.className='micro';h.textContent=i?'02　/　民用与科研无人机':'01　/　飞行教练机';$('cards').append(h);}
 const b=document.createElement('button');b.dataset.id=i;
 b.innerHTML='<span class="micro">0'+(i+1)+'</span><div><b>'+e.en+'</b><em>'+e.zh+'</em></div>';
 b.onclick=()=>select(i);$('cards').append(b);
}
for(const b of $('angles').children)b.onclick=()=>angle(b.dataset.value);
for(const b of $('levels').children)b.onclick=()=>{base=false;level=b.dataset.value;loadMesh();draw();};
$('light').onclick=()=>{night=!night;$('studio').classList.toggle('night',night);draw();};
$('base').onclick=()=>{base=true;draw();};$('after').onclick=()=>{base=false;draw();};
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);};
cv.onpointermove=e=>{if(cv.hasPointerCapture(e.pointerId)){mode='orbit';yaw+=e.movementX*.009;pitch=Math.min(1.57,Math.max(-1.57,pitch+e.movementY*.009));draw();}};
cv.onwheel=e=>{e.preventDefault();zoom=Math.max(.5,Math.min(3,zoom*Math.exp(-e.deltaY*.001)));draw();};
cv.ondblclick=()=>angle('main');
new ResizeObserver(draw).observe(cv);select(0);
})();
