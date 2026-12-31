// Standalone, demand-rendered studio. This module is never imported by index.mjs.
import * as T from 'three';
import { buildF26, releaseF26, folio } from './index.mjs';
const $=s=>document.querySelector(s);
const canvas=$('canvas'), main=$('main');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
renderer.shadowMap.autoUpdate=true;
renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.6));
const scene=new T.Scene(),camera=new T.OrthographicCamera(-13,13,7,-7,.1,155);
scene.background=new T.Color(0x7ca4af);
const sun=new T.DirectionalLight(0xffedd1,2.51);
sun.position.set(8.5,14.8,10.5);
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-13,right:13,top:12,bottom:-12,near:.3,far:43});
sun.shadow.mapSize.set(2048,2048);
sun.shadow.normalBias=.013;
sun.shadow.bias=-.00016;
sun.shadow.radius=2;
const edge=new T.DirectionalLight(0xfff2d6,1.25);
edge.position.set(-9,6,-8);
scene.add(new T.HemisphereLight(0xdfedff,0xa2b3b7,1.55),sun,edge);
const reflection=new T.WebGLRenderTarget(800,480,{depthBuffer:true});
const sea=new T.Mesh(new T.PlaneGeometry(900,900),new T.ShaderMaterial({
  uniforms:{
    mirrored:{value:reflection.texture},pixels:{value:new T.Vector2()},extent:{value:new T.Vector2()},
    occupied:{value:1}
  },
  vertexShader:`
    varying vec3 w;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      w=p.xyz;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
  fragmentShader:`
    varying vec3 w;
    uniform sampler2D mirrored;
    uniform vec2 pixels;
    uniform vec2 extent;
    uniform float occupied;
    float hash(vec2 a){
      vec3 p=fract(vec3(a.xyx)*vec3(.1031,.11369,.13787));
      p+=dot(p,p.yzx+19.19);
      return fract((p.x+p.y)*p.z);
    }
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec2 uv=gl_FragCoord.xy/pixels;
      vec2 p=w.xz;
      vec2 q=vec2(p.x*.93+p.y*.36,p.y*.93-p.x*.36);
      float swell=noise(q*vec2(.77,.32))*.62+.38*noise(q*vec2(2.31,.69));
      float ch=noise(q*vec2(5.3,1.54)+swell*2.3);
      float fine=noise(q*vec2(12.,3.1)+ch*1.86);
      float crest=ch*.45+fine*.32+swell*.23;
      float dist=length(vec2(p.x/extent.y,p.y/extent.x)*vec2(.88,.98));
      float vignette=smoothstep(.25,.85,distance(uv,vec2(.54,.51)));
      vec3 water=mix(vec3(.017,.067,.095),vec3(.091,.266,.289),uv.y*.88+.24*swell);
      water+=vec3(.045,.093,.103)*(crest-.51);
      float ripple=pow(smoothstep(.62,.99,crest),3.);
      water+=vec3(.33,.39,.39)*ripple*(.32+.67*uv.y);
      water*=1.-vignette*.45;
      float edge=abs(p.x)-extent.y*max(0.,1.-pow(abs(p.y/extent.x),2.56));
      float shade=exp(-max(0.,dist-.75)*3.7);
      water*=1.-.54*shade*occupied;
      vec2 offset=vec2((fine-.5)*.009,(ch-.5)*.024+(swell-.5)*.012);
      vec4 refl=texture2D(mirrored,uv+offset);
      water=mix(water,refl.rgb,clamp(refl.a*.32*occupied,0.,.46));
      float fringe=smoothstep(.45,.87,crest)*exp(-abs(edge+.13+(swell-.5)*.35)*7.);
      water+=vec3(.19,.29,.27)*fringe*occupied*(1.-smoothstep(.95,1.03,abs(p.y/extent.x)));
      gl_FragColor=vec4(water,1.);
      #include <colorspace_fragment>
    }`
}));
sea.rotation.x=-Math.PI/2;
scene.add(sea);
const closeZ=[2.19,1.16,1.06,1.08,2.2,-2.19];
const modes={
  near:[.59,.385,1,1.44],
  side:[0,.101,1,1.994],
  close:[.668,.325,2.27,2.04],
  far:[.59,.385,.39,1.44],
  base:[.59,.385,1,1.44]
};
let ix=-1,mode='near',entry,root=null,az,el,zoom,focusY,focusZ;
function paint() {
  const width=main.clientWidth,height=main.clientHeight;
  if(!width||!height)return;
  const ar=width/height;
  const span=Math.max(2.35*entry.L,10.8*ar)/zoom;
  const vh=span/ar;
  Object.assign(camera,{left:-span/2,right:span/2,top:vh/2,bottom:-vh/2});
  camera.position.set(Math.cos(az)*Math.cos(el)*48,focusY+48*Math.sin(el),focusZ+Math.sin(az)*Math.cos(el)*48);
  camera.lookAt(0,focusY,focusZ);
  camera.updateProjectionMatrix();
  const info=sea.material.uniforms;
  info.extent.value.set(entry.L,entry.B);info.occupied.value=root?1:0;
  if(root) {
    scene.background=null;
    renderer.setClearColor(0,0);
    sea.visible=false;
    root.scale.y=-1;
    renderer.setRenderTarget(reflection);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    root.scale.y=1;
    sea.visible=true;
    renderer.shadowMap.needsUpdate=true;
  }
  renderer.render(scene,camera);
  document.body.dataset.ready='1';
}
function size(){
  const w=main.clientWidth,h=main.clientHeight;
  renderer.setSize(w,h,false);
  reflection.setSize(Math.ceil(w/2),Math.ceil(h/2));
  renderer.getDrawingBufferSize(sea.material.uniforms.pixels.value);
  paint();
}
function display(i,v){
  document.body.dataset.ready='0';
  const previous=ix;
  ix=i;entry=folio[ix];mode=v;
  [az,el,zoom,focusY]=modes[v];
  focusZ=v==='close'?closeZ[ix]:0;
  const level=v==='far'?'far':'near';
  if(root&&(previous!==ix||v==='base'||root.userData.level!==level)){
    scene.remove(root);releaseF26(root);root=null;
  }
  if(!root&&v!=='base'){root=buildF26(entry.id,level);scene.add(root);}
  $('h1').textContent=entry.title+'号';
  $('#series').textContent='0'+(ix+1)+'　/　06　　 '+entry.country+'　·　'+entry.era;
  $('#english').textContent=entry.label;
  $('#missing').hidden=v!=='base';
  const n=root?root.children.reduce((sum,p)=>sum+p.geometry.index.count/3,0):0;
  $('#details').textContent=v==='base'?'V0  /  名录核查':(level==='near'?'近景':'远景')+'　·　'+n.toLocaleString('en-US')+' 三角面';
  $('#story').textContent=v==='base'?'原版未收录此独立外观。此处只显示同机位海面，未运行游戏。':entry.note;
  document.querySelectorAll('.tabs button').forEach((b,k)=>b.setAttribute('aria-pressed',String(k===ix)));
  document.querySelectorAll('.modes button').forEach(b=>b.setAttribute('aria-pressed',String(mode===b.dataset.view)));
  paint();
}
folio.forEach((e,i)=>{
  const btn=document.createElement('button');
  const n=document.createElement('small');n.textContent='0'+(i+1);
  btn.append(n,e.title);
  btn.onclick=()=>display(i,mode);
  $('.tabs').append(btn);
});
for(const b of document.querySelectorAll('.modes button'))b.onclick=()=>display(ix,b.dataset.view);
let down=false,scheduled=false;
function requestPaint(){if(!scheduled)requestAnimationFrame(()=>{scheduled=false;paint();});scheduled=true;}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);down=true;};
canvas.onlostpointercapture=()=>{down=false;};
canvas.onpointermove=e=>{
  if(!down)return;
  az-=e.movementX*.01;el=T.MathUtils.clamp(el+e.movementY*.007,.08,1.378);
  requestPaint();
};
canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.31,3.3);requestPaint();};
window.addEventListener('resize',size);
const url=new URLSearchParams(location.search);
const start=Number(url.get('i'));
display(folio[start]?start:0,Object.hasOwn(modes,url.get('view'))?url.get('view'):'near');
size();
