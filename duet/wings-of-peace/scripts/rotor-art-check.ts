import A from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from 'three';
import {rotorCraft} from '../src/client/rotorCraft';
import {OrthoStudy,type Pose} from '../src/client/render/ortho';
import {RotorState,rotorIdle} from '../src/client/rotorState';
const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
const W=745,H=422,L=10;
const run=process.argv[2]??'check',dir=process.argv[3];
const m=rotorCraft();
const newer='setFit' in m;
const fitModel=m as ReturnType<typeof rotorCraft> & {setFit:(id:'rescue'|'survey')=>void;setCabinCutaway:(visible:boolean)=>void};
function counts(root:T.Group,visible=true){
 let draws=0,tri=0;
 (visible?root.traverseVisible:root.traverse).call(root,(o:T.Object3D)=>{
  if(!(o instanceof T.Mesh))return;
  draws++;const g=o.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal');
  A(p?.count&&n?.count===p.count);
  for(let i=0;i<p.count;i++)A(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)));
  tri+=(g.index?.count??p.count)/3;
 });
 return {draws,tri};
}
function frame(az:number,elev:number,sc:number,y:number,z:number):Pose{
 const x=.5+sc*Math.cos(az)*z/W;
 const cy=.5-sc*(Math.sin(elev)*Math.sin(az)*z-Math.cos(elev)*y)/H;
 return {az,elev,frame:[x-sc*L/(2*W),x+sc*L/(2*W),cy]};
}
const poses=[frame(.74,.345,76,1.66,-.76),frame(.041,.090,83,1.66,-.68),frame(.545,.218,139,1.59,.74)];
const close=frame(-.10,.37,150,1.64,.66);
const snap=(pose:Pose)=>{
 const canvas=createCanvas(W,H);
 m.rotor.rotation.y=.412;m.tailRotor.rotation.x=.32;
 new OrthoStudy(m.root,L,true).draw(canvas,pose);
 const rgba=canvas.getContext('2d').getImageData(0,0,W,H).data as Uint8ClampedArray;
 let pixels=0;for(let i=3;i<rgba.length;i+=4)if(rgba[i])pixels++;
 A(pixels>9500);
 return {canvas,hash:createHash('sha256').update(rgba).digest('hex'),pixels};
};
const baseline=poses.map(snap);
const physical=new RotorState(), trajectories=[];
for(const hz of [30,60,120]){
 const h=createHash('sha256');physical.reset();
 for(let i=0;i<22*hz;i++){
  const time=i/hz;
  physical.step({...rotorIdle,lift:time<3?1:time>12?-1:0,side:time>=4&&time<7?.67:0,forward:time>=3&&time<9?.63:0,turn:time>=9&&time<10.8?-.7:0},1/hz);
  h.update(JSON.stringify(physical));
 }
 A(physical.onGround);
 trajectories.push(h.digest('hex'));
}

class ElementFixture{
 children:ElementFixture[]=[];parentElement:ElementFixture|null=null;clientWidth=1;clientHeight=1;
 className='';classList={toggle(){}};
 id='';dataset:Record<string,string>={};textContent='';onclick?:()=>void;
 onpointerdown?:(e:unknown)=>void;onpointerup?:(e:unknown)=>void;
 onpointercancel?:(e:unknown)=>void;setAttribute(){};setPointerCapture(){};blur(){};remove(){
  if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(x=>x!==this);
 }
 constructor(public tag:string){}
 getBoundingClientRect(){return {top:0,bottom:this.clientHeight,width:this.clientWidth,height:this.clientHeight};}
 append(...children:ElementFixture[]){for(const c of children){c.parentElement=this;this.children.push(c);}}
 find(test:(e:ElementFixture)=>boolean):ElementFixture[]{return [...(test(this)?[this]:[]),...this.children.flatMap(c=>c.find(test))];}
 querySelectorAll(q:string){return q==='[data-rotorkey]'?this.find(e=>!!e.dataset.rotorkey):[];}
}
const event=(code='')=>({code,target:null,stopPropagation(){},stopImmediatePropagation(){},preventDefault(){},pointerId:23,button:0});
async function practiceUi(){
 const listeners=new Map<string,Set<(e:ReturnType<typeof event>)=>void>>();
 const body=new ElementFixture('body'),html=new ElementFixture('html'),doc={hidden:false,body,documentElement:html,addEventListener(){},removeEventListener(){},createElement:(tag:string)=>new ElementFixture(tag)};
 Object.defineProperty(globalThis,'navigator',{value:{userAgent:'local QA',maxTouchPoints:0,languages:['en']},configurable:true});
 Object.assign(globalThis,{document:doc,HTMLButtonElement:ElementFixture,
  window:{innerWidth:1280,addEventListener:(e:string,fn:(p:ReturnType<typeof event>)=>void)=>{
    let f=listeners.get(e);if(!f)listeners.set(e,f=new Set());f.add(fn);
  },removeEventListener:(e:string,fn:(p:ReturnType<typeof event>)=>void)=>listeners.get(e)?.delete(fn)}
 });
 const {RotorPractice}=await import('../src/client/rotorPractice');
 const h=createHash('sha256');let camera:T.PerspectiveCamera|undefined,craft:T.Object3D|undefined,tri=0;
 const renderer={setRenderTarget(){},setScissorTest(){},setViewport(){},render(s:T.Scene,c:T.PerspectiveCamera){
  camera=c;craft=s.getObjectByName('Lark H-2');A(craft);
  const fan=craft.getObjectByName('main rotor')!,tail=craft.getObjectByName('tail rotor')!;
  h.update(JSON.stringify([craft.position.toArray(),craft.quaternion.toArray(),fan.rotation.y,tail.rotation.x]));
  tri++;
 }};
 const send=(e:string,code:string)=>listeners.get(e)?.forEach(fn=>fn(event(code)));
 const results=[];
 for(const [w,h0] of [[1280,800],[390,844]]){
  const canvas=new ElementFixture('canvas');body.append(canvas);canvas.clientWidth=w;canvas.clientHeight=h0;
  const room=new RotorPractice(renderer as unknown as T.WebGLRenderer,canvas as unknown as HTMLCanvasElement,()=>{});
  const ui=body.find(e=>e.id==='rotor-practice')[0],buttons=ui.find(e=>e.tag==='button');
  A.equal(ui.querySelectorAll('[data-rotorkey]').length,8);
  const view=buttons.find(e=>e.textContent.startsWith('View:')),fit=buttons.find(e=>e.textContent.startsWith('Fit:'));
  const defaultCam=camera!.position.clone();if(w>h0||!newer)A.deepEqual(defaultCam.toArray(),[12,8.7,-16]);A.equal(camera!.aspect,w/h0);
  newer?A(view&&fit):A(!view&&!fit);
  const up=buttons.find(e=>e.dataset.rotorkey==='Space')!;
  up.onpointerdown?.(event());
  for(let i=0;i<108;i++){
   if(i===14&&view){view.onclick?.();A.equal(view.textContent,'View: exterior');}
   if(i===34&&view){view.onclick?.();A.equal(view.textContent,'View: cabin cutaway');A(!craft!.getObjectByName('continuous cabin glazing')!.visible);}
   if(i===50&&fit){fit.onclick?.();A.equal(fit.textContent,'Fit: survey');A(craft!.getObjectByName('survey fit')!.visible);}
   if(i===68&&view){view.onclick?.();A.equal(view.textContent,'View: flight');A(craft!.getObjectByName('continuous cabin glazing')!.visible);}
   if(i===75){up.onpointerup?.(event());send('keydown','KeyW');}
   room.frame(1/60);
   if(i===20&&view)A(camera!.position.distanceTo(defaultCam)>6);
  }
  const p=craft!.position;
  A(p.y>2&&p.z>1);
  if(w>h0||!newer)A(camera!.position.distanceTo(new T.Vector3(p.x+12,p.y+8.7,p.z-16))<1e-7);
  send('keyup','KeyW');room.dispose();
  A.equal(body.find(e=>e.id==='rotor-practice').length,0);
  A.equal(listeners.get('keyup')?.size,0);
  results.push([w,h0]);
 }
 return {trajectory:h.digest('hex'),viewport:results,frames:tri};
}
const inspection=await practiceUi();
const metrics={visible:counts(m.root),all:counts(m.root,false),trajectories,inspection};
if(run==='baseline'){
 A(dir&&!newer);writeFileSync(dir+'/lark-before.json',JSON.stringify(metrics));
 baseline.forEach(({canvas},i)=>writeFileSync(dir+'/lark-before-'+i+'.png',canvas.toBuffer('image/png')));
}
if(newer){
 A(metrics.visible.draws<=13&&metrics.visible.tri<10_000&&metrics.all.tri<10_200);
 A.deepEqual(m.rotor.position.toArray(),[0,2.94,-.29]);A.deepEqual(m.tailRotor.position.toArray(),[.145,2.52,-4.66]);
 const originalGeos=new Set<T.BufferGeometry>();m.root.traverse(o=>{if(o instanceof T.Mesh)originalGeos.add(o.geometry);});
 const glass=m.root.getObjectByName('continuous cabin glazing')! as T.Mesh<T.BufferGeometry,T.MeshPhysicalMaterial>;
 A(glass.material.transparent&&glass.material.opacity<.6&&!glass.material.depthWrite);
 m.root.updateMatrixWorld(true);
 const ray=new T.Raycaster();
 let hits=0;
 for(const s of [-1,1])for(const z of [-.47,.46,.87,1.46,1.82]){
  ray.set(new T.Vector3(s*4,1.94,z),new T.Vector3(-s,0,0));
  if(ray.intersectObject(glass).length>0)hits++;
 }
 A(hits>=8,'Pane geometry covers both sides and correct facing');
 const rescueClosed=snap(close);
 fitModel.setCabinCutaway(true);A(!glass.visible);
 const rescue=snap(close);
 fitModel.setFit('survey');
 const survey=snap(close);
 fitModel.setCabinCutaway(false);const surveyOut=snap(poses[0]);
 A(new Set([rescueClosed.hash,rescue.hash,survey.hash,surveyOut.hash]).size===4);
 for(let i=0;i<50;i++){
  fitModel.setFit(i%2?'survey':'rescue');fitModel.setCabinCutaway(i%3===0);
 }
 m.root.traverse(o=>{if(o instanceof T.Mesh)A(originalGeos.has(o.geometry),'Fit/inspection recreated geometry');});
 console.log({paneRays:hits,variants:2,sameGeometryToggles:50});
 if(run==='compare'){
  A(dir);
  const base=JSON.parse(readFileSync(dir+'/lark-before.json','utf8')) as typeof metrics;
  A.deepEqual(metrics.trajectories,base.trajectories,'30/60/120-Hz flight state');
  A.deepEqual(metrics.inspection,base.inspection,'actual practice controller flight traces incl. touch and keyboard');
  A(metrics.visible.draws<base.visible.draws);
  const r=25,head=118,rowH=483,card=createCanvas(W*2+r*3,head+4*rowH+8),c=card.getContext('2d');
  c.fillStyle='#10212e';c.fillRect(0,0,card.width,card.height);
  c.fillStyle='#8dd5ce';c.font='bold 19px sans-serif';c.fillText('STEEL HORIZON   /   CIVIL ROTORCRAFT',r,35);
  c.fillStyle='#f0f5f8';c.font='bold 45px sans-serif';c.fillText('Lark H-2    ·    An exterior & cabin rebuild',r,88);
  const cells=[
   [await loadImage(readFileSync(dir+'/lark-before-0.png')),baseline[0].canvas,'Before · fixed three-quarter','Rescue · same camera'],
   [await loadImage(readFileSync(dir+'/lark-before-1.png')),baseline[1].canvas,'Before · fixed side profile','Rescue · same camera'],
   [await loadImage(readFileSync(dir+'/lark-before-2.png')),baseline[2].canvas,'Before · fixed front crop','Multi-pane canopy · same camera'],
   [rescue.canvas,survey.canvas,'Rescue cutaway · pad and case','Survey cutaway · two instrument cases'],
  ];
  for(const [i,row] of cells.entries())for(const side of [0,1]){
   const x=r+side*(r+W),y=head+i*rowH,g=c.createLinearGradient(x,y,x,y+H);
   g.addColorStop(0,'#486982');g.addColorStop(1,'#223b54');
   c.fillStyle=g;c.fillRect(x,y,W,H);c.drawImage(row[side],x,y);
   c.fillStyle='#deedf3';c.font='bold 22px sans-serif';c.fillText(row[side+2],x+8,y+H+37);
  }
  writeFileSync(dir+'/Steel-Horizon-Lark-H2-Compare.jpg',card.toBuffer('image/jpeg',93));
  const hero=createCanvas(1550,548),hc=hero.getContext('2d');hc.fillStyle='#10212e';hc.fillRect(0,0,hero.width,hero.height);
  hc.fillStyle='#dff5f4';hc.font='bold 36px sans-serif';hc.fillText('LARK H-2  /  ONE TRAINER, TWO CABIN FITS',22,47);
  for(const [j,img] of [baseline[0].canvas,surveyOut.canvas].entries()){
   const x=20+j*764,hg=hc.createLinearGradient(x,70,x,H+70);hg.addColorStop(0,'#44637d');hg.addColorStop(1,'#243b52');hc.fillStyle=hg;hc.fillRect(x,70,W,H);hc.drawImage(img,x,70);
   hc.fillStyle='#dbeeea';hc.font='bold 22px sans-serif';hc.fillText(j?'Coastal survey':'Alpine rescue',x+12,522);
  }
  writeFileSync(dir+'/Steel-Horizon-Lark-H2-Fits.jpg',hero.toBuffer('image/jpeg',93));
  console.log('baseline',base.visible,base.all);
 }
}
console.log(metrics);
