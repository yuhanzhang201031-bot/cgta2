import A from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from 'three';
import {VEHICLES} from '../src/shared/vehicles';
import {localAircraft} from '../src/client/flightRoster';
import {createModel,disposeModel} from '../src/client/render/models';
import {airStudyModel,studioPose,studioProjection,type StudyFocus,type SurfaceStudy} from '../src/client/render/airStudyMesh';
import {FlightPracticeState} from '../src/client/flightPracticeState';
import {buildPracticeWorld} from '../src/client/practiceFields';
import type {Input} from '../src/client/input';
const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const W=650,H=310;
const baseline=process.env.T4_BASELINE??'/tmp/t4-v42-baseline';
function render(focus:StudyFocus,pose:SurfaceStudy='neutral'){
 const v=airStudyModel('t4','factory',pose),f=createCanvas(W,H);
 const view=studioPose(focus,true);if(focus==='gallery'){view.az=.66;view.elev=.31;}
 if(focus==='detail'){view.az=-1.47;view.elev=-.13;}
 if(focus==='nose'){view.az=.24;view.elev=.20;}
 v.model.draw(f,studioProjection(v,{...view,focus,zoom:.89,dx:0,dy:0},W,H));
 return f;
}
if(process.argv[2]==='before'){
 for(const f of ['side','top','detail'] as const)writeFileSync('/tmp/t4-before-'+f+'.png',render(f).toBuffer('image/png'));
}else {
 const m=createModel('t4','factory',true,false);
 const d=localAircraft.t4!;
 A(!VEHICLES.t4&&!d.weapons.length);A(m.gear&&m.cs.length&&m.cockpit);
 A(!m.canopyHinge,'static T-4 exterior must not intersect an opening generic canopy');
 const neighbor=createModel('b1b','factory',true,false);
 A(neighbor.canopyHinge,'other aircraft keep their existing opening canopy');disposeModel(neighbor);
 A.equal(m.flames.length,4);
 const x=m.flames.map(f=>f.position.x);
 A.equal(new Set(x).size,4);A(x.every(v=>Math.abs(v)>.1));
 A.deepEqual([...x].sort((a,b)=>a-b),x.map(v=>-v).sort((a,b)=>a-b));
 const staticModel=createModel('t4_museum','factory',false,false);
 A(!VEHICLES.t4_museum&&!localAircraft.t4_museum);
 function tip(r:T.Group){
  r.updateMatrixWorld(true);
  let z=-1e5,y=0;
  r.traverseVisible(o=>{
   if(!(o instanceof T.Mesh))return;
   const a=o.geometry.getAttribute('position');
   for(let i=0;i<a.count;i++){
    const p=new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);
    if(p.z>z){z=p.z;y=p.y;}
   }
  });
  return y;
 }
 A(tip(m.root)-tip(staticModel.root)>1,'lowered visual nose only');
 disposeModel(staticModel);disposeModel(m);
 const ctrl={brake:false,pitch:0,throttleAxis:0,roll:0,yaw:0,steer:0};
 const input={poll(){},takeActions:()=>[],c:ctrl,consumeLook:()=>({dx:0,dy:0,w:0}),releaseAll:()=>Object.assign(ctrl,{brake:false,pitch:0,throttleAxis:0,roll:0,yaw:0,steer:0})} as unknown as Input;
 const clock=new FlightPracticeState(buildPracticeWorld(true,'mist'),d,input);
 ctrl.pitch=ctrl.throttleAxis=1;
 for(let j=0;j<1800&&clock.state.onGround&&!clock.state.crashed;j++)clock.frame(1/60);
 A(clock.stage==='flying'&&!clock.state.crashed);clock.reset('approach');
 for(let j=0;j<1600&&!(clock.state.crashed||clock.stage==='stopped');j++){ctrl.brake=clock.state.onGround;clock.frame(1/60);}
 A(clock.landed&&!clock.state.crashed&&clock.stage==='stopped');

 if(process.argv[2]) {
   const card=createCanvas(1400,1330),p=card.getContext('2d');
   p.fillStyle='#111d29';p.fillRect(0,0,1400,1330);
   p.fillStyle='#90ded3';p.font='bold 20px sans-serif';p.fillText('STEEL HORIZON   /   V42',28,38);
   p.fillStyle='#e6f4ff';p.font='bold 41px sans-serif';p.fillText('Sukhoi T-4 · Exterior detail pass',28,94);
   const cells:[string,StudyFocus,SurfaceStudy,string][]=[
    ['before','side','neutral','V41 · side'],['now','side','neutral','V42 · exterior finish'],
    ['before','top','neutral','V41 · upper plan'],['now','top','neutral','V42 · wing surface and seams'],
    ['now','nose','droop','V42 · museum windscreen close-up'],['now','detail','neutral','V42 · tail detail']
   ];
   for(const [i,[version,focus,pose,label]] of cells.entries()){
     const x=i%2*693+25,y=Math.floor(i/2)*385+135,g=p.createLinearGradient(x,y,x+W,y+H);
     g.addColorStop(0,'#3c5c6e');g.addColorStop(1,'#192c3d');p.fillStyle=g;p.fillRect(x,y,W,H);
     const f=version==='before'?await loadImage(readFileSync(baseline+'/t4-before-'+focus+'.png')):render(focus,pose);
     p.drawImage(f,x,y);p.fillStyle='#d6ecf6';p.font='bold 20px sans-serif';p.fillText(label,x+10,y+346);
   }
   writeFileSync(process.argv[2],card.toBuffer('image/jpeg',91));
 }
 console.log('T-4: four symmetric separate outlets, two nose poses, takeoff and stop verified.');
}
