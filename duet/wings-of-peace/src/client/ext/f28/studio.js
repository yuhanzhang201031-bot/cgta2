import * as T from 'three';
import {F28,createShell,disposeShell} from './index.js';
import {inspect} from './checks.js';
const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
const sheet=query.get('sheet');
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:!!sheet});
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFShadowMap;
renderer.setPixelRatio(sheet?1:Math.min(devicePixelRatio,2));
const scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,3,-3,.1,80);
scene.add(new T.HemisphereLight(0xf4f9ff,0xe1c7a9,1.84));
function sun(color,power,pos){
  const light=new T.DirectionalLight(color,power);
  light.position.fromArray(pos); scene.add(light);return light;
}
const key=sun(0xfff1d6,2.41,[4,9,5]);
key.castShadow=true;
Object.assign(key.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.4,far:24});
key.shadow.mapSize.set(2048,2048);
key.shadow.bias=-.00022;key.shadow.normalBias=.018;key.shadow.radius=3;
sun(0xc6e3ff,1.08,[-4,3,2]);sun(0xfff9e8,1.42,[1,3,-5]);
const floor=new T.Mesh(new T.PlaneGeometry(30,30),new T.ShadowMaterial({color:0x29352d,opacity:.21}));
floor.rotation.x=-Math.PI/2;floor.position.y=-.005; floor.receiveShadow=true;scene.add(floor);
function contact(){
  const data=new Uint8Array(256*256*4);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const index=4*(y*256+x);
    const d=Math.pow((x-128)/84,4)+Math.pow((y-128)/89,4);
    const edge=Math.min(1,x/24,y/24,(255-x)/24,(255-y)/24);
    data[index+3]=Math.round(edge*(153*Math.exp(-d*1.59)+30*Math.exp(-d*.41)));
  }
  const tex=new T.DataTexture(data,256,256);tex.needsUpdate=true;tex.magFilter=T.LinearFilter;
  const ao=new T.Mesh(new T.PlaneGeometry(5.32,9.42),new T.MeshBasicMaterial({map:tex,color:0x18201e,transparent:true,depthWrite:false}));
  ao.rotation.x=-Math.PI/2;ao.position.y=-.003;scene.add(ao);
}
contact();
const angles={front:[.976,.407],side:[Math.PI/2,.091],rear:[-2.162,.465],top:[Math.PI/2,1.567]};
const chips=style=>'<span class="chips">'+style.palette.map(c=>'<i style="background:#'+c+'"></i>').join('')+'</span>';
const number=i=>String(i+1).padStart(2,'0');
let shell,index=0,level='near',angle='front',scale=1,[yaw,tilt]=angles.front;
function load(){
  if(shell)disposeShell(shell);
  shell=createShell(F28[index].id,level);scene.add(shell);
}
function render(w,h){
  const aspect=w/h, ct=Math.cos(tilt), st=Math.sin(tilt), cx=Math.sin(yaw),cz=Math.cos(yaw);
  let bottom=Infinity,top=-Infinity;
  for(const piece of shell.children){
    const p=piece.geometry.attributes.position.array;
    for(let i=0;i<p.length;i+=3){
      const v=ct*p[i+1]-st*(cx*p[i]+cz*p[i+2]);
      bottom=Math.min(bottom,v);top=Math.max(top,v);
    }
  }
  const span=(sheet ? (angle==='side'?8.06:8.42) : Math.max(8.06,aspect*(top-bottom)/.625))/scale;
  const shift=sheet?((sheet==='a'||sheet==='b') ? .025 : -.042):(aspect<1?0:.082);
  const t=0;
  camera.left=-span/2;camera.right=span/2;
  camera.top=(top+bottom)*.5+span/aspect*(.5+shift*.5);camera.bottom=camera.top-span/aspect;
  camera.position.set(17*Math.sin(yaw)*Math.cos(tilt),t+17*Math.sin(tilt),17*Math.cos(yaw)*Math.cos(tilt));
  camera.lookAt(0,t,0); camera.updateProjectionMatrix();
  renderer.setSize(w,h);
  renderer.render(scene,camera);
}
function live(){
  const host=$('viewer');
  host.append(renderer.domElement);
  function draw(){render(host.clientWidth,host.clientHeight)}
  const select=(root,key,value)=>{
    for(const b of $(root).querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset[key]===value));
  };
  function update(){
    const item=F28[index];
    $('origin').textContent=number(index)+'   /   '+item.origin+'  ·  '+item.kind;
    $('name').textContent=item.name;$('form').textContent=item.form;
    $('color').innerHTML=chips(item)+item.paint;
    select('menu','id',item.id);select('level','level',level);
    load();draw();
  }
  function view(a){
    angle=a;[yaw,tilt]=angles[angle];scale=1;select('angles','angle',angle);draw();
  }
  for(const [i,item] of F28.entries()){
    const btn=document.createElement('button');btn.dataset.id=item.id;
    btn.innerHTML='<span class="unit">'+number(i)+'</span><div><b>'+item.name+'</b><span class="country">'+item.origin+'  ·  '+item.kind+'</span></div>'+chips(item);
    btn.onclick=()=>{index=i;scale=1;update()};$('menu').append(btn);
  }
  document.querySelectorAll('[data-angle]').forEach(b=>b.onclick=()=>view(b.dataset.angle));
  document.querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>{level=b.dataset.level;update()});
  let last;
  host.onpointerdown=e=>{host.setPointerCapture(e.pointerId);last=[e.clientX,e.clientY]};
  host.onlostpointercapture=()=>{last=null};
  host.onpointermove=e=>{
    if(!last)return;
    yaw-=(e.clientX-last[0])*.009;
    tilt=T.MathUtils.clamp(tilt+(e.clientY-last[1])*.009,.04,1.567);
    last=[e.clientX,e.clientY];angle='free';select('angles','angle',angle);draw();
  };
  host.addEventListener('wheel',e=>{e.preventDefault();scale=T.MathUtils.clamp(scale*Math.exp(-.001*e.deltaY),.66,1.7);draw()},{passive:false});
  host.ondblclick=()=>view('front');
  new ResizeObserver(draw).observe(host);
  update();view('front');
}
async function printSheet(){
  $('gallery').remove();
  const target=$('sheet');target.hidden=false;
  const compare=sheet==='a'||sheet==='b';
  if(compare)target.className='review';
  const title=compare?'收录对照  /  '+(sheet==='a'?'01 – 04':'05 – 08'):({front:'前侧轮廓',side:'侧面剪影',rear:'后侧细节',top:'俯视轮廓'})[sheet];
  const sub=compare?'v0 名录中无对应外观，右侧两档按同一比例展示':'八款独立外壳   /   近景细节';
  target.innerHTML='<div id="caption"><h1>'+title+'</h1><p>'+sub+'</p></div><div id="cards"></div>';
  const imgs=[];
  for(const [i,item] of F28.entries()){
    if((sheet==='a'&&i>3)||(sheet==='b'&&i<4))continue;
    index=i;
    const el=document.createElement('article');
    el.innerHTML='<h3><span class="unit">'+number(i)+'</span>'+item.name+'<span>'+item.origin+'  ·  '+item.paint+'</span>'+(compare?'<span class="absent">v0　未收录</span>':chips(item))+'</h3>';
    $('cards').appendChild(el);
    for(const l of compare?['near','far']:['near']){
      angle=compare?'front':sheet;level=l;
      [yaw,tilt]=angles[angle];load();render(1024,sheet==='side'?494:598);
      const img=document.createElement('img');
      img.alt=item.name+' '+l;img.src=renderer.domElement.toDataURL();imgs.push(img);
      if(compare){
        const fig=document.createElement('figure');
        fig.innerHTML='<figcaption>F28　'+(level==='near'?'近景':'远景')+'</figcaption>';
        fig.appendChild(img);el.appendChild(fig);
      } else el.appendChild(img);
    }
  }
  await Promise.all(imgs.map(i=>i.decode()));await document.fonts.ready;
}
if(sheet)await printSheet();else live();
if(query.has('check')) window.f28Results=inspect();
document.body.dataset.ready='true';
