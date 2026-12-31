// Capture both sides from identical cameras. Never load the game.
import * as T from 'three';
import {createModel as before} from '../src/client/render/before';
import {createModel as after} from '../src/client/render/after';
import {palette} from '../src/client/ext/e11-battleships/surface';
import {bridge} from '../src/client/ext/e11-battleships/bridge';
import {finishHull} from '../src/client/ext/e11-battleships/hull';
import {teak} from '../src/client/ext/e11-battleships/deck';

const canvas = document.createElement('canvas');
canvas.width=1920;canvas.height=1560;
document.body.style.margin='0'; document.body.appendChild(canvas);
const paint=canvas.getContext('2d');
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
r.setSize(900,414);
r.toneMapping=T.ACESFilmicToneMapping;
r.toneMappingExposure=1.02;
r.shadowMap.enabled=true;
r.shadowMap.type=T.PCFShadowMap;
const scene=new T.Scene();
scene.background=new T.Color(0xa6bcc9);
scene.add(new T.HemisphereLight(0xe2f0ff,0x7c898a,1.65));
const sun=new T.DirectionalLight(0xffe5c5,3.34);
sun.castShadow=true;
sun.shadow.mapSize.set(1536,1536);
sun.shadow.bias=-.00016;
sun.shadow.normalBias=.013;
scene.add(sun,sun.target);
const fill=new T.DirectionalLight(0xc4e5ff,1.28);fill.position.set(8,5,-4);scene.add(fill);
const profiles={
  iowa:['衣阿华','Iowa',23,26],yamato:['大和','Yamato',23.6,21],bismarck:['俾斯麦','Bismarck',17.5,34],
  richelieu:['黎塞留','Richelieu',22.4,24],kgv:['乔治五世','King George V',22,27],
  sodak:['南达科他','South Dakota',21,18],vanguard:['前卫','Vanguard',22.3,28],
  littorio:['利托里奥','Littorio',19.1,30],montana:['蒙大拿','Montana',24.2,39],h39:['H-39','H-39',22.3,40]
};
function label(s,x,y,size,color,bold=false){
  paint.font=(bold?'bold ':'')+size+'px "Noto Sans CJK SC",sans-serif';
  paint.fillStyle=color;paint.fillText(s,x,y);
}
function frame(root, x, y, target, dir, width){
  const cam=new T.PerspectiveCamera(27,900/414,.1,430);
  cam.position.copy(new T.Vector3(...dir).normalize().multiplyScalar(width*.995).add(target));
  cam.lookAt(target);
  sun.target.position.copy(target);
  sun.position.copy(target).add(new T.Vector3(-31,46,26));
  const rad=width*.77;
  Object.assign(sun.shadow.camera,{left:-rad,right:rad,top:rad,bottom:-rad,near:2,far:120});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(root);r.render(scene,cam);
  paint.drawImage(r.domElement,x,y);scene.remove(root);
}
function census(root) {
  let tris=0,calls=0;
  root.traverseVisible(m=>{
    if(!m.isMesh)return;
    const g=m.geometry;
    for(const a of Object.values(g.attributes)) if(!a.array.every(Number.isFinite)) throw Error('invalid values');
    if(g.index && g.index.array.some(i=>i>=g.attributes.position.count))throw Error('bad index');
    tris+=(g.index?.count ?? g.attributes.position.count)/3;
    calls++;
  });
  return [tris,calls];
}
function inspectGeometry(c) {
  let triangles=0;
  const check = {add:(mat,g)=>{
    const p=g.attributes.position, index=g.getIndex();
    const a=new T.Vector3(),b=new T.Vector3(),d=new T.Vector3();
    for(let i=0;i<index.count;i+=3) {
      a.fromBufferAttribute(p,index.getX(i));
      b.fromBufferAttribute(p,index.getX(i+1));
      d.fromBufferAttribute(p,index.getX(i+2));
      if(!(b.sub(a).cross(d.sub(a)).lengthSq()>1e-16)) throw Error('degenerate relief '+i);
      triangles++;
    }
    g.dispose();
  }};
  finishHull({...c,p:check,dp:check});
  bridge({...c,p:check,dp:check},0,22,28,11,13,3.2,2,0,.02);
  if(triangles<2000)throw Error('missing relief');
}
function stats(m){
  const fine=census(m.root);
  m.detail.visible=false;
  const near=census(m.root);
  m.detail.visible=true;
  const middle=census(m.far);
  return {fine,near,middle};
}
window.show=(id)=>{
  const [cn,en,top,z]=profiles[id];
  const a=before(id), b=after(id);
  const s=palette(b.c),old=stats(a),upgraded=stats(b);
  inspectGeometry(b.c);
  if(!s || upgraded.fine[0]<=old.fine[0] || upgraded.near[0]>=upgraded.fine[0] ||
    upgraded.middle[0]>=upgraded.near[0] || upgraded.fine[1]!==old.fine[1])throw Error('LOD test '+id);
  if(palette({def:{id,cls:'cruiser'}}) || teak({def:{id:'unknown',cls:'battleship'}},()=>42)!==42)throw Error('scope');
  if(teak(b.c,()=>0)!==teak(b.c,()=>1)) throw Error('map cache');
  paint.fillStyle='#0c202d';paint.fillRect(0,0,1920,1560);
  label('和平之翼     /     E11     +     '+cn+'    '+en,48,58,32,'#e8efed',true);
  label('外观局部验收    ·    同机位、同光照    /    Three.js   r'+T.REVISION,1238,56,23,'#aac7cc');
  label('原版绘图  v0',48,110,24,'#acd0dc',true);
  label('E11  细化后',972,110,24,'#f0c891',true);
  const rows=['01   舰桥窗带与遮檐','02   弧形舷侧与接缝','03   甲板木纹与系绳'];
  for(const [col,m] of [a,b].entries()){
    const x=48+924*col, {L,dy,hb}=m.c;
    const q = s.banks[2]*L, p=L*.315;
    const qy=dy(q)-2.46;
    const targets=[
      [new T.Vector3(0,top,z),[-.74,.27,1],id==='yamato'?28:id==='littorio'?17.2:22],
      [new T.Vector3(-hb(q,qy),qy,q),[-1,.155,.43],11.95],
      [new T.Vector3(-hb(p,dy(p))+1.77,dy(p)+.17,p+.63),[-.43,.87,.57],5.7]
    ];
    for (const [i,params] of targets.entries()) {
      const y=133+i*449;
      frame(m.root,x,y,...params);
      paint.fillStyle='#102735';paint.fillRect(x,y,261,39);
      label(rows[i],x+13,y+26,20,'#f5f3df');
    }
  }
  label('隔离渲染  /  复用 v0 舰桥、上层建筑及外板绘制函数。舰体输入为展示曲线，涂装为统一测试灰，未载入整舰其余部件或游戏逻辑。',48,1526,23,'#afc4ca');
  // Opposite-side LOD check. Draw each tier to WebGL; the right-hand view
  // exposes any face orientation mistake masked by inspecting only one side.
  const {L,dy,hb}=b.c, p=L*s.banks[2], y=dy(p)-2.4;
  const renders=[];
  for(const tier of ['fine','near','middle']){
    b.detail.visible=tier==='fine';
    const root=tier==='middle'?b.far:b.root;
    const tgt=new T.Vector3(hb(p,y),y,p);
    const cam=new T.PerspectiveCamera(27,900/414,.1,500);
    cam.position.copy(tgt).add(new T.Vector3(18,6.5,6));cam.lookAt(tgt);
    scene.add(root);r.render(scene,cam);scene.remove(root);
    const gl=r.getContext(), px=new Uint8Array(4*900*414);
    gl.readPixels(0,0,900,414,gl.RGBA,gl.UNSIGNED_BYTE,px);
    let light=0,low=255,high=0;
    for(let i=0;i<px.length;i+=28){light+=px[i];low=Math.min(low,px[i]);high=Math.max(high,px[i]);}
    if(high-low<20)throw Error('empty view '+id+' '+tier);
    renders.push(light);
  }
  if(renders[0]===renders[1])throw Error('LOD did not change '+id);
  b.detail.visible=true;
  const dispose = new Set();
  for (const obj of [a,b]) {
    for(const o of [obj.root,obj.far])o.traverse(m=>{if(m.isMesh)dispose.add(m.geometry);});
    obj.c.camo.dispose();
  }
  dispose.forEach(g=>g.dispose());
  if(r.getContext().getError()!==0)throw Error('GL error');
  return {id,old,upgraded,renders};
};
