import * as T from 'three';
import { createFieldArt } from './index.js';
import { palettes } from './valley.js';

function run() {
  const $=s=>document.querySelector(s);
  const canvas=$('canvas'), panel=$('main');
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(39,1,.12,360);
  const target=new T.Vector3(), sphere=new T.Spherical();
  const views=[
    [[13.5,4.83,25.5],[-2.05,4.15,-1]],
    [[-1.5,3.45,16.2],[-7.17,3.81,1.35]],
    [[9.8,2.55,15.5],[5.6,2.25,-9]],
    [[30,14,79],[-.5,3.1,-2]]
  ];
  let art,light='day',base=false,detail='auto',view=0;
  const format=n=>n.toLocaleString('en-US');
  function draw() {
    camera.position.setFromSpherical(sphere).add(target);
    camera.lookAt(target);
    art.display.visible=!base;
    art.update(camera);
    renderer.render(scene,camera);
    $('output').textContent=(base?'底景':['近景','中景','远景'][art.level])+'　'+format(renderer.info.render.triangles)+' △';
    canvas.dataset.level=String(art.level);
    canvas.dataset.calls=String(renderer.info.render.calls);
    canvas.dataset.triangles=String(renderer.info.render.triangles);
  }
  function build() {
    art?.dispose();
    art=createFieldArt({light,detail});
    scene.add(art.root);
    scene.fog=new T.FogExp2(palettes[light].mist,.0069);
    scene.background=new T.Color(palettes[light].rim);
  }
  function go(index){
    view=index;
    camera.fov=index===3?(camera.aspect<1?35:24):(camera.aspect<1?56:39);
    camera.updateProjectionMatrix();
    const [eye,at]=views[index];
    target.fromArray(at);
    sphere.setFromVector3(new T.Vector3().fromArray(eye).sub(target));
    if(camera.aspect<1 && index!==2) {
      sphere.radius*=Math.min(index===1?2.41:1.78,1/Math.pow(camera.aspect,index===1?.98:.79));
      if(index===0) target.x-=2.1*(1-camera.aspect);
      sphere.radius=Math.min(sphere.radius,106);
    }
    document.querySelectorAll('[data-view]').forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset.view===view)));
    draw();
  }
  function resize() {
    renderer.setPixelRatio(Math.min(2,devicePixelRatio));
    renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;

    go(view);
  }
  function move(dx,dy,zoom=1) {
    sphere.theta-=dx*.005;
    sphere.phi=T.MathUtils.clamp(sphere.phi-dy*.004,.32,Math.PI/2+.09);
    sphere.radius=T.MathUtils.clamp(sphere.radius*zoom,10,108);
    sphere.phi=Math.min(sphere.phi,Math.acos((.7-target.y)/sphere.radius));
    draw();
  }
  function show(on){
    panel.hidden=!on;
    $('#reveal').hidden=on;
  }
  const points=new Map();
  const span=()=>{const [a,b]=points.values();return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));};
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId); points.set(e.pointerId,e);};
  canvas.onpointermove=e=>{
    const prev=points.get(e.pointerId);
    if(!prev)return;
    const dist=points.size===2?span():0;
    points.set(e.pointerId,e);
    if(dist) move(0,0,dist/span());
    else move(e.x-prev.x,e.y-prev.y);
  };
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>points.delete(e.pointerId);
  canvas.onwheel=e=>{e.preventDefault();move(0,0,Math.exp(T.MathUtils.clamp(e.deltaY,-650,650)*.001));};
  canvas.ondblclick=()=>go(view);
  window.addEventListener('keydown',e=>{
    const k=e.key.toLowerCase();
    if(k==='h') show(panel.hidden);
    if(k==='escape') show(true);
    if(k==='home') go(view);
    const args={arrowleft:[-18,0],arrowright:[18,0],arrowup:[0,14],arrowdown:[0,-14],'+':[0,0,.9],'-':[0,0,1.1]};
    if(Object.hasOwn(args,k)){e.preventDefault();move(...args[k]);}
  });
  $('#light').onclick=()=>{
    light=light==='day'?'dusk':'day';
    $('#light').textContent=light==='day'?'切至斜阳':'切至晴昼';
    build();draw();
  };
  $('#base').onclick=()=>{
    base=!base;
    $('#base').textContent=base?'看成景':'看底景';
    draw();
  };
  $('#hide').onclick=()=>show(false);
  $('#reveal').onclick=()=>show(true);
  document.querySelectorAll('[data-view]').forEach(el=>el.onclick=()=>go(+el.dataset.view));
  document.querySelectorAll('[data-lod]').forEach(el=>el.onclick=()=>{
    detail=el.dataset.lod==='auto'?'auto':+el.dataset.lod;
    art.setDetail(detail);
    document.querySelectorAll('[data-lod]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===el)));
    draw();
  });
  window.addEventListener('resize',resize);
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return;
    art.dispose();
    renderer.dispose();
  },{once:true});
  build();resize();
  $('#error').hidden=true;
}
try { run(); }
catch(e){
  document.querySelector('#error').textContent='预览需要 WebGL 2。'+e.message;
  throw e;
}
