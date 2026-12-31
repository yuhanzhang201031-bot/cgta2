import * as T from 'three';
import {portrait as buildPortrait} from './portraits.js';
import {styles,decorate} from './appearance.js';
import {enamel} from './tessera.js';
const $=s=>document.querySelector(s);
const items=Object.keys(styles);
const canvas=$('#canvas'),dial=$('#pose'),status=$('#status');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
renderer.autoClear=false;renderer.setClearColor(0x000000,0);
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.012,125);
function studio(){
  const light=(x,y,z,color,power)=>{
    const key=new T.DirectionalLight(color,power);
    key.position.set(x,y,z);scene.add(key);
  };
  scene.add(new T.HemisphereLight(0xeaf6ff,0x9e8884,1.2));
  light(4,7,-3,0xffe9cf,2.15); light(-4,1,-2,0xa4d1ff,1.5);
  light(-1,4,6,0xffedd6,2); light(1,-2,-4,0xe3dfff,.43);
  const data=[],w=256,h=128;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const v=y/h,u=x/w;
    const white=(Math.abs(u-.21)<.072&&v>.53&&v<.83)||(Math.abs(u-.63)<.055&&v>.19&&v<.34);
    const blue=(Math.abs(u-.85)<.034&&v>.37&&v<.76);
    const sky=.055+.2*v;
    data.push(...(white?[2.65,2.4,2.11]:blue?[1,1.8,2.76]:[sky,sky*1.1,sky*1.3]),1);
  }
  const map=new T.DataTexture(new Float32Array(data),w,h,T.RGBAFormat,T.FloatType);
  map.mapping=T.EquirectangularReflectionMapping;map.needsUpdate=true;scene.environment=map;
}
studio();
const materials=enamel(),V=(...a)=>new T.Vector3(...a);
const state={lod:0,view:'macro',q:.68};
let model,w,h,aspect,portrait,queued=false,drag;

function select(id){
  if(!items.includes(id))return;
  if(model?.id!==id){
    if(model){
      scene.remove(model.root);
      model.trim.dispose();
      const drop=new Set();
      model.root.traverse(m=>{
        if(!m.isMesh)return;
        drop.add(m.geometry);
        for(const a of [m.material].flat()){drop.add(a);if(a.map)drop.add(a.map);}
      });
      for(const o of drop)o.dispose();
    }
    const b=buildPortrait(id),trim=decorate(id,b.ends,materials);
    b.root.add(trim.root);
    model={...b,trim,id};scene.add(b.root);
  }
  const {name,caption,fixed}=styles[id];
  $('#number').textContent=String(items.indexOf(id)+1).padStart(2,'0')+' / '+items.length;
  $('#name').textContent=name;$('#id').textContent=id;
  $('#caption').textContent=caption;$('#mode').textContent=fixed?'内圈热光':'开合与热光';
  frame();
}
function frame(){
  const context=state.view==='context',square=state.view==='face';
  const chosen=context?model.ends:[model.ends[0]];
  const focus=V();
  for(const a of chosen)focus.add(V(0,0,-a.depth*.78).applyQuaternion(a.orientation).add(a.origin));
  focus.divideScalar(chosen.length);
  const r=chosen[0].radius;
  const span=Math.max(...chosen.map(a=>Math.abs(a.origin.x-focus.x)+r));
  const style=styles[model.id];
  state.target=focus;
  state.width=context?Math.max(span*2.85,r*7.6):r*(square?3.15:3.42);
  state.x=square?0:context?(style.wide?.12:.27):(style.x??.53);
  state.y=square?0:context?(style.wide?-.16:.19):(style.y??.16);
  state.zoom=1;request();
}
function draw(){
  queued=false;
  if(!model||!w||!h)return;
  const {lod,view,q,target,x,y,zoom,width}=state;
  const partW=portrait?w:Math.floor(w/2), partH=portrait?Math.floor(h/2):h;
  aspect=partW/partH;
  const dim=(width/zoom)*Math.max(1/aspect,view==='context'?.48:.86);
  const dist=.5*dim/Math.tan(T.MathUtils.degToRad(camera.fov*.5));
  camera.position.copy(target).addScaledVector(V(Math.sin(x)*Math.cos(y),Math.sin(y),-Math.cos(x)*Math.cos(y)),dist);
  camera.lookAt(target);camera.aspect=aspect;camera.updateProjectionMatrix();
  model.near.visible=lod!==2;model.far.visible=lod===2;
  model.trim.show(lod,q);
  renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true);
  const triangles=[];
  for(const pass of [0,1]){
    const left=portrait?0:partW*pass, bottom=portrait?partH*(1-pass):0;
    renderer.setViewport(left,bottom,partW,partH);renderer.setScissor(left,bottom,partW,partH);
    model.trim.root.visible=!!pass;
    for(const layer of model.shells)layer.visible=!pass;
    renderer.render(scene,camera);
    triangles.push(renderer.info.render.triangles);
  }
  document.querySelectorAll('[data-id],[data-lod],[data-camera]').forEach(b=>{
    const d=b.dataset;
    b.setAttribute('aria-pressed',String(d.id===model.id||d.lod===String(lod)||d.camera===view));
  });
  $('#detail').textContent=['LOD 0 · 近','LOD 1 · 中','LOD 2 · 远'][lod]+'  /  '+triangles[0].toLocaleString('en-US')+' TRI';
  $('#tris').textContent='E1 · 02  /  '+triangles[1].toLocaleString('en-US')+' TRI';
  $('output').value=q.toFixed(2);
  status.hidden=true;
  canvas.dataset.state=[model.id,view,lod,q.toFixed(2)].join('/');
  canvas.dataset.anchors=String(model.ends.length);
}
function request(){if(!queued){queued=true;requestAnimationFrame(draw);}}
function resize(){
  w=canvas.clientWidth;h=canvas.clientHeight;
  portrait=matchMedia('(max-width:680px)').matches;
  renderer.setSize(w,h,false);request();
}
for(const id of items){
  const {name}=styles[id];
  const b=document.createElement('button');b.dataset.id=id;b.textContent=name;
  b.onclick=()=>select(id);$('#samples').append(b);
}
for(const b of document.querySelectorAll('[data-lod]'))b.onclick=()=>{state.lod=+b.dataset.lod;request();};
for(const b of document.querySelectorAll('[data-camera]'))b.onclick=()=>{state.view=b.dataset.camera;frame();};
dial.oninput=()=>{state.q=dial.valueAsNumber;request();};
$('#reset').onclick=()=>{state.lod=0;state.q=.68;dial.value='.68';state.view='macro';frame();};
canvas.ondblclick=frame;
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,state.x,state.y];};
canvas.onpointermove=e=>{
  if(!drag)return;
  state.x=drag[2]+(e.clientX-drag[0])*.006;
  state.y=T.MathUtils.clamp(drag[3]+(e.clientY-drag[1])*.006,-1.4,1.4);request();
};
canvas.onlostpointercapture=()=>drag=null;
canvas.onwheel=e=>{e.preventDefault();state.zoom=T.MathUtils.clamp(state.zoom*Math.exp(-e.deltaY*.001),.14,2.4);request();};
window.addEventListener('error',e=>{status.hidden=false;status.textContent=e.message;});
new ResizeObserver(resize).observe(canvas);
resize();const start=location.hash.slice(1);select(items.includes(start)?start:items[0]);
