/* F14 offline art viewer. WebGL 2, orthographic, redraw on input only. */
(() => {
  'use strict';
  const el=s=>document.getElementById(s), canvas=el('stage'),art=el('art').art;
  const fail=msg=>{el('error').className='show';el('error').textContent=msg};
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:false});
  if(!gl||!art){fail('请在支持 WebGL 2 的桌面浏览器中打开此目录的 index.html，并保留同目录下的两个脚本。');return}
  const basis=(yaw,pitch)=>{
    const t=yaw*Math.PI/180,s=pitch*Math.PI/180,x=Math.sin(t),z=Math.cos(t),h=Math.sin(s),v=Math.cos(s);
    return [z,-h*x,-v*x,0,v,-h,-x,-h*z,-v*z];
  };
  const glsl=(type,src)=>{
    const shader=gl.createShader(type);
    gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+src);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  function program(v,f){
    const p=gl.createProgram();
    gl.attachShader(p,glsl(gl.VERTEX_SHADER,v));gl.attachShader(p,glsl(gl.FRAGMENT_SHADER,f));
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p
  }
  const uniforms=`
    layout(location=0) in vec3 P;
    uniform mat3 camera,light;
    uniform vec3 scale;
    uniform vec3 focus;
    vec3 sun(vec3 p){return (light*p)*vec3(.155,.155,.107);}
    vec3 eye(vec3 p){return (camera*(p-focus))*scale;}
  `;
  const depth=program(uniforms+`void main(){gl_Position=vec4(sun(P),1.);}`,`void main(){}`);
  const scene=program(uniforms+`
    layout(location=1) in vec3 N;layout(location=2) in vec3 C;
    out vec3 n,albedo,shadow;
    void main(){n=N;albedo=C;shadow=sun(P+N*.006)*.5+.5;gl_Position=vec4(eye(P),1.);}`,`
    in vec3 n,albedo,shadow;
    uniform highp sampler2DShadow depthMap;
    uniform mat3 camera,light;
    uniform float metal,rough;
    out vec4 pixel;
    float visibility(float f){
      float v=0.;
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)
        v+=texture(depthMap,shadow+vec3(vec2(i,j)*.00054,-.00043-.00076*(1.-f)));
      return v/9.;
    }
    void main(){
      vec3 V=vec3(-camera[0].z,-camera[1].z,-camera[2].z);
      vec3 L=vec3(-light[0].z,-light[1].z,-light[2].z);
      vec3 N=normalize(n);vec3 R=reflect(-V,N);
      float nl=max(dot(N,L),0.),nv=max(dot(V,N),.003);
      float sun=visibility(nl);
      float edge=pow(1.-nv,3.4);
      vec3 hemi=mix(vec3(.31,.325,.37),vec3(.73,.843,1.01),.5+.5*N.y);
      vec3 base=albedo*(hemi*.724+vec3(1.09,1.025,.908)*nl*sun);
      float glint=pow(max(0.,dot(N,normalize(L+V))),mix(175.,16.,rough));
      float soft=pow(max(0.,dot(N,normalize(vec3(-.4,.35,-.9)))),4.);
      vec3 bounce=mix(vec3(.13,.15,.177),vec3(.711,.84,.99),smoothstep(-.38,.57,R.y));
      float strip=smoothstep(.53,.55,R.y)*(1.-smoothstep(.66,.685,R.y));
      vec3 spec=(bounce+strip*vec3(.66,.72,.764)*pow(1.-rough,3.))*
          (.053+.45*metal*metal+edge*.55)*(1.-rough*.85);
      vec3 color=base+spec+sun*glint*pow(1.-rough,2.)*.693+soft*albedo*.369+vec3(.09,.125,.14)*edge;
      color*=vec3(1.025,1.005,.987);
      color=color/(1.+max(vec3(0),color-.62)*.84);
      pixel=vec4(pow(max(color,vec3(.0001)),vec3(.454545)),1.);
    }`);
  const shadow=program(uniforms+`
    void main(){
      vec3 p=P;
      p.xz-=vec2(.215,.096)*(P.y+1.32);
      p.y=-1.32;
      gl_Position=vec4(eye(p),1.);
    }`,`out vec4 pixel;void main(){pixel=vec4(.12,.195,.256,.119);}`);
  const tex=gl.createTexture(),fb=gl.createFramebuffer(),S=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE));
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,S,S);
  for(const [key,val] of [['TEXTURE_MIN_FILTER','LINEAR'],['TEXTURE_MAG_FILTER','LINEAR'],
    ['TEXTURE_WRAP_S','CLAMP_TO_EDGE'],['TEXTURE_WRAP_T','CLAMP_TO_EDGE'],
    ['TEXTURE_COMPARE_MODE','COMPARE_REF_TO_TEXTURE'],['TEXTURE_COMPARE_FUNC','LEQUAL']])
    gl.texParameteri(gl.TEXTURE_2D,gl[key],gl[val]);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow target unavailable');
  const presets={studio:[51,21,1],side:[90,0,1],top:[90,90,1],rear:[143,17,1],detail:[59,6,2.73]};
  let id='y20',lod='near',view='studio',yaw=51,pitch=21,zoom=1,focus=[.58,1.276,-.462],draws=[],queued=false;
  const sun=basis(36,54);
  function render(p,matrix,scale){
    gl.useProgram(p);
    const loc=k=>gl.getUniformLocation(p,k);
    gl.uniformMatrix3fv(loc('light'),false,sun);
    gl.uniformMatrix3fv(loc('camera'),false,matrix);
    gl.uniform3fv(loc('scale'),scale);gl.uniform3fv(loc('focus'),focus);
    for(const d of draws){
      gl.bindVertexArray(d.vao);gl.uniform1f(loc('rough'),d.rough);gl.uniform1f(loc('metal'),d.metal);
      gl.drawElements(gl.TRIANGLES,d.count,d.type,0);
    }
  }
  function draw(){
    queued=false;
    let w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    const m=basis(yaw,pitch),span=Math.max(12.67, (view==='top'?15.2:10.42)*w/h)/zoom,scale=[2/span,2*w/h/span,.061];
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);
    if(pitch>7&&pitch<58&&view!=='detail')render(shadow,m,scale);
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
    gl.bindTexture(gl.TEXTURE_2D,tex);render(scene,m,scale);
    const e=gl.getError();if(e)throw Error('WebGL '+e);
    canvas.dataset.frame=[id,lod,view].join('/');
  }
  function redraw(){if(!queued){queued=true;requestAnimationFrame(draw)}}
  function status(){
    const i=art.ids.indexOf(id);
    el('seq').textContent='0'+(i+1)+'   /   03     ·     '+art.labels[i][1];
    el('title').textContent=art.labels[i][0];
    el('desc').textContent=['宽体肩背 · 斜切尾标','上翘翼尖 · 琥珀色带','双层前窗 · 海蓝腰线'][i];
    el('stats').innerHTML=(lod==='near'?'NEAR':'FAR')+' &nbsp; / &nbsp; LOD '+(lod==='near'?0:1)
      +'<br>'+draws.reduce((n,d)=>n+d.count/3,0).toLocaleString('en-US')+' TRI';
    for(const b of document.querySelectorAll('button'))b.setAttribute('aria-pressed',
      String(b.dataset.id===id||b.dataset.lod===lod||b.dataset.v===view));
    redraw();
  }
  function upload(){
    for(const d of draws){gl.deleteVertexArray(d.vao);d.buffers.forEach(b=>gl.deleteBuffer(b))}
    draws=art.build(id,lod).map(b=>{
      const vao=gl.createVertexArray(),buffers=[];
      gl.bindVertexArray(vao);
      for(const [i,data] of [b.pos,b.nor,b.col,b.idx].entries()){
        const target=i===3?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER,buf=gl.createBuffer();
        buffers.push(buf);gl.bindBuffer(target,buf);gl.bufferData(target,data,gl.STATIC_DRAW);
        if(i!==3){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,i===2?gl.UNSIGNED_BYTE:gl.FLOAT,i===2,0,0)}
      }
      return {vao,buffers,count:b.idx.length,rough:b.rough,metal:b.metal,
        type:b.idx.BYTES_PER_ELEMENT===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT}
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,S,S);
    gl.bindTexture(gl.TEXTURE_2D,null);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
    gl.clear(gl.DEPTH_BUFFER_BIT);render(depth,sun,[1,1,1]);status();
  }
  function preset(v){
    view=v;[yaw,pitch,zoom]=presets[v];
    focus=({studio:[.58,1.276,-.462],detail:[0,.168,3.018],top:[0,0,-.16],rear:[-.72,.37,-.52],side:[0,1.021,-.16]})[v];
    status();
  }
  for(const b of document.querySelectorAll('button'))b.onclick=()=>{
    if(b.dataset.v)preset(b.dataset.v);
    else {id=b.dataset.id||id;lod=b.dataset.lod||lod;upload()}
  };
  const pointers=new Map(),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])};
  canvas.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    const [x,y]=pointers.get(e.pointerId);
    if(pointers.size>1){
      const [a,b]=[...pointers].find(([k])=>k!==e.pointerId)[1];
      zoom=clamp(zoom*Math.hypot(e.clientX-a,e.clientY-b)/Math.max(1,Math.hypot(x-a,y-b)),.55,5);
    }else{
      yaw-=(e.clientX-x)*.35;pitch=clamp(pitch+(e.clientY-y)*.31,-88,90);
    }
    pointers.set(e.pointerId,[e.clientX,e.clientY]);view='custom';status();
  };
  canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
  canvas.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-.0013*e.deltaY),.55,5);redraw()};
  canvas.ondblclick=()=>preset('studio');
  window.addEventListener('resize',redraw);
  canvas.addEventListener('webglcontextlost',()=>fail('显示上下文已中断，请重新打开本页。'));
  upload();
})();
