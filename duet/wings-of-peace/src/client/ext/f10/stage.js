/* Standalone WebGL2 display. Nothing outside F10 is imported. */
(() => {
  'use strict'
  const api=globalThis.WingsF10
  const $=id=>document.getElementById(id)
  const canvas=$('stage'), shade=$('shade'), label=$('name')
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:true})
  if(!gl) { $('error').hidden=false; return }
  const vertex=`#version 300 es
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec3 color;
    layout(location=3) in vec2 coord;
    uniform mat3 camera;
    uniform mat3 lamp;
    uniform vec4 frame;
    uniform bool shadowPass;
    out vec3 N,C,P,L;
    out vec2 UV;
    void main(){
      vec3 v=camera*position;
      L=(lamp*position)*vec3(.78,.78,-.72);
      gl_Position=shadowPass ? vec4(L,1.) : vec4((v.xy-frame.xy)*frame.zw,-v.z*.65,1.);
      N=normal;
      C=color;
      P=position;
      UV=coord;
    }`
  const pixel=`#version 300 es
    precision highp float;
    precision highp sampler2DShadow;
    uniform bool shadowPass;
    uniform int type,look;
    uniform vec3 eye,sun;
    uniform sampler2D paint;
    uniform sampler2DShadow depth;
    in vec3 N,C,P,L;
    in vec2 UV;
    out vec4 outColor;
    float visibility(vec3 n) {
      vec3 q=L*.5+.5;
      q.z-=.00066+.00145*(1.-max(0.,dot(n,sun)));
      float visible=0.;
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        visible+=texture(depth,q+vec3(float(i)*.00087,float(j)*.00087,0.));
      }
      return visible/9.;
    }
    void main(){
      if(shadowPass){outColor=vec4(1.);return;}
      if(look==2){outColor=vec4(.085,.155,.213,1.);return;}
      vec3 n=normalize(N);
      vec3 R=reflect(-eye,n);
      float key=max(0.,dot(n,sun)), sky=n.y*.5+.5;
      float vis=visibility(n);
      float rim=pow(max(0.,1.-abs(dot(n,eye))),3.);
      vec3 tex=UV.x<0.?C:texture(paint,UV).rgb;
      if(look==1)tex=vec3(.78,.81,.815);
      vec3 albedo=pow(tex,vec3(2.2));
      vec3 diffuse=mix(vec3(.22,.254,.313),vec3(.66,.75,.89),sky);
      diffuse+=vec3(.728,.683,.594)*vis*key;
      diffuse+=vec3(.27,.29,.31)*max(0.,dot(n,normalize(vec3(.9,.4,-.7))));
      float gloss=type==1?110.:type==2?64.:38.;
      float spec=pow(max(dot(R,sun),0.),gloss)*vis;
      vec3 col=albedo*diffuse+spec*(type==1?.7:.087)+vec3(.105,.137,.155)*rim;
      if(look==0&&type==1){
        vec3 env=mix(vec3(.030,.058,.087),vec3(.43,.67,.92),smoothstep(-.1,.06,R.y));
        env=mix(env,vec3(.007,.079,.179),smoothstep(.02,.86,R.y));
        float strip=smoothstep(.41,.436,R.y)-smoothstep(.47,.5,R.y);
        col=albedo*.4+env*(.42+.32*rim)+.134*strip+vec3(1.,.95,.82)*spec;
        col+=vec3(.35,.17,.025)*pow(max(0.,dot(R,normalize(vec3(.84,.31,-.48)))),5.);
      }
      if(look==0&&type==2)col+=vec3(.105,.099,.087)*smoothstep(.65,.82,R.y);
      col*=.88+.12*vis;
      col=pow(max(vec3(0.),col/(1.+col*.18)),vec3(1./2.2));
      float grain=fract(sin(dot(gl_FragCoord.xy,vec2(43.32,9.72)))*4275.04);
      outColor=vec4(col+.009*(grain-.5),1.);
    }`
  function shader(kind,src){
    const s=gl.createShader(kind)
    gl.shaderSource(s,src);gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    return s
  }
  const program=gl.createProgram()
  gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex))
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,pixel))
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const U=Object.fromEntries(['frame','eye','sun','lamp','camera','shadowPass','type','look','paint','depth']
    .map(n=>[n,gl.getUniformLocation(program,n)]))
  const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2]
  function basis(yaw,pitch) {
    const s=Math.sin(yaw),c=Math.cos(yaw),h=Math.cos(pitch),v=Math.sin(pitch)
    const right=[c,0,-s],up=[-s*v,h,-c*v],eye=[s*h,v,c*h]
    return {right,up,eye,matrix:[c,-s*v,s*h,0,h,v,-s,-c*v,c*h]}
  }
  const lamp=basis(-.81,1.035)
  gl.uniformMatrix3fv(U.lamp,false,lamp.matrix)
  gl.uniform3fv(U.sun,lamp.eye)
  gl.uniform1i(U.paint,0);gl.uniform1i(U.depth,1)
  const shadowSize=1536
  const shadowMap=gl.createTexture()
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,shadowMap)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,shadowSize,shadowSize)
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
    [gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],
    [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])
    gl.texParameteri(gl.TEXTURE_2D,k,v)
  const fbo=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadowMap,0)
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('F10 depth buffer')
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE)
  const tex=gl.createTexture()
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  const aniso=gl.getExtension('EXT_texture_filter_anisotropic')
  if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,
    Math.min(8,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
  let meshes=[],active=null
  function upload(model) {
    for(const mesh of meshes){
      mesh.buffers.forEach(b=>gl.deleteBuffer(b))
      gl.deleteVertexArray(mesh.vao)
    }
    meshes=model.parts.map((p,i)=>{
      const vao=gl.createVertexArray(),buffers=[]
      gl.bindVertexArray(vao)
      for(const [idx,data] of [p.positions,p.normals,p.colors,p.uv,p.indices].entries()){
        const b=gl.createBuffer(),target=idx===4?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER
        buffers.push(b)
        gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW)
        if(idx!==4){
          gl.enableVertexAttribArray(idx)
          gl.vertexAttribPointer(idx,idx===3?2:3,gl.FLOAT,false,0,0)
        }
      }
      return {vao,buffers,count:p.indices.length,type:['paint','glass','metal'].indexOf(p.kind)}
    })
    const sheet=api.paint(model.id,model.lod)
    gl.activeTexture(gl.TEXTURE0)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet)
    gl.generateMipmap(gl.TEXTURE_2D)
    sheet.width=sheet.height=1
    active=model
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D,null)
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
    gl.viewport(0,0,shadowSize,shadowSize)
    gl.uniform1i(U.shadowPass,1)
    draw()
    gl.uniform1i(U.shadowPass,0)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.bindTexture(gl.TEXTURE_2D,shadowMap)
    gl.activeTexture(gl.TEXTURE0)
  }
  function draw(){
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    for (const m of meshes) {
      gl.uniform1i(U.type,m.type)
      gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_SHORT,0)
    }
  }
  // Use model projections for both the soft floor shadow and the four top-view thumbnails.
  function footprint(model,target,project,fill) {
    const c=target.getContext('2d')
    c.clearRect(0,0,target.width,target.height)
    c.fillStyle=fill
    for(const {positions:p,indices:q} of model.parts) {
      const pts=[]
      for(let i=0;i<p.length;i+=3)pts.push(project(p[i],p[i+1],p[i+2]))
      c.beginPath()
      for(let i=0;i<q.length;i+=3){
        const [x,y]=pts[q[i]],[u,v]=pts[q[i+1]],[r,s]=pts[q[i+2]]
        if((u-x)*(s-y)-(r-x)*(v-y)<=0) continue
        c.moveTo(x,y);c.lineTo(u,v);c.lineTo(r,s);c.closePath()
      }
      c.fill()
    }
  }
  const views={iso:[.914,.46],front:[0,.05],side:[Math.PI/2,0],
    top:[Math.PI/2,Math.PI/2],rear:[2.422,.342],below:[1.225,-.74]}
  let cur=0,angle='iso',yaw=views.iso[0],pitch=views.iso[1],zoom=1,lod='auto',look=0
  let pending=0
  function request(){ if(!pending) pending=requestAnimationFrame(render) }
  function render(){
    pending=0
    const W=canvas.clientWidth,H=canvas.clientHeight
    if(!W||!H)return
    const dpr=Math.min(2,window.devicePixelRatio||1)
    const width=Math.round(W*dpr),height=Math.round(H*dpr)
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;canvas.height=height
      shade.width=Math.round(W/2);shade.height=Math.round(H/2)
    }
    const a=api.catalog[cur],cam=basis(yaw,pitch)
    const detail=lod==='auto'?(zoom<.56?'far':'near'):lod
    gl.uniformMatrix3fv(U.camera,false,cam.matrix)
    gl.uniform3fv(U.eye,cam.eye);gl.uniform1i(U.look,look)
    if(!active||active.id!==a.id||active.lod!==detail) upload(api.build(a.id,detail))
    let loX=Infinity,hiX=-Infinity,loY=Infinity,hiY=-Infinity
    for(const p of active.parts){
      for(let i=0;i<p.positions.length;i+=3){
        const v=p.positions.subarray(i,i+3),x=dot(cam.right,v),y=dot(cam.up,v)
        loX=Math.min(loX,x);hiX=Math.max(hiX,x);loY=Math.min(loY,y);hiY=Math.max(hiY,y)
      }
    }
    const x0=(loX+hiX)*.5,y0=(loY+hiY)*.5
    const scale=Math.min(.83*W/(hiX-loX),.835*H/(hiY-loY),W*.55)*zoom
    gl.viewport(0,0,width,height)
    gl.uniform4f(U.frame,x0,y0,2*scale/W,2*scale/H)
    draw()
    const err=gl.getError()
    if(err!==gl.NO_ERROR)throw Error('F10 WebGL '+err)
    shade.hidden=look===2||pitch<.035||pitch>1.3
    if(!shade.hidden)footprint(active,shade,(x,y,z)=>{
      const v=[x+.055,-.27,z-.055]
      return [(W*.5+scale*(dot(cam.right,v)-x0))/2,(H*.5-scale*(dot(cam.up,v)-y0))/2]
    },'#243b4b')
    label.textContent=a.name
    $('caption').textContent=a.caption
    $('counter').textContent='0'+(cur+1)+' / 04'
    $('stats').textContent=(detail==='near'?'近景':'远景')+'   ·   '+active.triangles.toLocaleString('en-US')+' △'
    $('zoom').value=Math.round(zoom*100);$('pct').textContent=Math.round(zoom*100)+'%'
    for (const [attr,val] of Object.entries({cur,angle,lod,look}))
      for(const b of document.querySelectorAll('button[data-'+attr+']'))
        b.setAttribute('aria-pressed',b.dataset[attr]===String(val))
    canvas.dataset.model=a.id;canvas.dataset.lod=detail;canvas.dataset.view=angle
    canvas.dataset.triangles=active.triangles;canvas.dataset.look=look
    canvas.setAttribute('aria-label',a.name+' · 拖动旋转，滚轮缩放')
  }
  function select(i){
    cur=(i+api.catalog.length)%api.catalog.length
    request()
  }
  function setView(v){angle=v;[yaw,pitch]=views[v];request()}
  function enlarge(amt){zoom=Math.min(1.6,Math.max(.24,amt));request()}
  for (const [i,a] of api.catalog.entries()){
    const b=document.createElement('button')
    b.dataset.cur=i
    const icon=document.createElement('canvas')
    icon.width=180;icon.height=142;icon.setAttribute('aria-hidden','true')
    footprint(api.build(a.id,'far'),icon,(x,y,z)=>[90-z*61,71+x*61],'#253f51')
    const name=document.createElement('b'); name.textContent=a.name
    const caption=document.createElement('small');caption.textContent=a.caption
    const info=document.createElement('span');info.append(name,caption)
    b.append(icon,info);b.onclick=()=>select(i)
    $('rail').append(b)
  }
  for(const b of document.querySelectorAll('[data-angle]'))b.onclick=()=>setView(b.dataset.angle)
  for(const b of document.querySelectorAll('[data-lod]'))b.onclick=()=>{lod=b.dataset.lod;request()}
  for(const b of document.querySelectorAll('[data-look]'))b.onclick=()=>{look=Number(b.dataset.look);request()}
  $('prev').onclick=()=>select(cur-1)
  $('next').onclick=()=>select(cur+1)
  $('reset').onclick=()=>{zoom=1;look=0;lod='auto';setView('iso')}
  $('zoom').oninput=e=>enlarge(+e.target.value/100)
  $('compare').onclick=()=>$('audit').showModal()
  $('close').onclick=()=>$('audit').close()
  canvas.onwheel=e=>{e.preventDefault();enlarge(zoom*Math.exp(-e.deltaY*.001)) }
  let drag=null
  canvas.onpointerdown=e=>{
    drag=[e.clientX,e.clientY,yaw,pitch]
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(!drag)return
    yaw=drag[2]-(e.clientX-drag[0])*.009
    pitch=Math.min(Math.PI/2,Math.max(-Math.PI/2,drag[3]+(e.clientY-drag[1])*.009))
    angle='free';request()
  }
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>{drag=null}
  document.addEventListener('keydown',e=>{
    if($('audit').open||e.target.tagName==='INPUT'||e.metaKey||e.altKey||e.ctrlKey)return
    if(e.key==='ArrowRight')select(cur+1)
    if(e.key==='ArrowLeft')select(cur-1)
    if(e.key==='Home')$('reset').click()
    if(e.key==='+'||e.key==='=')enlarge(zoom+.1)
    if(e.key==='-')enlarge(zoom-.1)
  })
  new ResizeObserver(request).observe(canvas)
  request()
})()
