import * as T from 'three';
import {createF24,disposeF24,f24Catalog} from './index.js';

const el=id=>document.getElementById(id);
window.addEventListener('error',e=>{
  el('note').hidden=false;el('note').textContent='预览错误 · '+e.message;
});
const canvas=el('view');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:false});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const camera=new T.OrthographicCamera(-14,14,9,-9,.1,600);
const scene=new T.Scene();
scene.background=new T.Color(0x143946);
const sky=new T.HemisphereLight(0xd7edff,0x728e9f,1.52);
const sun=new T.DirectionalLight(0xffe6c5,2.16);
sun.position.set(-12,18,-8);
sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-15,right:15,bottom:-15,top:15,near:1,far:58});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.set(2048,2048);
sun.shadow.normalBias=.013;
sun.shadow.bias=-.00012;
sun.shadow.radius=2.25;
const rim=new T.DirectionalLight(0xa2e3ff,1.43);
rim.position.set(5,5,12);
scene.add(sky,sun,rim);

// The illustration on the ground lives in the viewer. It never becomes part of the model.
const sea=new T.MeshStandardMaterial({color:0xffffff,roughness:.91,metalness:.06});
const mode={value:0},beam={value:1.4};
sea.onBeforeCompile=shader=>{
  shader.uniforms.mode=mode;
  shader.uniforms.beam=beam;
  shader.vertexShader='varying vec3 planePos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nplanePos = (modelMatrix*vec4(position,1.0)).xyz;');
  shader.fragmentShader=`
    varying vec3 planePos;
    uniform float mode,beam;
    float rnd(vec2 v) {
      vec3 p=fract(vec3(v.xyx)*vec3(.1031,.103,.0973));
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float noise2(vec2 p) {
      vec2 i=floor(p),q=fract(p);
      q=q*q*(3.-2.*q);
      return mix(mix(rnd(i),rnd(i+vec2(1.,0.)),q.x),
                 mix(rnd(i+vec2(0.,1.)),rnd(i+1.),q.x),q.y);
    }
    float chop(vec2 p){
      p=mat2(.92,-.38,.38,.92)*p;
      float a=noise2(p*vec2(.58,1.6));
      float b=noise2(p*vec2(2.2,6.7)+a);
      return a*.36+b*.34+noise2(p*vec2(5.1,18.)+b)*.21+noise2(p*vec2(8.2,38.)+a+b)*.09;
    }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 uvSea=planePos.xz;
    float fade=clamp(.54+uvSea.x*.05-uvSea.y*.016,0.,1.);
    float width=beam*(1.-.87*smoothstep(4.,12.,uvSea.y)-.22*smoothstep(7.,12.,-uvSea.y));
    float edge=max(0.,max(abs(uvSea.x)-width,abs(uvSea.y)-11.94));
    if(mode<.5) {
      float w=chop(uvSea*vec2(1.14,.85));
      float gloss=smoothstep(.54,.91,w)*(.15+fade*fade*.83);
      float fleck=smoothstep(.71,.89,w)*(.09+fade*.24);
      vec3 color=mix(vec3(.008,.048,.07),vec3(.046,.175,.209),fade);
      color*=.75+w*.52+noise2(uvSea*.31)*.15;
      color+=gloss*vec3(.119,.199,.226)+fleck*vec3(.58,.55,.44);
      color*=1.-.5*exp(-edge*1.25);
      color+=vec3(.15,.31,.32)*(1.-smoothstep(.025,.44,edge))*smoothstep(.48,.77,w);
      diffuseColor.rgb=color;
    } else {
      diffuseColor.rgb=mix(vec3(.036,.059,.089),vec3(.116,.184,.209),fade);
      diffuseColor.rgb*=1.-.62*exp(-edge*1.45);
    }
  `);
};
const floor=new T.Mesh(new T.PlaneGeometry(950,950).rotateX(-Math.PI/2),sea);
floor.receiveShadow=true;
scene.add(floor);

let current=0,detail='near',view='bow',environment='sea',ship,height=1.55,zoom=1,yaw=.68,elev=.47;
const angles={bow:[.68,.47],side:[0,.138],deck:[.235,1.29]};
const draw=()=>{
  if(!ship)return;
  const w=innerWidth,h=innerHeight,aspect=w/h;
  const tilt=aspect<.87 && view!=='side' ? .731 : 0;
  const across=24*Math.abs(Math.cos(yaw))+2*beam.value*Math.abs(Math.sin(yaw));
  const depth=24*Math.abs(Math.sin(yaw))+2*beam.value*Math.abs(Math.cos(yaw));
  const spanY=depth*Math.sin(elev)+4.55*Math.cos(elev);
  let half=Math.max((across+1.3)*1.135,spanY*aspect*1.19,10.6)/2;
  camera.position.set(-180*Math.cos(elev)*Math.cos(yaw),height+180*Math.sin(elev),180*Math.cos(elev)*Math.sin(yaw));
  camera.up.set(0,1,0);
  camera.lookAt(0,height,0); camera.rotateZ(tilt);
  if(tilt){
    camera.updateMatrixWorld();
    const p=new T.Vector3();half=0;
    for(const m of ship.children){
      const attr=m.geometry.getAttribute('position');
      for(let i=0;i<attr.count;i++){
        p.fromBufferAttribute(attr,i).applyMatrix4(camera.matrixWorldInverse);
        half=Math.max(half,Math.abs(p.x)*1.14,Math.abs(p.y)*aspect*1.63);
      }
    }
  }
  half/=zoom;
  Object.assign(camera,{left:-half,right:half,top:half/aspect,bottom:-half/aspect});
  camera.updateProjectionMatrix();
  renderer.render(scene,camera);
};
function active(id,v){
  for(const b of el(id).children)b.setAttribute('aria-pressed',String(b.dataset.v===v));
}
function refresh(){
  const spec=f24Catalog[current];
  if(ship)disposeF24(ship);
  ship=createF24(spec.id,detail);
  scene.add(ship);
  beam.value=[1.81,2.55,1.24][current];height=[1.44,1.57,1.71][current];
  el('name').textContent=spec.name;
  el('latin').textContent=spec.label+'　/　'+spec.mark;
  let tris=0; ship.traverse(o=>{if(o.isMesh)tris+=o.geometry.index.count/3;});
  el('stats').textContent=(detail==='near'?'NEAR':'FAR')+'  ·  '+tris.toLocaleString('en-US')+' TRI  /  '+ship.children.length+' MESH';
  active('models',String(current));active('detail',detail);
  draw();
  el('note').hidden=true;
}
function setAngle(v) {
  view=v;[yaw,elev]=angles[view];zoom=1;active('angles',v);draw();
}
function setEnvironment(v) {
  environment=v;
  const studio=environment==='studio';
  mode.value=studio?1:0;floor.position.y=studio?-.325:0;
  sky.intensity=studio?1.89:1.52;
  sun.color.set(studio?0xfff6e8:0xffe6c5);
  active('modes',v);draw();
}
f24Catalog.forEach((spec,j)=>{
  const b=document.createElement('button');
  b.textContent=spec.name;b.dataset.v=String(j);el('models').appendChild(b);
});
for(const [id,fn] of Object.entries({
  models:v=>{current=Number(v);refresh();},detail:v=>{detail=v;refresh();},
  angles:setAngle,modes:setEnvironment
})){
  el(id).addEventListener('click',e=>{const v=e.target.dataset.v;if(v)fn(v);});
}
const touches=new Map();
const distance=()=>{const [a,b]=[...touches.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
const scale=k=>{zoom=T.MathUtils.clamp(zoom*k,.65,3.45);};
canvas.addEventListener('pointerdown',e=>{
  canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
});
canvas.addEventListener('pointermove',e=>{
  const p=touches.get(e.pointerId);if(!p)return;
  const x=e.clientX,y=e.clientY,old=touches.size===2?distance():0;
  touches.set(e.pointerId,{x,y});
  if(touches.size===1){
    yaw+=(x-p.x)*.008;elev=T.MathUtils.clamp(elev+(y-p.y)*.008,.114,1.562);active('angles','');
  }else if(old>0)scale(distance()/old);
  draw();
});
for(const n of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(n,e=>touches.delete(e.pointerId));
canvas.addEventListener('wheel',e=>{e.preventDefault();scale(Math.exp(-.001*e.deltaY));draw();},{passive:false});
canvas.addEventListener('dblclick',()=>setAngle('bow'));
const resize=()=>{renderer.setSize(innerWidth,innerHeight,false);draw();};
window.addEventListener('resize',resize);
resize();setAngle('bow');setEnvironment('sea');refresh();
