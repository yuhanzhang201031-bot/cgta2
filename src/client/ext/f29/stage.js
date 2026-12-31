/* Self-contained WebGL 2 turntable. The scene only draws when its inputs change. */
'use strict';
function f29Stage(canvas) {
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:true});
 if(!gl) throw Error('此设备未提供 WebGL 2，请在支持硬件加速的浏览器打开预览。');
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), unit=a=>a.map(v=>v/Math.hypot(...a)),
   cross=([x,y,z],[X,Y,Z])=>[y*Z-z*Y,z*X-x*Z,x*Y-y*X],
   view=(a,e)=>[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)];
 function basis(dir) {
   const x=unit(cross([0,1,0],dir)),y=cross(dir,x);
   return [x,y,dir];
 }
 function compile(stage,src) {
   const s=gl.createShader(stage);
   gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src);
   gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
   return s;
 }
 function program(v,f) {
   const p=gl.createProgram();
   gl.attachShader(p,compile(gl.VERTEX_SHADER,v));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,f));
   gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   return p;
 }
 const light=`
 uniform mat3 sun;
 vec3 lightPos(vec3 pos) {
   return ((pos-vec3(0,1.22,0))*sun)*vec3(.216,.216,-.093);
 }`;
 const depth=program(light+`
 layout(location=0) in vec3 position;
 void main(){ gl_Position=vec4(lightPos(position),1.); }`,`void main(){}`);
 const main=program(`layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec3 paint;
 layout(location=3) in vec3 surface;
 uniform mat3 camera;
 uniform vec4 lens;
 out vec3 P,N,C,M;
 void main() {
   P=position;N=normal;C=paint;M=surface;
   vec3 v=P*camera;
   gl_Position=vec4((v.xy-lens.xy)*lens.zw,-v.z*.008,1.);
 }`,light+`
 uniform mat3 camera;
 uniform highp sampler2DShadow atlas;
 uniform bool ground,mono,night;
 uniform vec2 footprint;
 in vec3 P,N,C,M;
 out vec4 color;
 float shade(vec3 p,float r) {
   vec3 p0=lightPos(p)*.5+.5;
   if(any(greaterThan(abs(p0.xy-.5),vec2(.495))))return 1.;
   float hit=0.;
   vec2 v=vec2(.66,.75);
   for(int i=0;i<16;i++){
     v=mat2(-.7374,.6755,-.6755,-.7374)*v;
     hit+=texture(atlas,vec3(p0.xy+v*sqrt(float(i)+.5)*r,p0.z-.00028));
   }
   return hit/16.;
 }
 vec3 studio(vec3 n){
   vec3 r=reflect(-camera[2],n);
   vec3 env=mix(vec3(.11,.16,.22),vec3(.55,.82,1.),smoothstep(-.08,.54,r.y));
   env+=vec3(.73,.83,.91)*smoothstep(.83,.96,dot(r,normalize(vec3(-.24,.61,.83))));
   env+=vec3(1.3,1.12,.89)*smoothstep(.975,.997,abs(dot(r,normalize(vec3(.75,.46,.46)))));
   return env;
 }
 void main() {
   if(ground){
     float d=length(P.xz/footprint);
     float ao=exp(-1.32*d*d);
     float s=shade(P,.0031);
     vec2 lines=abs(fract(P.xz+.5)-.5)/max(fwidth(P.xz),vec2(.001));
     float grid=(1.-smoothstep(.0,1.1,min(lines.x,lines.y)))*exp(-.023*dot(P.xz,P.xz));
     vec3 g=night?vec3(.087,.136,.197):vec3(.875,.902,.916);
     g=mix(g,night?vec3(.039,.073,.125):vec3(.79,.838,.868),smoothstep(2.,14.,length(P.xz)));
     g+=(night?.026:-.028)*grid;
     g*=1.-.44*ao-(1.-s)*.188;
     color=vec4(g,1.);
     return;
   }
   if(mono){color=vec4(.092,.152,.22,1.);return;}
   vec3 n=normalize(N),v=camera[2],l=sun[2],b=normalize(vec3(-.32,.69,-.69));
   float fresnel=pow(1.-max(0.,dot(n,v)),4.);
   float shadow=shade(P+.008*n,.00061);
   float ndl=max(0.,dot(n,l));
   float rough=M.x,metal=M.y;
   float lightAmount=(night?.55:1.07)*ndl*shadow;
   vec3 hemi=mix(vec3(.211,.194,.189),vec3(.619,.724,.832),n.y*.5+.5);
   vec3 base=pow(C,vec3(2.2));
   vec3 rgb=base*(hemi*(night?.45:.91)+vec3(1.0,.926,.806)*lightAmount+
                      vec3(.36,.52,.66)*max(0.,dot(b,n)))*(1.-.37*metal);
   float spec=pow(max(0.,dot(normalize(v+l),n)),mix(170.,8.,rough))*shadow;
   vec3 F=mix(vec3(.042),base,metal);
   rgb+=(studio(n)*(1.-rough)*(.39+.61*shadow)+spec*3.)*mix(F,vec3(.58),fresnel);
   rgb+=vec3(.44,.79,1.)*fresnel*.136*max(0.,n.y+.52);
   rgb*=mix(.61,1.,smoothstep(.0,.82,P.y));
   rgb+=M.z*base*(night?2.32:1.09);
   color=vec4(pow(rgb/(.966+rgb*.178),vec3(.454545)),1.);
 }`);
 const size=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),1536);
 const atlas=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_2D,atlas);
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,size,size);
 for(const [name,val] of [[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],
    [gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],
    [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])
   gl.texParameteri(gl.TEXTURE_2D,name,val);
 const fb=gl.createFramebuffer();
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,atlas,0);
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('阴影缓冲区不可用');
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 const U=(p,k)=>gl.getUniformLocation(p,k);
 const sun=basis(unit([.625,1,.413])).flat();
 const vao=gl.createVertexArray(),buffer=gl.createBuffer();
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 for(let i=0;i<4;i++){
   gl.vertexAttribPointer(i,3,gl.FLOAT,false,48,i*12);gl.enableVertexAttribArray(i);
 }
 gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
 let current;
 function upload(model) {
   if(model===current)return;
   const stream=new Float32Array((6+model.triangles*3)*12);
   let cursor=0;
   for(const [x,z] of [[-1,-1],[-1,1],[1,1],[1,1],[1,-1],[-1,-1]]){
     stream.set([x*96,-.009,z*96],cursor);cursor+=12;
   }
   for(const g of model.groups) {
     const rgb=g.hex.match(/../g).map(s=>parseInt(s,16)/255);
     for(let i=0;i<g.positions.length;i+=3) {
       for(let j=0;j<3;j++){
         stream[cursor+j]=g.positions[i+j];stream[cursor+3+j]=g.normals[i+j];
         stream[cursor+6+j]=rgb[j];stream[cursor+9+j]=g.style[j];
       }
       cursor+=12;
     }
   }
   gl.bufferData(gl.ARRAY_BUFFER,stream,gl.STATIC_DRAW);
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
   gl.viewport(0,0,size,size);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(depth);
   gl.uniformMatrix3fv(U(depth,'sun'),false,sun);
   gl.drawArrays(gl.TRIANGLES,6,model.triangles*3);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   current=model;
 }
 function draw(model,reference,{angle,elev,night,mono,zoom}) {
   upload(model);
   const W=canvas.width,H=canvas.height;
   const axes=basis(view(angle,elev));
   let l=Infinity,r=-Infinity,t=-Infinity,b=Infinity;
   for(const {positions:p} of reference.groups)for(let i=0;i<p.length;i+=3) {
     const project=a=>a[0]*p[i]+a[1]*p[i+1]+a[2]*p[i+2];
     const x=project(axes[0]),y=project(axes[1]);
     l=Math.min(l,x);r=Math.max(r,x);t=Math.max(t,y);b=Math.min(b,y);
   }
   const s=zoom*1.54/Math.max((r-l)*H/W,(t-b));
   if(night)gl.clearColor(.039,.073,.125,1);else gl.clearColor(.79,.838,.868,1);
   gl.viewport(0,0,W,H);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(main);
   gl.uniformMatrix3fv(U(main,'camera'),false,axes.flat());
   gl.uniformMatrix3fv(U(main,'sun'),false,sun);
   gl.uniform4f(U(main,'lens'),(l+r)/2,(b+t)/2-.03/s,s*H/W,s);
   gl.uniform2f(U(main,'footprint'),reference.max[0]*.938,(reference.max[2]-reference.min[2])*.467);
   gl.uniform1i(U(main,'night'),night);gl.uniform1i(U(main,'mono'),mono);
   gl.uniform1i(U(main,'ground'),true);if(!mono)gl.drawArrays(gl.TRIANGLES,0,6);
   gl.uniform1i(U(main,'ground'),false);gl.drawArrays(gl.TRIANGLES,6,model.triangles*3);
   if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL 渲染失败');
 }
 return draw;
}

