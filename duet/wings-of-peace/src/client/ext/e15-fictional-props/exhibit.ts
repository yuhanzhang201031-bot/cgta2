import * as T from 'three';
import { collection, paint, type Quality } from './cameos';

const get = <E extends HTMLElement = HTMLElement>(id:string) => document.getElementById(id) as E;
const canvas = document.querySelector('canvas')!;
const quality = get<HTMLSelectElement>('quality');
const stage = get('stage');
const names = ['近景','中景','远景'];

/** A small original studio sky. No downloadable environment map. */
function studio() {
  const width=256, height=128;
  const pixels=new Float32Array(width*height*4);
  for(let j=0;j<height;j++) {
    const y=j/height;
    for(let i=0;i<width;i++) {
      const x=i/width;
      const panel=(u:number,v:number,s:number,t:number)=>
        Math.exp(-((((x-u)/s)**4)+(((y-v)/t)**4)));
      const key=panel(.39,.72,.11,.095)*2.6+panel(.83,.64,.05,.17)*2.3;
      const rim=panel(.63,.48,.036,.17)*1.5+panel(.20,.6,.08,.05)*3.6;
      const warm=panel(.74,.30,.13,.035)*2.2;
      const ambient=.08+.22*y;
      pixels.set([ambient+key+.54*rim+warm,ambient+key+.78*rim+.75*warm,
        ambient+.96*key+rim+.45*warm,1],(j*width+i)*4);
    }
  }
  const texture=new T.DataTexture(pixels,width,height,T.RGBAFormat,T.FloatType);
  texture.mapping=T.EquirectangularReflectionMapping;
  texture.needsUpdate=true;
  return texture;
}

function exhibit() {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.003;
  const scene=new T.Scene();
  const studioMap=studio();
  // Prepare the sky once, before measuring the first non-empty frame.
  const baker=new T.PMREMGenerator(renderer);
  const lighting=baker.fromEquirectangular(studioMap);
  scene.environment=lighting.texture;
  studioMap.dispose();
  baker.dispose();
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,24);
  camera.position.set(0,0,8);
  const key=new T.DirectionalLight(0xfff1d6,2.38);
  key.position.set(-2,4,5);
  const edge=new T.DirectionalLight(0x8fdfff,1.83);
  edge.position.set(2,1,-3);
  scene.add(key,edge,new T.HemisphereLight(0xe1edff,0x393046,.78));
  const pivot=new T.Group();
  scene.add(pivot);
  const cleanup=new AbortController();
  const on={signal:cleanup.signal};
  const query=new URLSearchParams(location.search);
  let index=Math.max(0,collection.findIndex(entry=>entry.title.toLowerCase()===query.get('art')));
  let filled=query.get('empty')!=='1';
  let turning=false, yaw=-.22, pitch=.16, zoom=1;
  let viewWidth=5.4, model:T.Group|undefined, detail:Quality=0;
  let raf=0, last=0;
  const choices:HTMLButtonElement[]=[];

  function clearPainting() {
    if(!model) return;
    pivot.remove(model);
    for(const mesh of model.children as T.Mesh<T.BufferGeometry,T.Material>[]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    model=undefined;
  }

  function update() {
    const span=4*zoom*stage.clientWidth/viewWidth;
    const auto:Quality=span>=440?0:span>=200?1:2;
    const level=quality.value==='auto'?auto:Number(quality.value) as Quality;
    if(level!==detail || !filled) clearPainting();
    detail=level;
    if(filled && !model) {
      model=paint(index,detail);
      pivot.add(model);
    }
    pivot.rotation.set(pitch,yaw,.055,'YXZ');
    camera.zoom=zoom;
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
    // Read-only draw statistics for checking the displayed LOD.
    canvas.dataset.triangles=String(renderer.info.render.triangles);
    canvas.dataset.calls=String(renderer.info.render.calls);
    canvas.dataset.lod=String(detail);
    get('level').textContent=filled?names[detail]+' · 0'+(index+1):'空台';
    get('scale').textContent=Math.round(zoom*100)+'%';
    get('empty').hidden=filled;
    get('blank').textContent=filled?'查看空台':'显示饰章';
    get('blank').setAttribute('aria-pressed',String(!filled));
  }

  function animate(t:number) {
    if(!turning) return;
    if(!last || t-last>=1000/30) {
      if(last) yaw+=Math.min(t-last,80)*.00046;
      last=t;
      update();
    }
    raf=requestAnimationFrame(animate);
  }
  function spin(value:boolean) {
    const previous=turning;
    turning=value && filled;
    get('turn').setAttribute('aria-pressed',String(turning));
    get('turn').textContent=turning?'暂停':'旋转';
    cancelAnimationFrame(raf);
    last=0;
    if(previous!==turning) resize();
    if(turning) raf=requestAnimationFrame(animate);
  }
  function resize() {
    const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
    // Limit fill cost during autoplay. Restore the fine sampling on pause.
    const ratio=turning ? Math.min(1,Math.sqrt(800_000/(w*h)))
                        : Math.min(2,Math.max(1,Math.sqrt(3_300_000/(w*h))));
    renderer.setPixelRatio(ratio);
    renderer.setSize(w,h,false);
    const aspect=w/h;
    viewWidth=Math.max(4.65,3.15*aspect);
    camera.left=-viewWidth/2;
    camera.right=viewWidth/2;
    camera.top=viewWidth/aspect/2;
    camera.bottom=-camera.top;
    update();
  }
  function choose(i:number) {
    clearPainting();
    index=i;
    const entry=collection[i];
    document.documentElement.style.setProperty('--sky',entry.sky);
    document.documentElement.style.setProperty('--accent','#'+new T.Color(entry.light).getHexString());
    get('name').textContent=entry.name;
    get('title').textContent='0'+(i+1)+'   /   '+entry.title.toUpperCase();
    get('caption').textContent=entry.caption;
    choices.forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)));
    resize();
  }
  function reset() {
    spin(false);
    filled=true;
    yaw=-.22; pitch=.16; zoom=1; quality.value='auto';
    update();
  }
  function shift(d:number) {
    if(!filled) return;
    zoom=T.MathUtils.clamp(zoom*d,.15,2.8);
    update();
  }

  collection.forEach((entry,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.append(document.createElement('i'),entry.name);
    button.style.setProperty('--tone','#'+new T.Color(entry.light).getHexString());
    button.style.setProperty('--shade','#'+new T.Color(entry.dark).getHexString());
    button.addEventListener('click',()=>{filled=true;choose(i);},on);
    document.querySelector('nav')!.appendChild(button);
    choices.push(button);
  });
  for(let i=1;i<=112;i++) {
    const dot=document.createElement('i');
    dot.style.left=(i*67.274%100)+'%';
    dot.style.top=(i*i*1.069%100)+'%';
    dot.style.opacity=String(.12+.4*(i%13)/13);
    get('dust').appendChild(dot);
  }
  get('turn').addEventListener('click',()=>{filled=true;update();spin(!turning);},on);
  get('home').addEventListener('click',reset,on);
  get('blank').addEventListener('click',()=>{spin(false);filled=!filled;update();},on);
  quality.addEventListener('change',update,on);
  get('in').addEventListener('click',()=>shift(1.25),on);
  get('out').addEventListener('click',()=>shift(.8),on);
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    shift(e.deltaY<0?1.1:1/1.1);
  },{...on,passive:false});
  canvas.addEventListener('keydown',e=>{
    if(e.key==='+' || e.key==='=') shift(1.1);
    else if(e.key==='-') shift(1/1.1);
    else if(e.key==='Home') reset();
    else if(e.key.startsWith('Arrow')) {
      spin(false);
      if(e.key==='ArrowLeft') yaw-=.16;
      if(e.key==='ArrowRight') yaw+=.16;
      if(e.key==='ArrowUp') pitch-=.16;
      if(e.key==='ArrowDown') pitch+=.16;
      update();
    } else return;
    e.preventDefault();
  },on);
  let drag:{x:number,y:number,id:number}|undefined;
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || !filled) return;
    spin(false);
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,id:e.pointerId};
  },on);
  canvas.addEventListener('pointermove',e=>{
    if(!drag || drag.id!==e.pointerId) return;
    yaw+=(e.clientX-drag.x)*.009;
    pitch+=(e.clientY-drag.y)*.009;
    drag.x=e.clientX; drag.y=e.clientY;
    update();
  },on);
  canvas.addEventListener('lostpointercapture',()=>{drag=undefined;},on);
  choose(index);
  const observer=new ResizeObserver(resize);
  observer.observe(stage);
  window.addEventListener('pagehide',e=>{
    if(e.persisted) return;
    observer.disconnect();
    cleanup.abort();
    cancelAnimationFrame(raf);
    clearPainting();
    lighting.dispose();
    renderer.dispose();
  },on);
}

try {
  exhibit();
} catch(error) {
  get('error').hidden=false;
  console.error(error);
}
