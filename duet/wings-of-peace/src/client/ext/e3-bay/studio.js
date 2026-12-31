import { inspect } from './verify.js';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { fixture } from './fixture.js';
import { art } from './panels.js';

const el=id=>document.getElementById(id);
function fail(error) {
  el('err').hidden=false;
  el('err').textContent='预览未就绪，请检查 WebGL 2 和浏览器控制台。 '+error.message;
}
try { start(); } catch(error) { fail(error); throw error; }

function start(){
  const qs=new URLSearchParams(location.search);
  const sheet=qs.get('sheet');
  const id=sheet??qs.get('id')??'f14d';
  if(!Object.hasOwn(art,id))throw Error('Unknown E3 id');
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-1,1,1,-1,.02,90);
  camera.up.set(0,0,1);
  scene.add(new T.HemisphereLight(0xd1e1f5,0xc6d6ee,1.42));
  function light(x,y,z,color,energy){
    const lamp=new T.DirectionalLight(color,energy);
    lamp.position.set(x,y,z);scene.add(lamp);
  }
  light(-3,-4,3,0xfff4de,1.82);
  light(5,-1,-1,0xd6edff,1.26);
  light(0,3,-3,0xdfecff,1.9);
  let f,style,current;
  function load(key){
    if(f){f.dispose();renderer.renderLists.dispose();}
    current=key;
    style=art[key]; f=fixture(key); scene.add(f.root);
  }
  function frame(which,aspect,zoom=1) {
    const wide=which==='wide';
    const target=wide?new T.Vector3():f.panel.focus.clone();
    if(which==='angle')target.y-=style.w*.32;
    const dir=which==='belly'?[0,-1,0]:wide?[.24,-1,.21]:[1.25,-1,-.24];
    camera.up.set(0,0,1);
    if(wide)camera.up.set(-1,0,.2);
    const h=wide?Math.max(f.L*1.09,f.L*1.22/aspect):
      Math.max(style.l*1.47,style.w*4.14/aspect);
    camera.left=-h*aspect*.5; camera.right=-camera.left;
    camera.top=h*.5;camera.bottom=-camera.top; camera.zoom=zoom;
    camera.position.copy(target).addScaledVector(new T.Vector3(...dir).normalize(),32);
    camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    return target;
  }
  load(id);
  if(sheet){
    el('viewer').hidden=true;el('sheet').hidden=false;
    function fit(){el('sheet').style.zoom=Math.min(1,Math.max(.42,innerWidth/2376));}
    fit();window.addEventListener('resize',fit);
    el('index').textContent='0'+(Object.keys(art).indexOf(id)+1);
    el('headline').textContent=style.name;
    const code=document.createElement('span');code.textContent=id;el('headline').append(code);
    el('subtitle').textContent=style.title+'　 /　装饰性双片盖板';
    function shot(host,view,t,base) {
      const w=host.clientWidth,h=host.clientHeight;
      renderer.setSize(w*2,h*2,false);
      frame(view,w/h,view==='wide'?1:view==='angle'?.95:1);
      f.panel.group.visible=!base;f.specimen.visible=base==='stamp';
      f.panel.lod(view==='wide'?'mid':'near');
      f.panel.pose(t);renderer.render(scene,camera);
      const canvas=document.createElement('canvas');
      canvas.width=w*2;canvas.height=h*2;
      const c=canvas.getContext('2d');
      c.drawImage(renderer.domElement,0,0);
      if(view==='wide'){
        const p=f.panel.focus.clone().project(camera);
        c.strokeStyle='#ffd38d';c.lineWidth=4;c.beginPath();
        c.arc((p.x+1)*w,(1-p.y)*h,30,0,2*Math.PI);c.stroke();
      }
      host.prepend(canvas);
    }
    shot(el('map'),'wide',0,false);
    ['v0 原表面','v0 原盖摘样','E3 闭合','E3 展开','E3 斜视'].forEach((name,i)=>{
      const plate=document.createElement('div');
      plate.className='plate';
      const label=document.createElement('label'), index=document.createElement('b');
      index.textContent='0'+(i+1);label.append(index,name);plate.append(label);el('cards').append(plate);
      shot(plate,i===4||i===1?'angle':'belly',i>2?1:0,i===1?'stamp':i===0);
    });
    renderer.dispose();f.dispose();document.body.dataset.ready=id;
    return;
  }

  const box=el('scene');box.append(renderer.domElement);
  const orbit=new OrbitControls(camera,renderer.domElement);
  orbit.enablePan=false;orbit.minZoom=.09;orbit.maxZoom=12;
  const buttons=new Map();
  let mode='belly', base=false, progress=0, running=0;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function draw(){
    const height=(camera.top-camera.bottom)/camera.zoom;
    const fraction=style.l/height;
    const lod=fraction<.034?'far':fraction<.16?'mid':'near';
    f.panel.group.visible=!base;f.specimen.visible=base==='stamp';
    f.panel.lod(lod);f.panel.pose(progress);
    el('readout').textContent=base==='stamp'?'v0 · 原盖摘样':base?'v0 · 未切分外壳':
      lod==='far'?'远景 · 装饰隐藏':lod==='mid'?'中景 · 简化':'近景 · 精细';
    el('base').setAttribute('aria-pressed',String(base===true));
    el('stamp').setAttribute('aria-pressed',String(base==='stamp'));
    el('base').textContent=base===true?'返回 E3':'v0 原表面';
    el('toggle').textContent=base?'展示盖板':progress>=.5?'合上盖板':'展开盖板';
    el('slider').value=String(Math.round(progress*100));
    el('value').textContent=Math.round(progress*100)+'%';
    renderer.render(scene,camera);
    box.dataset.lod=lod;box.dataset.base=String(base);
    box.dataset.pose=progress.toFixed(4);
  }
  function reset(which=mode){
    mode=which;
    const w=box.clientWidth,h=box.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(w,h,false);
    orbit.target.copy(frame(which,w/h));orbit.update();
    for(const view of ['belly','angle','wide'])el(view).setAttribute('aria-pressed',String(view===mode));
    draw();
  }
  function select(key) {
    cancelAnimationFrame(running);running=0;
    if(current!==key)load(key);
    base=false;progress=0;
    if(qs.has('verify')) document.body.dataset.audit=JSON.stringify(inspect(f,style));
    for(const [k,b] of buttons)b.setAttribute('aria-pressed',String(k===key));
    el('model').textContent=style.name;
    el('design').textContent=style.title;
    el('compare').href='?sheet='+current;
    history.replaceState(null,'','?id='+current);
    reset('belly');document.body.dataset.ready=key;
  }
  for(const [key,v] of Object.entries(art)) {
    const b=document.createElement('button');
    b.textContent=v.name;b.dataset.id=key;b.onclick=()=>select(key);el('list').append(b);buttons.set(key,b);
  }
  for(const name of ['belly','angle','wide'])el(name).onclick=()=>reset(name);
  function stop(){cancelAnimationFrame(running);running=0;}
  el('base').onclick=()=>{stop();base=base!==true;draw();};
  el('stamp').onclick=()=>{stop();base=base==='stamp'?false:'stamp';reset('angle');};
  el('slider').oninput=()=>{stop();base=false;progress=Number(el('slider').value)/100;draw();};
  let destination=0;
  el('toggle').onclick=()=>{
    if(base){base=false;draw();return;}
    const end=running?1-destination:progress>=.5?0:1;
    stop();destination=end;
    if(reduce.matches){progress=end;draw();return;}
    const from=progress, began=performance.now();
    function tick(now) {
      const t=T.MathUtils.clamp((now-began)/720,0,1);
      progress=from+(end-from)*t*t*(3-2*t);
      if(t===1)progress=end;
      draw();running=t<1?requestAnimationFrame(tick):0;
    }
    running=requestAnimationFrame(tick);
  };
  select(id);
  renderer.domElement.ondblclick=()=>reset('belly');
  orbit.addEventListener('change',draw);
  new ResizeObserver(()=>reset()).observe(box);
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return;
    stop();orbit.dispose();f.dispose();renderer.dispose();
  });
}
