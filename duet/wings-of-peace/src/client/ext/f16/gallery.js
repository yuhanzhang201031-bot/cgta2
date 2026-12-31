/* GPL v2. F16 museum preview 2026-12-26. No runtime, physics or network dependencies. */
'use strict';
(async function () {
const $ = s => document.querySelector(s);
const entries = [
  ['nyp',1927,'Ryan NYP','圣路易斯精神号','银灰织物、封闭式机鼻与长翼下的斜撑。'],
  ['dox',1929,'Dornier Do X','多尼尔巨型飞船','宽阔的船体上方，六座短舱横过机翼。'],
  ['hp42',1930,'Handley Page H.P.42','汉德利·佩季客机','上下翼长度悬殊，尾部也有两层小翼。'],
  ['mc72',1931,'Macchi M.C.72','马基水上竞速机','朱红机身、铜色翼面和双浮筒。'],
  ['geebee',1932,'Gee Bee R-1','吉比竞速机','圆桶般的短机身，把座舱推到了靠近尾翼的位置。'],
  ['beech17',1932,'Beechcraft Model 17','比奇错翼机','从侧面看，上翼的前缘落在下翼后方。'],
  ['dh88',1934,'D.H.88 Comet','德·哈维兰彗星','窄长的机鼻与两座流线形翼下短舱。'],
  ['electra',1934,'Lockheed Model 10','洛克希德伊莱克特拉','宽阔的尾翼两端各立着一片圆弧形垂尾。']
];
const views={front:[41,21],side:[89,-2.3],top:[180,89.98],rear:[-136,18]};
const labels={base:'上游灰模',near:'近景外观',far:'远景外观'};
entries.forEach(([id,year,name],i)=>$('#pick').add(new Option((i+1).toString().padStart(2,0)+'  /  '+name,i)));
const cv=$('canvas'), gl=cv.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
if(!gl) throw Error('此浏览器未启用 WebGL 2。仍可在 data 目录中直接查看 GLB。');
const shader=(type,src)=>{
  const s=gl.createShader(type);
  gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src);
  gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  return s;
};
function link(v,f){
  const p=gl.createProgram();
  gl.attachShader(p,shader(gl.VERTEX_SHADER,v));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  return p;
}
const layout='layout(location=0) in vec3 pos; uniform mat3 lightView; ';
const mvp='vec4 lightProject(vec3 p){return vec4(lightView*p*vec3(.83,.83,-.36),1.);}';
const depth=link(layout+mvp+'void main(){gl_Position=lightProject(pos);}','void main(){}');
const vs=layout+mvp+`
layout(location=1) in vec3 normal;
layout(location=2) in vec2 uv;
uniform mat3 view;uniform vec4 fit;uniform bool floorPass;
out vec3 P,N,S;out vec2 T;
void main(){
    vec3 q=view*pos;
    gl_Position=vec4((q.xy-fit.xy)*fit.zw,-.36*q.z,1.);
    P=pos; N=normal; T=uv; S=lightProject(pos).xyz*.5+.5;
}`;
const fs=`
in vec3 P,N,S;in vec2 T;
out vec4 rgba;
uniform vec3 eye,sun;
uniform sampler2D pigment,shadow;
uniform vec2 mr;
uniform bool clay,floorPass;
float occlusion(float slope) {
    if(any(lessThan(S.xy,vec2(.003)))||any(greaterThan(S.xy,vec2(.997))))return 0.;
    float sum=0.;
    for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
       vec2 d=vec2(float(i),float(j))*(floorPass?.0021:.00072);
       float z=texture(shadow,S.xy+d).r;
       sum+=smoothstep(.00015,.0013,S.z-z-.00036-.0012*slope);
    }
    return sum*.04;
}
void main(){
    if(floorPass){
        float contact=exp(-dot(P.xz*vec2(1.6,2.7),P.xz*vec2(1.6,2.7))*1.3);
        float castShade=occlusion(0.);
        rgba=vec4(.05,.135,.19,contact*.115+castShade*.145);
        return;
    }
    vec3 V=eye, n=normalize(N);
    if(dot(n,V)<0.)n=-n;
    vec3 paint=clay?vec3(.44,.47,.48):pow(texture(pigment,T).rgb,vec3(2.2));
    float metal=clay?.04:mr.x,rough=clay?.63:mr.y;
    vec3 R=reflect(-V,n);
    float facing=max(0.,dot(n,sun));
    float visibility=1.-.83*occlusion(1.-facing);
    float rim=pow(1.-max(0.,dot(n,V)),4.);
    vec3 ambient=mix(vec3(.34,.312,.29),vec3(.60,.70,.81),n.y*.5+.5);
    vec3 cold=vec3(.55,.73,1.);
    vec3 fresnel=mix(vec3(.045),paint,metal);
    vec3 env=mix(vec3(.085,.115,.15),vec3(.82,.9,1.),smoothstep(-.18,.4,R.y));
    float strip=pow(max(dot(R,normalize(vec3(-.6,.85,.35))),0.),mix(28.,5.,rough));
    float spec=pow(max(dot(n,normalize(V+sun)),0.),mix(145.,12.,rough*rough));
    vec3 L=paint*(ambient+vec3(1.09,1.,.84)*visibility*facing+.26*cold*max(0.,dot(n,normalize(vec3(-.6,.17,-.8)))))*(1.-metal*.39);
    L+=fresnel*((.69-rough*.52)*env+strip*(.87-rough)+spec*visibility*(2.-rough));
    L+=rim*(.05+.23*(1.-rough))*cold;
    if(!clay&&mr.y<.2)L+=env*.13+vec3(.12,.21,.27)*smoothstep(.35,.9,R.y);
    L=L/(.96+.185*L);
    rgba=vec4(pow(max(L,vec3(0.)),vec3(.45455)),1.);
}`;
const program=link(vs,fs);
const loc=(p,key)=>gl.getUniformLocation(p,key);
function buffer(target,array){
  const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,array,gl.STATIC_DRAW);return b;
}
function attribute(i,size,array){
  const b=buffer(gl.ARRAY_BUFFER,array);gl.enableVertexAttribArray(i);
  gl.vertexAttribPointer(i,size,gl.FLOAT,false,0,0);return b;
}
function unit(v){return v.map(x=>x/Math.hypot(...v))}
function cross([a,b,c],[x,y,z]){return [b*z-c*y,c*x-a*z,a*y-b*x]}
function matrix(eye){
  const r=unit(cross([0,1,0],eye)),u=cross(eye,r);
  return [r[0],u[0],eye[0],r[1],u[1],eye[1],r[2],u[2],eye[2]];
}
const sun=unit([.63,1.55,.81]),lightView=matrix(sun);
const shadow=gl.createTexture(),size=2048;
gl.bindTexture(gl.TEXTURE_2D,shadow);
gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
for(const v of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,v,gl.NEAREST);
const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadow,0);
gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow target incomplete');
gl.bindFramebuffer(gl.FRAMEBUFFER,null);
gl.enable(gl.DEPTH_TEST);
let mesh=null,idx=0,mode='near',view='front',yaw=41,pitch=21,zoom=1,ticket=0;
function dispose(m){
    for(const p of m.parts){gl.deleteVertexArray(p.vao);p.buffers.forEach(b=>gl.deleteBuffer(b))}
    gl.deleteTexture(m.texture);gl.deleteVertexArray(m.floor);gl.deleteBuffer(m.plane);
}
async function read(name){
  const text=atob(window.F16_GLB[name]);
  const bin=new Uint8Array(text.length);for(let i=0;i<text.length;i++)bin[i]=text.charCodeAt(i);
  const len=new DataView(bin.buffer).getUint32(12,true),offset=28+len;
  const doc=JSON.parse(new TextDecoder().decode(bin.subarray(20,20+len)));
  function data(id){
    const a=doc.accessors[id],v=doc.bufferViews[a.bufferView];
    const C={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
    return new C(bin.buffer,offset+v.byteOffset,v.byteLength/C.BYTES_PER_ELEMENT);
  }
  const v=doc.bufferViews[doc.images[0].bufferView];
  const png=bin.slice(offset+v.byteOffset,offset+v.byteOffset+v.byteLength);
  const bitmap=await createImageBitmap(new Blob([png],{type:'image/png'}));
  const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);
  bitmap.close();gl.generateMipmap(gl.TEXTURE_2D);
  let low=1;
  const parts=doc.meshes[0].primitives.map(p=>{
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const a=p.attributes,pt=data(a.POSITION),ind=data(p.indices);
    const buffers=[attribute(0,3,pt),attribute(1,3,data(a.NORMAL)),attribute(2,2,data(a.TEXCOORD_0)),buffer(gl.ELEMENT_ARRAY_BUFFER,ind)];
    for(let i=1;i<pt.length;i+=3)low=Math.min(low,pt[i]);
    const s=doc.materials[p.material].pbrMetallicRoughness;
    return {vao,buffers,pt,count:ind.length,original:p.extras.originalIndexCount,type:doc.accessors[p.indices].componentType,mr:[s.metallicFactor,s.roughnessFactor]};
  });
  const floor=gl.createVertexArray();gl.bindVertexArray(floor);const h=low-.003;
  const plane=attribute(0,3,new Float32Array([-4,h,-4,-4,h,4,4,h,4,4,h,-4]));
  return {name,texture,parts,floor,plane};
}

function draw(){
  if(!mesh||mesh.name!==entries[idx][0]+'-'+(mode==='far'?'far':'near'))return;
  const ratio=Math.min(window.devicePixelRatio||1,2);
  const w=Math.round(cv.clientWidth*ratio),h=Math.round(cv.clientHeight*ratio);
  if(!w||!h)return;
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
  const az=yaw*Math.PI/180, el=pitch*Math.PI/180;
  const eye=[Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)],cam=matrix(eye);
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
  for(const {pt} of mesh.parts)for(let i=0;i<pt.length;i+=3){
    const x=pt[i],y=pt[i+1],z=pt[i+2];
    const u=cam[0]*x+cam[3]*y+cam[6]*z,v=cam[1]*x+cam[4]*y+cam[7]*z;
    l=Math.min(l,u);r=Math.max(r,u);b=Math.min(b,v);t=Math.max(t,v);
  }
  const scale=Math.min(w*.83/(r-l),h*.685/(t-b))*zoom;
  const fit=[(l+r)*.5,(b+t)*.5+h*.043/scale,scale*2/w,scale*2/h];
  let tris=0;
  for(const active of [depth,program]){
    const shadowPass=active===depth;
    gl.bindFramebuffer(gl.FRAMEBUFFER,shadowPass?fb:null);
    gl.viewport(0,0,shadowPass?size:w,shadowPass?size:h);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(active);
    gl.uniformMatrix3fv(loc(active,'lightView'),false,lightView);
    if(!shadowPass){
      gl.uniformMatrix3fv(loc(active,'view'),false,cam);gl.uniform3fv(loc(active,'eye'),eye);
      gl.uniform3fv(loc(active,'sun'),sun);gl.uniform4fv(loc(active,'fit'),fit);
      gl.uniform1i(loc(active,'clay'),mode==='base');
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,mesh.texture);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,shadow);
      gl.uniform1i(loc(active,'pigment'),0);gl.uniform1i(loc(active,'shadow'),1);
      if(pitch>5&&pitch<78){
          gl.uniform1i(loc(active,'floorPass'),1);gl.bindVertexArray(mesh.floor);
          gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
          gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
          gl.drawArrays(gl.TRIANGLE_FAN,0,4);gl.disable(gl.BLEND);
      }
      gl.uniform1i(loc(active,'floorPass'),0);
    }
    for(const part of mesh.parts){
      const count=mode==='base'?part.original:part.count;
      if(!shadowPass){gl.uniform2fv(loc(active,'mr'),part.mr);tris+=count/3}
      gl.bindVertexArray(part.vao);gl.drawElements(gl.TRIANGLES,count,part.type,0);
    }
  }
  gl.bindVertexArray(null);
  if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL draw failed');
  $('#stat').textContent=tris.toLocaleString('en-US')+' TRI   /   '+(view==='orbit'?'ORBIT':view.toUpperCase());
  cv.dataset.frame=[entries[idx][0],mode,view,tris].join('/');
}
function panel(){
  const [id,year,name,cn,note]=entries[idx];
  $('#pick').value=idx;
  $('#index').textContent='F16     /     0'+(idx+1)+'  —  08     ·     '+year;
  $('#title').textContent=name;$('#badge').textContent=labels[mode];
  $('#sub').textContent=mode==='base'?'改编前':cn;
  $('#note').textContent=mode==='base'?'v0 无同型外观。此处为授权源网格去除原贴图后的灰模。':note;
  for(const key of ['mode','view'])document.querySelectorAll('[data-'+key+']').forEach(el=>el.setAttribute('aria-pressed',el.dataset[key]===(key==='mode'?mode:view)));
}
function issue(err){$('#error').textContent=err.message;console.error(err)}
async function select(i,m){
  idx=(i+entries.length)%entries.length;mode=m;
  const current=++ticket;delete cv.dataset.frame;
  const file=entries[idx][0]+'-'+(mode==='far'?'far':'near');
  if(mesh?.name!==file){
      const next=await read(file);
      if(current!==ticket){dispose(next);return}
      if(mesh)dispose(mesh);mesh=next;
  }
  panel();draw();
}
function setView(name){view=name;[yaw,pitch]=views[view];zoom=1;panel();draw()}
$('#pick').onchange=e=>select(+e.target.value,mode).catch(issue);
$('#prev').onclick=()=>select(idx-1,mode).catch(issue);
$('#next').onclick=()=>select(idx+1,mode).catch(issue);
for(const el of document.querySelectorAll('[data-mode]'))el.onclick=()=>select(idx,el.dataset.mode).catch(issue);
for(const el of document.querySelectorAll('[data-view]'))el.onclick=()=>setView(el.dataset.view);
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId)};
cv.onpointermove=e=>{if(cv.hasPointerCapture(e.pointerId)){
  yaw-=e.movementX*.4;pitch=Math.max(-79,Math.min(89.98,pitch+e.movementY*.36));view='orbit';panel();draw();
}};
cv.onwheel=e=>{e.preventDefault();zoom=Math.min(3,Math.max(.45,zoom*Math.exp(-e.deltaY*.001)));draw()};
cv.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();select(idx+(e.key==='ArrowRight'?1:-1),mode).catch(issue)}};
cv.addEventListener('webglcontextlost',()=>issue(Error('WebGL 上下文已丢失，请重新打开预览。')));
window.addEventListener('resize',draw);
await select(0,'near');
})().catch(err=>{document.querySelector('#error').textContent=err.message;console.error(err)});

