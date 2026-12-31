/** Actual RotorPractice camera, control buttons and Three mesh projection.
 * The Node DOM/GPU are test doubles. Optional JPG projects the real model
 * vertices with the old and new perspective; it is not a hardware screenshot.
 */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {RotorPractice} from '../src/client/rotorPractice';
import {setLang} from '../src/client/i18n';

type Mode='flight'|'exterior'|'cabin';
const kinds=['flight','exterior','cabin'] as const;
const nop=()=>{};
let readRects=0;
let dims={w:390,h:844,head:220,pads:736,origin:0};
class El extends EventTarget{
  id='';className='';textContent='';attrs:Record<string,string>={};dataset:Record<string,string>={};
  onclick?:()=>void;children:El[]=[];parentElement?:El;
  classList={toggle:nop};style={setProperty:nop};
  clientWidth=390;clientHeight=844;
  setAttribute(a:string,b:string){this.attrs[a]=b;}
  append(...els:El[]){this.children.push(...els);for(const e of els)e.parentElement=this;}
  remove(){}
  blur(){}
  setPointerCapture(_id:number){}
  querySelectorAll(){return this.children.flatMap(x=>x.querySelectorAll()).concat(this.dataset.rotorkey?[this]:[]);}
  getBoundingClientRect(){
    readRects++;
    const {w,h,head,pads,origin}=dims;
    if(this.className==='rotor-head')return {top:origin+10,bottom:origin+head,width:w-24,height:head-10};
    if(this.className.startsWith('rotor-pad '))return {top:origin+pads,bottom:origin+h-13,width:152,height:91};
    return {top:origin,bottom:origin+h,width:w,height:h};
  }
}
const documentStub=Object.assign(new EventTarget(),{documentElement:{dataset:{}},createElement:()=>new El(),body:new El(),hidden:false});
Object.assign(globalThis,{document:documentStub,window:new EventTarget(),HTMLButtonElement:El});
setLang('en',false);
let saved:T.PerspectiveCamera|undefined;
const renderer={render:(scene:T.Scene,camera:T.PerspectiveCamera)=>{scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);saved=camera;},
  setRenderTarget:nop,setScissorTest:nop,setViewport:nop};
const canvas=new El();documentStub.body.append(canvas);
const game:any=new RotorPractice(renderer as any,canvas as any,nop);
const m=game.craft,model=m.root as T.Group,s=game.state;
const flatten=(e:El):El[]=>[e,...e.children.flatMap(flatten)];
const buttons=flatten(game.root),cameraButton=buttons.find(x=>x.textContent.includes('View: flight'))!,
  fitButton=buttons.find(x=>x.textContent.includes('Fit: rescue'))!;
assert(cameraButton&&fitButton);
// A page can be backgrounded without a window blur or pointerup.
const pointer=(id:number,button=0,pointerType='touch')=>({pointerId:id,button,pointerType,preventDefault:nop,stopPropagation:nop});
const rise=buttons.find(b=>b.dataset.rotorkey==='Space') as any;
const front=buttons.find(b=>b.dataset.rotorkey==='KeyW') as any;
const sendKey=(type:string,code:string)=>window.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),{code}));
const visible=(show:boolean)=>{documentStub.hidden=!show;documentStub.dispatchEvent(new Event('visibilitychange'));};
for(const [w,h] of [[390,844],[844,390],[1280,800]]){
  canvas.clientWidth=w;canvas.clientHeight=h;game.resize();s.reset();
  rise.onpointerdown(pointer(2));front.onpointerdown(pointer(3));sendKey('keydown','KeyE');
  game.frame(1/60);
  assert.equal(game.touch.size,2);assert(game.held.has('KeyE'));
  visible(false);
  assert.equal(game.touch.size,0,'background must release both captured touch controls');
  assert.equal(game.held.size,0,'background must release held physical keys');
  rise.onpointerdown(pointer(5));sendKey('keydown','KeyE');
  assert.equal(game.touch.size,0,'ignore new contact while hidden');
  assert.equal(game.held.size,0,'ignore late keydown while hidden');
  visible(true);
  s.reset();
  for(let i=0;i<60;i++)game.frame(1/60);
  assert(s.onGround&&s.z===0&&s.yaw===0,'resume must not move until new input');
  rise.onpointerdown(pointer(4,2,'mouse'));
  assert.equal(game.touch.size,0,'secondary mouse click must not stick');
  rise.onpointerdown(pointer(6));front.onpointerdown(pointer(7));
  for(let i=0;i<60;i++)game.frame(1/60);
  assert(!s.onGround&&s.z>0,'new two-finger input works after resume');
  rise.onpointercancel(pointer(6));front.onlostpointercapture(pointer(7));
  assert.equal(game.touch.size,0);
  s.reset();
}
console.log('Rotor touch + physical key release across background/resume: two fingers, portrait, landscape, and desktop');
function mode(mode:Mode){
  for(let i=0;i<3&&game.view!==mode;i++)cameraButton.onclick!();
  assert.equal(game.view,mode);
}
function fit(k:'rescue'|'survey'){
  if(k!==game.fit)fitButton.onclick!();
  assert.equal(game.fit,k);
}
function viewport(w:number,h:number,head:number,pads:number,origin=0){
  dims={w,h,head,pads,origin};canvas.clientWidth=w;canvas.clientHeight=h;game.resize();
}
function oldCamera(mode:Mode){
  const cam=new T.PerspectiveCamera(58,dims.w/dims.h,.15,1400);
  if(mode==='flight'){
    cam.position.set(s.x+12,s.y+8.7,s.z-16);
    cam.lookAt(s.x,s.y+1.38,s.z+2);
  }else{
    const close=mode==='cabin',a=Math.cos(s.yaw),b=Math.sin(s.yaw);
    const x=close?3.42:6.25,y=close?2.83:4.25,z=close?-1.19:6.61,p=close?.27:-.18;
    cam.position.set(s.x+x*a+z*b,s.y+y,s.z+z*a-x*b);
    cam.lookAt(s.x+p*b,s.y+(close?1.46:1.62),s.z+p*a);
  }
  cam.updateMatrixWorld(true);return cam;
}
const xyz=new T.Vector3(),unprojected=new T.Vector3();
function subject(mode:Mode,k:'rescue'|'survey',mesh:T.Object3D){
  return mesh instanceof T.Mesh&&(mode!=='cabin'||mesh.name==='visible cabin'||mesh.name===k+' trim');
}
function frameBounds(cam:T.PerspectiveCamera,mode:Mode,k:'rescue'|'survey',band=false){
  let clipped=0,total=0,minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9;
  model.traverseVisible(o=>{
    if(!subject(mode,k,o))return;
    const mesh=o as T.Mesh,p=mesh.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      unprojected.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
      xyz.copy(unprojected).project(cam);
      const x=(1+xyz.x)*dims.w*.5,y=(1-xyz.y)*dims.h*.5;
      minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      if(x<0||x>dims.w||y<(band?dims.head:0)||y>(band?dims.pads:dims.h)||xyz.z<=-1||xyz.z>=1)clipped++;
      total++;
    }
  });
  return {clipped,total,minX,maxX,minY,maxY};
}
const viewports=[
 [320,480,218,365,0],[320,568,224,452,0],[390,844,223,731,48],[430,932,213,815,61],[540,720,205,601,0],
 [844,390,0,390,0],[1280,800,0,800,0],
] as const;
const stats:Record<Mode,{cropBefore:number;cropAfter:number;worstBefore:number;worstAfter:number;cases:number}>={
 flight:{cropBefore:0,cropAfter:0,worstBefore:0,worstAfter:0,cases:0},
 exterior:{cropBefore:0,cropAfter:0,worstBefore:0,worstAfter:0,cases:0},
 cabin:{cropBefore:0,cropAfter:0,worstBefore:0,worstAfter:0,cases:0},
};
let cases=0,total=0,desktop=0;
for(const v of viewports){
  viewport(...v);
  for(const a of kinds){
    mode(a);
    const start=readRects;
    for(const k of ['rescue','survey'] as const){
      fit(k);
      for(let angle=0;angle<16;angle++)for(const bank of [-1,1]){
        Object.assign(s,{x:337,y:(angle%5)*4,z:-85,yaw:angle*Math.PI/8,pitch:.12*bank,roll:-.16*bank,phase:.77*angle,spin:.96});
        game.frame(0);
        const next=saved!,old=oldCamera(a),por=dims.w<dims.h;
        const before=frameBounds(old,a,k,por),after=frameBounds(next,a,k,por);
        assert(after.total>3000,'actual rotor/cabin parts missing');
        assert.equal(after.clipped,0,JSON.stringify({v,a,k,angle,bank,before,after}));
        assert(after.minX>=3&&after.maxX<=dims.w-3,'edge buffer');
        if(por){
          const q=stats[a];q.cropBefore+=+!!before.clipped;q.cropAfter+=+!!after.clipped;
          q.worstBefore=Math.max(q.worstBefore,before.clipped);q.worstAfter=Math.max(q.worstAfter,after.clipped);q.cases++;
        }else{
          assert(next.position.equals(old.position),'wide camera world position unchanged');
          assert(next.quaternion.angleTo(old.quaternion)<1e-7,'wide direction unchanged');
          assert.deepEqual(next.projectionMatrix.elements,old.projectionMatrix.elements);
          desktop++;
        }
        cases++;total+=after.total;
      }
    }
    assert.equal(readRects,start,'render loop, model poses and finish changes do not read layout');
  }
}
assert(stats.flight.cropBefore>60&&stats.exterior.cropBefore>250&&stats.cabin.cropBefore>250);
assert(!!saved);
console.log({cases,meshVerticesProjected:total,desktopUnchanged:desktop,stats});

if(process.argv[2]){
 const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
 const W=190,H=411,sheet=createCanvas(1300,558),ctx=sheet.getContext('2d');
 ctx.fillStyle='#0b1724';ctx.fillRect(0,0,1300,558);
 ctx.fillStyle='#83d6cd';ctx.font='bold 15px sans-serif';ctx.fillText('STEEL HORIZON     /     FLIGHT SCHOOL',26,35);
 ctx.fillStyle='#edf6f8';ctx.font='bold 38px sans-serif';ctx.fillText('Lark H-2 · Portrait camera',24,87);
 const proj=(camera:T.PerspectiveCamera,portrait:boolean)=>{
   const f=createCanvas(W,H),c=f.getContext('2d'),tri:{v:number[];d:number;r:number;g:number;b:number;a:number}[]=[];
   const background=c.createLinearGradient(0,0,0,H);background.addColorStop(0,'#9ebcd0');background.addColorStop(.48,'#95adc0');background.addColorStop(.75,'#6b837d');background.addColorStop(1,'#354b45');
   c.fillStyle=background;c.fillRect(0,0,W,H);
   const p=new T.Vector3(),n=new T.Vector3(),mv=new T.Matrix3();
   model.traverseVisible(o=>{
      if(!(o instanceof T.Mesh)||Array.isArray(o.material))return;
      const g=o.geometry,pos=g.attributes.position,col=g.attributes.color,normal=g.attributes.normal,indices=g.index;
      const mat=o.material as T.MeshStandardMaterial;
      if(!mat.color||mat.opacity<.05)return;
      if(o===m.blur)return;
      const px=new Float32Array(pos.count*3),l=new Float32Array(pos.count);
      mv.getNormalMatrix(o.matrixWorld);
      for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).project(camera);
        px[i*3]=(1+p.x)*W*.5;px[i*3+1]=(1-p.y)*H*.5;px[i*3+2]=p.z;
        n.fromBufferAttribute(normal,i).applyNormalMatrix(mv);
        l[i]=.54+Math.max(0,n.dot(new T.Vector3(.348,.823,-.449)))*.6;
      }
      for(let i=0;i<(indices?.count??pos.count);i+=3){
        const ids=[indices?.getX(i)??i,indices?.getX(i+1)??i+1,indices?.getX(i+2)??i+2];
        const coords=ids.map(j=>px.slice(j*3,j*3+3));const [a,b,c]=coords;
        if(coords.some(v=>v[2]<=-1))continue;
        const side=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
        if(side>0&&o.material.side!==T.DoubleSide)continue;
        const avg=(index:number)=>(coords[0][index]+coords[1][index]+coords[2][index])/3;
        const tint=(d:'r'|'g'|'b',k:(i:number)=>number)=>Math.round(255*Math.pow(Math.min(1,mat.color[d]*ids.reduce((s,x)=>s+ k(x)*l[x],0)/3),1/2.2));
        tri.push({v:[a[0],a[1],b[0],b[1],c[0],c[1]],d:avg(2),
          r:tint('r',j=>col?.getX(j)??1),g:tint('g',j=>col?.getY(j)??1),b:tint('b',j=>col?.getZ(j)??1),a:mat.opacity});
      }
   });
   tri.sort((a,b)=>b.d-a.d);
   for(const q of tri){
      const [x0,y0,x1,y1,x2,y2]=q.v;
      c.fillStyle='rgba('+q.r+','+q.g+','+q.b+','+q.a+')';c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.lineTo(x2,y2);c.closePath();c.fill();
   }
   c.fillStyle='#112537e6';c.fillRect(5,5,W-10,H*dims.head/dims.h-7);
   c.fillStyle='#ddf4f0';c.font='bold 12px sans-serif';c.fillText('LARK H-2',14,26);
   c.font='10px sans-serif';c.fillText('Civil two-pad practice',14,43);
   c.fillStyle='#122937be';
   c.fillRect(5,H*dims.pads/dims.h,74,H-H*dims.pads/dims.h-6);
   c.fillRect(W-58,H*dims.pads/dims.h,53,H-H*dims.pads/dims.h-6);
   return f;
 };
 viewport(390,844,223,731);
 for(const [index,k] of kinds.entries()){
   mode(k);fit('rescue');Object.assign(s,{x:0,y:1.8,z:0,yaw:Math.PI*.24,pitch:.05,roll:-.07,phase:.624,spin:.93});
   game.frame(0);
   ctx.fillStyle='#b8dae3';ctx.font='bold 18px sans-serif';ctx.fillText(['Flight practice','Exterior','Cabin cutaway'][index],25+index*424,128);
   for(const [j,cam] of [oldCamera(k),saved!].entries()){
     const x=25+index*424+j*202;
     ctx.drawImage(proj(cam,true),x,140,W,383);
     ctx.fillStyle=j?'#91f0d4':'#d9a49a';ctx.font='bold 13px sans-serif';
     ctx.fillText(j?'Portrait fit':'Fixed camera',x+4,545);
   }
 }
 writeFileSync(process.argv[2],sheet.toBuffer('image/jpeg',92));
}
game.dispose();
