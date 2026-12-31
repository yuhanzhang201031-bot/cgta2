import * as T from 'three';
import {practiceAircraft as planes} from '../src/client/flightRoster';
import {createModel,disposeModel} from '../src/client/render/models';
import {animateAir} from '../src/client/render/airanim';
import {exhaustFor} from '../src/client/render/exhaustProfiles';
const $=(s:string)=>document.getElementById(s)!;
const menu=$('menu') as HTMLSelectElement;
for(const p of planes)menu.add(new Option(p.name,p.id));
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
const canvas=renderer.domElement;
$('stage').append(canvas);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.06,800);
const sun=new T.DirectionalLight(0xffead7,2.7),rim=new T.DirectionalLight(0x84c9ff,3);
sun.position.set(4,7,1);rim.position.set(-4,2,-4);
scene.add(sun,rim,new T.HemisphereLight(0xd3e8ff,0x475266,1.63));
let m:ReturnType<typeof createModel>,def=planes[0],mode=3,t=0,life=0,az=1.06,el=.23,zoom=1,vector=false;
const centre=new T.Vector3();
function resize(){const w=$('stage').clientWidth,h=$('stage').clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h)}
window.onresize=resize;resize();
function load(id:string){
 if(m){scene.remove(m.root);disposeModel(m)}
 menu.value=id;def=planes.find(p=>p.id===id)!;
 m=createModel(id,'factory',true,false);scene.add(m.root);
 const p=exhaustFor(id);
 centre.set(0,0,0);for(const f of m.flames)centre.add(f.position);if(m.flames.length)centre.multiplyScalar(1/m.flames.length);if(m.flames.length)centre.z-=1.35;
 $('kind').textContent=!m.flames.length?'无外露喷流':!p.boost?'无加力 · 弱热流':(id==='f22'?'扁平喷口':m.flames[0].userData.paintAnchor?'矢量喷口':'圆形喷口')+'  /  '+m.flames.length+' 具';
 $('cap').textContent=p.cells?'最多 '+p.cells+' 级可见亮环':'无亮环';
 $('vector').hidden=!m.flames[0]?.userData.paintAnchor;
 vector=false;$('vector').classList.remove('on');
 for(let i of [2,3,5])($('s'+i) as HTMLButtonElement).disabled=!p.boost;
 setMode(!p.boost&&[2,3,5].includes(mode)?4:mode);
 for(let i=0;i<48;i++)step(.1,false);
}
function setMode(n:number){
 mode=n;life=0;
 for(let i=0;i<6;i++)$('s'+i).classList.toggle('on',i===mode);
 if(n===2||n===5){for(let j=0;j<14;j++)step(.1,false)}
}
for(let i=0;i<6;i++)$('s'+i).onclick=()=>setMode(i);
$('vector').onclick=()=>{vector=!vector;$('vector').classList.toggle('on',vector)};
$('reset').onclick=()=>{az=1.06;el=.23;zoom=1};
menu.onchange=()=>load(menu.value);
for(const k of [-1,1])$(k===1?'next':'prev').onclick=()=>load(planes[(menu.selectedIndex+k+planes.length)%planes.length].id);
let dragging=false;
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);dragging=true};
canvas.onlostpointercapture=()=>dragging=false;
canvas.onpointermove=e=>{if(dragging){az+=e.movementX*.009;el=T.MathUtils.clamp(el+e.movementY*.008,-1.46,1.46)}};
function size(f:number){zoom=T.MathUtils.clamp(zoom*f,.34,4.2)}
canvas.onwheel=e=>{e.preventDefault();size(Math.exp(e.deltaY*.001))};
$('in').onclick=()=>size(.8);$('out').onclick=()=>size(1.25);
function step(dt:number,advance=true){
 if(advance){life+=dt;t+=dt}
 const age=life%3.7,boost=exhaustFor(def.id).boost&&(mode===3||mode===4||(mode===2&&age>.5&&age<2.85)||(mode===5&&!advance));
 animateAir(m,{cp:vector?.8*Math.sin(t*2):0,cy:vector?.7*Math.cos(t*2):0,cr:0,thr:mode===0?.16:mode===5&&advance?.45:1,ab:boost,gear:false,ground:false,speed:(def.abSpeed??def.maxSpeed)*(mode===4?1:.33),stall:50,t},dt);
}
function draw(){
 const distance=(m.flames.length?Math.max(20,def.size*.79):def.size*1.85)*zoom*Math.max(1,1.58/camera.aspect);
 camera.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el)).multiplyScalar(distance).add(centre);
 camera.lookAt(centre);renderer.render(scene,camera);
 $('meter').style.width=(m.anim.abT*100)+'%';
}
let prev=performance.now();
function frame(now:number){step(Math.min(.1,(now-prev)/1000));prev=now;draw();requestAnimationFrame(frame)}
load('su35');requestAnimationFrame(frame);
Object.assign(window,{inspectJet:(id:string,n:number,sec:number)=>{load(id);setMode(n);for(let i=0;i<Math.round(sec*60);i++)step(1/60);draw();return canvas.toDataURL('image/png')}});
