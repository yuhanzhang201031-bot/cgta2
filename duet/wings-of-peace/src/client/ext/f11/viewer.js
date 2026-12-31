/* Standalone art viewer. No game imports or online resources. */
(() => {
'use strict';
const el=id=>document.getElementById(id);
const canvas=el('art');
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const unit=a=>a.map(x=>x/Math.hypot(...a));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const views={hero:[-50,33],top:[180,90],side:[90,0],front:[0,0],rear:[137,23],bottom:[180,-90]};
const lamps=[['PORCELAIN',[-.48,.86,-.42]],['SUNDOWN',[.9,.52,.4]],['SKYLIGHT',[.12,-.85,-.38]]];
let az,elv,zoom,level,view,mode,light,mask,drawing;
const rad=Math.PI/180;
function fail(e){el('fault').hidden=false;el('fault').textContent='预览无法启动，请检查 WebGL 2 支持。 '+String(e);throw e}
const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,preserveDrawingBuffer:true});
if(!gl) fail('WebGL 2');
const vertex=`#version 300 es
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
uniform mat3 basis;
uniform vec4 frame;
out vec3 N,P;
void main(){
  N=normal; P=pos;
  vec3 q=basis*pos;
  gl_Position=vec4((q.xy-frame.xy)*frame.zw, -q.z/16., 1.);
}`;
const frag=`#version 300 es
precision highp float;
in vec3 N,P;
out vec4 pixel;
uniform vec3 eye,albedo,emit,light;
uniform mat3 shadowBasis;
uniform sampler2D shadowTex;
uniform vec2 finish;
uniform int mode;
uniform bool silhouette;
float shadow(vec3 n){
  vec3 q=shadowBasis*(P+n*.012);
  vec2 uv=q.xy/14.+.5;
  float z=.5-q.z/32.-.00045-.0023*pow(1.-clamp(dot(n,light),0.,1.),2.);
  float visibility=0.;
  for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++)
    visibility+=step(z,texture(shadowTex,uv+vec2(float(i),float(j))/1536.).r);
  return visibility/25.;
}
float lobe(vec3 r,vec3 dir,float k){
  return pow(max(0.,dot(r,normalize(dir))),k);
}
float hash(vec2 p){
 vec3 h=fract(vec3(p.xyx)*.1031);
 h+=dot(h,h.yzx+33.33);
 return fract((h.x+h.y)*h.z);
}
void main(){
 if(silhouette){pixel=vec4(.9,.94,.98,1.);return;}
 vec3 n=normalize(N),v=eye,r=reflect(-v,n);
 float metal=finish.x,rough=finish.y;
 float facing=clamp(dot(v,n),0.,1.);
 float fres=pow(1.-facing,3.3);
 float lambert=max(0.,dot(n,light)),occ=shadow(n);
 vec3 white=mode==1?vec3(1.32,.84,.54):mode==2?vec3(.78,.94,1.12):vec3(1.07,1.,.935);
 vec3 sky=mode==1?vec3(.56,.69,1.):vec3(.74,.9,1.08);
 vec3 base=pow(albedo,vec3(2.2));
 float upness=mode==2?-n.y:n.y;
 vec3 hemi=mix(vec3(.5,.63,.77),sky*(.44+.12*max(0.,n.z)),.5+.5*upness);
 float seam=1.-.23*exp(-pow(abs(abs(P.x)-1.22)*4.,2.))*smoothstep(-2.8,-1.,P.z)*(1.-smoothstep(1.5,3.,P.z));
 vec3 fill=hemi*(.64+.36*occ)*seam;
 vec3 col=base*(fill+white*lambert*(.09+occ*.95))*(1.-metal*.43);
 vec3 reflection=mix(vec3(.047),base,metal);
 float soft=lobe(r,light,3.2/(rough*rough));
 vec3 rimDirection=mode==1?vec3(-.8,.25,-.4):vec3(.71,.43,.62);
 float strip=smoothstep(.78,.98,dot(normalize(vec3(r.x,.04,r.z)),normalize(vec3(-.3,.04,.8))))*
    smoothstep(.01,.13,r.y)*(1.-smoothstep(.14,.21,r.y));
 float studio=lobe(r,rimDirection,18.)*2.8 + lobe(r,vec3(-.73,.16,.6),36.)*1.9;
 col+=reflection*(soft*white*(1.8/rough)*occ+sky*(studio*.92+(.11+.19*r.y*r.y))*(.53+.47*occ));
 col+=mix(sky,white,.52)*strip*max(0.,.48-rough)*1.5*occ;
 col+=sky*(.31+.46*metal)*fres*(.42+.58*max(n.y,0.));
 if(rough<.17){
   float band=smoothstep(-.04,.06,r.y);
   col+=mix(vec3(.006,.027,.066),vec3(.042,.21,.3),band)*(.65+fres);
   col+=vec3(.56,.95,1.)*smoothstep(.76,.83,r.y)*(1.-smoothstep(.84,.89,r.y))*.98;
   col+=vec3(1.,.53,.2)*pow(1.-abs(r.y-.04)*.45,54.)*.74;
 }
 col+=emit*.66;
 col=col*(1.+col*.23)/(1.+col*.83);
 vec3 srgb=pow(max(col,vec3(0.)),vec3(1./2.2));
 pixel=vec4(srgb+(hash(gl_FragCoord.xy)-.5)*.012,1.);
}`;
function link(fs){
 const p=gl.createProgram();
 for(const [kind,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fs]]){
   const s=gl.createShader(kind);
   gl.shaderSource(s,src);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))fail(gl.getShaderInfoLog(s));
   gl.attachShader(p,s);gl.deleteShader(s);
 }
 gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))fail(gl.getProgramInfoLog(p));
 return p;
}
const program=link(frag);
const depthProgram=link('#version 300 es\nprecision highp float;void main(){}');
const tex=gl.createTexture(),buffer=gl.createFramebuffer();
gl.bindTexture(gl.TEXTURE_2D,tex);
gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,1536,1536);
for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);
gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)fail('depth');
gl.bindFramebuffer(gl.FRAMEBUFFER,null);
gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
function prepare(m) {
 for(const p of m.parts) {
   p.vao=gl.createVertexArray();gl.bindVertexArray(p.vao);
   for(const [i,arr] of [p.positions,p.normals,p.indices].entries()){
     const dest=i===2?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER;
     gl.bindBuffer(dest,gl.createBuffer());gl.bufferData(dest,arr,gl.STATIC_DRAW);
     if(i!==2){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,0,0)}
   }
   gl.bindVertexArray(null);
 }
 return m;
}
const cache=new Map();
function model(l){if(!cache.has(l))cache.set(l,prepare(WopF11Tidefold.build(l)));return cache.get(l)}
const matrix=(x,y,z)=>[x[0],y[0],z[0],x[1],y[1],z[1],x[2],y[2],z[2]];
function renderPass(p,m,basis,frame,setup){
 gl.useProgram(p);
 const loc=k=>gl.getUniformLocation(p,k);
 gl.uniformMatrix3fv(loc('basis'),false,basis);
 gl.uniform4fv(loc('frame'),frame);
 setup?.(loc);
 for(const part of m.parts) {
   if(setup){
     const [color,met,rough,emit]=m.materials[part.name];
     gl.uniform3fv(loc('albedo'),rgb(color));
     gl.uniform2f(loc('finish'),met,rough);
     gl.uniform3fv(loc('emit'),rgb(emit||'#000000'));
   }
   gl.bindVertexArray(part.vao);
   gl.drawElements(gl.TRIANGLES,part.indices.length,part.indices.BYTES_PER_ELEMENT===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT,0);
 }
 gl.bindVertexArray(null);
}
let shadowKey='';
function draw(){
 drawing=false;
 const dpr=Math.min(2,window.devicePixelRatio||1);
 const w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);
 if(!w||!h)return;
 if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
 const a=az*rad,b=elv*rad;
 const eye=[Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b)];
 const x=[-Math.cos(a),0,-Math.sin(a)],y=cross(eye,x);
 const [lamp,l]=lamps[light],sun=unit(l),sx=unit(cross([0,1,0],sun)),sy=cross(sun,sx);
 const sm=matrix(sx,sy,sun),m=model(level);
 if(shadowKey!==light+level){
   gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);gl.viewport(0,0,1536,1536);
   gl.clear(gl.DEPTH_BUFFER_BIT);
   renderPass(depthProgram,m,sm,[0,0,1/7,1/7]);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   shadowKey=light+level;
 }
 let left=10,right=-10,low=10,high=-10;
 for(const p of model('far').parts){
   const q=p.positions;
   for(let j=0;j<q.length;j+=3){
     const r=x[0]*q[j]+x[2]*q[j+2],s=y[0]*q[j]+y[1]*q[j+1]+y[2]*q[j+2];
     left=Math.min(left,r);right=Math.max(right,r);low=Math.min(low,s);high=Math.max(high,s);
   }
 }
 const size=zoom*Math.min(1.60*w/(right-left),1.60*h/(high-low));
 gl.viewport(0,0,w,h);
 gl.clearColor(0,0,0,0);
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 renderPass(program,m,matrix(x,y,eye),[(left+right)*.5,(low+high)*.5,size/w,size/h],loc=>{
   gl.uniformMatrix3fv(loc('shadowBasis'),false,sm);
   gl.uniform3fv(loc('eye'),eye);gl.uniform3fv(loc('light'),sun);
   gl.uniform1i(loc('mode'),light);gl.uniform1i(loc('silhouette'),mask?1:0);
   gl.uniform1i(loc('shadowTex'),0);
 });
 el('angle').textContent=view.toUpperCase();
 el('lamp').textContent=lamp;
 el('stats').textContent=level.toUpperCase()+'  /  '+m.triangles.toLocaleString('en-US')+' TRI';
 el('edition').textContent=mode==='audit'?'02 / F11 · 新增':'F11 / 01';
 const err=gl.getError();
 if(err!==gl.NO_ERROR) fail('GL '+err);
 canvas.dataset.render=[view,level,mode,light,mask?'mask':'lit'].join('-');
}
function schedule(){if(!drawing){drawing=true;requestAnimationFrame(draw)}}
function update(){
 el('audit').hidden=mode!=='audit';
 el('mask').setAttribute('aria-pressed',String(mask));
 for(const [key,v] of [['view',view],['lod',level],['mode',mode]]){
   for(const btn of document.querySelectorAll('[data-'+key+']')) btn.setAttribute('aria-pressed',String(btn.dataset[key]===v));
 }
 schedule();
}
function pose(k){view=k;[az,elv]=views[k];zoom=1;update()}
function reset(){light=0;level='near';mask=false;mode='studio';pose('hero')}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>pose(b.dataset.view));
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;update()});
document.querySelectorAll('[data-lod]').forEach(b=>b.onclick=()=>{level=b.dataset.lod;update()});
el('light').onclick=()=>{light=(light+1)%lamps.length;update()};
el('mask').onclick=()=>{mask=!mask;update()};
el('reset').onclick=canvas.ondblclick=reset;
function drag(dx,dy){az+=dx;elv=Math.max(-90,Math.min(90,elv+dy));view='orbit';update()}
let last;
canvas.onpointerdown=e=>{last=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
canvas.onlostpointercapture=()=>{last=null};
canvas.onpointermove=e=>{if(last){drag((last[0]-e.clientX)*.41,(e.clientY-last[1])*.41);last=[e.clientX,e.clientY]}};
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.45,Math.min(3,zoom*Math.exp(-e.deltaY*.001)));schedule()},{passive:false});
canvas.onkeydown=e=>{const move={ArrowDown:[0,-7],ArrowUp:[0,7],ArrowLeft:[-7,0],ArrowRight:[7,0]}[e.key];if(move){e.preventDefault();drag(...move)}};
new ResizeObserver(schedule).observe(canvas);
reset();
})();
