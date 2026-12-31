import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildJet as before } from '/src/client/ext/newjets/v0.js';
import { buildJet as after } from '/src/client/ext/newjets/buildJet.js';
import { SPECS as cw } from '/src/client/ext/coldwar/specs.js';
import { SPECS as more } from '/src/client/ext/newjets/specs.js';
import { portraits } from '/src/client/ext/e9-coldwar/portraits.js';
import { applyAirframeDetail } from '/src/client/ext/airframe/airframeDetail.js';

const ids=Object.keys(portraits);
const scene=new T.Scene();
const gl=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
gl.setPixelRatio(1); gl.setClearColor(0,0);
gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=.81;
const pmrem=new T.PMREMGenerator(gl);
const room=new RoomEnvironment();
scene.environment=pmrem.fromScene(room,.02,.1,100,{size:64}).texture;
scene.environmentIntensity=.64;
room.dispose();pmrem.dispose();
const sky=new T.HemisphereLight(0xe0efff,0x99a2ac,.86);
scene.add(sky);
function sun(col,k,x,y,z) {const s=new T.DirectionalLight(col,k);s.position.set(x,y,z);scene.add(s);}
sun(0xffeed7,2.12,4,8,6);
sun(0xcedfff,1.66,-4,3,-3);
sun(0xacccea,.5,2,2,-5);
const V=(...v)=>new T.Vector3(...v);
const cam=new T.OrthographicCamera(-1,1,1,-1,.1,300);
function project(root,u) {
  const bbox=new T.Box3();
  root.updateMatrixWorld(true);
  const m=new T.Matrix4(), p=V(0,0,0);
  root.traverseVisible(o=>{
    if(!o.isMesh)return;
    m.multiplyMatrices(cam.matrixWorldInverse,o.matrixWorld);
    const a=o.geometry.getAttribute('position');
    for(let i=0;i<a.count;i++)bbox.expandByPoint(p.fromBufferAttribute(a,i).applyMatrix4(m));
  });
  return bbox;
}
function compose(models,dir,w,h) {
  cam.up.set(0,1,0);
  cam.position.copy(dir).normalize().multiplyScalar(85);
  cam.lookAt(0,0,0);cam.updateMatrixWorld();
  const bounds=project(models[0]).union(project(models[1]));
  const d=bounds.getSize(V()), c=bounds.getCenter(V());
  const l=Math.max(d.x/w,d.y/h)*1.115;
  cam.left=c.x-l*w/2;cam.right=c.x+l*w/2;
  cam.top=c.y+l*h/2;cam.bottom=c.y-l*h/2;
  cam.updateProjectionMatrix();gl.setSize(w,h);
}
const panel=(w,h)=>{
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const c=cv.getContext('2d',{willReadFrequently:true});
  c.fillStyle='#102337';c.fillRect(0,0,w,h);
  return c;
};
const label=(c,str,x,y,sz,col='#f7fbff',weight=600)=>{
  c.font=weight+' '+sz+'px "Noto Sans CJK SC",sans-serif';
  c.fillStyle=col;c.fillText(str,x,y);
};
const stamp=c=>c.canvas.toDataURL('image/webp',.93).split(',')[1];
function renderInto(c,model,x,y,w,h) {
  const grad=c.createLinearGradient(x,y,x+.14*w,y+h);
  grad.addColorStop(0,'#b5c4d0');grad.addColorStop(.55,'#ebeff0');grad.addColorStop(1,'#c8d1d7');
  c.fillStyle=grad;c.fillRect(x,y,w,h);
  scene.add(model);gl.render(scene,cam);scene.remove(model);
  c.drawImage(gl.domElement,x,y);
  const pixels=c.getImageData(x,y,w,h).data;
  return pixels;
}
function difference(a,b) {
  let n=0,sum=0;
  for(let i=0;i<a.length;i+=4){
    const delta=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
    if(delta>=10)n++;
    sum+=delta;
  }
  return [n,sum];
}
function normalise(ext) {
  ext.root.updateMatrixWorld(true);
  return ext;
}
function release(ext){
  ext.root.traverse(o=>{
    if(!o.isMesh)return;
    o.geometry.dispose();
    if(o.userData.e9Body)o.material.map?.dispose();
    o.material.dispose();
  });
}
const small=[];
function render(index,detail=true,farOnly=false) {
  const id=ids[index], plan=portraits[id], spec=[...cw,...more].find(s=>s.id===id);
  const w=1080,h=535,gap=5,head=135,foot=80;
  const sheet=panel(w*2+gap,head+3*h+2*gap+foot);
  const pair=[before,after].map(f=>normalise(f(spec)));
  if(detail)for(const p of pair)applyAirframeDetail(p.root,spec,{near:p.near,materialTest:m=>m.name==='jet:paint'});
  const bodies=pair.map(p=>p.near.children.find(o=>o.userData.e9Body));
  const shell=bodies[1];
  if(!(shell?.material.map && shell.material.name===(detail?'jet:paint:skin':'jet:paint')))throw Error('coating failure');
  const tag=(index+1+'').padStart(2,'0');
  const batch=['苏联　早期银色机身','苏联　细长与宽肩轮廓','苏联　中期与后期','美国　早期与世纪系列','美国　中期陆基与舰载','美国　后期与试验机'][Math.floor(index/5)];
  label(sheet,'WINGS OF PEACE     /     E9     +     '+tag+'   OF   30',35,36,19,'#7ed7d1');
  label(sheet,plan.title,32,92,47);
  label(sheet,batch,414,87,24,'#cad5df',400);
  label(sheet,plan.note,w+gap+35,78,28,'#e9f2fa',500);
  sheet.fillStyle='#64d5c8';sheet.fillRect(w+gap,head-5,w,5);
  const stats={id,detail,triangles:shell.geometry.index.count/3,skin:!!shell.geometry.attributes.aSkin,
    calls:[],diff:[],webgl:[]};
  for(let row=0;row<(farOnly?0:3);row++){
    const dir=row===0?V(1,.56,.69):row===1?V(1,.075,.015):V(-1,.23,.37);
    const list=pair.map(p=>p.root);
    compose(list,dir,w,h);
    if(row===2){
      const centre=V(0,0,spec.L*(.5-plan.print[1]/100)).applyMatrix4(cam.matrixWorldInverse);
      const span=spec.L*.45;
      cam.left=centre.x-span/2;cam.right=centre.x+span/2;
      cam.top=centre.y+span*h/w*.55;cam.bottom=centre.y-span*h/w*.45;
      cam.updateProjectionMatrix();
    }
    const y=head+row*(h+gap);
    const a=list.map((root,i)=>{
      const x=i*(w+gap), pixels=renderInto(sheet,root,x,y,w,h);
      stats.calls.push(gl.info.render.calls);stats.webgl.push(gl.getContext().getError());
      sheet.fillStyle=i?'#145657':'#30465a';sheet.fillRect(x,y,172,43);
      label(sheet,row===2?(i?'E9    局部':'v0    局部'):(i?'E9    改后':'v0    改前'),x+21,y+30,22);
      return pixels;
    });
    stats.diff.push(difference(a[0],a[1]));
  }
  label(sheet,'原厂涂装    /    同机位 · 同光照 · 同比例    /    近景外观 · 对侧局部',33,sheet.canvas.height-30,21,'#c0d2df',400);
  label(sheet,'机身外壳    +    '+plan.finish.toUpperCase()+'      /      THREE.JS   r'+T.REVISION+'    ·    WebGL 2',w+gap+33,sheet.canvas.height-30,21,'#a7dcd8',400);
  for(const p of pair){p.near.visible=false;p.far.visible=true;}
  const lod=panel(1280,352);
  compose(pair.map(p=>p.root),V(1,.45,-.52),638,300);
  const far=pair.map((p,i)=>renderInto(lod,p.root,i*642,52,638,300));
  stats.diff.push(difference(...far));stats.webgl.push(gl.getContext().getError());
  label(lod,tag+'     '+plan.title+'     /     v0     远景',18,36,22);
  label(lod,'E9     远景',660,36,22,'#75dbd1');
  if(index%5===0 || !small.length)small.length=0;
  small.push(lod.canvas);
  let strip;
  if(small.length===5) {
    const comp=panel(1280,small.length*352);
    small.forEach((v,i)=>comp.drawImage(v,0,i*352));
    strip=stamp(comp);
  }
  const out={stats,sheet:farOnly?null:stamp(sheet),strip,row:stamp(lod)};
  pair.forEach(release);
  return out;
}
window.run=render;
window.ids=ids;
window.ready=true;
