import A from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import * as T from 'three';
import {VEHICLES} from '../src/shared/vehicles';
import {localAircraft} from '../src/client/flightRoster';
import {createModel,disposeModel} from '../src/client/render/models';
import {airStudyModel,studioPose,studioProjection,type StudyFocus,type SurfaceStudy} from '../src/client/render/airStudyMesh';
import {cockpitEye} from '../src/client/airViewArt';
import {PANEL_ID} from '../src/client/render/flightPanel';
import {animateAir} from '../src/client/render/airanim';
import {FlightPracticeState} from '../src/client/flightPracticeState';
import {buildPracticeWorld} from '../src/client/practiceFields';
import type {Input} from '../src/client/input';
const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});

const W=768,H=336;
const shots=[
 ['side','neutral','Side profile'],
 ['gallery','neutral','Three-quarter overview'],
 ['top','neutral','Extended wing'],
 ['top','sweep','Swept presentation'],
 ['nose','neutral','Nose & window close-up'],
 ['tail','neutral','Rear three-quarter'],
 ['detail','neutral','Tail close-up'],
] as const satisfies readonly (readonly [StudyFocus,SurfaceStudy,string])[];
const ids=['b1a','b1b','t4'] as const;
function render(id:string,focus:StudyFocus,pose:SurfaceStudy) {
  const a=airStudyModel(id,'factory',pose),f=createCanvas(W,H);
  const p=studioPose(focus,true),zoom=focus==='top'?.78:.95;
  const live=studioProjection(a,{...p,focus,zoom,dx:0,dy:0},W,H);
  const setup=focus==='nose'?[a.length*.345,.47,12.4,4.85]:
    focus==='detail'?[-a.length*.384,1.60,11.8,6.5]:undefined;
  // Comparison cells use an identical camera, irrespective of the gallery's
  // changed nose framing. Separately check the real camera presets.
  if(id==='b1a'&&setup){
    const [z,y,fw,fh]=setup,sc=zoom*Math.min(W/fw,H/fh);
    const az=focus==='nose'?.37:p.az,elev=focus==='nose'?.185:p.elev;
    const cx=.5+sc*Math.cos(az)*z/W,cy=.5-sc*(Math.sin(elev)*Math.sin(az)*z-Math.cos(elev)*y)/H;
    a.model.draw(f,{az,elev,frame:[cx-sc*a.length/(2*W),cx+sc*a.length/(2*W),cy]});
  }else a.model.draw(f,live);
  const rgba=f.getContext('2d').getImageData(0,0,W,H).data as Uint8ClampedArray;
  let visible=0;
  for(let i=3;i<rgba.length;i+=4)if(rgba[i]>12)visible++;
  A(visible>W*H*.032,`${id} ${focus} empty: ${visible}`);
  const hash=createHash('sha256').update(rgba).digest('hex');
  return {f,hash,visible};
}
function drawBudget(id:string) {
  const m=createModel(id,'factory',false,false),near=m.root.getObjectByName('near')!,far=m.root.children.find(c=>c.userData.role==='lodfar')!;
  const stat=(o:T.Object3D)=>{let draws=0,triangles=0;
    o.traverseVisible(o=>{if(!(o instanceof T.Mesh))return;
      const g=o.geometry;
      draws++;triangles+=(g.index?.count??g.getAttribute('position').count)/3;
    });
    return {draws,triangles};
  };
  const high=stat(near);far.visible=true;
  const low=stat(far);
  m.root.updateMatrixWorld(true);
  m.root.traverse(o=>A(o.matrixWorld.elements.every(Number.isFinite)));
  disposeModel(m);
  return {near:high,far:low};
}
function cockpitCheck(){
  const m=createModel('b1a','factory',true,false),origin=new T.Vector3(),rot=new T.Quaternion();
  A(m.cockpit&&m.canopyHinge&&m.gear&&m.swing.length===4);
  if(m.pilotHead)m.pilotHead.visible=false;
  const during=(pitch:number)=>({gear:false,ground:false,speed:320,stall:55,thr:.55,ab:false,t:0,cp:pitch,cr:0,cy:0,haze:false});
  m.root.updateMatrixWorld(true);
  const ordered=m.swing.filter(x=>x.o.parent?.parent?.userData.role==='lod');
  A.equal(ordered.length,2);
  const initial=ordered.map(x=>x.o.rotation.y);
  for(let i=0;i<25;i++)animateAir(m,during(0),1/60);
  A(ordered.every((x,i)=>Math.abs(x.o.rotation.y-initial[i])>.24));
  m.root.updateMatrixWorld(true);
  const panel=m.root.getObjectByName(PANEL_ID) as T.Mesh;
  A(panel instanceof T.Mesh);
  cockpitEye(origin,rot,m.cockpit,m.root.quaternion,0,0);
  const ray=new T.Raycaster(),solids:T.Mesh[]=[];
  m.root.traverseVisible(o=>{if(o instanceof T.Mesh&&o.material.visible&&!o.material.transparent)solids.push(o);});
  const direction=(x:number,y:number)=>new T.Vector3(x,y,-1).normalize().applyQuaternion(rot);
  let clear=0;
  ray.far=10;
  for(let i=-4;i<=4;i++)for(let j=0;j<=5;j++){
    ray.set(origin,direction(i*.025,j*.022));
    if(!ray.intersectObjects(solids,false).length)clear++;
  }
  const p=panel.geometry.getAttribute('position');
  const sight=new T.Vector3().fromBufferAttribute(p,2).lerp(new T.Vector3().fromBufferAttribute(p,3),.5).applyMatrix4(panel.matrixWorld).lerp(
    new T.Vector3().fromBufferAttribute(p,0).lerp(new T.Vector3().fromBufferAttribute(p,5),.5).applyMatrix4(panel.matrixWorld),.5);
  A(sight.distanceTo(origin)<4);
  ray.set(origin,sight.sub(origin).normalize());
  const panelClear=ray.intersectObjects(solids,false)[0]?.object===panel;
  disposeModel(m);
  return {clear,panelClear};
}
function practice(id:string) {
  const def=localAircraft[id];A(def&&!VEHICLES[id]&&!def.weapons.length&&!def.loadouts?.length&&!def.radar);
  const ctrl={brake:false,pitch:0,throttleAxis:0,roll:0,yaw:0,steer:0};
  const input={poll(){},takeActions:()=>[],c:ctrl,consumeLook:()=>({dx:0,dy:0,w:0}),releaseAll:()=>Object.assign(ctrl,{brake:false,pitch:0,throttleAxis:0,roll:0,yaw:0,steer:0})} as unknown as Input;
  const sim=new FlightPracticeState(buildPracticeWorld(true,'mist'),def,input),events=[];
  for(const hz of [30,60,120]) {
    const hash=createHash('sha256');
    let step=0;sim.reset('runway');ctrl.pitch=1;ctrl.throttleAxis=1;
    for(;step<hz*32&&sim.state.onGround&&!sim.state.crashed;step++) { sim.frame(1/hz); hash.update(JSON.stringify(sim.state)); }
    A(sim.stage==='flying'&&!sim.state.crashed,id+' takeoff');
    const lift=step;sim.reset('approach');
    for(step=0;step<hz*28&&!(sim.state.crashed||sim.stage==='stopped');step++) { ctrl.brake=sim.state.onGround;sim.frame(1/hz);hash.update(JSON.stringify(sim.state)); }
    A(sim.landed&&!sim.state.crashed&&sim.stage==='stopped',id+' landing');
    events.push({hz,lift,stop:step,trajectory:hash.digest('hex')});
  }
  return events;
}
const dir=process.argv[3],mode=process.argv[2]??'check';
const raws=shots.map(([focus,pose])=>render('b1a',focus,pose));
const metrics={
  frames:raws.map(({hash})=>hash), neighbors:ids.slice(1).map(id=>render(id,'gallery','neutral').hash),
  budget:drawBudget('b1a'), optics:cockpitCheck(), practice:practice('b1a')
};
if(mode==='baseline'){ A(dir); writeFileSync(dir+'/b1a-baseline.json',JSON.stringify(metrics)); raws.forEach(({f},i)=>writeFileSync(dir+'/b1a-before-'+i+'.png',f.toBuffer('image/png'))); }
if(mode==='compare'){
  A(dir);const base=JSON.parse(readFileSync(dir+'/b1a-baseline.json','utf8')) as typeof metrics;
  A.deepEqual(metrics.neighbors,base.neighbors,'B-1B and T-4 gallery renders unchanged');
  A.deepEqual(metrics.practice,base.practice,'Exact solo trajectory unchanged at 30/60/120 Hz');
  A(metrics.frames.every((v,i)=>v!==base.frames[i]));
  A(metrics.optics.clear>=base.optics.clear,'Forward view regressed');
  A(!base.optics.panelClear||metrics.optics.panelClear,'Control panel sightline regressed');
  A(metrics.budget.near.draws<=base.budget.near.draws+4);
  A(metrics.budget.near.triangles<=base.budget.near.triangles*1.17);
  A(metrics.budget.far.draws<=base.budget.far.draws+1);
  A(metrics.budget.far.triangles<=base.budget.far.triangles*1.15);
  const S=24,cellH=397,head=131,sheet=createCanvas(W*2+S*3,head+shots.length*cellH+S),ctx=sheet.getContext('2d');
  ctx.fillStyle='#0c1622';ctx.fillRect(0,0,sheet.width,sheet.height);
  ctx.fillStyle='#9cdbd7';ctx.font='bold 19px sans-serif';ctx.fillText('STEEL HORIZON / OUTSIDE THE HANGAR',S,37);
  ctx.font='bold 42px sans-serif';ctx.fillStyle='#f1f6fb';ctx.fillText('Rockwell B-1A   ·   74-0158',S,93);
  for(const [i,raw] of raws.entries()) {
    const y=head+i*cellH,prev=await loadImage(readFileSync(dir+'/b1a-before-'+i+'.png'));
    for(const [k,img] of [prev,raw.f].entries()) {
      const x=S+(W+S)*k,grad=ctx.createLinearGradient(x,y,x,y+H);
      grad.addColorStop(0,'#45627a');grad.addColorStop(1,'#192c43');
      ctx.fillStyle=grad;ctx.fillRect(x,y,W,H);ctx.drawImage(img,x,y);
      ctx.fillStyle=k?'#93e0dc':'#a6b9c6';ctx.font='bold 17px sans-serif';ctx.fillText(k?'AFTER':'BEFORE',x+10,y+H+34);
      ctx.fillStyle='#e3edf4';ctx.font='bold 21px sans-serif';ctx.fillText(shots[i][2],x+103,y+H+34);
    }
  }
  writeFileSync(dir+'/Steel-Horizon-B1A-Compare.jpg',sheet.toBuffer('image/jpeg',94));
  console.log('Baseline:',base.budget);
}
console.log('B-1A gallery:',metrics);
