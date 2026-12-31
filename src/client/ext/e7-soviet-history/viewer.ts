import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {createSovietStudy,exhibits} from './index';

const element=(id:string)=>document.getElementById(id)!;
const canvas=element('studio') as HTMLCanvasElement;
const views=[
  ['全貌',.88,.51,1.03],['侧视',1,.019,.008],['正视',0,.065,1],
  ['俯视',0,1,.0001],['近看',1,.226,.442]
] as const;
function openGallery(){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-6,6,4,-4,.05,180);
  const compact=canvas.clientWidth*devicePixelRatio<1050;
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio));
  renderer.shadowMap.enabled=!compact; renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.type=T.PCFShadowMap;
  const nav=document.querySelector('nav')!;
  const controls=new OrbitControls(camera,canvas);
  controls.enablePan=false; controls.minZoom=.25;controls.maxZoom=6;
  const sky=new T.HemisphereLight(0xf4f6ff,0xe5dcc7,1.69);
  const key=new T.DirectionalLight(0xfff1d6,2.11);
  key.position.set(4,10,6);key.castShadow=true;
  key.shadow.mapSize.set(1280,1280);
  Object.assign(key.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:1,far:32});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias=-.00031;key.shadow.normalBias=.013;key.shadow.radius=4;
  const rim=new T.DirectionalLight(0xd1e7ff,1.34);rim.position.set(-2,4,-7);
  const floor=new T.Mesh(new T.PlaneGeometry(46,46),new T.ShadowMaterial({opacity:.067}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-1.78;floor.receiveShadow=true;
  scene.add(sky,key,rim,floor);
  let article:ReturnType<typeof createSovietStudy>;
  let current=0,preset=0,frame=0;
  function draw(){
    if(!frame)frame=requestAnimationFrame(()=>{
      frame=0;
      const nearWasVisible=article.near.visible;
      article.root.update(camera);
      if(nearWasVisible!==article.near.visible)renderer.shadowMap.needsUpdate=true;
      renderer.render(scene,camera);
    });
  }
  function mark(group:Element,which:number) {
    Array.from(group.children).forEach((item,i)=>item.setAttribute('aria-pressed',String(i===which)));
  }
  function view(n:number){
    preset=n;mark(element('views'),n);
    const s=exhibits[current];
    const [,x,y,z]=views[n];
    const po=s.id==='po2';
    const normal=po&&n===4?new T.Vector3(-1,.105,-.245).normalize():
      new T.Vector3(po&&n===0?1.35:x,po&&n===0?.295:y,po&&n===0?.85:z).normalize();
    const right=new T.Vector3().crossVectors(camera.up,normal).normalize();
    const up=new T.Vector3().crossVectors(normal,right);
    let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
    const p=new T.Vector3();
    // Fit the actual silhouette, including the staggered wings, at each preset.
    article.near.traverse(node=>{
      if(!(node instanceof T.Mesh))return;
      const attr=node.geometry.getAttribute('position');
      for(let i=0;i<attr.count;i++){
        p.fromBufferAttribute(attr,i);
        const x=p.dot(right),y=p.dot(up);
        l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y);
      }
    });
    const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
    const height=n===4?Math.max(2.45,4.72/aspect):Math.max((r-l)/(aspect*.879),(t-b)/.851);
    const w=height*aspect;
    Object.assign(camera,{left:-w/2,right:w/2,top:height/2,bottom:-height/2,zoom:1});
    camera.updateProjectionMatrix();
    if(n===4)controls.target.set(0,po?.251:.373,po?.74:s.id==='mig3'?.71:.845);
    else controls.target.copy(right).multiplyScalar((l+r)/2).addScaledVector(up,(t+b)/2+.002*height);
    camera.position.copy(controls.target).addScaledVector(normal,17);
    floor.visible=n===0&&!compact;
    controls.update();draw();
  }
  function select(i:number){
    if(article&&i===current){view(preset);return;}
    const s=exhibits[i];current=i;
    article?.dispose();renderer.renderLists.dispose();
    article=createSovietStudy(s.id,compact);
    renderer.shadowMap.needsUpdate=true;
    scene.add(article.root);
    element('title').textContent=s.zh;element('name').textContent=s.name;
    element('count').textContent='0'+(i+1)+' / 05';element('note').textContent=s.note;
    mark(nav,i);view(preset);
  }
  exhibits.forEach((s,i)=>{
    const node=document.createElement('button');
    const index=document.createElement('i'),swatch=document.createElement('b');
    index.textContent='0'+(i+1);swatch.style.background='linear-gradient(100deg,'+s.palette[0]+' 40%,'+s.palette[1]+' 40% 69%,'+s.palette[3]+' 69%)';
    node.append(index,s.zh,swatch);node.onclick=()=>select(i);
    nav.append(node);
  });
  views.forEach(([name],i)=>{
    const node=document.createElement('button');node.textContent=name;node.onclick=()=>view(i);
    element('views').append(node);
  });
  controls.addEventListener('change',draw);
  controls.addEventListener('start',()=>mark(element('views'),-1));
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);view(preset);
  }
  select(0);resize();
  new ResizeObserver(resize).observe(canvas);
}
try{openGallery();}catch(error){element('error').hidden=false;throw error;}

