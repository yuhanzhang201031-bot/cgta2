import * as T from 'three';
import {makeF22,vessels,disposeF22} from './index.js';

const $=s=>document.querySelector(s);
const canvas=$('canvas');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.05;
const scene=new T.Scene();
scene.background=new T.Color(0xacc0c7);
scene.fog=new T.FogExp2(0x8eb5c1,.008);
const camera=new T.PerspectiveCamera(29,1,.1,300);
const sun=new T.DirectionalLight(0xffeed4,2.32);
sun.position.set(7,12,6);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{top:7,bottom:-7,left:-7,right:7,near:2,far:28});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias=-.00013;
sun.shadow.normalBias=.007;
sun.shadow.radius=2;
const fill=new T.DirectionalLight(0xc6eaff,1.54);
fill.position.set(-4,4,-7);
scene.add(sun,fill,new T.HemisphereLight(0xc4e7ff,0x739aaa,1.57));

// A static, procedural water backdrop. Only the exhibit casts shadows.
const water=new T.Mesh(new T.PlaneGeometry(480,480),new T.ShaderMaterial({
  uniforms:{mode:{value:0},presence:{value:1}},
  vertexShader:`
    varying vec3 world;
    void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;}
  `,
  fragmentShader:`
    varying vec3 world;
    uniform float mode,presence;
    float hash(vec2 p) {
      vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float n(vec2 p){
      vec2 u=fract(p);u=u*u*(3.-2.*u);
      vec2 a=floor(p);
      return mix(mix(hash(a),hash(a+vec2(1,0)),u.x),
        mix(hash(a+vec2(0,1)),hash(a+vec2(1,1)),u.x),u.y);
    }
    void main(){
      vec2 q=world.xz;
      vec3 eye=normalize(cameraPosition-world);
      float d=length(cameraPosition-world);
      float fres=pow(1.-abs(eye.y),4.);
      vec2 p=q*mat2(.85,-.53,.53,.85);
      float wave=n(p*vec2(.75,3.6))*.45+n(p*vec2(2.8,11.))*.33+n(p*vec2(5.,25.))*.16+n(p*vec2(17.,51.))*.06;
      float slope=smoothstep(.3,.8,wave);
      vec3 c=mix(vec3(.014,.067,.089),vec3(.055,.157,.192),n(q*.14)*.76+.12);
      c*=.79+.38*slope;
      c+=vec3(.039,.065,.084)*smoothstep(.58,.91,wave)*(.53+fres);
      c+=vec3(.32,.4,.44)*pow(smoothstep(.68,.96,wave),3.)*.45;
      float w=mode<.5?.88:(mode<1.5?1.:.51);
      float width=w*(1.-.84*smoothstep(1.,6.3,q.y)-.18*smoothstep(4.,6.,-q.y));
      float dist=max(abs(q.x)-width,abs(q.y-.04)-5.88);
      if(mode>1.5)dist=min(dist,max(abs(abs(q.x)-1.13)-.188,abs(q.y+2.91)-3.01));
      float contact=exp(-max(0.,dist)*3.);
      c*=1.-presence*(.49*contact+.12*exp(-max(0.,dist)*.56));
      c+=presence*vec3(.085,.17,.19)*contact*smoothstep(.46,.93,wave);
      c=mix(c,vec3(.28,.435,.51),min(1.,fres*.68+smoothstep(24.,84.,d)*.7));
      c=mix(c,vec3(.309,.39,.423),smoothstep(55.,118.,d));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(172.,192.,199.)/255.,smoothstep(64.,119.,d));
    }
  `
}));
water.rotation.x=-Math.PI/2;
scene.add(water);
const shadow=new T.Mesh(new T.PlaneGeometry(23,23),new T.ShadowMaterial({opacity:.44,transparent:true,depthWrite:false}));
shadow.rotation.x=-Math.PI/2;shadow.position.y=.002;shadow.receiveShadow=true;
scene.add(shadow);

const angles={front:[1.001,.383],profile:[Math.PI*.5,.124],aft:[-2.28,.315],deck:[-1.57,1.23],close:[1.186,.294]};
const config={ships:'zumwalt',views:'front',detail:'near',state:'after'};
const groups={ships:vessels.map(v=>[v.id,v.name]),views:[['front','前斜'],['profile','侧面'],['aft','后斜'],['deck','俯视'],['close','细部']],detail:[['near','近'],['mid','中'],['far','远']],state:[['before','v0'],['after','F22']]};
const params=new URLSearchParams(location.search);
for(const [key,choices] of Object.entries(groups)){
  if(choices.some(([k])=>k===params.get(key))) config[key]=params.get(key);
  for(const [value,label] of choices){
    const btn=document.createElement('button');
    btn.textContent=label; btn.dataset.value=value;
    btn.onclick=()=>{config[key]=value;refresh(key==='views'||key==='ships');};
    $('#'+key).append(btn);
  }
}
let yaw,pitch,zoom,root;
function render(){
  const aspect=innerWidth/innerHeight;
  const span=Math.max(.98,Math.abs(Math.sin(yaw))*1.04);
  const close=config.views==='close';
  const radius=(close?Math.max(6.7,11/aspect):Math.max(innerHeight<510?14.35:12.8,28.6*span/aspect))*zoom;
  const y=close?1.303:config.ships==='america'?.918:.812;
  const z=close?-.22:0;
  camera.position.set(radius*Math.sin(yaw)*Math.cos(pitch),radius*Math.sin(pitch)+y,z+radius*Math.cos(yaw)*Math.cos(pitch));
  camera.lookAt(0,y,z);
  renderer.render(scene,camera);
}
function reset(){
  [yaw,pitch]=angles[config.views];zoom=1;
}
function refresh(reframe){
  const index=vessels.findIndex(v=>v.id===config.ships), v=vessels[index];
  const shown=config.state==='after';
  if(reframe)reset();
  if(root&&(root.userData.id!==v.id||root.userData.level!==config.detail)){
    disposeF22(root);root=null;
  }
  if(!root&&shown){root=makeF22(v.id,config.detail);scene.add(root);}
  if(root)root.visible=shown;
  for(const key of Object.keys(groups))for(const b of $('#'+key).children){
    b.setAttribute('aria-pressed',String(config[key]===b.dataset.value));
  }
  const count=shown?root.children.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0):0;
  $('h1').textContent=v.name;
  const en=document.createElement('small');en.textContent=v.en;$('h1').append(en);
  $('#desc').textContent='0'+(index+1)+' / '+v.motif;
  $('#count').textContent=count.toLocaleString('en-US')+' TRI';
  $('#absent').hidden=shown;
  water.material.uniforms.mode.value=index;
  water.material.uniforms.presence.value=shown?1:0;
  render();
}
function resize(){
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  render();
}
let drag;
canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,yaw,pitch];canvas.setPointerCapture(e.pointerId)};
canvas.onpointermove=e=>{
  if(!drag)return;
  yaw=drag[2]-(e.clientX-drag[0])*.008;
  pitch=T.MathUtils.clamp(drag[3]+(e.clientY-drag[1])*.006,.053,1.55);
  render();
};
canvas.onlostpointercapture=()=>{drag=null};
canvas.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(e.deltaY*.001),.31,2.8);render()};
canvas.ondblclick=()=>{reset();render()};
window.addEventListener('resize',resize);
reset();resize();refresh(true);
document.body.dataset.ready='yes';

