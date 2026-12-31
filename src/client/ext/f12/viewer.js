/* Standalone still-life viewer. Repaints only when the user changes a view. */
'use strict';
(() => {
  const el=s=>document.querySelector(s);
  const canvas=el('#scene'), contact=el('#contact'), art=window.F12Art;
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
  if(!gl){el('#failure').hidden=false;return;}
  const vert=`#version 300 es
  precision highp float;
  layout(location=0) in vec3 position;
  layout(location=1) in vec3 normal;
  layout(location=2) in vec3 color;
  layout(location=3) in vec3 surface;
  uniform mat3 basis;
  uniform vec4 frame;
  out vec3 p,n,c,finish;
  void main(){
    p=position;n=normal;c=color;finish=surface;
    vec3 v=basis*p;
    gl_Position=vec4((v.xy-frame.xy)*frame.zw,-v.z/17.,1.);
  }`;
  const frag=`#version 300 es
  precision highp float;
  in vec3 p,n,c,finish;
  out vec4 rgba;
  uniform vec3 eye,sun;
  uniform mat3 light;
  uniform sampler2D paintMap;
  uniform highp sampler2D depthMap;
  uniform bool night;
  float shade(vec3 N, float d) {
    vec3 q=light*(p+N*.009);
    q=vec3(q.xy/16.+.5,.5-q.z/34.);
    float bias=.00027+.00053*(1.-d),s=0.;
    vec2 tex=vec2(1./1536.);
    for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
      float pd=texture(depthMap,q.xy+vec2(i,j)*tex*1.18).r;
      s+=smoothstep(-.00009,.00009,pd-q.z+bias);
    }
    return s*.04;
  }
  float hash(vec2 f){vec3 t=fract(f.xyx*vec3(.1031,.1030,.0973));t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);}
  void main(){
    vec3 N=normalize(n);
    if(dot(N,eye)<0.)N=-N;
    vec2 uv=.5+vec2(p.x+p.y*.39,-p.z)/16.;
    vec3 paint=c*mix(vec3(1.),texture(paintMap,uv).rgb,finish.z);
    float rough=finish.x,metal=finish.y;
    float ndv=max(0.,dot(eye,N)),ndl=max(0.,dot(N,sun));
    float key=shade(N,ndl),occ=.64+.36*key;
    vec3 refl=reflect(-eye,N);
    float glint=pow(max(dot(N,normalize(eye+sun)),0.),mix(215.,10.,rough));
    float softbox=pow(max(0.,dot(refl,normalize(vec3(-.36,.73,-.58)))),mix(45.,6.,rough));
    float strip=smoothstep(.03,.14,refl.y)*(1.-smoothstep(.15,.35,refl.y));
    vec3 env=mix(vec3(.46,.48,.53),vec3(.96,1.0,1.04),N.y*.5+.5);
    vec3 fill=mix(vec3(.94,.98,1.),vec3(.76,.84,.98),night?.68:0.);
    float bounce=.154*max(0.,dot(N,normalize(vec3(.94,.13,-.54))));
    vec3 base=paint*(env*.68*occ+vec3(.9,.94,1.)*bounce+vec3(1.,.956,.89)*(.46*ndl*key))*fill;
    float rim=pow(1.-ndv,3.)*(.17+.19*metal);
    vec3 spec=(1.-rough)*(.25+.65*metal)*vec3(1.,.983,.94)*(glint*key*.89+softbox*.5+strip*.39);
    float sheen=.038*sin(4.*p.x+5.*p.z)*metal;
    vec3 col=base*(1.+sheen)+vec3(.82,.92,1.)*rim+occ*spec;
    col+=.015*(hash(gl_FragCoord.xy)-.5);
    rgba=vec4(col,1.);
  }`;
  function program(v,f) {
    const p=gl.createProgram();
    for(const [src,type] of [[v,gl.VERTEX_SHADER],[f,gl.FRAGMENT_SHADER]]){
      const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(p,sh);gl.deleteShader(sh);
    }
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;
  }
  const scene=program(vert,frag), shadow=program(vert,'#version 300 es\nprecision highp float;void main(){}');
  const depth=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,depth);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,1536,1536);
  for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('No depth target');
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);
  const coating=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,coating);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,48,i*12);}
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0,0,0,0);
  const dot=(a,x,y,z)=>a[0]*x+a[1]*y+a[2]*z;
  function axes(turn,tilt){
    const a=turn*Math.PI/180,b=tilt*Math.PI/180, {sin,cos}=Math;
    const x=[cos(a),0,-sin(a)],y=[-sin(a)*sin(b),cos(b),-cos(a)*sin(b)],z=[sin(a)*cos(b),sin(b),cos(a)*cos(b)];
    return {x,y,z,m:[x[0],y[0],z[0],x[1],y[1],z[1],x[2],y[2],z[2]]};
  }
  const light=axes(-23,55);
  let slot=0,lod='near',mesh,turn=46,tilt=29,zoom=1,night=false,drag=null;
  function paint(p,view,frame,w,h){
    gl.viewport(0,0,w,h);gl.useProgram(p);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const loc=s=>gl.getUniformLocation(p,s);
    gl.uniformMatrix3fv(loc('basis'),false,view.m);gl.uniform4fv(loc('frame'),frame);
    if(p===scene){
      gl.uniformMatrix3fv(loc('light'),false,light.m);gl.uniform3fv(loc('eye'),view.z);gl.uniform3fv(loc('sun'),light.z);
      gl.uniform1i(loc('night'),night);gl.uniform1i(loc('paintMap'),0);gl.uniform1i(loc('depthMap'),1);
    }
    gl.drawArrays(gl.TRIANGLES,0,mesh.data.length/12);
  }
  function draw(){
    const scale=Math.min(window.devicePixelRatio||1,2.25),w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale);
    if(!mesh||!w||!h)return;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const v=axes(turn,tilt),d=mesh.data;
    let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
    for(let i=0;i<d.length;i+=12){
      const x=dot(v.x,d[i],d[i+1],d[i+2]),y=dot(v.y,d[i],d[i+1],d[i+2]);
      left=Math.min(left,x);right=Math.max(right,x);top=Math.max(top,y);bottom=Math.min(bottom,y);
    }
    // Keep every letter and control clear of the silhouette in the preset views.
    let fit=Math.min(w*.87/(right-left),h*.82/(top-bottom),w/9);
    const root=canvas.getBoundingClientRect(),mx=(left+right)/2,my=(bottom+top)/2;
    for(const name of ['.title','.caption','.tools','.zoom']){
      const box=el(name).getBoundingClientRect(),pad=scale*20;
      const sx=box.left<root.left+root.width/2?-1:1, sy=box.top<root.top+root.height/2?1:-1;
      const bw=(sx<0?box.right-root.left:root.right-box.left)*scale+pad;
      const bh=(sy>0?box.bottom-root.top:root.bottom-box.top)*scale+pad;
      const dx=w/2-bw,dy=h/2-bh;
      for(let i=0;i<d.length;i+=12){
        const u=(dot(v.x,d[i],d[i+1],d[i+2])-mx)*sx;
        const y=(dot(v.y,d[i],d[i+1],d[i+2])-my)*sy;
        if(u*fit>=dx&&y*fit>=dy)fit=Math.min(fit,Math.max(u>0?dx/u:0,y>0?dy/y:0));
      }
    }
    const t=fit*zoom;
    paint(scene,v,[(left+right)/2,(bottom+top)/2,t*2/w,t*2/h],w,h);
    const ctx=contact.getContext('2d');
    contact.width=420;contact.height=Math.round(420*h/w);ctx.drawImage(canvas,0,0,420,contact.height);
    ctx.globalCompositeOperation='source-in';ctx.fillStyle=night?'#040e19':'#25475c';ctx.fillRect(0,0,420,contact.height);
    contact.style.opacity=Math.abs(tilt)<12?'0':night?'.35':'.16';
    canvas.dataset.rendered=mesh.id+'/'+mesh.lod;canvas.dataset.pose=[turn,tilt,zoom].join(',');
    el('#zoom').textContent=Math.round(zoom*100)+'%';
  }
  function select() {
    const item=art.catalog[slot];
    mesh=art.build(item.id,lod);
    gl.bufferData(gl.ARRAY_BUFFER,mesh.data,gl.STATIC_DRAW);
    const tex=mesh.texture||{size:1,data:new Uint8Array([255,255,255,255])};
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,tex.size,tex.size,0,gl.RGBA,gl.UNSIGNED_BYTE,tex.data);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);paint(shadow,light,[0,0,.125,.125],1536,1536);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    el('#number').textContent='0'+(slot+1)+' / 02';
    el('#name').textContent=item.name;
    el('#english').textContent=item.latin;
    el('#finish').textContent=item.finish;
    el('#info').textContent=mesh.triangles.toLocaleString('en-US')+' 三角面';
    document.querySelectorAll('[data-air]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.air===slot));
    document.querySelectorAll('[data-lod]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lod===lod));
    canvas.setAttribute('aria-label',item.name+' · '+(lod==='far'?'远景':'近景')+'静态外壳');
    draw();
  }
  const angles={portrait:[46,29],top:[180,90],side:[90,0],rear:[142,23],underside:[46,-32]};
  function pose(label) {
    if(label){[turn,tilt]=angles[label];zoom=1;}
    document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===label));draw();
  }
  for(const btn of document.querySelectorAll('button'))btn.addEventListener('click',()=>{
    const b=btn.dataset;
    if('air' in b){slot=+b.air;select();}
    if(b.lod){lod=b.lod;select();}
    if(b.view)pose(b.view);
    if(b.tone){night=!night;document.body.classList.toggle('night',night);btn.setAttribute('aria-pressed',night);draw();}
    if(b.zoom){zoom=b.zoom==='reset'?1:Math.max(.48,Math.min(2.1,zoom+Number(b.zoom)));draw();}
  });
  canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY,turn,tilt];canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{
    if(!drag)return;
    turn=drag[2]-(e.clientX-drag[0])*.43;tilt=Math.max(-90,Math.min(90,drag[3]+(e.clientY-drag[1])*.42));pose('');
  });
  canvas.addEventListener('lostpointercapture',()=>drag=null);
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.48,Math.min(2.1,zoom*Math.exp(-e.deltaY*.0009)));draw();},{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Home')pose('portrait');
    if(!/^Arrow/.test(e.key))return;
    e.preventDefault();turn+=({ArrowRight:10,ArrowLeft:-10}[e.key]||0);
    tilt=Math.max(-90,Math.min(90,tilt+({ArrowUp:10,ArrowDown:-10}[e.key]||0)));pose('');
  });
  select();pose('portrait');new ResizeObserver(draw).observe(canvas);
})();
