(() => {
  'use strict';
  // A small orthographic inspection lightbox. No network, libraries or game loop.
  const {cards,build}=globalThis[Symbol.for('WingsOfPeace.F1.exhibit.1')];
  const canvas=document.querySelector('canvas'), $=s=>document.querySelector(s);
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:true});
  if(!gl){$('#notice').hidden=false; return}
  const vert=`#version 300 es
  layout(location=0) in vec3 position;
  layout(location=1) in vec3 normal;
  layout(location=2) in vec3 rgb;
  uniform mat3 basis;
  uniform vec2 origin,scale;
  out vec3 vN,vC,vP;
  void main(){
    vN=normal;vC=rgb;vP=position;
    vec3 p=basis*position;
    gl_Position=vec4((p.xy-origin)*scale,-p.z*.085,1.);
  }`;
  const frag=`#version 300 es
  precision highp float;
  in vec3 vN,vC,vP;
  uniform int mode;
  uniform int finish;
  uniform vec3 eye;
  out vec4 color;
  float spot(vec3 r, vec3 h, float spread){return pow(max(dot(r,normalize(h)),0.),spread);}
  float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
  void main(){
    if(mode==1){color=vec4(.09,.165,.202,1.);return;}
    vec3 n=normalize(vN);
    if(dot(n,eye)<0.) n=-n;
    vec3 r=reflect(-eye,n);
    float rim=pow(1.-abs(dot(n,eye)),3.5);
    float shade=max(0., dot(n,normalize(vec3(-.48,.92,.45))));
    float cool=max(0.,dot(n,normalize(vec3(.42,.42,-.96))));
    float foil=finish==1?.8:finish==2?.46:finish==3?.15:.28;
    vec3 C=vC;
    if(mode==2){C=vec3(.72,.75,.75);foil=.22;}
    vec3 l=mix(vec3(.40,.47,.56),vec3(.64,.689,.72),n.y*.5+.5);
    l+=shade*vec3(.375,.352,.32)+cool*vec3(.23,.216,.205);
    float strip=pow(max(1.-abs(r.y-.38)*1.68,0.),4.);
    float light=spot(r,vec3(-.41,.8,.36),36.)*.49+spot(r,vec3(.6,.5,-.53),16.)*.31;
    vec3 result=C*l;
    result=mix(result,result*vec3(.91,.94,.967),smoothstep(-.5,.31,-r.y)*foil);
    result+=foil*(strip*.32+light)+(.21+foil*.16)*rim*vec3(.73,.85,.91);
    result+=.044*foil*smoothstep(.54,.83,r.y);
    if(finish==1 && mode==0){
      float haze=smoothstep(-.1,.6,r.y);
      vec3 sky=mix(vec3(.025,.105,.16),vec3(.29,.57,.67),haze);
      float glint=(1.-smoothstep(.005,.042,abs((r.y+.18*r.x)-.38)))*.46;
      result=mix(sky,C,.26)+vec3(.82,.91,.94)*(glint+light+rim*.5);
    }
    if(mode==0)result+=(hash(floor(vP*145.))-.5)*.015;
    vec3 peak=max(result-.86,vec3(0.));
    result=min(result,vec3(.86))+.14*(1.-exp(-peak*7.14));
    color=vec4(clamp(result,0.,1.),1.);
  }`;
  function shader(kind,source){
    const item=gl.createShader(kind);
    gl.shaderSource(item,source);gl.compileShader(item);
    if(!gl.getShaderParameter(item,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(item));
    return item;
  }
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uni=Object.fromEntries(['basis','scale','origin','eye','mode','finish'].map(k=>[k,gl.getUniformLocation(program,k)]));
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  const assetCache=new Map();
  function asset(id,lod){
    const key=id+lod;
    if(assetCache.has(key))return assetCache.get(key);
    const item=build(id,lod);
    for(const b of item.groups){
      b.vao=gl.createVertexArray(); gl.bindVertexArray(b.vao);
      [b.positions,b.normals,b.colors,b.indices].forEach((data,i)=>{
        const type=i<3?gl.ARRAY_BUFFER:gl.ELEMENT_ARRAY_BUFFER;
        gl.bindBuffer(type,gl.createBuffer());gl.bufferData(type,data,gl.STATIC_DRAW);
        if(i<3){gl.vertexAttribPointer(i,3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(i)}
      });
    }
    gl.bindVertexArray(null);assetCache.set(key,item);return item;
  }
  const presets={portrait:[.81,.41],top:[0,Math.PI/2],side:[0,0],rear:[-1.02,.29],front:[Math.PI/2,.06],below:[.46,-.6]};
  const params=new URLSearchParams(location.search);
  let current=cards.find(c=>c.id===params.get('id'))||cards[0], lod=params.get('lod')==='far'?'far':'near', zoom=1;
  let view=Object.hasOwn(presets,params.get('view'))?params.get('view'):'portrait', [a,b]=presets[view],mode=0;
  function draw() {
    const dpr=Math.min(devicePixelRatio,2);
    const W=Math.round(canvas.clientWidth*dpr),H=Math.round(canvas.clientHeight*dpr);
    if(!W||!H)return;
    if(W!==canvas.width||H!==canvas.height){canvas.width=W;canvas.height=H}
    gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const item=asset(current.id,lod), ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
    const eye=[-sa*cb,sb,ca*cb];
    gl.uniformMatrix3fv(uni.basis,false,[ca,sa*sb,eye[0],0,cb,eye[1],sa,-ca*sb,eye[2]]);
    gl.uniform3fv(uni.eye,eye);gl.uniform1i(uni.mode,mode);
    let lo=Infinity,hi=-Infinity,bot=Infinity,top=-Infinity;
    for(const {positions:p} of asset(current.id,'near').groups)for(let i=0;i<p.length;i+=3){
      const x=ca*p[i]+sa*p[i+2],y=sa*sb*p[i]+cb*p[i+1]-ca*sb*p[i+2];
      lo=Math.min(lo,x);hi=Math.max(hi,x);bot=Math.min(bot,y);top=Math.max(top,y);
    }
    const fit=zoom*1.80*Math.min(W/(hi-lo),H/(top-bot));
    gl.uniform2f(uni.origin,(hi+lo)/2,(top+bot)/2);
    gl.uniform2f(uni.scale,fit/W,fit/H);
    for(const batch of item.groups){
      gl.bindVertexArray(batch.vao); gl.uniform1i(uni.finish,{skin:0,glass:1,alloy:2,enamel:3}[batch.material]);
      gl.drawElements(gl.TRIANGLES,batch.indices.length,gl.UNSIGNED_SHORT,0);
    }
    gl.bindVertexArray(null);
    $('#count').textContent=item.triangles.toLocaleString('en-US')+' TRI';
    canvas.dataset.id=current.id;canvas.dataset.lod=lod;canvas.dataset.angle=view;
    canvas.dataset.mode=mode;canvas.dataset.zoom=zoom.toFixed(2);
  }
  function refresh(){
    document.body.classList.toggle('outline',mode===1);
    $('#model').textContent=current.title;
    $('#code').textContent=current.code;
    $('#paint').textContent=current.paint;
    $('#caption').textContent=current.caption;
    $('#cue').textContent=current.tags.join('  /  ');
    $('#number').textContent='0'+(cards.indexOf(current)+1);
    $('#baseline').textContent='v0  ·  未收录 '+current.title+' 完整外观';
    canvas.setAttribute('aria-label',current.title+' 三维静态模型，可拖动和缩放');
    for(const [attr,value] of Object.entries({id:current.id,lod,view,mode})){
      document.querySelectorAll('button[data-'+attr+']').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset[attr]===String(value))));
    }
    draw();
  }
  function reset(key='portrait'){view=key;[a,b]=presets[view];zoom=1}
  document.addEventListener('click',e=>{
    const btn=e.target.closest('button');if(!btn)return;
    const d=btn.dataset;
    if(d.id){current=cards.find(c=>c.id===d.id);zoom=1}
    if(d.view)reset(d.view);
    if(d.lod)lod=d.lod;
    if(d.mode)mode=Number(d.mode);
    if(d.reset!==undefined)reset();
    if(d.zoom)zoom=Math.min(3,Math.max(.36,zoom*Number(d.zoom)));
    refresh();
  });
  let drag;
  canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,a,b]});
  canvas.addEventListener('lostpointercapture',()=>drag=null);
  canvas.addEventListener('pointermove',e=>{
    if(!drag)return;
    a=drag[2]+(e.clientX-drag[0])*.009;
    b=Math.min(1.57,Math.max(-1.57,drag[3]+(e.clientY-drag[1])*.009));
    view='free';refresh();
  });
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();zoom=Math.min(3,Math.max(.36,zoom*Math.exp(-e.deltaY*.001)));draw();
  },{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return;
    e.preventDefault();view='free';
    if(e.key==='Home')reset();
    else if(e.key==='ArrowLeft')a-=.13;
    else if(e.key==='ArrowRight')a+=.13;
    else b=Math.max(-1.57,Math.min(1.57,b+(e.key==='ArrowUp'?.13:-.13)));
    refresh();
  });
  refresh();new ResizeObserver(draw).observe(canvas);
})();
