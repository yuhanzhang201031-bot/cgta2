'use strict';
// Seamless multi-directional wind slopes. The two rotated long and short
// fields have different frequencies and scroll rates, in world-space metres.
function windmap(){
 const N=256,pixels=new Uint8Array(4*N*N),bands=[];
 for(let i=0;i<33;i++){
  let a=mix(-1.4,1.4),k=3+Math.pow(i/32,1.5)*53;
  bands.push([Math.round(k*Math.sin(a)),Math.round(k*Math.cos(a)),mix(0,tau),1/Math.pow(k,.29)]);
 }
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  let i=4*(x+y*N),a=0,b=0,c=0;
  for(let [p,q,phi,g]of bands){
   let v=(x*p+y*q)*tau/N+phi,amp=g/Math.hypot(p,q);
   a+=Math.cos(v)*p*amp;b+=Math.cos(v)*q*amp;c+=Math.sin(v)*g;
  }
  for(let [j,z] of [a,b,c].entries())pixels[i+j]=C.clamp(128+z*29,0,255);
  pixels[i+3]=255;
 }
 let tex=new T.DataTexture(pixels,N,N);tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;tex.anisotropy=4;
 return tex;
}
let water,sky,waterTime=U(0),reflectCam=new T.PerspectiveCamera(),texMatrix=new T.Matrix4();
const target=new T.WebGLRenderTarget(704,396,{depthBuffer:true}),clip=[new T.Plane(new V(0,1,0),-1.012)];
function ocean(){
 const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{t:waterTime},
 vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:noiseGL+`
 varying vec3 ray;uniform float t;
 void main(){
  vec3 dir=normalize(ray);float h=max(.0,dir.y);
  vec3 sun=normalize(vec3(-.6,.86,.55));float glare=max(0.,dot(dir,sun));
  vec3 c=mix(vec3(.543,.686,.738),vec3(.072,.266,.497),1.-exp(-h*4.1));
  vec2 uv=dir.xz/max(.05,dir.y+.048)*.59;
  float n=fb(uv+vec2(.001*t,0.));
  n+=.17*(fb(uv*7.)-.5);
  vec3 veil=mix(vec3(.43,.539,.61),vec3(1.,.99,.95),smoothstep(.44,.72,n));
  c=mix(c,veil,.96*smoothstep(.505,.702,n)*smoothstep(.003,.12,h));
  c+=vec3(1.,.90,.75)*(.21*pow(glare,7.)+.33*pow(glare,49.)+1.7*pow(glare,1350.));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`});
 sky=add(new T.Mesh(new T.SphereGeometry(25500,48,32),skyMat),0,3,false);sky.renderOrder=-99;sky.frustumCulled=false;
 const mat=new T.ShaderMaterial({uniforms:{ref:U(target.texture),t:waterTime,mapM:U(texMatrix),wind:U(windmap()),bath:U(bed),strength:U(1)},
 vertexShader:`varying vec3 v;void main(){vec4 w=modelMatrix*vec4(position,1.);v=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:noiseGL+`
 uniform sampler2D ref,wind,bath;
 uniform mat4 mapM; uniform float t,strength;
 varying vec3 v;
 vec3 wave(vec2 p){return texture2D(wind,p).rgb-.502;}
 void main(){
  vec3 eye=cameraPosition-v;float d=length(eye);eye/=d;
  vec2 p=v.xz;
  float a=texture2D(bath,(p+vec2(4480.,5376.))/vec2(8576.,6912.)).x;
  float depth=max(0.,108.*a*a-7.);
  mat2 R=mat2(.84,.54,-.54,.84);
  vec2 R1=vec2(val(p*.003),val(p*.0022+vec2(31.,87.)));
  vec2 P=p+43.*R1+6.*vec2(val(p*.022),val(p*.019+vec2(11.2,6.9)));
  vec3 s1=wave(R*P/249.7+vec2(.0012,.004)*t);
  vec3 s2=wave(P/51.3+vec2(-.0023,.009)*t);
  vec3 s3=wave(R*P/10.82+vec2(-.012,.024)*t+s2.rg*.031);
  vec3 s4=wave((.5*p+.5*P)/4.36+vec2(-.025,.031)*t+s3.rg*.055);
  vec3 s5=wave(R*(P+110.*R1)/1224.5+vec2(.00032,.001)*t);
  vec3 f=s1*.44+s2*.65+s3*.78+s4*.48+s5*.27;
  vec3 norm=normalize(vec3(f.x*.255,1.,f.y*.29));
  float mu=clamp(dot(norm,eye),0.,1.);
  float fres=.02+.93*pow(1.-mu,6.3);
  float shoal=smoothstep(.18,1.,1.-depth/53.+.06*s1.z);
  float sand=1.-smoothstep(.2,11.,depth+.58*s2.z);
  float caustic=.64*s5.b+.42*s1.g+.21*s2.x;
  vec3 body=mix(vec3(.004,.066,.123),vec3(.022,.369,.368),shoal);
  body=mix(body,vec3(.255,.571,.483),sand);
  body*=.875+.53*caustic+.46*f.b+.86*f.y+.24*R1.y;
  vec4 q=mapM*vec4(v,1.);vec2 uv=.5+.5*q.xy/max(.01,q.w);
  vec2 bend=vec2(dot(norm.xz,vec2(eye.z,-eye.x)),dot(norm.xz,eye.xz))*.21;
  uv+=bend*(.26+min(d/110.,.88));
  float mask=strength;
  vec3 reflection=mix(mix(vec3(.47,.61,.675),vec3(.088,.232,.34),eye.y),texture2D(ref,clamp(uv,.001,.999)).rgb,mask);
  vec3 c=mix(body,reflection,min(.95,.042+.855*fres));
  vec3 sun=normalize(vec3(-.60,.86,.55));
  float spark=max(0.,dot(reflect(-eye,norm),sun));
  c+=vec3(1.,.89,.68)*(.41*pow(spark,88.)+1.9*pow(spark,670.));
  float lace=s2.z+.82*s3.y+.7*s4.z;
  float phase=depth*1.68+1.76*t+4.7*s1.z+2.02*s2.y;
  float wash=(smoothstep(.33,1.13,sin(phase)+.84*lace)+.45*smoothstep(.26,.66,lace))*(1.-smoothstep(.6,7.,depth));
  float foam=clamp(.95*wash+(1.-smoothstep(.24,1.95,depth+1.35*lace))*.98+.4*smoothstep(.55,.94,f.b),0.,1.);
  float harbour=(1.-smoothstep(168.,186.,abs(p.x)))*(1.-smoothstep(71.,77.,p.y));
  c=mix(c,vec3(.93,.97,.94),foam*(.65+.31*s3.b+.26*lace)*(1.-harbour));
  float haze=1.-exp(-pow(d*.000084,1.78));
  gl_FragColor=vec4(mix(c,vec3(.543,.686,.738),haze),1.);
  #include <colorspace_fragment>
 }`});
 water=add(new T.Mesh(new T.PlaneGeometry(48000,48000),mat),0,3,false);
 water.rotation.x=-PI/2;water.position.y=1;
}
function mirror(r,cam,look,lod){
 let amount=1-C.smoothstep(110,430,cam.position.y);
 water.material.uniforms.strength.value=amount;
 if(amount){
  reflectCam.copy(cam);reflectCam.position.y=2-cam.position.y;reflectCam.up.set(0,-1,0);
  reflectCam.lookAt(look.x,2-look.y,look.z);reflectCam.updateMatrixWorld();
  texMatrix.multiplyMatrices(reflectCam.projectionMatrix,reflectCam.matrixWorldInverse);
  water.visible=false;sky.position.copy(reflectCam.position);
  r.setRenderTarget(target);r.clippingPlanes=clip;r.clear();r.render(scene,reflectCam);r.clippingPlanes=[];r.setRenderTarget(null);water.visible=true;
 }
 sky.position.copy(cam.position);
}
