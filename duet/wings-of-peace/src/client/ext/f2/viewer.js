/* Independent offline WebGL 2 art viewer. Loads no game modules. */
(() => {
'use strict';
const $=s=>document.querySelector(s), canvas=$('canvas');
const api=globalThis[Symbol.for('wop.f2.art.v1')];
const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
if(!gl){ $('#alert').textContent='此浏览器未启用 WebGL 2，无法预览。';return; }
const vertex=`#version 300 es
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec2 uv;
uniform vec3 xaxis,yaxis,eye;
uniform vec4 frame;
out vec3 N,P;
out vec2 U;
void main(){
  N=n;P=p;U=uv;
  vec2 xy=vec2(dot(xaxis,p),dot(yaxis,p));
  gl_Position=vec4((xy-frame.xy)*frame.zw,-dot(eye,p)*.135,1.);
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 N,P;
in vec2 U;
uniform sampler2D atlas;
uniform vec3 paint, eye;
uniform int type;
out vec4 dst;
float soft(vec3 a, vec3 b, float x){return pow(max(dot(a,normalize(b)),0.),x);}
void main(){
  vec3 n=normalize(N);
  if(dot(eye,n)<0.) n=-n;
  vec3 reflected=reflect(-eye,n);
  vec3 color=type==1?texture(atlas,U).rgb:paint;
  vec3 key=normalize(vec3(.48,.86,.56)), fill=normalize(vec3(-.52,.18,-.9));
  float edge=pow(1.-clamp(dot(n,eye),0.,1.),3.);
  vec3 light=vec3(.62,.69,.77)+vec3(.18,.155,.124)*n.y;
  light+=vec3(.38,.32,.25)*max(dot(n,key),0.);
  light+=vec3(.09,.13,.16)*max(dot(n,fill),0.);
  light+=vec3(.12,.1,.074)*max(dot(n,vec3(.87,0.,.05)),0.);
  float gleam=soft(reflected,key,38.)+.46*soft(reflected,fill,27.);
  float strip=smoothstep(.50,.58,reflected.y)*(1.-smoothstep(.81,.92,reflected.y));
  vec3 lit=color*light+vec3(.94,.96,.97)*(gleam*.12+edge*.079+strip*.027);
  if(type==2){
    float horizon=smoothstep(-.16,.12,reflected.y);
    vec3 sky=mix(vec3(.065,.116,.14),vec3(.27,.50,.64),horizon);
    sky=mix(sky,vec3(.075,.18,.29),smoothstep(.00,.91,reflected.y));
    sky+=vec3(.45,.52,.57)*strip*.85;
    sky+=vec3(.69,.57,.40)*soft(reflected,vec3(.2,.8,.6),10.);
    float rim=.2+.8*pow(1.-abs(dot(n,eye)),2.);
    lit=sky*(.68+rim*.47)+vec3(.7,.86,.91)*soft(reflected,key,103.);
  }else if(type==3){
    lit=lit*.91+(.11*strip+.2*gleam)*vec3(.99,.91,.85);
  }else if(type==4){lit=color;}
  dst=vec4(lit,1.);
}`;
function shader(type,src){
  const o=gl.createShader(type);gl.shaderSource(o,src);gl.compileShader(o);
  if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o;
}
const program=gl.createProgram();
for(const [k,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
  const o=shader(k,code);gl.attachShader(program,o);gl.deleteShader(o);
}
gl.linkProgram(program);
if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
const u=Object.fromEntries(['xaxis','yaxis','eye','frame','atlas','type','paint'].map(k=>[k,gl.getUniformLocation(program,k)]));
const fallback=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,fallback);
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
const presets={studio:[53,28],top:[90,90],side:[90,0],front:[0,0],rear:[138,19]};
const swatches={q5:['#b1a46a','#5a704e','#385346'],jh7:['#cedad9','#92a5b7','#485f77'],jf17:['#afbec6','#658191','#075745']};
let id='q5',lod='near',view='studio',az=53,el=28,zoom=1,empty=false;
let pieces=[],bounds=[],triangles=0,request=0;
const unit=Math.PI/180, vec=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function rebuild(){
  for(const p of pieces){p.buffers.forEach(b=>gl.deleteBuffer(b));gl.deleteVertexArray(p.vao);if(p.img)gl.deleteTexture(p.img);}
  pieces=[];triangles=0;bounds=[];
  if(empty)return;
  const scene=api.build(id,lod);
  for(const part of scene.parts){
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);const buffers=[];
    function send(target,data){
      const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);buffers.push(b);
    }
    [part.position,part.normal,part.uv].forEach((attr,n)=>{
      if(!attr.every(Number.isFinite))throw Error('Geometry contains invalid coordinates');
      send(gl.ARRAY_BUFFER,attr);gl.enableVertexAttribArray(n);gl.vertexAttribPointer(n,n===2?2:3,gl.FLOAT,false,0,0);
    });
    for(let i=0;i<part.position.length;i+=3)bounds.push([part.position[i],part.position[i+1],part.position[i+2]]);
    send(gl.ELEMENT_ARRAY_BUFFER,part.index);
    let img=null;
    if(part.image){
      img=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,img);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,part.image);
      gl.generateMipmap(gl.TEXTURE_2D);
      for(const w of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,w,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      part.image.width=1;part.image.height=1;
    }
    const type=img?1:part.material==='glass'?2:['rim','metal','dull'].includes(part.material)?3:['green','red'].includes(part.material)?4:0;
    pieces.push({vao,img,buffers,type,color:[16,8,0].map(sh=>((part.color>>sh)&255)/255),n:part.index.length});
    triangles+=part.index.length/3;
  }
  gl.bindVertexArray(null);
}
function draw(){
  request=0;
  const dpi=Math.min(2,window.devicePixelRatio||1),w=Math.round(canvas.clientWidth*dpi),h=Math.round(canvas.clientHeight*dpi);
  if(w!==canvas.width||h!==canvas.height){canvas.width=Math.max(1,w);canvas.height=Math.max(1,h);}
  gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  if(empty||!w||!h)return;
  const a=az*unit,e=el*unit,{sin,cos}=Math;
  const xaxis=[cos(a),0,-sin(a)],yaxis=[-sin(e)*sin(a),cos(e),-sin(e)*cos(a)],eye=[cos(e)*sin(a),sin(e),cos(e)*cos(a)];
  gl.uniform3fv(u.xaxis,xaxis);gl.uniform3fv(u.yaxis,yaxis);gl.uniform3fv(u.eye,eye);
  let l=1e3,r=-1e3,t=-1e3,b=1e3;
  for(const p of bounds){const x=vec(p,xaxis),y=vec(p,yaxis);l=Math.min(l,x);r=Math.max(r,x);t=Math.max(t,y);b=Math.min(b,y);}
  const portrait=w/h<1, topView=view==='top';
  const scale=Math.min(w*(portrait?.92:view==='rear'?.744:.796)/(r-l),h*(portrait?.52:topView?.80:view==='rear'?.66:.74)/(t-b))*zoom;
  gl.uniform4f(u.frame,(l+r)/2,(t+b)/2+(portrait?.022:view==='rear'?.038:0)*h/scale,2*scale/w,2*scale/h);
  for(const p of pieces){
    gl.bindVertexArray(p.vao);gl.bindTexture(gl.TEXTURE_2D,p.img||fallback);
    gl.uniform3fv(u.paint,p.color);gl.uniform1i(u.type,p.type);gl.drawElements(gl.TRIANGLES,p.n,gl.UNSIGNED_SHORT,0);
  }
  gl.bindVertexArray(null);
  const error=gl.getError();if(error!==gl.NO_ERROR)throw Error('WebGL '+error);
}
function schedule(){if(!request)request=requestAnimationFrame(draw);}
function press(container,value){for(const node of $(container).querySelectorAll('button'))node.setAttribute('aria-pressed',String(node.dataset.value===value));}
function sync(reload=false){
  if(reload)rebuild();
  const i=api.catalog.findIndex(s=>s.id===id),m=api.catalog[i];
  $('#kicker').textContent='F2  /  0'+(i+1)+'     '+m.code;
  $('h2').textContent=m.title;$('#caption').textContent=m.caption;
  $('#mode').textContent=empty?'v0  目录核对':'F2  新增展品';
  $('#baseline').setAttribute('aria-pressed',String(empty));$('#baseline').textContent=empty?'返回展品':'对照 v0';
  $('#missing').hidden=!empty;$('#shade').hidden=empty||view==='top';$('#hint').hidden=empty;
  $('#paint').replaceChildren();const sw=document.createElement('i');
  const [x,y,z]=swatches[id];sw.style.background='linear-gradient(90deg,'+x+' 33%,'+y+' 33% 66%,'+z+' 66%)';
  $('#paint').append(sw,document.createTextNode(m.paint));
  $('#count').textContent=empty?'v0  /  974 files':(lod==='near'?'近景':'远景')+'   ·   '+triangles.toLocaleString('en-US')+' 三角面';
  press('#selection',id);press('#views',view);press('#detail',lod);
  canvas.dataset.state=[id,view,lod,empty?'v0':'f2'].join('/');
  draw();
}
function perspective(v){view=v;[az,el]=presets[v];zoom=1;empty=false;}
for(const model of api.catalog){
  const btn=document.createElement('button');btn.textContent=model.title;btn.dataset.value=model.id;
  btn.onclick=()=>{id=model.id;zoom=1;sync(true);};$('#selection').append(btn);
}
for(const b of $('#views').querySelectorAll('button'))b.onclick=()=>{const was=empty;perspective(b.dataset.value);sync(was);};
for(const b of $('#detail').querySelectorAll('button'))b.onclick=()=>{lod=b.dataset.value;empty=false;sync(true);};
$('#baseline').onclick=()=>{empty=!empty;sync(true);};
let drag;
canvas.onpointerdown=e=>{if(empty)return;drag=[e.clientX,e.clientY,az,el];canvas.setPointerCapture(e.pointerId);};
function orbit(a,e){az=a;el=Math.min(90,Math.max(-89,e));view='free';press('#views','free');$('#shade').hidden=true;canvas.dataset.state=[id,view,lod,'f2'].join('/');schedule();}
canvas.onpointermove=e=>{if(drag)orbit(drag[2]-(e.clientX-drag[0])*.4,drag[3]+(e.clientY-drag[1])*.36);};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=undefined;};
canvas.onwheel=e=>{if(empty)return;e.preventDefault();zoom=Math.max(.45,Math.min(3.5,zoom*Math.exp(-e.deltaY*.001)));schedule();};
canvas.ondblclick=()=>{const was=empty;perspective('studio');sync(was);};
canvas.onkeydown=e=>{
  if(e.key==='Home'){canvas.ondblclick();return;}
  if(empty)return;
  const d={ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,8],ArrowDown:[0,-8]}[e.key];
  if(d){e.preventDefault();orbit(az+d[0],el+d[1]);}
};
new ResizeObserver(schedule).observe(canvas);
sync(true);
})();
