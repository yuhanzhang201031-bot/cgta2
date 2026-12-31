import * as T from './three.module.js';
import {createF8Shell,f8Catalog} from './collection.mjs';
const $=s=>document.querySelector(s);
const canvas=$('canvas'), plate=$('#scene');
const rad=Math.PI/180;
const views={front:[-52,26,'3/4  FRONT'],side:[-90,0,'PROFILE'],top:[-90,89.999,'PLAN'],back:[134,26,'3/4  REAR'],below:[-59,-25,'UNDERSIDE']};
const chips=[['#ddb17d','#97a67f','#ae7955','#495546'],['#fcfbf9','#acbdcb','#2d4c75','#df4538'],['#546650','#727979','#424e46','#f6c84c'],['#405971','#273747','#e3e3d7','#d84d42']];
function start(){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.05;
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-6,6,4,-4,.1,80);
  const hemi=new T.HemisphereLight(0xf3faff,0xf5dec4,1.02);
  const key=new T.DirectionalLight(0xfff5df,2.1);
  key.position.set(-5,10,-5);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-7,right:7,bottom:-7,top:7,near:.3,far:28});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(1536,1536);key.shadow.bias=-.0002;key.shadow.normalBias=.017;key.shadow.radius=12;
  const rim=new T.DirectionalLight(0xd8eeff,1.45);rim.position.set(4,4,6);
  scene.add(hemi,key,rim);
  const ground=new T.Mesh(new T.PlaneGeometry(70,70),new T.ShadowMaterial({color:0x334451,opacity:.195,depthWrite:false}));
  ground.rotation.x=-Math.PI/2;ground.position.y=-1.06;ground.receiveShadow=true;scene.add(ground);
  // Softboxes painted into a synthetic panorama, for an uninterrupted canopy highlight.
  const w=256,h=128,d=new Float32Array(w*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=i/w,v=j/h;
    let power=v>.56?.52:v<.48?.112:.048;
    if(v>.63&&v<.81&&(u>.7&&u<.92||u>.16&&u<.275))power=4.4;
    if(v>.51&&v<.548&&(u>.26&&u<.65||u<.16))power=1.5;
    d.set([power*.89,power,power*1.08,1],4*(j*w+i));
  }
  const env=new T.DataTexture(d,w,h,T.RGBAFormat,T.FloatType);
  env.mapping=T.EquirectangularReflectionMapping;env.needsUpdate=true;
  scene.environment=env;scene.environmentIntensity=.69;
  let model=null,idx=0,view='front',lod='near',yaw=-52,pitch=26,zoom=1;
  function pressed(button,v){button.setAttribute('aria-pressed',String(v));}
  const nav=$('nav');
  f8Catalog.forEach(({name,en,code},i)=>{
    const el=document.createElement('button');
    el.innerHTML='<span class="n">'+code+'</span><b>'+name+'</b><em>'+en+'</em>';
    el.onclick=()=>{idx=i;load();};nav.append(el);
  });
  function render(){
    const width=plate.clientWidth,height=plate.clientHeight;
    if(!model||!width||!height)return;
    renderer.setSize(width,height,false);
    const a=width/height;
    const span=Math.max(10.6,(view==='side'?4.4:view==='top'?9.65:6.85)*a)/zoom;
    Object.assign(camera,{left:-span/2,right:span/2,top:span/(2*a),bottom:-span/(2*a)});
    const ca=Math.cos(pitch*rad),sa=Math.sin(pitch*rad);
    camera.position.set(18*Math.sin(yaw*rad)*ca,18*sa+.24,-18*Math.cos(yaw*rad)*ca);
    camera.lookAt(0,.24,0);camera.updateProjectionMatrix();
    ground.visible=pitch>12&&pitch<75;
    renderer.render(scene,camera);
    $('#view').textContent=views[view]?.[2]??'FREE VIEW';
    const triangles=model.children.reduce((a,c)=>a+c.geometry.index.count/3,0);
    $('#status').textContent=lod.toUpperCase()+'   /   '+triangles.toLocaleString('en-US')+' TRI';
    canvas.dataset.proof=[model.userData.artId,view,lod,triangles].join('|');
    for(const e of document.querySelectorAll('[data-view]'))pressed(e,e.dataset.view===view);
  }
  function refresh(){
    const proof=document.body.classList.contains('compare');
    pressed($('#audit'),proof);
    $('#edition').textContent=(proof?'AFTER':'F8')+'   /   '+f8Catalog[idx].code;
    render();
  }
  function load(){
    const card=f8Catalog[idx];
    model?.dispose();model=createF8Shell(T,card.id,lod);scene.add(model);
    document.documentElement.style.setProperty('--accent',card.tint);
    $('h1').textContent=card.en;$('#chinese').textContent=card.name;
    $('#paint').textContent=card.palette;$('#traits').textContent=card.traits;
    $('#related').textContent=card.related;$('#missing').textContent='未找到「'+card.name+'」的独立完整外观。';
    $('.chips').innerHTML=chips[idx].map(c=>'<i style="--chip:'+c+'"></i>').join('');
    [...nav.children].forEach((b,i)=>pressed(b,i===idx));
    for(const e of document.querySelectorAll('[data-detail]'))pressed(e,e.dataset.detail===lod);
    refresh();
  }
  for(const el of document.querySelectorAll('[data-view]'))el.onclick=()=>{view=el.dataset.view;[yaw,pitch]=views[view];zoom=1;render();};
  for(const el of document.querySelectorAll('[data-detail]'))el.onclick=()=>{lod=el.dataset.detail;load();};
  $('#audit').onclick=()=>{document.body.classList.toggle('compare');refresh();};
  let drag;
  canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,yaw,pitch];canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{
    if(!drag)return;
    yaw=drag[2]-(e.clientX-drag[0])*.39;
    pitch=Math.max(-89,Math.min(89,drag[3]+(e.clientY-drag[1])*.31));view='free';render();
  };
  canvas.onlostpointercapture=()=>{drag=null;};
  canvas.onwheel=e=>{e.preventDefault();zoom=Math.min(2.6,Math.max(.63,zoom*Math.exp(-e.deltaY*.001)));render();};
  new ResizeObserver(render).observe(plate);
  load();
}
try{start();}catch(e){$('#failure').textContent='独立展厅需要 WebGL 2。'+e.message;throw e;}
