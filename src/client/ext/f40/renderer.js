/* Standalone WebGL 2 paint viewer. No game, npm, network or storage access. */
(() => {
  'use strict';
  const vs='#version 300 es\n'+[
    'layout(location=0) in vec3 pt;',
    'layout(location=1) in vec3 norm;',
    'layout(location=2) in vec2 uv;',
    'uniform mat3 view;uniform vec3 size;uniform vec2 shift;',
    'out vec3 normal;out vec3 pp;out vec2 tex;',
    'void main(){vec3 p=view*pt;gl_Position=vec4((p.xy-shift)*size.xy,-p.z*size.z,1.);',
    'normal=view*norm;pp=pt;tex=uv;}'
  ].join('\n');
  const fs='#version 300 es\n'+[
    'precision highp float;',
    'in vec3 normal;in vec3 pp;in vec2 tex;',
    'out vec4 frag;uniform sampler2D design;uniform vec3 tint;',
    'uniform int mode;uniform float rough;uniform float metal;uniform float span;',
    'void main(){vec3 n=normalize(normal);if(n.z<0.)n=-n;',
    'vec3 c=mode==1?texture(design,tex).rgb:tint;',
    'vec3 k=normalize(vec3(-.53,.83,.52));vec3 e=normalize(vec3(.7,.5,-.6));',
    'vec3 h=normalize(k+vec3(0.,0.,1.));float upper=smoothstep(-1.,1.,n.y);',
    'float key=max(dot(k,n),0.);float edge=max(dot(e,n),0.);',
    'float shine=pow(max(dot(n,h),0.),mix(120.,9.,rough*rough));',
    'float f=pow(1.-abs(n.z),3.);float skylight=.36+.20*upper;',
    'vec3 ambient=mix(vec3(.92,.92,1.05),vec3(.96,1.,1.05),upper);',
    'vec3 light=skylight*ambient+key*vec3(.80,.76,.69)+edge*vec3(.49,.64,.83);',
    'float falloff=clamp(.95+pp.y/span*.45,.80,1.05);',
    'vec3 rgb=pow(c,vec3(2.2))*light*falloff;',
    'rgb+=(shine*(1.-rough)*.23+f*.10)*mix(vec3(1.),c,metal);',
    'frag=vec4(pow(max(rgb,vec3(0.)),vec3(1./2.2)),1.);}'
  ].join('\n');
  function create(canvas){
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true,premultipliedAlpha:true});
    if(!gl)throw new Error('浏览器未开启 WebGL 2，请在可用的浏览器中打开预览。');
    const program=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s);gl.deleteShader(s)
    }
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const u=Object.fromEntries('view size shift design mode tint rough metal span'.split(' ').map(x=>[x,gl.getUniformLocation(program,x)]));
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    const sampler=(input)=>{
      const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
      if(input)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,input);
      else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
      for(const a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);return tex
    };
    const blank=sampler(),maps=new Map();
    let fixture,key,designKey,buffers=[];
    function clearMaps(){for(const t of maps.values())gl.deleteTexture(t);maps.clear()}
    function clearMesh(){for(const b of buffers)gl.deleteBuffer(b);buffers=[]}
    function render({family,lod,id,angle=F40Samples.surfaces[family].angle,before=false,zoom=1}){
      const tag=family+lod;
      if(key!==tag){
        clearMesh();fixture=F40Samples.build(family,lod);key=tag;
        buffers=fixture.batches.map(b=>{
          const v=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,v);
          gl.bufferData(gl.ARRAY_BUFFER,b.vertices,gl.STATIC_DRAW);return v
        })
      }
      if(tag+id!==designKey){clearMaps();designKey=tag+id}
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      const [yaw,pitch]=angle,c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
      gl.uniformMatrix3fv(u.view,false,[c,-s*sp,s*cp,0,cp,sp,-s,-c*sp,c*cp]);
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
      for(const {vertices:v} of fixture.batches)for(let i=0;i<v.length;i+=8){
        const X=v[i]*c-s*v[i+2],Y=v[i+1]*cp-(s*v[i]+c*v[i+2])*sp;
        l=Math.min(l,X);r=Math.max(r,X);b=Math.min(b,Y);t=Math.max(t,Y)
      }
      const ratio=canvas.width/canvas.height;
      const scale=Math.min(1.76*ratio/(r-l),1.68/(t-b),3.15/fixture.info.size)*zoom;
      gl.uniform2f(u.shift,(r+l)/2,(b+t)/2);
      gl.uniform3f(u.size,scale/ratio,scale,.84/fixture.info.size);
      gl.uniform1f(u.span,fixture.info.size);
      const finish=F40.finishes[family];
      gl.uniform1f(u.rough,finish.roughness);gl.uniform1f(u.metal,finish.metalness);
      for(const [j,{vertices,hex,panel}] of fixture.batches.entries()){
        const paint=!before&&panel!=='fixed';
        if(paint&&!maps.has(panel))maps.set(panel,sampler(F40.artwork(id,family,lod,panel)));
        gl.bindTexture(gl.TEXTURE_2D,paint?maps.get(panel):blank);
        gl.uniform1i(u.mode,paint?1:0);gl.uniform3fv(u.tint,hex.match(/../g).map(h=>parseInt(h,16)/255));
        gl.bindBuffer(gl.ARRAY_BUFFER,buffers[j]);
        for(let a=0;a<3;a++){
          gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,a===2?2:3,gl.FLOAT,false,32,a*12)
        }
        gl.drawArrays(gl.TRIANGLES,0,vertices.length/8)
      }
      const err=gl.getError();if(err!==gl.NO_ERROR)throw new Error('WebGL '+err);
      return {triangles:fixture.triangles,draws:buffers.length,maps:maps.size}
    }
    return {render,dispose(){clearMaps();clearMesh();gl.deleteTexture(blank);gl.deleteProgram(program)}}
  }
  globalThis.F40Renderer=Object.freeze({create});
})();
