import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {study} from './showcase.js';
import {editions} from './surface.js';
import {inspect} from './inspect.js';
const el=id=>document.getElementById(id);
const options=new URLSearchParams(location.search);
const ids=Object.keys(editions);
try{openStudio();}catch(error){
  el('err').hidden=false;el('err').textContent='请确认原包文件与 WebGL 2 可用。 '+error.message;
  throw error;
}

function openStudio(){
  const sheet=options.get('compare');
  let id=sheet??options.get('id')??ids[0];
  if(!ids.includes(id))throw Error('Choose one of the twelve E3 / 02 models');
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,90);
  scene.add(new T.HemisphereLight(0xc6dbeb,0xd5e0ee,1.35));
  for(const [col,p,x,y,z] of [[0xfff1de,1.96,-3,-4,3],[0xd5edff,1.28,5,-1,-1],[0xdcf1ff,2,0,3,-3]]){
    const l=new T.DirectionalLight(col,p);l.position.set(x,y,z);scene.add(l);
  }
  let model=study(id),s=editions[id];scene.add(model.root);
  function viewCamera(view,aspect){
    const wide=view==='overall',angle=view==='oblique';
    const aim=wide?new T.Vector3():model.cover.focus.clone();
    if(!wide){aim.x+=s.w*.40;if(angle)aim.y-=s.w*.90;}
    const h=wide?Math.max(model.L*1.09,model.L*1.22/aspect):
      Math.max(s.l*1.52,s.w*(angle?4.8:4.42)/aspect);
    cam.left=-h*aspect/2;cam.right=h*aspect/2;cam.top=h/2;cam.bottom=-h/2;cam.zoom=1;
    const dir=wide?[.32,-1,.22]:angle?[1.32,-1,-.29]:[0,-1,0];
    if(wide)cam.up.set(-1,0,.24);else cam.up.set(0,0,1);
    cam.position.copy(aim).addScaledVector(new T.Vector3(...dir).normalize(),36);
    cam.lookAt(aim);cam.updateProjectionMatrix();cam.updateMatrixWorld();
    // Keep the exact original and the new showpiece in the same framing.
    // The small locator is the only view with surrounding silhouette pieces.
    for(const o of model.root.children)
      if(o!==model.cover.group&&o!==model.shell&&o!==model.specimen)o.visible=wide;
    if(!wide){
      const q=new T.Vector3();
      let extent=0;
      function measure(mesh){
        const p=mesh.geometry.attributes.position;
        for(let i=0;i<p.count;i++){
          q.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).project(cam);
          extent=Math.max(extent,Math.abs(q.x),Math.abs(q.y));
        }
      }
      model.root.updateMatrixWorld(true);
      if(angle)measure(model.specimen);
      for(const t of [0,.5,1]){
        model.cover.pose(t);model.cover.group.updateMatrixWorld(true);
        model.cover.group.children[0].children.forEach(measure);
      }
      cam.zoom=Math.min(1,.90/extent);
      cam.updateProjectionMatrix();
    }
    return aim;
  }
  function appearance(before,t,lod){
    model.specimen.visible=before;model.cover.group.visible=!before;
    model.cover.lod(lod);model.cover.pose(t);renderer.render(scene,cam);
  }
  function close(){
    model.dispose();renderer.dispose();
  }
  const serial=k=>String(ids.indexOf(k)+1).padStart(2,'0');
  if(sheet){
    el('live').hidden=true;el('sheet').hidden=false;
    const fit=()=>el('sheet').style.zoom=Math.min(1,Math.max(.40,innerWidth/2120));
    fit();window.addEventListener('resize',fit);
    el('title').textContent=s.name;
    const code=document.createElement('small');code.textContent=id;el('title').append(code);
    el('concept').textContent=s.title;el('number').textContent=serial(id);
    function frame(host,v,before,t){
      const w=host.clientWidth,h=host.clientHeight;
      const a=document.createElement('canvas');a.width=Math.round(w*1.5);a.height=Math.round(h*1.5);
      renderer.setSize(a.width,a.height,false);
      viewCamera(v,w/h);appearance(before,t,v==='overall'?'mid':'near');
      const c=a.getContext('2d');c.drawImage(renderer.domElement,0,0);
      if(v==='overall'){
        const p=model.cover.focus.clone().project(cam);c.lineWidth=3;c.strokeStyle='#f6cd87';
        c.beginPath();c.arc((p.x+1)*a.width/2,(1-p.y)*a.height/2,22,0,Math.PI*2);c.stroke();
      }
      host.prepend(a);
    }
    frame(el('map'),'overall',false,0);
    ['v0 原盖摘样','E3 闭合','E3 展开','E3 斜视'].forEach((text,i)=>{
      const tile=document.createElement('section');tile.className='tile';el('cards').append(tile);
      const label=document.createElement('div'),num=document.createElement('b');num.textContent='0'+(i+1);
      label.append(num,text);tile.append(label);
      frame(tile,i===0||i===3?'oblique':'front',i===0,i>1?1:0);
    });
    close();document.body.dataset.ready=id;return;
  }
  const box=el('viewport');box.append(renderer.domElement);
  const controls=new OrbitControls(cam,renderer.domElement);
  controls.enablePan=false;controls.maxZoom=12;controls.minZoom=.08;
  let view='front',before=false,t=0,request=0,end=0;
  function draw(){
    const size=s.l*cam.zoom/(cam.top-cam.bottom);
    const lod=size<.025?'far':size<.15?'mid':'near';
    appearance(before,t,lod);
    el('status').textContent=before?'v0 · 原盖':lod==='far'?'远景 · 隐藏':lod==='mid'?'中景 · 简化':'近景 · 精细';
    el('before').setAttribute('aria-pressed',String(before));el('before').textContent=before?'返回 E3':'v0 原盖';
    el('toggle').textContent=before?'展示盖板':t>=.5?'合上盖板':'展开盖板';
    el('slider').value=String(Math.round(t*100));el('value').textContent=el('slider').value+'%';
    box.dataset.lod=lod;box.dataset.before=String(before);box.dataset.pose=t.toFixed(4);
  }
  const choices=['front','oblique','overall'];
  function reset(key){
    view=key;
    const w=box.clientWidth,h=box.clientHeight;
    renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(w,h,false);
    controls.target.copy(viewCamera(key,w/h));controls.update();
    for(const v of choices)el(v).setAttribute('aria-pressed',String(key===v));
    draw();
  }
  function stop(){cancelAnimationFrame(request);request=0;}
  function select(key){
    stop();
    if(id!==key){
      model.dispose();renderer.renderLists.dispose();model=study(key);scene.add(model.root);s=editions[key];id=key;
    }
    t=0;before=false;el('selector').value=key;
    el('model').textContent=s.name;el('pattern').textContent=s.title;
    el('link').href='?compare='+key;
    history.replaceState(null,'','?id='+key+(options.has('verify')?'&verify=1':''));
    if(options.has('verify'))document.body.dataset.audit=JSON.stringify(inspect(model,s));
    reset('front');document.body.dataset.ready=key;
  }
  for(const k of ids)el('selector').add(new Option(serial(k)+'   '+editions[k].name,k));
  el('selector').onchange=e=>select(e.target.value);
  el('prev').onclick=()=>select(ids[(ids.indexOf(id)+ids.length-1)%ids.length]);
  el('next').onclick=()=>select(ids[(ids.indexOf(id)+1)%ids.length]);
  for(const k of choices)el(k).onclick=()=>reset(k);
  el('before').onclick=()=>{stop();before=!before;reset('oblique');};
  el('slider').oninput=e=>{stop();t=Number(e.target.value)/100;before=false;draw();};
  el('toggle').onclick=()=>{
    if(before){before=false;draw();return;}
    end=request?1-end:t>=.5?0:1;
    stop();
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){t=end;draw();return;}
    const start=performance.now(),from=t;
    function frame(now){
      const q=T.MathUtils.clamp((now-start)/620,0,1);
      t=q===1?end:from+(end-from)*q*q*(3-2*q);
      draw();request=q===1?0:requestAnimationFrame(frame);
    }
    request=requestAnimationFrame(frame);
  };
  renderer.domElement.ondblclick=()=>reset('front');
  select(id);controls.addEventListener('change',draw);
  new ResizeObserver(()=>reset(view)).observe(box);
  window.addEventListener('pagehide',e=>{if(!e.persisted){stop();controls.dispose();close();}});
}
